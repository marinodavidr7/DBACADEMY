import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import nodemailer from 'nodemailer';
import Stripe from 'stripe';
import { WebSocket, WebSocketServer } from 'ws';
import {
  getSupabaseServiceClient,
  isSupabaseAdminConfigured,
  serverDb,
} from './src/lib/supabase/serverClient.ts';
import { getLegalDocumentByFile } from './src/services/legalDocuments.ts';
import { registerMuseApi } from './src/server/museApi.ts';
import type { Coupon, CouponRedemption, Referral, ReferralSettings } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// El servidor necesita las credenciales de servicio (no las VITE_* del cliente).
// En local están en .env.local; en producción las inyecta el hosting.
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config({ path: path.resolve(__dirname, '.env.local'), override: true });

const supabaseAdminConfigured = isSupabaseAdminConfigured();
if (!supabaseAdminConfigured) {
  console.warn(
    '[server] Falta SUPABASE_URL o la clave de servicio (SUPABASE_SERVICE_KEY / SUPABASE_SECRET_KEY): las escrituras de administrador fallarán.'
  );
}

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const AUTHORIZED_ADMIN_EMAILS = ['marinodavidr7@gmail.com', 'oscarmuse.dbacademy@gmail.com'] as const;
const AUTHORIZED_ADMIN_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];
const isAuthorizedAdminEmailServer = (email?: string | null): boolean => {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && AUTHORIZED_ADMIN_EMAILS.includes(normalized as (typeof AUTHORIZED_ADMIN_EMAILS)[number]));
};

// Sesiones por inactividad también en el backend (defensa en profundidad).
// Un token reutilizado tras 15 min sin peticiones autenticadas se rechaza con 401.
const SERVER_IDLE_TIMEOUT_MS = 15 * 60 * 1000;
interface SessionActivity { tokenIat: number; lastSeen: number }
const sessionActivity = new Map<string, SessionActivity>();

// (auth helpers moved below token verification)

// ---------------------------------------------------------------------------
// Rate limiting simple para /api/coupons/validate (evita fuerza bruta de códigos)
// ---------------------------------------------------------------------------
interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

function checkRateLimit(identifier: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(identifier);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(identifier, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count++;
  return true;
}

// Limpieza periódica del mapa de rate limit
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) rateLimitMap.delete(key);
  }
  // Conserva las sesiones expiradas 24 h para poder rechazar tokens reutilizados.
  for (const [uid, session] of sessionActivity.entries()) {
    if (now - session.lastSeen > 24 * 60 * 60 * 1000) sessionActivity.delete(uid);
  }
}, 60_000);
const FIREBASE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function loadFirebaseConfig(): { projectId: string; firestoreDatabaseId: string; apiKey: string } {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as {
      projectId?: string;
      firestoreDatabaseId?: string;
      apiKey?: string;
    };
    return {
      projectId: parsed.projectId || process.env.FIREBASE_PROJECT_ID || 'river-pipe-m6tvw',
      firestoreDatabaseId: parsed.firestoreDatabaseId || '(default)',
      apiKey: parsed.apiKey || '',
    };
  } catch {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID || 'river-pipe-m6tvw',
      firestoreDatabaseId: '(default)',
      apiKey: '',
    };
  }
}

const FIREBASE_APP_CONFIG = loadFirebaseConfig();
const FIREBASE_PROJECT_ID = FIREBASE_APP_CONFIG.projectId;
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } = {
  certs: {},
  expiresAt: 0,
};

async function getGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && Date.now() < cachedGoogleCerts.expiresAt && Object.keys(cachedGoogleCerts.certs).length > 0) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERT_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public verification certificates');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = (await resp.json()) as Record<string, string>;
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

class AuthValidationError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function verifyFirebaseAdminBearerToken(
  authHeader?: string
): Promise<{ uid: string; email: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthValidationError(401, 'Token de autenticación requerido.');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AuthValidationError(401, 'Formato de token inválido.');
  }
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    aud?: unknown;
    iss?: unknown;
    sub?: unknown;
    exp?: unknown;
    iat?: unknown;
    email?: unknown;
    email_verified?: unknown;
  };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    throw new AuthValidationError(401, 'Token JWT malformado.');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new AuthValidationError(401, 'Algoritmo o identificador de clave no válido.');
  }

  let certs = await getGooglePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new AuthValidationError(401, 'Certificado de firma no reconocido.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(cert, Buffer.from(sigB64, 'base64url'));
  if (!isSignatureValid) {
    throw new AuthValidationError(401, 'Firma del token de Firebase inválida.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' ||
    payload.sub.length === 0 ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 60
  ) {
    throw new AuthValidationError(401, 'Token expirado o emitido para otro proyecto.');
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  if (payload.email_verified !== true || !isAuthorizedAdminEmailServer(email)) {
    throw new AuthValidationError(
      403,
      'Permiso denegado: solo Marinodavidr7@gmail.com tiene permisos de escritura.'
    );
  }

  return { uid: payload.sub, email };
}

async function verifyFirebaseTokenAny(authHeader?: string): Promise<{ uid: string; email: string | null; emailVerified: boolean }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AuthValidationError(401, 'Token de autenticación requerido.');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 3) throw new AuthValidationError(401, 'Formato de token inválido.');
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: { aud?: unknown; iss?: unknown; sub?: unknown; exp?: unknown; iat?: unknown; email?: unknown; email_verified?: unknown };
  try {
    header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as typeof header;
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as typeof payload;
  } catch {
    throw new AuthValidationError(401, 'Token JWT malformado.');
  }
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new AuthValidationError(401, 'Algoritmo o identificador de clave no válido.');
  }
  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) throw new AuthValidationError(401, 'Certificado de firma no reconocido.');

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  if (!verifier.verify(certPem, Buffer.from(sigB64, 'base64url'))) {
    throw new AuthValidationError(401, 'Firma del token de Firebase inválida.');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== FIREBASE_PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    typeof payload.sub !== 'string' || payload.sub.length === 0 ||
    typeof payload.exp !== 'number' || payload.exp <= nowSec ||
    typeof payload.iat !== 'number' || payload.iat > nowSec + 60
  ) {
    throw new AuthValidationError(401, 'Token expirado o emitido para otro proyecto.');
  }

  // Inactividad: si el mismo token se reutiliza tras el timeout, se rechaza.
  // Un token recién emitido (nuevo inicio de sesión / renovación) inicia sesión nueva.
  const nowMs = Date.now();
  const tokenIat = payload.iat as number;
  const session = sessionActivity.get(payload.sub);
  if (!session || tokenIat > session.tokenIat) {
    sessionActivity.set(payload.sub, { tokenIat, lastSeen: nowMs });
  } else {
    if (nowMs - session.lastSeen > SERVER_IDLE_TIMEOUT_MS) {
      throw new AuthValidationError(401, 'Sesión expirada por inactividad. Inicia sesión nuevamente.');
    }
    session.lastSeen = nowMs;
  }

  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : null;
  return { uid: payload.sub, email, emailVerified: payload.email_verified === true };
}

async function requireAdmin(req: express.Request, res: express.Response): Promise<boolean> {
  try {
    const auth = await verifyFirebaseTokenAny(req.headers.authorization);
    if (
      auth.emailVerified !== true ||
      !isAuthorizedAdminEmailServer(auth.email)
    ) {
      res.status(403).json({ error: 'Admin access required' });
      return false;
    }
    return true;
  } catch (err) {
    const status = err instanceof AuthValidationError ? err.status : 401;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Invalid token' });
    return false;
  }
}

async function requireAuth(req: express.Request, res: express.Response): Promise<{ uid: string; email: string | null } | null> {
  try {
    const auth = await verifyFirebaseTokenAny(req.headers.authorization);
    return { uid: auth.uid, email: auth.email };
  } catch (err) {
    const status = err instanceof AuthValidationError ? err.status : 401;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Invalid token' });
    return null;
  }
}

interface SyncClient {
  ws: WebSocket;
  uid: string;
  deviceId: string;
  deviceLabel: string;
  role: string;
  connectedAt: string;
}

interface RegisteredApiKey {
  id: string;
  ownerId: string;
  keyHash: string;
  label: string;
  webhookUrl?: string;
}

interface CloudBackupRecord {
  ownerId: string;
  provider: string;
  folder: string;
  checksumSha256: string;
  bytes: number;
  syncedAt: string;
}

const clients = new Set<SyncClient>();
const registeredKeys = new Map<string, RegisteredApiKey>();
const cloudBackups = new Map<string, CloudBackupRecord[]>();
const recentWebhooks: Array<{
  id: string;
  event: string;
  targetUrl: string;
  status: number;
  dispatchedAt: string;
}> = [];

function getUserDeviceCount(uid: string): number {
  const uniqueDevices = new Set<string>();
  for (const client of clients) {
    if (client.uid === uid && client.ws.readyState === WebSocket.OPEN) {
      uniqueDevices.add(client.deviceId);
    }
  }
  return uniqueDevices.size;
}

function broadcastPresence(uid: string) {
  const deviceCount = getUserDeviceCount(uid);
  const devices: Array<{ deviceId: string; deviceLabel: string; connectedAt: string }> = [];
  const seen = new Set<string>();
  for (const client of clients) {
    if (client.uid === uid && client.ws.readyState === WebSocket.OPEN && !seen.has(client.deviceId)) {
      seen.add(client.deviceId);
      devices.push({
        deviceId: client.deviceId,
        deviceLabel: client.deviceLabel,
        connectedAt: client.connectedAt,
      });
    }
  }
  const payload = JSON.stringify({
    type: 'PRESENCE_SYNC',
    uid,
    deviceCount,
    devices,
    timestamp: new Date().toISOString(),
  });
  for (const client of clients) {
    if (client.uid === uid && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function broadcastEvent(message: Record<string, unknown>, targetUid?: string) {
  const encoded = JSON.stringify({
    ...message,
    serverTimestamp: new Date().toISOString(),
  });
  for (const client of clients) {
    if (client.ws.readyState !== WebSocket.OPEN) continue;
    if (!targetUid || client.uid === targetUid || message.scope === 'global') {
      client.ws.send(encoded);
    }
  }
}

async function dispatchWebhooks(ownerId: string, event: string, data: Record<string, unknown>) {
  for (const key of registeredKeys.values()) {
    if (key.ownerId === ownerId && key.webhookUrl) {
      const body = JSON.stringify({
        event,
        timestamp: new Date().toISOString(),
        data,
      });
      const signature = crypto.createHmac('sha256', key.keyHash).update(body).digest('hex');
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3000);
        const resp = await fetch(key.webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-DBA-Event': event,
            'X-DBA-Signature': `sha256=${signature}`,
          },
          body,
          signal: controller.signal,
        });
        clearTimeout(timeout);
        recentWebhooks.unshift({
          id: crypto.randomUUID(),
          event,
          targetUrl: key.webhookUrl,
          status: resp.status,
          dispatchedAt: new Date().toISOString(),
        });
      } catch {
        recentWebhooks.unshift({
          id: crypto.randomUUID(),
          event,
          targetUrl: key.webhookUrl,
          status: 0,
          dispatchedAt: new Date().toISOString(),
        });
      }
      if (recentWebhooks.length > 25) recentWebhooks.pop();
    }
  }
}

interface PendingLemonCheckout {
  paymentId: string;
  checkoutId: string;
  courseId: string;
  courseTitle: string;
  userId: string;
  userEmail: string | null;
  instructorId: string;
  amountCents: number;
  originalAmountCents: number;
  discountCents: number;
  discountSource: 'none' | 'coupon' | 'gift_card';
  couponCode?: string;
  giftCardCode?: string;
  currency: 'DOP' | 'USD' | 'EUR' | 'MXN';
  chargedCents: number;
  variantId: string;
  testMode: boolean;
  createdAtMs: number;
}

interface VerifiedLemonOrder {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  identifier: string;
  courseId: string;
  userId: string;
  status: 'paid' | 'refunded';
  receiptUrl?: string;
  totalCents: number;
  currency: string;
  verifiedAt: string;
}

const pendingLemonCheckouts = new Map<string, PendingLemonCheckout>();
const verifiedLemonOrders = new Map<string, VerifiedLemonOrder>();

function parseFirestoreValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return String(val.stringValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val && val.arrayValue && typeof val.arrayValue === 'object') {
    const values = (val.arrayValue as { values?: Array<Record<string, unknown>> }).values ?? [];
    return values.map((item) => parseFirestoreValue(item));
  }
  if ('mapValue' in val && val.mapValue && typeof val.mapValue === 'object') {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields ?? {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function readFirestoreDoc(
  collectionName: 'courses' | 'coupons' | 'giftCards',
  docId: string,
  _bearerHeader?: string
): Promise<Record<string, unknown> | null> {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    return null;
  }
  const snap = await serverDb.collection(collectionName).doc(docId).get();
  return snap.exists() ? (snap.data() as Record<string, unknown>) : null;
}

function getLemonSqueezyConfig() {
  const apiKey = (process.env.LEMONSQUEEZY_API_KEY || '').trim();
  const storeId = (process.env.LEMONSQUEEZY_STORE_ID || '').trim();
  const defaultVariantId = (process.env.LEMONSQUEEZY_DEFAULT_VARIANT_ID || '').trim();
  const webhookSecret = (process.env.LEMONSQUEEZY_WEBHOOK_SECRET || '').trim();
  const testMode = process.env.LEMONSQUEEZY_TEST_MODE === 'true';
  const storeCurrency = (process.env.LEMONSQUEEZY_STORE_CURRENCY || 'USD').trim().toUpperCase();
  const dopPerUsd = Math.max(1, Number(process.env.LEMONSQUEEZY_DOP_PER_USD || 60));
  const mxnPerUsd = Math.max(1, Number(process.env.LEMONSQUEEZY_MXN_PER_USD || 18));

  let variantMap: Record<string, string> = {};
  const rawMap = (process.env.LEMONSQUEEZY_VARIANT_MAP || '').trim();
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string' || typeof v === 'number') {
          variantMap[k] = String(v).trim();
        }
      }
    } catch {
      // Ignore invalid JSON variant map; fallback to defaultVariantId
    }
  }

  const missingKeys: string[] = [];
  if (!apiKey) missingKeys.push('LEMONSQUEEZY_API_KEY');
  if (!storeId) missingKeys.push('LEMONSQUEEZY_STORE_ID');
  if (!defaultVariantId && Object.keys(variantMap).length === 0) {
    missingKeys.push('LEMONSQUEEZY_DEFAULT_VARIANT_ID');
  }

  return {
    apiKey,
    storeId,
    defaultVariantId,
    variantMap,
    webhookSecret,
    testMode,
    storeCurrency,
    dopPerUsd,
    mxnPerUsd,
    configured: Boolean(apiKey && storeId && (defaultVariantId || Object.keys(variantMap).length > 0)),
    webhookConfigured: Boolean(webhookSecret),
    missingKeys,
  };
}

function resolveAppBaseUrl(req: express.Request): string {
  const configured = (process.env.APP_URL || '').trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const u = new URL(configured);
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        return u.origin;
      }
    } catch {
      // Fallback to request host
    }
  }
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'http';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto === 'https' ? 'https' : 'http'}://${host}`;
}

function convertCourseCentsToStoreCents(
  amountCents: number,
  courseCurrency: string,
  config: ReturnType<typeof getLemonSqueezyConfig>
): number {
  if (amountCents <= 0) return 0;
  if (courseCurrency === config.storeCurrency) {
    return Math.max(50, Math.round(amountCents));
  }
  if (config.storeCurrency === 'USD') {
    if (courseCurrency === 'DOP') {
      return Math.max(50, Math.round(amountCents / config.dopPerUsd));
    }
    if (courseCurrency === 'MXN') {
      return Math.max(50, Math.round(amountCents / config.mxnPerUsd));
    }
  }
  return Math.max(50, Math.round(amountCents));
}

export function createApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(self "https://www.paypal.com" "https://www.sandbox.paypal.com")');
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    res.setHeader(
      'Content-Security-Policy-Report-Only',
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; img-src 'self' data: blob: https:; font-src 'self' data: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.paypal.com https://www.sandbox.paypal.com https://apis.google.com; connect-src 'self' https: wss:; frame-src 'self' https:; worker-src 'self' blob:;"
    );
    next();
  });
  app.use(
    express.json({
      // Las imágenes optimizadas pueden viajar como Data URL dentro del JSON
      // del curso; 2 MB las rechazaba con 413 y el material nunca se guardaba.
      limit: '20mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // REST API v1 for third-party integrations, payment gateways, cloud storage & webhooks
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'dbacademy-lms-api',
      version: '1.0.0',
      connectedSockets: clients.size,
      // Booleano: permite a QA verificar la inyección de ENV sin exponer secretos.
      supabaseAdminConfigured,
      timestamp: new Date().toISOString(),
    });
  });

  const museOpenApiSpec = (baseUrl: string) => ({
    openapi: '3.1.0',
    info: {
      title: 'DB Academy R.D Muse Read API',
      version: '1.0.0',
      description: 'Read-only REST API for Muse (Meta personal agent). Authentication via X-API-Key header. v1 provides read-only access to courses, modules, lessons, search, and public student profiles/progress/certifications.',
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
    components: {
      securitySchemes: {
        ApiKeyAuth: { type: 'apiKey', in: 'header', name: 'X-API-Key' },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            error: {
              type: 'object',
              properties: {
                code: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['code', 'message'],
            },
          },
          required: ['error'],
        },
        Pagination: {
          type: 'object',
          properties: {
            limit: { type: 'integer' },
            offset: { type: 'integer' },
            total: { type: 'integer' },
            next_cursor: { type: ['string', 'null'] },
          },
        },
      },
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      '/health': { get: { summary: 'API health check', security: [] } },
      '/courses': {
        get: {
          summary: 'List courses',
          parameters: [
            { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Search by topic/text' },
            { name: 'level', in: 'query', schema: { type: 'string' } },
            { name: 'category', in: 'query', schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            { name: 'cursor', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Course list' }, '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } },
        },
        post: {
          summary: 'Create course (write, permission 3)',
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE.',
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { '201': { description: 'Created' }, '400': { description: 'Bad request' }, '401': { description: 'Unauthorized' }, '403': { description: 'Forbidden' } },
        },
      },
      '/courses/{id}': {
        get: {
          summary: 'Get course detail',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Course detail' }, '404': { description: 'Not found' } },
        },
        patch: {
          summary: 'Update course metadata (write, permission 3)',
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE.',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
          responses: { '200': { description: 'Updated' }, '400': { description: 'Bad request' }, '403': { description: 'Forbidden' }, '404': { description: 'Not found' } },
        },
      },
      '/courses/{id}/modules': {
        get: {
          summary: 'List course modules',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            { name: 'cursor', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Module list' }, '404': { description: 'Not found' } },
        },
        put: {
          summary: 'Replace course modules/lessons (write, permission 3)',
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE. Body: { "modules": [...] }',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { modules: { type: 'array', items: { type: 'object' } } }, required: ['modules'] } } } },
          responses: { '200': { description: 'Updated' }, '400': { description: 'Bad request' }, '403': { description: 'Forbidden' }, '404': { description: 'Not found' } },
        },
      },
      '/courses/{id}/publish': {
        patch: {
          summary: 'Publish/unpublish course (write, permission 3)',
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE. Body: { "published": true|false }',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { published: { type: 'boolean' } }, required: ['published'] } } } },
          responses: { '200': { description: 'Updated' }, '400': { description: 'Bad request' }, '403': { description: 'Forbidden' }, '404': { description: 'Not found' } },
        },
      },
      '/modules/{id}/lessons': {
        get: {
          summary: 'List module lessons',
          parameters: [
            { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            { name: 'cursor', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Lesson list' }, '404': { description: 'Not found' } },
        },
      },
      '/lessons/{id}': {
        get: {
          summary: 'Get lesson content',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Lesson detail' }, '404': { description: 'Not found' } },
        },
      },
      '/search': {
        get: {
          summary: 'Search courses, lessons, and public student profiles',
          parameters: [
            { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            { name: 'cursor', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Search results' }, '400': { description: 'Bad request' } },
        },
      },
      '/catalog/export': {
        get: {
          summary: 'Export full course catalog backup (JSON)',
          description: 'Returns all courses including modules/lessons/materials. Authenticated X-API-Key required.',
          responses: { '200': { description: 'Catalog export JSON' }, '401': { description: 'Unauthorized' } },
        },
      },
      '/students/{slug}': {
        get: {
          summary: 'Get public student profile',
          parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
          responses: { '200': { description: 'Student profile' }, '404': { description: 'Not found' } },
        },
      },
      '/students/{slug}/certifications': {
        get: {
          summary: 'List public student certifications',
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'limit', in: 'query', schema: { type: 'integer', default: 20, maximum: 100 } },
            { name: 'cursor', in: 'query', schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Certifications' }, '404': { description: 'Not found' } },
        },
      },
      '/students/{slug}/progress': {
        get: {
          summary: 'Get student progress in a course',
          parameters: [
            { name: 'slug', in: 'path', required: true, schema: { type: 'string' } },
            { name: 'course_id', in: 'query', required: true, schema: { type: 'string' } },
          ],
          responses: { '200': { description: 'Progress' }, '400': { description: 'Missing course_id' }, '404': { description: 'Not found' } },
        },
      },
    },
  });

  app.get('/api/v1/openapi.json', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    res.json(museOpenApiSpec(baseUrl));
  });

  app.get('/api/v1/docs', (req, res) => {
    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const specUrl = `${baseUrl}/api/v1/openapi.json`;
    res.type('html').send(`<!doctype html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>DB Academy R.D API Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" /></head>
<body><div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>window.ui = SwaggerUIBundle({ url: ${JSON.stringify(specUrl)}, dom_id: '#swagger-ui', presets: [SwaggerUIBundle.presets.apis], layout: 'BaseLayout' });</script>
</body></html>`);
  });

  // Muse IA (Meta personal agent) read-only v1 API
  registerMuseApi(app);

  // -------------------------------------------------------------------------
  // Lemon Squeezy (https://app.lemonsqueezy.com) Payment Gateway Integration
  // -------------------------------------------------------------------------
  app.get('/api/v1/payments/lemonsqueezy/status', (_req, res) => {
    const cfg = getLemonSqueezyConfig();
    res.json({
      configured: cfg.configured,
      webhookConfigured: cfg.webhookConfigured,
      testMode: cfg.testMode,
      providerUrl: 'https://app.lemonsqueezy.com',
      storeCurrency: cfg.storeCurrency,
      missingKeys: cfg.missingKeys,
    });
  });

  app.post('/api/v1/payments/lemonsqueezy/checkout', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const { courseId, couponCode, giftCardCode, customerName } = req.body ?? {};
    const safeCourseId = typeof courseId === 'string' ? courseId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeCourseId)) {
      res.status(400).json({ error: 'Identificador de curso inválido.' });
      return;
    }

    try {
      const course = await readFirestoreDoc('courses', safeCourseId, req.headers.authorization);
      if (!course) {
        res.status(404).json({ error: 'Curso no encontrado en Firestore.' });
        return;
      }

      const courseTitle = String(course.title || 'Curso DB Academy R.D').slice(0, 140);
      const instructorId = String(course.instructorId || '');
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const rawCurr = String(course.currency || 'DOP');
      const currency = (
        rawCurr === 'EUR' || rawCurr === 'MXN' || rawCurr === 'USD' ? rawCurr : 'DOP'
      ) as 'DOP' | 'USD' | 'EUR' | 'MXN';

      let discountCents = 0;
      let discountSource: 'none' | 'coupon' | 'gift_card' = 'none';
      let appliedCouponCode: string | undefined;
      let appliedGiftCardCode: string | undefined;

      const normalizedGiftCard =
        typeof giftCardCode === 'string' && giftCardCode.trim()
          ? normalizeCode(giftCardCode)
          : '';
      const normalizedCoupon =
        typeof couponCode === 'string' && couponCode.trim()
          ? normalizeCode(couponCode)
          : '';

      if (normalizedGiftCard && originalAmountCents > 0) {
        if (!/^[A-Z0-9_-]{6,64}$/.test(normalizedGiftCard)) {
          res.status(400).json({ error: 'Formato de Gift Card inválido.' });
          return;
        }
        const card = await readFirestoreDoc('giftCards', normalizedGiftCard, req.headers.authorization);
        if (!card || card.active !== true || card.status !== 'active') {
          res.status(400).json({ error: 'La Gift Card no está activa o no existe.' });
          return;
        }
        if (card.courseId && String(card.courseId) !== safeCourseId) {
          res.status(400).json({ error: 'Esta Gift Card no aplica a este curso.' });
          return;
        }
        if (String(card.currency) !== currency) {
          res.status(400).json({ error: 'La moneda de la Gift Card no coincide con el curso.' });
          return;
        }
        const remaining = Math.max(0, Math.round(Number(card.remainingAmountCents ?? 0)));
        if (remaining <= 0) {
          res.status(400).json({ error: 'La Gift Card no tiene saldo disponible.' });
          return;
        }
        discountCents = Math.min(originalAmountCents, remaining);
        discountSource = 'gift_card';
        appliedGiftCardCode = normalizedGiftCard;
      } else if (normalizedCoupon && originalAmountCents > 0) {
        if (!/^[A-Z0-9_-]{3,64}$/.test(normalizedCoupon)) {
          res.status(400).json({ error: 'Formato de cupón inválido.' });
          return;
        }
        const couponDoc = await readFirestoreDoc('coupons', normalizedCoupon, req.headers.authorization);
        if (!couponDoc) {
          res.status(400).json({ error: 'Código de cupón no encontrado.' });
          return;
        }
        const coupon = couponDoc as unknown as Coupon;
        if (!isCouponActive(coupon)) {
          res.status(400).json({ error: 'El cupón no está activo, expiró o agotó sus usos.' });
          return;
        }
        if (coupon.appliesTo === 'courses' && !coupon.courseIds?.includes(safeCourseId)) {
          res.status(400).json({ error: 'Este cupón no aplica a este curso.' });
          return;
        }
        if (coupon.minPurchaseCents && originalAmountCents < coupon.minPurchaseCents) {
          res.status(400).json({ error: 'El monto del curso no alcanza el mínimo requerido por el cupón.' });
          return;
        }
        discountCents = calculateDiscount(coupon, originalAmountCents).discountCents;
        discountSource = 'coupon';
        appliedCouponCode = normalizedCoupon;
      }

      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      const paymentId = `pay_ls_${crypto.randomBytes(8).toString('hex')}`;

      if (finalAmountCents === 0) {
        res.json({
          freeBypass: true,
          paymentId,
          courseId: safeCourseId,
          amountCents: 0,
          originalAmountCents,
          discountCents,
          currency,
          couponCode: appliedCouponCode,
          giftCardCode: appliedGiftCardCode,
        });
        return;
      }

      const lsConfig = getLemonSqueezyConfig();
      const resolvedVariantId = lsConfig.variantMap[safeCourseId] || lsConfig.defaultVariantId;

      if (!lsConfig.apiKey || !lsConfig.storeId || !resolvedVariantId) {
        res.status(503).json({
          code: 'LEMONSQUEEZY_NOT_CONFIGURED',
          error:
            'Falta configurar las credenciales de Lemon Squeezy en Secrets del servidor (LEMONSQUEEZY_API_KEY, LEMONSQUEEZY_STORE_ID y LEMONSQUEEZY_DEFAULT_VARIANT_ID).',
          missingKeys: lsConfig.missingKeys,
        });
        return;
      }

      const appBaseUrl = resolveAppBaseUrl(req);
      const redirectUrl =
        `${appBaseUrl}/?ls_checkout=success` +
        `&course_id=${encodeURIComponent(safeCourseId)}` +
        `&payment_id=${encodeURIComponent(paymentId)}`;

      const chargedCents = convertCourseCentsToStoreCents(finalAmountCents, currency, lsConfig);

      const checkoutPayload = {
        data: {
          type: 'checkouts',
          attributes: {
            custom_price: chargedCents,
            product_options: {
              name: courseTitle,
              description: `Acceso completo en DB Academy R.D · ${currency} ${(finalAmountCents / 100).toFixed(2)}`,
              redirect_url: redirectUrl,
              receipt_button_text: 'Volver al curso en DB Academy R.D',
              receipt_link_url: redirectUrl,
            },
            checkout_options: {
              embed: false,
              media: true,
              logo: true,
            },
            checkout_data: {
              ...(auth.email ? { email: auth.email } : {}),
              ...(typeof customerName === 'string' && customerName.trim()
                ? { name: customerName.trim().slice(0, 100) }
                : {}),
              custom: {
                payment_id: paymentId,
                course_id: safeCourseId,
                user_id: auth.uid,
                coupon_code: appliedCouponCode || '',
                gift_card_code: appliedGiftCardCode || '',
              },
            },
            test_mode: lsConfig.testMode,
          },
          relationships: {
            store: {
              data: {
                type: 'stores',
                id: lsConfig.storeId,
              },
            },
            variant: {
              data: {
                type: 'variants',
                id: resolvedVariantId,
              },
            },
          },
        },
      };

      const lsResp = await fetch('https://api.lemonsqueezy.com/v1/checkouts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${lsConfig.apiKey}`,
          Accept: 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
        },
        body: JSON.stringify(checkoutPayload),
      });

      const lsBody = (await lsResp.json().catch(() => ({}))) as {
        data?: { id?: string; attributes?: { url?: string } };
        errors?: Array<{ detail?: string; title?: string }>;
      };

      const checkoutUrl = lsBody.data?.attributes?.url;
      const checkoutId = lsBody.data?.id;

      if (!lsResp.ok || !checkoutUrl || !checkoutId) {
        const detail =
          lsBody.errors?.map((e) => e.detail || e.title).filter(Boolean).join('; ') ||
          `HTTP ${lsResp.status}`;
        res.status(502).json({
          error: `Lemon Squeezy rechazó la creación del checkout: ${detail}`,
        });
        return;
      }

      pendingLemonCheckouts.set(paymentId, {
        paymentId,
        checkoutId,
        courseId: safeCourseId,
        courseTitle,
        userId: auth.uid,
        userEmail: auth.email,
        instructorId,
        amountCents: finalAmountCents,
        originalAmountCents,
        discountCents,
        discountSource,
        couponCode: appliedCouponCode,
        giftCardCode: appliedGiftCardCode,
        currency,
        chargedCents,
        variantId: resolvedVariantId,
        testMode: lsConfig.testMode,
        createdAtMs: Date.now(),
      });

      res.json({
        freeBypass: false,
        checkoutUrl,
        checkoutId,
        paymentId,
        courseId: safeCourseId,
        amountCents: finalAmountCents,
        originalAmountCents,
        discountCents,
        currency,
        couponCode: appliedCouponCode,
        giftCardCode: appliedGiftCardCode,
        testMode: lsConfig.testMode,
      });
    } catch (err) {
      console.error('Lemon Squeezy checkout error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error creando el checkout en Lemon Squeezy.',
      });
    }
  });

  app.post('/api/v1/payments/lemonsqueezy/webhook', (req, res) => {
    const lsConfig = getLemonSqueezyConfig();
    if (!lsConfig.webhookSecret) {
      res.status(503).json({ error: 'LEMONSQUEEZY_WEBHOOK_SECRET not configured' });
      return;
    }

    const signatureHeader = req.headers['x-signature'];
    const signatureHex = typeof signatureHeader === 'string' ? signatureHeader.trim() : '';
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;

    if (!signatureHex || !rawBody || rawBody.length === 0) {
      res.status(401).json({ error: 'Missing webhook signature or payload' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', lsConfig.webhookSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signatureHex, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid Lemon Squeezy webhook signature' });
      return;
    }

    const payload = (req.body ?? {}) as {
      meta?: {
        event_name?: string;
        custom_data?: {
          payment_id?: string;
          course_id?: string;
          user_id?: string;
        };
      };
      data?: {
        id?: string;
        attributes?: {
          order_number?: number;
          identifier?: string;
          status?: string;
          total?: number;
          currency?: string;
          urls?: { receipt?: string };
        };
      };
    };

    const eventName = payload.meta?.event_name || '';
    const customData = payload.meta?.custom_data || {};
    const paymentId = typeof customData.payment_id === 'string' ? customData.payment_id : '';
    const courseId = typeof customData.course_id === 'string' ? customData.course_id : '';
    const userId = typeof customData.user_id === 'string' ? customData.user_id : '';
    const orderId = String(payload.data?.id || '');
    const attrs = payload.data?.attributes || {};

    if (paymentId && (eventName === 'order_created' || eventName === 'order_refunded')) {
      const orderStatus: 'paid' | 'refunded' =
        eventName === 'order_refunded' || attrs.status === 'refunded' ? 'refunded' : 'paid';

      if (orderStatus === 'paid' && attrs.status && attrs.status !== 'paid') {
        res.json({ received: true, ignoredStatus: attrs.status });
        return;
      }

      const verifiedRecord: VerifiedLemonOrder = {
        paymentId,
        orderId,
        orderNumber: String(attrs.order_number || orderId),
        identifier: String(attrs.identifier || orderId),
        courseId,
        userId,
        status: orderStatus,
        receiptUrl: attrs.urls?.receipt,
        totalCents: Number(attrs.total ?? 0),
        currency: String(attrs.currency || 'USD'),
        verifiedAt: new Date().toISOString(),
      };
      verifiedLemonOrders.set(paymentId, verifiedRecord);

      if (orderStatus === 'paid' && userId) {
        const pending = pendingLemonCheckouts.get(paymentId);
        const eventPayload = {
          paymentId,
          courseId: courseId || pending?.courseId || '',
          courseTitle: pending?.courseTitle || '',
          studentId: userId,
          instructorId: pending?.instructorId || '',
          amountCents: pending?.amountCents ?? verifiedRecord.totalCents,
          currency: pending?.currency || verifiedRecord.currency,
          gateway: 'lemonsqueezy',
          status: 'succeeded',
          transactionRef: `LS-${verifiedRecord.orderNumber}`,
          authorizedAt: verifiedRecord.verifiedAt,
        };
        broadcastEvent({ type: 'PAYMENT_COMPLETED', scope: 'user', ...eventPayload }, userId);
        if (pending?.instructorId) {
          broadcastEvent({ type: 'INSTRUCTOR_SALE', scope: 'user', ...eventPayload }, pending.instructorId);
          void dispatchWebhooks(pending.instructorId, 'payment.succeeded', eventPayload);
        }
      }
    }

    res.json({ received: true });
  });

  app.get('/api/v1/payments/lemonsqueezy/verify', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const paymentId = typeof req.query.paymentId === 'string' ? req.query.paymentId.trim() : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    const orderIdQuery = typeof req.query.orderId === 'string' ? req.query.orderId.trim() : '';

    if (!paymentId || !/^[a-zA-Z0-9_-]{4,128}$/.test(paymentId)) {
      res.status(400).json({ error: 'paymentId inválido.' });
      return;
    }

    const pending = pendingLemonCheckouts.get(paymentId);
    if (pending && pending.userId !== auth.uid) {
      res.status(403).json({ error: 'Esta sesión de pago pertenece a otro usuario.' });
      return;
    }
    if (pending && courseId && pending.courseId !== courseId) {
      res.status(400).json({ error: 'El curso no coincide con la sesión de pago.' });
      return;
    }

    // 1) Check webhook-confirmed order first
    let verified = verifiedLemonOrders.get(paymentId);
    if (verified && verified.userId && verified.userId !== auth.uid) {
      res.status(403).json({ error: 'La orden verificada pertenece a otro usuario.' });
      return;
    }

    // 2) Fallback: Query Lemon Squeezy Orders API directly using server API key
    const lsConfig = getLemonSqueezyConfig();
    if (!verified && lsConfig.apiKey && lsConfig.storeId && (pending || orderIdQuery)) {
      try {
        if (orderIdQuery && /^[0-9]+$/.test(orderIdQuery)) {
          const orderResp = await fetch(`https://api.lemonsqueezy.com/v1/orders/${orderIdQuery}`, {
            headers: {
              Authorization: `Bearer ${lsConfig.apiKey}`,
              Accept: 'application/vnd.api+json',
            },
          });
          if (orderResp.ok) {
            const orderJson = (await orderResp.json()) as {
              data?: {
                id?: string;
                attributes?: {
                  status?: string;
                  order_number?: number;
                  identifier?: string;
                  user_email?: string;
                  total?: number;
                  currency?: string;
                  urls?: { receipt?: string };
                };
              };
            };
            const attrs = orderJson.data?.attributes;
            const emailMatches =
              !auth.email ||
              !attrs?.user_email ||
              attrs.user_email.trim().toLowerCase() === auth.email.toLowerCase();
            if (orderJson.data?.id && attrs?.status === 'paid' && emailMatches) {
              verified = {
                paymentId,
                orderId: String(orderJson.data.id),
                orderNumber: String(attrs.order_number || orderJson.data.id),
                identifier: String(attrs.identifier || orderJson.data.id),
                courseId: pending?.courseId || courseId,
                userId: auth.uid,
                status: 'paid',
                receiptUrl: attrs.urls?.receipt,
                totalCents: Number(attrs.total ?? 0),
                currency: String(attrs.currency || 'USD'),
                verifiedAt: new Date().toISOString(),
              };
              verifiedLemonOrders.set(paymentId, verified);
            }
          }
        } else if (pending && auth.email) {
          const ordersUrl = new URL('https://api.lemonsqueezy.com/v1/orders');
          ordersUrl.searchParams.set('filter[store_id]', lsConfig.storeId);
          ordersUrl.searchParams.set('filter[user_email]', auth.email);
          ordersUrl.searchParams.set('sort', '-createdAt');
          ordersUrl.searchParams.set('page[size]', '10');

          const ordersResp = await fetch(ordersUrl.toString(), {
            headers: {
              Authorization: `Bearer ${lsConfig.apiKey}`,
              Accept: 'application/vnd.api+json',
            },
          });
          if (ordersResp.ok) {
            const ordersJson = (await ordersResp.json()) as {
              data?: Array<{
                id?: string;
                attributes?: {
                  status?: string;
                  order_number?: number;
                  identifier?: string;
                  created_at?: string;
                  total?: number;
                  currency?: string;
                  urls?: { receipt?: string };
                  first_order_item?: { variant_id?: number | string };
                };
              }>;
            };
            const matched = (ordersJson.data ?? []).find((ord) => {
              const a = ord.attributes;
              if (!a || a.status !== 'paid') return false;
              const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
              const afterCheckout = createdMs >= pending.createdAtMs - 60_000;
              const variantOk =
                !a.first_order_item?.variant_id ||
                String(a.first_order_item.variant_id) === String(pending.variantId);
              return afterCheckout && variantOk;
            });
            if (matched?.id && matched.attributes) {
              verified = {
                paymentId,
                orderId: String(matched.id),
                orderNumber: String(matched.attributes.order_number || matched.id),
                identifier: String(matched.attributes.identifier || matched.id),
                courseId: pending.courseId,
                userId: auth.uid,
                status: 'paid',
                receiptUrl: matched.attributes.urls?.receipt,
                totalCents: Number(matched.attributes.total ?? 0),
                currency: String(matched.attributes.currency || 'USD'),
                verifiedAt: new Date().toISOString(),
              };
              verifiedLemonOrders.set(paymentId, verified);
            }
          }
        }
      } catch (err) {
        console.error('Lemon Squeezy verify lookup error:', err);
      }
    }

    if (!verified || verified.status !== 'paid') {
      res.json({
        verified: false,
        status: verified?.status === 'refunded' ? 'refunded' : 'pending',
        paymentId,
        courseId: pending?.courseId || courseId,
        message:
          verified?.status === 'refunded'
            ? 'Esta orden fue reembolsada en Lemon Squeezy.'
            : 'El pago aún aparece pendiente de confirmación en Lemon Squeezy.',
      });
      return;
    }

    res.json({
      verified: true,
      status: 'paid',
      paymentId,
      courseId: pending?.courseId || verified.courseId || courseId,
      courseTitle: pending?.courseTitle,
      instructorId: pending?.instructorId,
      transactionRef: `LS-${verified.orderNumber}`,
      amountCents: pending?.amountCents,
      originalAmountCents: pending?.originalAmountCents,
      discountCents: pending?.discountCents,
      discountSource: pending?.discountSource ?? 'none',
      couponCode: pending?.couponCode,
      giftCardCode: pending?.giftCardCode,
      currency: pending?.currency,
      receiptUrl: verified.receiptUrl,
    });
  });

  // -------------------------------------------------------------------------
  // Stripe (Payments + Invoicing + Tax) in DOP
  // -------------------------------------------------------------------------
  const getStripeClient = () => {
    const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
    if (!secretKey) {
      return { stripe: null, testMode: false, webhookConfigured: Boolean(webhookSecret) };
    }
    return {
      stripe: new Stripe(secretKey),
      testMode: secretKey.startsWith('sk_test_'),
      webhookConfigured: Boolean(webhookSecret),
      webhookSecret,
    };
  };

  app.get('/api/v1/payments/stripe/status', (_req, res) => {
    const { stripe, testMode, webhookConfigured } = getStripeClient();
    res.json({
      configured: Boolean(stripe),
      webhookConfigured,
      testMode,
      currency: 'DOP',
    });
  });

  app.post('/api/v1/payments/stripe/checkout', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const { stripe, testMode } = getStripeClient();
    if (!stripe) {
      res.status(503).json({
        error: 'Stripe no está configurado en el servidor (falta STRIPE_SECRET_KEY).',
      });
      return;
    }

    const { courseId, couponCode, giftCardCode } = req.body ?? {};
    const safeCourseId = typeof courseId === 'string' ? courseId.trim() : '';
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeCourseId)) {
      res.status(400).json({ error: 'Identificador de curso inválido.' });
      return;
    }

    try {
      const course = await readFirestoreDoc('courses', safeCourseId, req.headers.authorization);
      if (!course) {
        res.status(404).json({ error: 'Curso no encontrado.' });
        return;
      }

      const courseTitle = String(course.title || 'Curso DB Academy R.D').slice(0, 140);
      const courseSubtitle = String(course.subtitle || 'Formación técnico profesional en DB Academy R.D').slice(0, 240);
      const instructorId = String(course.instructorId || '');
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));

      let discountCents = 0;
      let discountSource: 'none' | 'coupon' | 'gift_card' = 'none';
      let appliedCouponCode: string | undefined;
      let appliedGiftCardCode: string | undefined;

      const normalizedGiftCard =
        typeof giftCardCode === 'string' && giftCardCode.trim()
          ? normalizeCode(giftCardCode)
          : '';
      const normalizedCoupon =
        typeof couponCode === 'string' && couponCode.trim()
          ? normalizeCode(couponCode)
          : '';

      if (normalizedGiftCard) {
        const cardSnap = await serverDb.collection('gift_cards').doc(normalizedGiftCard).get();
        const card = cardSnap.exists() ? (cardSnap.data() as Record<string, unknown>) : null;
        if (!card) {
          res.status(400).json({ error: 'Tarjeta de regalo no encontrada.' });
          return;
        }
        if (card.active !== true) {
          res.status(400).json({ error: 'Esta tarjeta de regalo está desactivada.' });
          return;
        }
        if (card.expiresAt && new Date(String(card.expiresAt)).getTime() < Date.now()) {
          res.status(400).json({ error: 'Esta tarjeta de regalo ha expirado.' });
          return;
        }
        const remaining = Number(card.remainingUses ?? 0);
        if (remaining <= 0) {
          res.status(400).json({ error: 'Esta tarjeta de regalo ya agotó sus usos.' });
          return;
        }
        if (card.courseId && String(card.courseId) !== safeCourseId) {
          res.status(400).json({ error: 'Esta tarjeta aplica para otro curso específico.' });
          return;
        }
        const valueCents = Math.max(0, Math.round(Number(card.valueCents ?? originalAmountCents)));
        discountCents = Math.min(originalAmountCents, valueCents);
        discountSource = 'gift_card';
        appliedGiftCardCode = normalizedGiftCard;
      } else if (normalizedCoupon) {
        const couponDoc = await readFirestoreDoc('coupons', normalizedCoupon, req.headers.authorization);
        if (!couponDoc) {
          res.status(400).json({ error: 'Cupón no válido.' });
          return;
        }
        const c = couponDoc as unknown as Coupon;
        if (!isCouponActive(c)) {
          res.status(400).json({ error: 'El cupón no está activo, expiró o agotó sus usos.' });
          return;
        }
        if (c.appliesTo === 'courses' && !c.courseIds?.includes(safeCourseId)) {
          res.status(400).json({ error: 'Este cupón no aplica para el curso seleccionado.' });
          return;
        }
        if (c.minPurchaseCents != null && originalAmountCents < c.minPurchaseCents) {
          res.status(400).json({ error: 'El curso no alcanza el monto mínimo del cupón.' });
          return;
        }
        discountCents = calculateDiscount(c, originalAmountCents).discountCents;
        discountSource = 'coupon';
        appliedCouponCode = normalizedCoupon;
      }

      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      const paymentId = `pay_${crypto.randomBytes(8).toString('hex')}`;

      if (finalAmountCents === 0) {
        res.json({
          freeBypass: true,
          paymentId,
          courseId: safeCourseId,
          amountCents: 0,
          originalAmountCents,
          discountCents,
          discountSource,
          currency: 'DOP',
          testMode,
        });
        return;
      }

      const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined) || req.protocol || 'http';
      const hostHeader = (req.headers['x-forwarded-host'] as string | undefined) || req.get('host') || 'localhost:3000';
      const appBaseUrl = (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL'))
        ? process.env.APP_URL.replace(/\/+$/, '')
        : `${protoHeader.split(',')[0].trim()}://${hostHeader.split(',')[0].trim()}`;

      const successUrl =
        `${appBaseUrl}/?stripe_checkout=success` +
        `&session_id={CHECKOUT_SESSION_ID}` +
        `&course_id=${encodeURIComponent(safeCourseId)}` +
        `&payment_id=${encodeURIComponent(paymentId)}`;
      const cancelUrl = `${appBaseUrl}/?stripe_checkout=cancelled&course_id=${encodeURIComponent(safeCourseId)}`;

      const baseSessionParams: Stripe.Checkout.SessionCreateParams = {
        mode: 'payment',
        customer_email: auth.email || undefined,
        line_items: [
          {
            price_data: {
              currency: 'dop',
              unit_amount: finalAmountCents,
              product_data: {
                name: courseTitle,
                description: courseSubtitle,
              },
            },
            quantity: 1,
          },
        ],
        invoice_creation: {
          enabled: true,
        },
        tax_id_collection: {
          enabled: true,
        },
        automatic_tax: {
          enabled: true,
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          paymentId,
          courseId: safeCourseId,
          courseTitle,
          studentId: auth.uid,
          instructorId,
          couponCode: appliedCouponCode || '',
          giftCardCode: appliedGiftCardCode || '',
          discountSource,
          originalAmountCents: String(originalAmountCents),
          discountCents: String(discountCents),
        },
      };

      let session: Stripe.Checkout.Session;
      let automaticTaxApplied = true;
      try {
        session = await stripe.checkout.sessions.create(baseSessionParams);
      } catch (taxErr) {
        const msg = taxErr instanceof Error ? taxErr.message : '';
        if (/automatic[_\s]tax|head office address|origin address|tax settings|settings\/tax/i.test(msg)) {
          console.warn('[stripe] Stripe Tax aún no configurado en Dashboard; reintentando sin automatic_tax:', msg);
          automaticTaxApplied = false;
          const { automatic_tax: _omitTax, ...fallbackParams } = baseSessionParams;
          session = await stripe.checkout.sessions.create(fallbackParams);
        } else {
          throw taxErr;
        }
      }

      res.json({
        freeBypass: false,
        checkoutUrl: session.url,
        sessionId: session.id,
        paymentId,
        courseId: safeCourseId,
        amountCents: finalAmountCents,
        originalAmountCents,
        discountCents,
        discountSource,
        currency: 'DOP',
        testMode,
        automaticTaxApplied,
      });
    } catch (err) {
      console.error('[stripe] Error creando Checkout Session:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'No se pudo iniciar Stripe Checkout.',
      });
    }
  });

  app.get('/api/v1/payments/stripe/verify', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const { stripe } = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: 'Stripe no está configurado en el servidor.' });
      return;
    }

    const sessionId = typeof req.query.sessionId === 'string' ? req.query.sessionId.trim() : '';
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : '';
    if (!sessionId) {
      res.status(400).json({ error: 'Se requiere sessionId de Stripe.' });
      return;
    }

    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ['payment_intent', 'invoice'],
      });
      const meta = session.metadata || {};
      if (meta.studentId && meta.studentId !== auth.uid) {
        res.status(403).json({ error: 'Esta sesión de pago pertenece a otro usuario.' });
        return;
      }

      if (session.payment_status !== 'paid') {
        res.json({
          verified: false,
          status: 'pending',
          message: 'El pago en Stripe aún está en proceso o no se ha completado.',
        });
        return;
      }

      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id || session.id;
      const invoiceObj =
        session.invoice && typeof session.invoice === 'object' ? session.invoice : null;

      res.json({
        verified: true,
        status: 'paid',
        paymentId: meta.paymentId || `pay_${session.id.slice(-12)}`,
        courseId: meta.courseId || courseId,
        courseTitle: meta.courseTitle,
        instructorId: meta.instructorId,
        transactionRef: paymentIntentId,
        invoiceUrl: invoiceObj?.hosted_invoice_url || undefined,
        invoicePdf: invoiceObj?.invoice_pdf || undefined,
        amountCents: session.amount_total ?? 0,
        originalAmountCents: meta.originalAmountCents ? Number(meta.originalAmountCents) : undefined,
        discountCents: meta.discountCents ? Number(meta.discountCents) : undefined,
        discountSource: meta.discountSource || 'none',
        couponCode: meta.couponCode || undefined,
        giftCardCode: meta.giftCardCode || undefined,
        currency: (session.currency || 'dop').toUpperCase(),
      });
    } catch (err) {
      console.error('[stripe] Error verificando sesión:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'No se pudo verificar la sesión en Stripe.',
      });
    }
  });

  app.post('/api/v1/payments/stripe/webhook', (req, res) => {
    const { stripe, webhookSecret } = getStripeClient();
    if (!stripe || !webhookSecret) {
      res.status(503).json({ error: 'STRIPE_WEBHOOK_SECRET no configurado.' });
      return;
    }

    const sig = req.headers['stripe-signature'];
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (!sig || !rawBody) {
      res.status(400).json({ error: 'Falta firma stripe-signature o rawBody.' });
      return;
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : 'Firma de webhook Stripe inválida.',
      });
      return;
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object as Stripe.Checkout.Session;
      const meta = session.metadata || {};
      const studentId = meta.studentId || '';
      const instructorId = meta.instructorId || '';
      const receipt = {
        paymentId: meta.paymentId || `pay_${session.id.slice(-12)}`,
        courseId: meta.courseId || '',
        courseTitle: meta.courseTitle || '',
        studentId,
        instructorId,
        amountCents: session.amount_total ?? 0,
        currency: (session.currency || 'dop').toUpperCase(),
        gateway: 'stripe',
        status: session.payment_status === 'paid' ? 'succeeded' : 'pending',
        transactionRef:
          typeof session.payment_intent === 'string'
            ? session.payment_intent
            : session.id,
        authorizedAt: new Date().toISOString(),
      };
      if (studentId) {
        broadcastEvent({ type: 'PAYMENT_COMPLETED', scope: 'user', ...receipt }, studentId);
      }
      if (instructorId) {
        broadcastEvent({ type: 'INSTRUCTOR_SALE', scope: 'user', ...receipt }, instructorId);
        void dispatchWebhooks(instructorId, 'payment.succeeded', receipt);
      }
    }

    res.json({ received: true, eventType: event.type });
  });

  // -------------------------------------------------------------------------
  // PayPal server-side verification
  // -------------------------------------------------------------------------
  const getPayPalConfig = () => {
    const clientId = String(process.env.PAYPAL_CLIENT_ID || process.env.VITE_PAYPAL_CLIENT_ID || '').trim();
    const clientSecret = String(process.env.PAYPAL_CLIENT_SECRET || '').trim();
    const env = String(process.env.PAYPAL_ENV || 'live').trim().toLowerCase();
    const baseUrl = env === 'sandbox' ? 'https://api-m.sandbox.paypal.com' : 'https://api-m.paypal.com';
    return { clientId, clientSecret, env, baseUrl, configured: Boolean(clientId && clientSecret) };
  };

  const getPayPalAccessToken = async (): Promise<string> => {
    const cfg = getPayPalConfig();
    if (!cfg.configured) throw new Error('PayPal no está configurado en el servidor.');
    const auth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
    const resp = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json?.access_token) {
      throw new Error('No se pudo autenticar con PayPal.');
    }
    return String(json.access_token);
  };

  const getExpectedPayPalAmount = (amountCents: number, currency: string): { value: string; currency: string } => {
    if (currency === 'DOP') {
      const rate = Number(process.env.DOP_TO_USD_RATE || process.env.VITE_DOP_TO_USD_RATE || 60);
      const usd = amountCents / 100 / (rate > 0 ? rate : 60);
      return { value: usd.toFixed(2), currency: 'USD' };
    }
    return { value: (amountCents / 100).toFixed(2), currency };
  };

  const verifyPayPalOrder = async (params: {
    orderId: string;
    expectedAmountCents: number;
    expectedCurrency: string;
  }): Promise<{ verified: true; orderId: string; captureId: string; status: string }> => {
    const { orderId, expectedAmountCents, expectedCurrency } = params;
    const cfg = getPayPalConfig();
    if (!cfg.configured) throw new Error('PayPal no está configurado en el servidor.');
    const accessToken = await getPayPalAccessToken();
    const resp = await fetch(`${cfg.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    });
    const order = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(order?.message || 'No se pudo verificar la orden de PayPal.');
    }

    const status = String(order?.status || '');
    if (status !== 'COMPLETED') {
      throw new Error(`La orden de PayPal no está completada (estado: ${status || 'desconocido'}).`);
    }

    const purchaseUnit = Array.isArray(order?.purchase_units) ? order.purchase_units[0] : null;
    const capture = Array.isArray(purchaseUnit?.payments?.captures) ? purchaseUnit.payments.captures[0] : null;
    const captureStatus = String(capture?.status || '');
    if (captureStatus !== 'COMPLETED') {
      throw new Error(`La captura de PayPal no está completada (estado: ${captureStatus || 'desconocido'}).`);
    }

    const amount = capture?.amount || purchaseUnit?.amount || {};
    const paidValue = String(amount?.value || '');
    const paidCurrency = String(amount?.currency_code || '').toUpperCase();
    const expected = getExpectedPayPalAmount(expectedAmountCents, expectedCurrency);
    const paidNumber = Number(paidValue);
    const expectedNumber = Number(expected.value);
    if (!Number.isFinite(paidNumber) || Math.abs(paidNumber - expectedNumber) > 0.01) {
      throw new Error(`El monto pagado en PayPal no coincide con el esperado (${expected.currency} ${expected.value}).`);
    }
    if (paidCurrency !== expected.currency.toUpperCase()) {
      throw new Error(`La moneda pagada en PayPal no coincide (${paidCurrency || 'desconocida'}).`);
    }

    return {
      verified: true,
      orderId: String(order?.id || orderId),
      captureId: String(capture?.id || ''),
      status,
    };
  };

  const DEFAULT_REFERRAL_SETTINGS: ReferralSettings = {
    id: 'referrals',
    welcomeDiscountPercent: 10,
    referrerRewardPercent: 10,
    referrerRewardMinCents: 0,
    retentionDays: 30,
    maxRewardsPerReferrerPerMonth: 10,
    active: false,
    updatedAt: new Date().toISOString(),
  };

  async function readSettingsJson<T>(key: string): Promise<T | null> {
    if (isSupabaseAdminConfigured()) {
      const { data, error } = await getSupabaseServiceClient()
        .from('settings')
        .select('value')
        .eq('key', key)
        .maybeSingle();
      if (!error && data && data.value != null) return data.value as T;
      return null;
    }
    const snap = await serverDb.collection('settings').doc(key).get();
    return snap.exists() ? (snap.data() as T) : null;
  }

  async function writeSettingsJson(key: string, value: Record<string, unknown>): Promise<void> {
    if (isSupabaseAdminConfigured()) {
      const { error } = await getSupabaseServiceClient()
        .from('settings')
        .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      return;
    }
    await serverDb.collection('settings').doc(key).set(value);
  }

  async function getReferralSettingsServer(db: typeof serverDb): Promise<ReferralSettings> {
    try {
      const docSnap = await db.collection('referral_settings').doc('referrals').get();
      if (docSnap.exists()) {
        return { ...DEFAULT_REFERRAL_SETTINGS, ...(docSnap.data() as Partial<ReferralSettings>), id: 'referrals' };
      }
      const listSnap = await db.collection('referral_settings').limit(1).get();
      if (!listSnap.empty) {
        const first = listSnap.docs[0];
        return { ...DEFAULT_REFERRAL_SETTINGS, ...(first.data() as Partial<ReferralSettings>), id: first.id };
      }
    } catch {
      // fallback below
    }
    return DEFAULT_REFERRAL_SETTINGS;
  }

  interface UserReferralMeta {
    referralCode?: string;
    referredBy?: string;
    referredCourseId?: string;
    referredAt?: string;
  }

  async function getUserReferralMeta(db: typeof serverDb, uid: string): Promise<UserReferralMeta> {
    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.exists() ? (userSnap.data() as UserReferralMeta) : {};
    const fallback = await readSettingsJson<UserReferralMeta>(`referral_meta:${uid}`).catch(() => null);
    return {
      referralCode: userData.referralCode || fallback?.referralCode,
      referredBy: userData.referredBy || fallback?.referredBy,
      referredCourseId: userData.referredCourseId || fallback?.referredCourseId,
      referredAt: userData.referredAt || fallback?.referredAt,
    };
  }

  function generateReferralCodeCandidate(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'DBA-';
    for (let i = 0; i < 6; i++) {
      out += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    return out;
  }

  async function resolveReferrerByCode(db: typeof serverDb, rawCode: string): Promise<string | null> {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,32}$/.test(code)) return null;
    const mapped = await readSettingsJson<{ uid?: string }>(`referral_code:${code}`).catch(() => null);
    if (mapped?.uid) return String(mapped.uid);
    try {
      const snap = await db.collection('users').where('referralCode', '==', code).limit(1).get();
      if (!snap.empty) return snap.docs[0].id;
    } catch {
      // column may not exist yet in Postgres before migration 0009
    }
    return null;
  }

  async function ensureUserReferralCode(db: typeof serverDb, uid: string): Promise<string> {
    const existing = await getUserReferralMeta(db, uid);
    if (existing.referralCode) {
      await writeSettingsJson(`referral_code:${existing.referralCode}`, { uid }).catch(() => undefined);
      return existing.referralCode;
    }
    let code = '';
    for (let i = 0; i < 8; i++) {
      const candidate = generateReferralCodeCandidate();
      const taken = await resolveReferrerByCode(db, candidate);
      if (!taken) {
        code = candidate;
        break;
      }
    }
    if (!code) code = `DBA-${uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase()}`;
    const nextMeta: UserReferralMeta = { ...existing, referralCode: code };
    await writeSettingsJson(`referral_meta:${uid}`, nextMeta as Record<string, unknown>);
    await writeSettingsJson(`referral_code:${code}`, { uid });
    await db.collection('users').doc(uid).update({ referralCode: code }).catch(() => undefined);
    return code;
  }

  async function setUserReferredBy(
    db: typeof serverDb,
    uid: string,
    referrerUid: string,
    courseId?: string
  ): Promise<void> {
    const existing = await getUserReferralMeta(db, uid);
    const nextMeta: UserReferralMeta = {
      ...existing,
      referredBy: referrerUid,
      ...(courseId ? { referredCourseId: courseId } : {}),
      referredAt: new Date().toISOString(),
    };
    await writeSettingsJson(`referral_meta:${uid}`, nextMeta as Record<string, unknown>);
    await db.collection('users').doc(uid).update({ referredBy: referrerUid }).catch(() => undefined);
  }

  async function hasUserPaidBefore(db: typeof serverDb, uid: string): Promise<boolean> {
    const snap = await db.collection('payments')
      .where('studentId', '==', uid)
      .where('status', '==', 'succeeded')
      .get();
    return snap.docs.some((d: any) => Number(d.data()?.amountCents ?? 0) > 0);
  }

  app.post('/api/v1/payments/paypal/verify', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { orderId, courseId, couponCode, referralWelcome } = req.body ?? {};
    if (!orderId || !courseId) {
      res.status(400).json({ error: 'Missing orderId or courseId' });
      return;
    }
    try {
      const db = serverDb;
      const courseSnap = await db.collection('courses').doc(String(courseId)).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: 'Curso no encontrado' });
        return;
      }
      const course = courseSnap.data() as { priceCents?: number; currency?: string };
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = (course.currency === 'EUR' || course.currency === 'MXN' || course.currency === 'USD' ? course.currency : 'DOP') as 'DOP' | 'USD' | 'EUR' | 'MXN';

      // Recompute discount server-side (same rules as checkout)
      let discountCents = 0;
      let discountSource: 'none' | 'coupon' | 'referral_welcome' = 'none';
      let appliedCouponCode: string | undefined;
      let welcomeDiscountCents = 0;
      if (referralWelcome === true && originalAmountCents > 0) {
        const settings = await getReferralSettingsServer(db);
        if (settings.active) {
          const meta = await getUserReferralMeta(db, auth.uid);
          if (meta.referredBy && meta.referredBy !== auth.uid) {
            const paidBefore = await hasUserPaidBefore(db, auth.uid);
            if (!paidBefore) {
              const pct = Math.min(100, Math.max(0, Number(settings.welcomeDiscountPercent ?? 10)));
              welcomeDiscountCents = Math.min(originalAmountCents, Math.round((originalAmountCents * pct) / 100));
            }
          }
        }
      }
      let couponDiscountCents = 0;
      const normalizedCoupon = typeof couponCode === 'string' && couponCode.trim() ? normalizeCode(couponCode) : '';
      if (normalizedCoupon && originalAmountCents > 0) {
        const couponSnap = await db.collection('coupons').doc(normalizedCoupon).get();
        if (couponSnap.exists()) {
          const couponToApply = couponSnap.data() as Coupon;
          if (isCouponActive(couponToApply) && (couponToApply.appliesTo !== 'courses' || couponToApply.courseIds?.includes(String(courseId)))) {
            couponDiscountCents = calculateDiscount(couponToApply, originalAmountCents).discountCents;
          }
        }
      }
      if (couponDiscountCents >= welcomeDiscountCents && couponDiscountCents > 0) {
        discountCents = couponDiscountCents; discountSource = 'coupon'; appliedCouponCode = normalizedCoupon;
      } else if (welcomeDiscountCents > 0) {
        discountCents = welcomeDiscountCents; discountSource = 'referral_welcome';
      }
      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      if (finalAmountCents <= 0) {
        res.json({ verified: true, free: true, orderId: String(orderId), captureId: '' });
        return;
      }

      const verified = await verifyPayPalOrder({
        orderId: String(orderId),
        expectedAmountCents: finalAmountCents,
        expectedCurrency: currency,
      });
      res.json({ ...verified, finalAmountCents, currency, discountCents, discountSource, couponCode: appliedCouponCode });
    } catch (err) {
      console.error('PayPal verify error:', err);
      const message = err instanceof Error ? err.message : 'Error verificando el pago con PayPal.';
      res.status(400).json({ error: message });
    }
  });

  const generateGiftCardCodeServer = (): string => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let p1 = '', p2 = '';
    for (let i = 0; i < 4; i++) {
      p1 += alphabet[Math.floor(Math.random() * alphabet.length)];
      p2 += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `DBA-${p1}-${p2}`;
  };

  app.post('/api/v1/gift-cards/purchase', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { orderId, amountCents, currency } = req.body ?? {};
    const amount = Math.round(Number(amountCents));
    const allowedCurrencies = ['DOP', 'USD', 'EUR', 'MXN'];
    const cur = String(currency || 'DOP').toUpperCase();
    if (!orderId || !Number.isFinite(amount) || amount < 100 || amount > 500000) {
      res.status(400).json({ error: 'Datos de compra inválidos.' });
      return;
    }
    if (!allowedCurrencies.includes(cur)) {
      res.status(400).json({ error: 'Moneda no soportada.' });
      return;
    }
    try {
      const verified = await verifyPayPalOrder({
        orderId: String(orderId),
        expectedAmountCents: amount,
        expectedCurrency: cur,
      });

      const db = serverDb;
      // create unique gift card code
      let code = generateGiftCardCodeServer();
      for (let i = 0; i < 8; i++) {
        const exists = await db.collection('giftCards').doc(code).get();
        if (!exists.exists) break;
        code = generateGiftCardCodeServer();
      }

      const now = new Date().toISOString();
      const card = {
        id: code,
        code,
        initialAmountCents: amount,
        remainingAmountCents: amount,
        currency: cur,
        singleUse: false,
        status: 'active',
        active: true,
        redemptionCount: 0,
        note: `Comprada en tienda por ${auth.email || auth.uid}`,
        createdBy: auth.uid,
        purchasedBy: auth.uid,
        purchasedByEmail: auth.email || '',
        purchaseOrderId: String(verified.orderId),
        purchaseCaptureId: String(verified.captureId),
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('giftCards').doc(code).set(card);

      res.json({ ok: true, card });
    } catch (err) {
      console.error('Gift card purchase error:', err);
      const message = err instanceof Error ? err.message : 'Error procesando la compra de la Gift Card.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/public/gift-cards/purchase', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(`giftcard_purchase:${clientIp}`, 10, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Demasiados intentos. Intenta más tarde.' });
      return;
    }

    const { orderId, courseId, buyerEmail, buyerName } = (req.body ?? {}) as Record<string, unknown>;
    const cleanOrderId = String(orderId || '').trim();
    const cleanCourseId = String(courseId || '').trim().slice(0, 128);
    const cleanBuyerEmail = String(buyerEmail || '').trim().toLowerCase().slice(0, 200);
    const cleanBuyerName = String(buyerName || '').trim().slice(0, 100) || cleanBuyerEmail.split('@')[0] || 'Cliente';

    if (!cleanOrderId || !cleanCourseId) {
      res.status(400).json({ error: 'orderId y courseId son obligatorios.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanBuyerEmail)) {
      res.status(400).json({ error: 'Debes indicar un correo válido para recibir la Gift Card.' });
      return;
    }

    try {
      const db = serverDb;
      const courseSnap = await db.collection('courses').doc(cleanCourseId).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: 'Curso no encontrado.' });
        return;
      }
      const course = courseSnap.data() as { title?: string; priceCents?: number; currency?: string; published?: boolean };
      if (course.published === false) {
        res.status(400).json({ error: 'Este curso no está disponible.' });
        return;
      }
      const amountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = (course.currency === 'EUR' || course.currency === 'MXN' || course.currency === 'USD' ? course.currency : 'DOP') as 'DOP' | 'USD' | 'EUR' | 'MXN';
      if (amountCents < 100) {
        res.status(400).json({ error: 'Este curso no admite compra de Gift Card.' });
        return;
      }

      const existingByOrder = await db.collection('giftCards').where('purchaseOrderId', '==', cleanOrderId).limit(1).get();
      if (!existingByOrder.empty) {
        const existing = existingByOrder.docs[0].data() as Record<string, unknown>;
        res.json({ ok: true, card: { code: existing.code, courseId: existing.courseId, courseTitle: existing.courseTitle, amountCents: existing.initialAmountCents, currency: existing.currency }, emailed: true, deduplicated: true });
        return;
      }

      const verified = await verifyPayPalOrder({
        orderId: cleanOrderId,
        expectedAmountCents: amountCents,
        expectedCurrency: currency,
      });

      let code = generateGiftCardCodeServer();
      for (let i = 0; i < 8; i++) {
        const exists = await db.collection('giftCards').doc(code).get();
        if (!exists.exists) break;
        code = generateGiftCardCodeServer();
      }

      const now = new Date().toISOString();
      const courseTitle = String(course.title || cleanCourseId).slice(0, 140);
      const card = {
        id: code,
        code,
        initialAmountCents: amountCents,
        remainingAmountCents: amountCents,
        currency,
        courseId: cleanCourseId,
        courseTitle,
        singleUse: true,
        status: 'active',
        active: true,
        redemptionCount: 0,
        note: `Comprada en landing por ${cleanBuyerEmail}`.slice(0, 200),
        createdBy: 'public-store',
        purchasedByEmail: cleanBuyerEmail,
        purchasedByName: cleanBuyerName,
        purchaseOrderId: String(verified.orderId),
        purchaseCaptureId: String(verified.captureId),
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('giftCards').doc(code).set(card);

      let emailed = false;
      try {
        const emailContent = buildGiftCardDeliveryEmailContent({
          buyerName: cleanBuyerName,
          buyerEmail: cleanBuyerEmail,
          courseTitle,
          giftCardCode: code,
          amountCents,
          currency,
        });
        const emailResult = await sendTransactionalEmail({ to: cleanBuyerEmail, ...emailContent });
        emailed = emailResult.sent;
      } catch (emailErr) {
        console.error('[gift-card-purchase] Error enviando correo:', emailErr);
      }

      res.json({ ok: true, emailed, card: { code, courseId: cleanCourseId, courseTitle, amountCents, currency } });
    } catch (err) {
      console.error('Public gift card purchase error:', err);
      const message = err instanceof Error ? err.message : 'Error procesando la compra de la Gift Card.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/v1/payments/checkout', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    const { courseId, gateway, couponCode, referralWelcome, testMode } = req.body ?? {};
    const isTestModeAdmin = testMode === true && isAuthorizedAdminEmailServer(auth.email);
    if (!courseId || !gateway) {
      res.status(400).json({ error: 'Missing required payment fields' });
      return;
    }
    const allowedGateways = ['paypal'];
    if (!allowedGateways.includes(String(gateway))) {
      res.status(400).json({ error: 'Unsupported payment gateway. Only PayPal is accepted.' });
      return;
    }

    try {
      const db = serverDb;

      // Fuente de verdad: curso desde Firestore
      const courseSnap = await db.collection('courses').doc(String(courseId)).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: 'Curso no encontrado' });
        return;
      }
      const course = courseSnap.data() as { title?: string; instructorId?: string; priceCents?: number; currency?: string };
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = (course.currency === 'EUR' || course.currency === 'MXN' || course.currency === 'USD' ? course.currency : 'DOP') as 'DOP' | 'USD' | 'EUR' | 'MXN';

      // Calcular descuento en servidor
      let discountCents = 0;
      let appliedCouponCode: string | undefined;
      let redemptionId: string | undefined;
      let discountSource: 'none' | 'coupon' | 'referral_welcome' = 'none';

      // Descuento bienvenida por referido (primera compra pagada, referido válido)
      let welcomeDiscountCents = 0;
      if (referralWelcome === true && originalAmountCents > 0) {
        const settings = await getReferralSettingsServer(db);
        if (settings.active) {
          const meta = await getUserReferralMeta(db, auth.uid);
          if (meta.referredBy && meta.referredBy !== auth.uid) {
            // Solo primera compra pagada
            const paidBefore = await hasUserPaidBefore(db, auth.uid);
            if (!paidBefore) {
              const pct = Math.min(100, Math.max(0, Number(settings.welcomeDiscountPercent ?? 10)));
              welcomeDiscountCents = Math.min(originalAmountCents, Math.round((originalAmountCents * pct) / 100));
            }
          }
        }
      }

      let couponDiscountCents = 0;
      let couponToApply: Coupon | null = null;
      const normalizedCoupon = typeof couponCode === 'string' && couponCode.trim() ? normalizeCode(couponCode) : '';

      if (normalizedCoupon && originalAmountCents > 0) {
        const couponRef = db.collection('coupons').doc(normalizedCoupon);
        const couponSnap = await couponRef.get();
        if (!couponSnap.exists()) {
          res.status(400).json({ error: 'Código de cupón no encontrado.' });
          return;
        }
        couponToApply = couponSnap.data() as Coupon;
        if (!isCouponActive(couponToApply)) {
          res.status(400).json({ error: 'El cupón no está activo, expiró o agotó sus usos.' });
          return;
        }
        if (couponToApply.appliesTo === 'courses' && !couponToApply.courseIds?.includes(String(courseId))) {
          res.status(400).json({ error: 'Este cupón no aplica a este curso.' });
          return;
        }
        if (couponToApply.minPurchaseCents && originalAmountCents < couponToApply.minPurchaseCents) {
          res.status(400).json({ error: `Compra mínima requerida: ${couponToApply.minPurchaseCents / 100} ${couponToApply.currency}.` });
          return;
        }
        couponDiscountCents = calculateDiscount(couponToApply, originalAmountCents).discountCents;
      }

      // No acumulación: usar el mayor descuento
      if (couponDiscountCents >= welcomeDiscountCents && couponDiscountCents > 0) {
        discountCents = couponDiscountCents;
        discountSource = 'coupon';
        appliedCouponCode = normalizedCoupon;
      } else if (welcomeDiscountCents > 0) {
        discountCents = welcomeDiscountCents;
        discountSource = 'referral_welcome';
      }

      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);

      // Canje atómico de cupón (reserva pending + confirmación inmediata en pago mock exitoso)
      if (discountSource === 'coupon' && couponToApply && appliedCouponCode && !isTestModeAdmin) {
        const couponRef = db.collection('coupons').doc(appliedCouponCode);
        redemptionId = `cr_${crypto.randomBytes(8).toString('hex')}`;
        const redemptionRef = db.collection('couponRedemptions').doc(redemptionId);

        await db.runTransaction(async (tx: any) => {
          const freshCouponSnap = await tx.get(couponRef);
          if (!freshCouponSnap.exists()) throw new Error('Cupón no encontrado.');
          const freshCoupon = freshCouponSnap.data() as Coupon;

          if (!isCouponActive(freshCoupon)) throw new Error('El cupón ya no está disponible.');
          if (freshCoupon.appliesTo === 'courses' && !freshCoupon.courseIds?.includes(String(courseId))) {
            throw new Error('Este cupón no aplica a este curso.');
          }
          if (freshCoupon.maxRedemptions !== undefined && freshCoupon.redemptionCount >= freshCoupon.maxRedemptions) {
            throw new Error('El cupón ha agotado sus usos.');
          }

          // Límite por usuario (redenciones confirmed/pending)
          const userRedemptionsSnap = await tx.get(
            db.collection('couponRedemptions')
              .where('couponCode', '==', appliedCouponCode)
              .where('userId', '==', auth.uid)
          );
          const usedByUser = userRedemptionsSnap.docs.filter((d: any) => {
            const st = (d.data() as CouponRedemption).status;
            return st === 'pending' || st === 'confirmed';
          }).length;
          if (usedByUser >= (freshCoupon.maxPerUser ?? 1)) {
            throw new Error('Ya has usado este cupón el máximo de veces permitido.');
          }

          const now = new Date().toISOString();
          const redemption: CouponRedemption = {
            id: redemptionId!,
            couponCode: appliedCouponCode!,
            userId: auth.uid,
            courseId: String(courseId),
            discountCents,
            status: 'confirmed', // mock payment succeeded immediately
            createdAt: now,
          };

          tx.set(redemptionRef, redemption);
          tx.update(couponRef, {
            redemptionCount: (freshCoupon.redemptionCount ?? 0) + 1,
            updatedAt: now,
          });
        });
      }

      // Si el precio final es 0, no pasamos por pasarela
      const isFree = finalAmountCents === 0;

      // Pagos pagados requieren verificación server-side real con la pasarela.
      // Sin verificación, no confirmamos ni inscribimos.
      if (!isFree && !isTestModeAdmin) {
        res.status(400).json({
          error: 'No se pudo verificar el pago con el proveedor. Completa la captura en PayPal y vuelve a intentarlo.',
          code: 'PAYMENT_VERIFICATION_REQUIRED',
        });
        return;
      }

      const prefix = isFree ? 'free' : 'pp_test';
      const transactionRef = `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
      const paymentId = `pay_${crypto.randomBytes(8).toString('hex')}`;

      const receipt = {
        paymentId,
        courseId: String(courseId),
        courseTitle: String(course.title || ''),
        studentId: auth.uid,
        instructorId: String(course.instructorId || ''),
        amountCents: finalAmountCents,
        originalAmountCents,
        discountCents,
        discountSource,
        couponCode: appliedCouponCode,
        redemptionId,
        currency,
        gateway: isFree ? 'free' : String(gateway),
        status: 'succeeded',
        transactionRef,
        authorizedAt: new Date().toISOString(),
      };

      if (!isTestModeAdmin) {
        broadcastEvent({ type: 'PAYMENT_COMPLETED', scope: 'user', ...receipt }, auth.uid);
        if (course.instructorId) {
          broadcastEvent({ type: 'INSTRUCTOR_SALE', scope: 'user', ...receipt }, String(course.instructorId));
          void dispatchWebhooks(String(course.instructorId), 'payment.succeeded', receipt);
        }
      }

      res.json(receipt);
    } catch (err) {
      console.error('Checkout error:', err);
      const message = err instanceof Error ? err.message : 'Error procesando el pago.';
      res.status(400).json({ error: message });
    }
  });

  // =========================================================================
  // CUPONES — Endpoints (validación en servidor; escritura solo desde admin)
  // =========================================================================

  function normalizeCode(code: string): string {
    return String(code).trim().toUpperCase().replace(/\s+/g, '');
  }

  function isCouponActive(coupon: Coupon): boolean {
    const now = Date.now();
    if (!coupon.active) return false;
    if (coupon.startsAt && new Date(String(coupon.startsAt)).getTime() > now) return false;
    if (coupon.expiresAt && new Date(String(coupon.expiresAt)).getTime() < now) return false;
    if (coupon.maxRedemptions !== undefined && coupon.redemptionCount >= coupon.maxRedemptions) return false;
    return true;
  }

  function calculateDiscount(coupon: Coupon, priceCents: number): { discountCents: number; finalPriceCents: number } {
    if (coupon.type === 'percent') {
      const discount = Math.round((priceCents * coupon.value) / 100);
      return {
        discountCents: Math.min(discount, priceCents), // nunca más que el precio
        finalPriceCents: Math.max(0, priceCents - Math.min(discount, priceCents)),
      };
    }
    // fixed
    const discount = Math.min(coupon.value, priceCents);
    return {
      discountCents: discount,
      finalPriceCents: Math.max(0, priceCents - discount),
    };
  }

  // POST /api/coupons/validate — Validar cupón para un curso y precio
  app.post('/api/coupons/validate', async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp, 30, 60_000)) {
      res.status(429).json({ error: 'Demasiadas solicitudes. Intenta de nuevo más tarde.' });
      return;
    }

    const { code, courseId, priceCents } = req.body ?? {};
    if (!code || typeof courseId !== 'string' || typeof priceCents !== 'number' || priceCents < 0) {
      res.status(400).json({ error: 'Parámetros inválidos: code, courseId y priceCents son requeridos.' });
      return;
    }

    try {
      const db = serverDb;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection('coupons').doc(normalizedCode);
      const couponSnap = await couponRef.get();

      if (!couponSnap.exists()) {
        res.status(404).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: 'USD',
          reason: 'Código de cupón no encontrado.',
        });
        return;
      }

      const coupon = couponSnap.data() as Coupon;

      // Verificar vigencia
      if (!isCouponActive(coupon)) {
        let reason = 'El cupón no está activo.';
        if (!coupon.active) reason = 'El cupón ha sido desactivado.';
        else if (coupon.expiresAt && new Date(String(coupon.expiresAt)).getTime() < Date.now()) {
          reason = 'El cupón ha expirado.';
        } else if (coupon.maxRedemptions !== undefined && coupon.redemptionCount >= coupon.maxRedemptions) {
          reason = 'El cupón ha agotado sus usos disponibles.';
        }
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason,
        });
        return;
      }

      // Verificar aplicaTo
      if (coupon.appliesTo === 'courses' && (!coupon.courseIds || !coupon.courseIds.includes(courseId))) {
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason: 'Este cupón no aplica a este curso.',
        });
        return;
      }

      // Verificar monto mínimo
      if (coupon.minPurchaseCents && priceCents < coupon.minPurchaseCents) {
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason: `Compra mínima requerida: ${coupon.minPurchaseCents / 100} ${coupon.currency}.`,
        });
        return;
      }

      const { discountCents, finalPriceCents } = calculateDiscount(coupon, priceCents);

      res.json({
        valid: true,
        originalPriceCents: priceCents,
        discountCents,
        finalPriceCents,
        currency: coupon.currency,
        coupon: {
          code: coupon.code,
          description: coupon.description,
          type: coupon.type,
          value: coupon.value,
        },
      });
    } catch (err) {
      console.error('Coupon validation error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error validando cupón.' });
    }
  });

  // ─── ADMIN: Courses CRUD ──────────────────────────────────────────────────

  // GET /api/admin/courses — Listar todos los cursos (solo admin)
  app.get('/api/admin/courses', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const snap = await serverDb.collection('courses').get();
      res.json(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al listar cursos' });
    }
  });

  // PUT /api/admin/courses/:id — Upsert con merge seguro (solo admin).
  // Mergea con el documento existente para que actualizaciones parciales (ej. galería/módulos)
  // no borren campos requeridos como title.
  app.put('/api/admin/courses/:id', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id } = req.params;
    if (!id) { res.status(400).json({ error: 'Se requiere el id del curso.' }); return; }
    try {
      const docRef = serverDb.collection('courses').doc(id);
      const existing = await docRef.get();
      const merged = { ...(existing.exists() ? (existing.data() as Record<string, unknown>) : {}), ...(req.body as Record<string, unknown>), id };
      await docRef.set(merged);
      res.json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al actualizar curso' });
    }
  });

  // POST /api/admin/courses — Crear curso nuevo (solo admin)
  app.post('/api/admin/courses', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const data = req.body as Record<string, unknown>;
    const id = (data.id as string)?.trim();
    if (!id) { res.status(400).json({ error: 'El cuerpo debe incluir un campo "id".' }); return; }
    try {
      await serverDb.collection('courses').doc(id).set(data);
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al crear curso' });
    }
  });

  // DELETE /api/admin/courses/:id — Eliminar curso (solo admin)
  app.delete('/api/admin/courses/:id', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id } = req.params;
    try {
      await serverDb.collection('courses').doc(id).delete();
      res.json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al eliminar curso' });
    }
  });

  // ─── ADMIN: proxy de tablas protegidas por RLS (gift cards) ──────────────
  // El cliente no puede leer gift_cards con la key anónima (sólo service_role
  // tiene política). Estas rutas usan el cliente de servicio del servidor.
  const ADMIN_PROXY_TABLES = new Set([
    'gift_cards', 'gift_card_redemptions', 'enrollments', 'payments', 'certificates', 'users_private', 'referrals', 'referral_settings',
  ]);
  const isAdminProxyTable = (table: string): boolean => ADMIN_PROXY_TABLES.has(table);

  app.get('/api/admin/:table', async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) { return next(); }
    const selfService = table === 'payments' || table === 'enrollments' || table === 'users_private';
    const ownerField = table === 'users_private' ? 'uid' : 'studentId';
    let authUser: { uid: string; email: string | null; emailVerified: boolean } | null = null;
    if (selfService) {
      try { authUser = await verifyFirebaseTokenAny(req.headers.authorization); } catch { res.status(401).json({ error: 'Invalid token' }); return; }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const snap = await serverDb.collection(table).get();
      let rows = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as Array<Record<string, unknown>>;
      if (selfService && !isAdmin && authUser) {
        rows = rows.filter((r) => String(r[ownerField] ?? r.student_id ?? r.uid ?? '') === authUser!.uid);
      }
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al listar' });
    }
  });

  app.get('/api/admin/:table/:id', async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) { return next(); }
    const selfService = table === 'payments' || table === 'enrollments' || table === 'users_private';
    const ownerField = table === 'users_private' ? 'uid' : 'studentId';
    let authUser: { uid: string; email: string | null; emailVerified: boolean } | null = null;
    if (selfService) {
      try { authUser = await verifyFirebaseTokenAny(req.headers.authorization); } catch { res.status(401).json({ error: 'Invalid token' }); return; }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const snap = await serverDb.collection(table).doc(req.params.id).get();
      if (!snap.exists()) { res.status(404).json({ error: 'No encontrado' }); return; }
      const row = { id: snap.id, ...snap.data() } as Record<string, unknown>;
      if (selfService && !isAdmin && authUser && String(row[ownerField] ?? row.student_id ?? row.uid ?? '') !== authUser.uid) {
        res.status(403).json({ error: 'No autorizado' }); return;
      }
      res.json(row);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al leer' });
    }
  });

  app.put('/api/admin/:table/:id', async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) { return next(); }
    const selfService = table === 'payments' || table === 'enrollments' || table === 'users_private';
    const ownerField = table === 'users_private' ? 'uid' : 'studentId';
    let authUser: { uid: string; email: string | null; emailVerified: boolean } | null = null;
    if (selfService) {
      try { authUser = await verifyFirebaseTokenAny(req.headers.authorization); } catch (e) { res.status(401).json({ error: 'Invalid token' }); return; }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const docRef = serverDb.collection(table).doc(req.params.id);
      const existing = await docRef.get();
      const merged: Record<string, unknown> = { ...(existing.exists() ? (existing.data() as Record<string, unknown>) : {}), ...(req.body as Record<string, unknown>), id: req.params.id };
      if (selfService && !isAdmin) {
        const owner = String(merged[ownerField] ?? merged.student_id ?? merged.uid ?? '');
        const idOwner = table === 'users_private' ? req.params.id : owner;
        if (!authUser || (owner && owner !== authUser.uid) || (table === 'users_private' && idOwner !== authUser.uid)) { res.status(403).json({ error: 'No autorizado' }); return; }
        if (existing.exists()) {
          const ex = existing.data() as Record<string, unknown>;
          const exOwner = String(ex[ownerField] ?? ex.student_id ?? ex.uid ?? '');
          if (exOwner && exOwner !== authUser.uid) { res.status(403).json({ error: 'No autorizado' }); return; }
        }
      }
      await docRef.set(merged);
      res.json({ ok: true, id: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al guardar' });
    }
  });

  app.post('/api/admin/:table', async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) { return next(); }
    const selfService = table === 'payments' || table === 'enrollments' || table === 'users_private';
    const ownerField = table === 'users_private' ? 'uid' : 'studentId';
    let authUser: { uid: string; email: string | null; emailVerified: boolean } | null = null;
    if (selfService) {
      try { authUser = await verifyFirebaseTokenAny(req.headers.authorization); } catch (e) { res.status(401).json({ error: 'Invalid token' }); return; }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    const body = (req.body ?? {}) as Record<string, unknown>;
    const id = String(body.id || '').trim();
    if (!id) { res.status(400).json({ error: 'Se requiere el campo "id".' }); return; }
    if (selfService && !isAdmin) {
      const owner = String((body[ownerField] ?? body.student_id ?? body.uid ?? '') as string);
      const idOwner = table === 'users_private' ? id : owner;
      if (!authUser || (owner && owner !== authUser.uid) || (table === 'users_private' && idOwner !== authUser.uid)) { res.status(403).json({ error: 'No autorizado' }); return; }
    }
    try {
      await serverDb.collection(table).doc(id).set(req.body);
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al crear' });
    }
  });

  app.delete('/api/admin/:table/:id', async (req, res, next) => {
    if (!isAdminProxyTable(req.params.table)) { return next(); }
    if (!await requireAdmin(req, res)) return;
    try {
      await serverDb.collection(req.params.table).doc(req.params.id).delete();
      res.json({ ok: true, id: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al eliminar' });
    }
  });

  // Validación de gift card para estudiantes: sólo devuelve la tarjeta cuyo
  // código conoce el usuario autenticado; nunca expone un listado público.
  app.get('/api/gift-cards/:code', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,64}$/.test(code)) { res.status(400).json({ error: 'Código inválido' }); return; }
    try {
      const snap = await serverDb.collection('gift_cards').doc(code).get();
      if (!snap.exists()) { res.status(404).json({ error: 'Gift Card no encontrada' }); return; }
      res.json({ id: snap.id, ...snap.data() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al verificar' });
    }
  });

  // Canjes del estudiante autenticado (el frontend antes lo leía con key anónima).
  app.get('/api/gift-card-redemptions', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const snap = await serverDb.collection('gift_card_redemptions')
        .where('studentId', '==', auth.uid).get();
      res.json(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al listar canjes' });
    }
  });

  // ─── LANDING CONFIG (compartida en Supabase, no por navegador) ──────────
  const LANDING_CONFIG_KEY = 'landing_config';

  // Lectura pública: la landing debe mostrar lo mismo para todos los visitantes.
  app.get('/api/landing-config', async (_req, res) => {
    if (!isSupabaseAdminConfigured()) {
      res.json({ config: null });
      return;
    }
    try {
      const { data, error } = await getSupabaseServiceClient()
        .from('settings')
        .select('value')
        .eq('key', LANDING_CONFIG_KEY)
        .maybeSingle();
      if (error) throw new Error(error.message);
      res.json({ config: data?.value ?? null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al leer configuración' });
    }
  });

  // Escritura: sólo el administrador autorizado.
  app.put('/api/landing-config', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'Cuerpo inválido' });
      return;
    }
    try {
      const { error } = await getSupabaseServiceClient()
        .from('settings')
        .upsert(
          { key: LANDING_CONFIG_KEY, value: req.body, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      if (error) throw new Error(error.message);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error al guardar configuración' });
    }
  });

  // GET /api/coupons — Listar todos los cupones (solo admin)
  app.get('/api/coupons', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const snap = await db.collection('coupons').orderBy('createdAt', 'desc').get();
      const coupons = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Coupon);
      res.json({ coupons });
    } catch (err) {
      console.error('List coupons error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error listando cupones.' });
    }
  });

  // POST /api/coupons — Crear cupón (solo admin)
  app.post('/api/coupons', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const {
        code, description, type, value, currency, appliesTo, courseIds,
        startsAt, expiresAt, maxRedemptions, maxPerUser, minPurchaseCents,
      } = req.body ?? {};

      if (!code || !description || !type || typeof value !== 'number') {
        res.status(400).json({ error: 'Faltan campos requeridos: code, description, type, value.' });
        return;
      }

      const normalizedCode = normalizeCode(code);
      const couponId = normalizedCode;

      if (type === 'percent' && (value < 1 || value > 100)) {
        res.status(400).json({ error: 'El porcentaje debe estar entre 1 y 100.' });
        return;
      }

      const now = new Date().toISOString();
      const coupon: Coupon = {
        id: couponId,
        code: normalizedCode,
        description: String(description).trim(),
        type: type as Coupon['type'],
        value,
        currency: currency || 'USD',
        appliesTo: appliesTo || 'all',
        courseIds: Array.isArray(courseIds) ? courseIds : [],
        startsAt: startsAt || undefined,
        expiresAt: expiresAt || undefined,
        maxRedemptions: typeof maxRedemptions === 'number' ? maxRedemptions : undefined,
        maxPerUser: typeof maxPerUser === 'number' && maxPerUser > 0 ? maxPerUser : 1,
        minPurchaseCents: typeof minPurchaseCents === 'number' ? minPurchaseCents : undefined,
        redemptionCount: 0,
        active: true,
        createdBy: 'admin',
        createdAt: now,
        updatedAt: now,
      };

      await db.collection('coupons').doc(couponId).set(coupon);
      res.status(201).json({ coupon });
    } catch (err) {
      console.error('Create coupon error:', err);
      if (err instanceof Error && err.message.includes('already-exists')) {
        res.status(409).json({ error: 'Ya existe un cupón con ese código.' });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error creando cupón.' });
    }
  });

  // PUT /api/coupons/:code — Actualizar cupón (solo admin)
  app.put('/api/coupons/:code', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection('coupons').doc(normalizedCode);
      const snap = await couponRef.get();

      if (!snap.exists()) {
        res.status(404).json({ error: 'Cupón no encontrado.' });
        return;
      }

      const updates: Partial<Coupon> = { ...req.body, updatedAt: new Date().toISOString() };
      // No permitir cambiar el id/code
      delete updates.id;
      delete updates.code;

      await couponRef.update(updates as any);
      const updatedSnap = await couponRef.get();
      res.json({ coupon: { id: updatedSnap.id, ...updatedSnap.data() } as Coupon });
    } catch (err) {
      console.error('Update coupon error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error actualizando cupón.' });
    }
  });

  // DELETE /api/coupons/:code — Eliminar cupón (solo admin; solo si no tiene redenciones)
  app.delete('/api/coupons/:code', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection('coupons').doc(normalizedCode);
      const snap = await couponRef.get();

      if (!snap.exists()) {
        res.status(404).json({ error: 'Cupón no encontrado.' });
        return;
      }

      const coupon = snap.data() as Coupon;
      if (coupon.redemptionCount > 0) {
        res.status(400).json({ error: 'No se puede eliminar un cupón con redenciones. Desactívalo en su lugar.' });
        return;
      }

      await couponRef.delete();
      res.json({ success: true });
    } catch (err) {
      console.error('Delete coupon error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error eliminando cupón.' });
    }
  });

  // POST /api/coupons/:code/toggle — Activar/desactivar cupón (solo admin)
  app.post('/api/coupons/:code/toggle', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const { active } = req.body ?? {};

      if (typeof active !== 'boolean') {
        res.status(400).json({ error: 'El campo active es requerido (boolean).' });
        return;
      }

      const couponRef = db.collection('coupons').doc(normalizedCode);
      await couponRef.update({ active, updatedAt: new Date().toISOString() });
      res.json({ success: true, active });
    } catch (err) {
      console.error('Toggle coupon error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error cambiando estado del cupón.' });
    }
  });

  // GET /api/coupons/:code/redemptions — Listar redenciones de un cupón (solo admin)
  app.get('/api/coupons/:code/redemptions', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const snap = await db.collection('couponRedemptions')
        .where('couponCode', '==', normalizedCode)
        .orderBy('createdAt', 'desc')
        .get();

      const redemptions = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }) as CouponRedemption);
      const totalDiscount = redemptions
        .filter((r: CouponRedemption) => r.status === 'confirmed')
        .reduce((acc: number, r: CouponRedemption) => acc + r.discountCents, 0);

      res.json({ redemptions, totalDiscountCents: totalDiscount });
    } catch (err) {
      console.error('List redemptions error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error listando redenciones.' });
    }
  });

  // =========================================================================
  // REFERIDOS — Endpoints
  // =========================================================================

  // GET /api/referrals/settings — Obtener configuración de referidos (admin)
  app.get('/api/referrals/settings', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const settings = await getReferralSettingsServer(db);
      res.json({ settings });
    } catch (err) {
      console.error('Get referral settings error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error obteniendo configuración de referidos.' });
    }
  });

  // PUT /api/referrals/settings — Actualizar configuración de referidos (admin)
  app.put('/api/referrals/settings', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const current = await getReferralSettingsServer(db);
      const { welcomeDiscountPercent, referrerRewardPercent, referrerRewardMinCents, retentionDays, maxRewardsPerReferrerPerMonth, active } = req.body ?? {};
      const next: ReferralSettings = {
        ...current,
        id: 'referrals',
        ...(typeof welcomeDiscountPercent === 'number' ? { welcomeDiscountPercent: Math.max(0, Math.min(100, welcomeDiscountPercent)) } : {}),
        ...(typeof referrerRewardPercent === 'number' ? { referrerRewardPercent: Math.max(0, Math.min(100, referrerRewardPercent)) } : {}),
        ...(typeof referrerRewardMinCents === 'number' ? { referrerRewardMinCents: Math.max(0, Math.round(referrerRewardMinCents)) } : {}),
        ...(typeof retentionDays === 'number' ? { retentionDays: Math.max(0, Math.round(retentionDays)) } : {}),
        ...(typeof maxRewardsPerReferrerPerMonth === 'number' ? { maxRewardsPerReferrerPerMonth: Math.max(0, Math.round(maxRewardsPerReferrerPerMonth)) } : {}),
        ...(typeof active === 'boolean' ? { active } : {}),
        updatedAt: new Date().toISOString(),
      };
      await db.collection('referral_settings').doc('referrals').set(next);
      res.json({ settings: next });
    } catch (err) {
      console.error('Update referral settings error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error actualizando configuración de referidos.' });
    }
  });

  // GET /api/referrals — Listar todos los referidos (admin)
  app.get('/api/referrals', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const snap = await db.collection('referrals').orderBy('createdAt', 'desc').get();
      const referrals = snap.docs.map((d: any) => ({ id: d.id, ...d.data() }) as Referral);
      res.json({ referrals });
    } catch (err) {
      console.error('List referrals error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error listando referidos.' });
    }
  });

  // GET /api/referrals/my — Obtener código/enlace y estadísticas del estudiante autenticado
  app.get('/api/referrals/my', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const userId = auth.uid;
      const [referralCode, meta, settings, referralsSnap] = await Promise.all([
        ensureUserReferralCode(db, userId),
        getUserReferralMeta(db, userId),
        getReferralSettingsServer(db),
        db.collection('referrals').where('referrerId', '==', userId).orderBy('createdAt', 'desc').get(),
      ]);
      const myReferrals = referralsSnap.docs.map((d: any) => ({ id: d.id, ...d.data() }) as Referral);

      const totalRewards = myReferrals
        .filter((r: Referral) => r.status === 'rewarded')
        .reduce((acc: number, r: Referral) => acc + Number(r.rewardValue || 0), 0);
      const pendingRewards = myReferrals
        .filter((r: Referral) => r.status === 'pending' || r.status === 'qualified')
        .reduce((acc: number, r: Referral) => acc + Number(r.rewardValue || 0), 0);

      res.json({
        referralCode,
        referredBy: meta.referredBy,
        program: {
          active: settings.active,
          welcomeDiscountPercent: settings.welcomeDiscountPercent,
          referrerRewardPercent: settings.referrerRewardPercent,
          referrerRewardMinCents: settings.referrerRewardMinCents ?? 0,
          retentionDays: settings.retentionDays,
          maxRewardsPerReferrerPerMonth: settings.maxRewardsPerReferrerPerMonth,
        },
        myReferrals,
        totalRewardsCents: totalRewards,
        pendingRewardsCents: pendingRewards,
      });
    } catch (err) {
      console.error('Get my referrals error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error obteniendo referidos.' });
    }
  });

  // POST /api/referrals/claim — Asociar código ?ref= al estudiante autenticado
  app.post('/api/referrals/claim', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const { code, courseId } = req.body ?? {};
      const normalized = String(code || '').trim().toUpperCase();
      if (!/^[A-Z0-9_-]{4,32}$/.test(normalized)) {
        res.status(400).json({ error: 'Código de referido inválido.' });
        return;
      }

      const referrerUid = await resolveReferrerByCode(db, normalized);
      if (!referrerUid) {
        res.status(404).json({ error: 'Código de referido no encontrado.' });
        return;
      }
      if (referrerUid === auth.uid) {
        res.status(400).json({ error: 'No puedes usar tu propio enlace de referido.' });
        return;
      }

      const meta = await getUserReferralMeta(db, auth.uid);
      const settings = await getReferralSettingsServer(db);
      if (meta.referredBy) {
        if (meta.referredBy === referrerUid) {
          res.json({
            ok: true,
            alreadyClaimed: true,
            referredBy: meta.referredBy,
            programActive: settings.active,
            welcomeDiscountPercent: settings.welcomeDiscountPercent,
          });
          return;
        }
        res.status(409).json({ error: 'Tu cuenta ya tiene un referidor asignado.' });
        return;
      }

      if (await hasUserPaidBefore(db, auth.uid)) {
        res.status(400).json({ error: 'El enlace de referido solo aplica antes de tu primera compra.' });
        return;
      }

      const safeCourseId = typeof courseId === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(courseId) ? courseId : undefined;
      await setUserReferredBy(db, auth.uid, referrerUid, safeCourseId);
      res.json({
        ok: true,
        referredBy: referrerUid,
        programActive: settings.active,
        welcomeDiscountPercent: settings.welcomeDiscountPercent,
      });
    } catch (err) {
      console.error('Claim referral error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error aplicando el código de referido.' });
    }
  });

  // GET /api/referrals/welcome-eligibility — Verifica si el estudiante aplica a descuento de bienvenida
  app.get('/api/referrals/welcome-eligibility', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const [settings, meta, paidBefore] = await Promise.all([
        getReferralSettingsServer(db),
        getUserReferralMeta(db, auth.uid),
        hasUserPaidBefore(db, auth.uid),
      ]);
      const eligible = Boolean(
        settings.active &&
        meta.referredBy &&
        meta.referredBy !== auth.uid &&
        !paidBefore &&
        Number(settings.welcomeDiscountPercent ?? 0) > 0
      );
      res.json({
        eligible,
        programActive: settings.active,
        welcomeDiscountPercent: eligible ? Number(settings.welcomeDiscountPercent) : 0,
        referredBy: meta.referredBy,
      });
    } catch (err) {
      console.error('Referral welcome eligibility error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error verificando elegibilidad de referido.' });
    }
  });

  // POST /api/referrals/complete — Registra referido verificado tras compra pagada del alumno
  app.post('/api/referrals/complete', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const { orderId, courseId } = req.body ?? {};
      const safeOrderId = typeof orderId === 'string' ? orderId.trim() : '';
      const safeCourseId = typeof courseId === 'string' ? courseId.trim() : '';
      if (!safeOrderId || !safeCourseId) {
        res.status(400).json({ error: 'Faltan orderId o courseId.' });
        return;
      }

      const [settings, meta, paymentSnap] = await Promise.all([
        getReferralSettingsServer(db),
        getUserReferralMeta(db, auth.uid),
        db.collection('payments').doc(safeOrderId).get(),
      ]);

      if (!settings.active) {
        res.json({ recorded: false, reason: 'program_inactive' });
        return;
      }
      if (!meta.referredBy || meta.referredBy === auth.uid) {
        res.json({ recorded: false, reason: 'no_referrer' });
        return;
      }
      if (!paymentSnap.exists()) {
        res.status(404).json({ error: 'Pago no encontrado.' });
        return;
      }
      const payment = paymentSnap.data() as { studentId?: string; courseId?: string; amountCents?: number; status?: string };
      if (payment.studentId !== auth.uid || payment.courseId !== safeCourseId || payment.status !== 'succeeded') {
        res.status(403).json({ error: 'Pago no válido para registrar referido.' });
        return;
      }
      const paidCents = Math.max(0, Math.round(Number(payment.amountCents ?? 0)));
      if (paidCents <= 0) {
        res.json({ recorded: false, reason: 'free_order' });
        return;
      }

      const existing = await db.collection('referrals')
        .where('referredId', '==', auth.uid)
        .limit(1)
        .get();
      if (!existing.empty) {
        res.json({ recorded: false, reason: 'already_recorded' });
        return;
      }

      // Respetar límite mensual por referidor
      const maxPerMonth = Number(settings.maxRewardsPerReferrerPerMonth ?? 0);
      if (maxPerMonth > 0) {
        const monthPrefix = new Date().toISOString().slice(0, 7);
        const refSnap = await db.collection('referrals').where('referrerId', '==', meta.referredBy).get();
        const monthlyCount = refSnap.docs.filter((d: any) => {
          const row = d.data() as Referral;
          return row.status !== 'rejected' && row.status !== 'refunded' && String(row.createdAt || '').startsWith(monthPrefix);
        }).length;
        if (monthlyCount >= maxPerMonth) {
          res.json({ recorded: false, reason: 'monthly_limit_reached' });
          return;
        }
      }

      const pct = Math.max(0, Math.min(100, Number(settings.referrerRewardPercent ?? 0)));
      const minCents = Math.max(0, Math.round(Number(settings.referrerRewardMinCents ?? 0)));
      const computedCents = Math.round((paidCents * pct) / 100);
      const rewardValue = Math.max(minCents, computedCents);

      const now = new Date().toISOString();
      const referral: Referral = {
        id: `ref_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        referrerId: meta.referredBy,
        referredId: auth.uid,
        orderId: safeOrderId,
        courseId: safeCourseId,
        status: 'pending',
        rewardType: 'referrer_credit',
        rewardValue,
        createdAt: now,
      };
      await db.collection('referrals').doc(referral.id).set(referral);
      res.status(201).json({ recorded: true, referral });
    } catch (err) {
      console.error('Complete referral error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error registrando referido.' });
    }
  });

  // POST /api/referrals/record — Registrar un referido tras pago confirmado (servidor interno)
  app.post('/api/referrals/record', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { referrerId, referredId, orderId, courseId, rewardValue } = req.body ?? {};

      if (!referrerId || !referredId || !orderId || typeof rewardValue !== 'number') {
        res.status(400).json({ error: 'Faltan campos requeridos.' });
        return;
      }

      if (referrerId === referredId) {
        res.status(400).json({ error: 'No se permite autorreferido.' });
        return;
      }

      // Verificar que el referido no tenga ya un referido previo
      const existing = await db.collection('referrals')
        .where('referredId', '==', referredId)
        .limit(1)
        .get();
      if (!existing.empty) {
        res.status(400).json({ error: 'El usuario ya tiene un referidor asignado.' });
        return;
      }

      const now = new Date().toISOString();
      const referral: Referral = {
        id: `ref_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        referrerId,
        referredId,
        orderId,
        ...(typeof courseId === 'string' && courseId ? { courseId } : {}),
        status: 'pending',
        rewardType: 'referrer_credit',
        rewardValue,
        createdAt: now,
      };

      await db.collection('referrals').doc(referral.id).set(referral);
      res.status(201).json({ referral });
    } catch (err) {
      console.error('Record referral error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error registrando referido.' });
    }
  });

  // POST /api/referrals/reconcile — Pasar referidos pendientes a qualified tras retención (admin/cron)
  app.post('/api/referrals/reconcile', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const settings = await getReferralSettingsServer(db);

      if (!settings.active) {
        res.json({ processed: 0 });
        return;
      }

      const retentionMs = (settings.retentionDays || 7) * 24 * 60 * 60 * 1000;
      const cutoff = new Date(Date.now() - retentionMs).toISOString();

      const pendingSnap = await db.collection('referrals')
        .where('status', '==', 'pending')
        .get();

      const batch = db.batch();
      let processed = 0;

      for (const docSnap of pendingSnap.docs) {
        const referral = docSnap.data() as Referral;
        if (referral.createdAt && String(referral.createdAt) <= cutoff) {
          batch.update(docSnap.ref, { status: 'qualified', qualifiedAt: new Date().toISOString() });
          processed++;
        }
      }

      if (processed > 0) await batch.commit();
      res.json({ processed });
    } catch (err) {
      console.error('Reconcile referrals error:', err);
      res.status(500).json({ error: err instanceof Error ? err.message : 'Error reconociendo referidos.' });
    }
  });

  const isBlockedWebhookHostname = (hostname: string): boolean => {
    const h = hostname.toLowerCase().replace(/\.$/, '');
    if (h === 'localhost' || h === '::1' || h === '0.0.0.0') return true;
    if (h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = ipv4.slice(1, 3).map(Number);
      if (a === 10 || a === 127 || a === 0) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
    }
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) return true; // IPv6 private/link-local
    return false;
  };

  const isAllowedWebhookUrl = (value: string): boolean => {
    try {
      const u = new URL(value);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
      if (u.username || u.password) return false;
      if (isBlockedWebhookHostname(u.hostname)) return false;
      return true;
    } catch {
      return false;
    }
  };

  app.post('/api/v1/webhooks/register', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id, ownerId, keyHash, label, webhookUrl } = req.body ?? {};
    if (!id || !ownerId || !keyHash) {
      res.status(400).json({ error: 'Missing id, ownerId, or keyHash' });
      return;
    }
    const normalizedWebhookUrl = webhookUrl ? String(webhookUrl) : undefined;
    if (normalizedWebhookUrl && !isAllowedWebhookUrl(normalizedWebhookUrl)) {
      res.status(400).json({ error: 'webhookUrl inválida o apunta a un destino no permitido.' });
      return;
    }
    registeredKeys.set(String(id), {
      id: String(id),
      ownerId: String(ownerId),
      keyHash: String(keyHash),
      label: String(label || 'Integration Key'),
      webhookUrl: normalizedWebhookUrl,
    });
    res.json({ registered: true, id, activeKeys: registeredKeys.size });
  });

  app.post('/api/v1/webhooks/test', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { ownerId, event, webhookUrl, samplePayload } = req.body ?? {};
    const eventName = String(event || 'course.progress.updated');
    const payload = {
      event: eventName,
      timestamp: new Date().toISOString(),
      data: samplePayload || {
        courseId: 'excel-basico-05',
        progressPercent: 100,
        certificateIssued: true,
      },
    };
    const hmacSecret = crypto.createHash('sha256').update(String(ownerId || 'dbacademy')).digest('hex');
    const signature = crypto.createHmac('sha256', hmacSecret).update(JSON.stringify(payload)).digest('hex');

    let deliveryStatus = 200;
    let deliveryNote = 'Verified local HMAC-SHA256 payload signed';
    if (webhookUrl && typeof webhookUrl === 'string') {
      if (!isAllowedWebhookUrl(webhookUrl)) {
        res.status(400).json({ error: 'webhookUrl inválida o apunta a un destino no permitido.' });
        return;
      }
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const resp = await fetch(webhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-DBA-Event': eventName,
            'X-DBA-Signature': `sha256=${signature}`,
          },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        clearTimeout(timer);
        deliveryStatus = resp.status;
        deliveryNote = `Delivered HTTP ${resp.status} to ${webhookUrl}`;
      } catch (err) {
        deliveryStatus = 502;
        deliveryNote = err instanceof Error ? err.message : 'External endpoint unreachable';
      }
    }

    recentWebhooks.unshift({
      id: crypto.randomUUID(),
      event: eventName,
      targetUrl: String(webhookUrl || 'local-sandbox'),
      status: deliveryStatus,
      dispatchedAt: new Date().toISOString(),
    });
    if (recentWebhooks.length > 25) recentWebhooks.pop();

    res.json({
      dispatched: true,
      signature: `sha256=${signature}`,
      deliveryStatus,
      deliveryNote,
      payload,
      recentDeliveries: recentWebhooks.slice(0, 8),
    });
  });

  app.get('/api/v1/webhooks/logs', async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    res.json({ deliveries: recentWebhooks });
  });

  app.post('/api/v1/cloud-storage/sync', (req, res) => {
    const { ownerId, provider, folder, encryptedEnvelope } = req.body ?? {};
    if (!ownerId || !provider || !encryptedEnvelope || encryptedEnvelope.algorithm !== 'AES-GCM-256') {
      res.status(400).json({ error: 'Encrypted AES-GCM-256 envelope required for zero-knowledge cloud sync' });
      return;
    }
    const serialized = JSON.stringify(encryptedEnvelope);
    const checksumSha256 = crypto.createHash('sha256').update(serialized).digest('hex');
    const record: CloudBackupRecord = {
      ownerId: String(ownerId),
      provider: String(provider),
      folder: String(folder || '/DBAcademy-Backups'),
      checksumSha256,
      bytes: Buffer.byteLength(serialized, 'utf8'),
      syncedAt: new Date().toISOString(),
    };
    const existing = cloudBackups.get(String(ownerId)) ?? [];
    existing.unshift(record);
    cloudBackups.set(String(ownerId), existing.slice(0, 15));
    res.json({
      ok: true,
      ...record,
      history: existing.slice(0, 5),
    });
  });

  const generatedCoversDir = path.resolve(__dirname, 'public', 'generated-covers');
  try {
    fs.mkdirSync(generatedCoversDir, { recursive: true });
    app.use('/generated-covers', express.static(generatedCoversDir));
  } catch {
    // En entornos serverless read-only (Vercel) public/generated-covers no es escribible.
  }

  app.post('/api/v1/courses/generate-cover', async (req, res) => {
    try {
      await verifyFirebaseAdminBearerToken(req.headers.authorization);
    } catch (err) {
      if (err instanceof AuthValidationError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(401).json({ error: 'No autorizado para generar portadas.' });
      return;
    }

    const { title, category, level } = req.body ?? {};
    const safeTitle = String(title || 'Nuevo Curso Técnico').trim().slice(0, 64);
    const safeCategory = String(category || 'DB Academy R.D').trim().slice(0, 32);
    const safeLevel = String(level || 'intermediate').trim();

    const escapeXml = (str: string) =>
      str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const palettes: Record<string, { bg: string; accent: string; secondary: string }> = {
      Productividad: { bg: '#0A1914', accent: '#10B981', secondary: '#064E3B' },
      Ingeniería: { bg: '#090F1E', accent: '#3B82F6', secondary: '#1E3A8A' },
      Datos: { bg: '#0B1120', accent: '#0EA5E9', secondary: '#0C4A6E' },
      Diseño: { bg: '#18141C', accent: '#F59E0B', secondary: '#78350F' },
      Seguridad: { bg: '#111318', accent: '#EF4444', secondary: '#7F1D1D' },
    };
    const palette = palettes[safeCategory] || { bg: '#0F172A', accent: '#2563EB', secondary: '#1E293B' };

    const slug = safeTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32) || 'course';
    const fileName = `${slug}-${Date.now().toString(36)}.svg`;
    const filePath = path.join(generatedCoversDir, fileName);

    const words = safeTitle.split(/\s+/);
    const line1 = words.slice(0, Math.ceil(words.length / 2)).join(' ');
    const line2 = words.slice(Math.ceil(words.length / 2)).join(' ');

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${palette.bg}"/>
      <stop offset="100%" stop-color="#050811"/>
    </linearGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#FFFFFF" stroke-opacity="0.05" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1280" height="720" fill="url(#bgGrad)"/>
  <rect width="1280" height="720" fill="url(#grid)"/>
  <circle cx="1040" cy="180" r="240" fill="${palette.secondary}" fill-opacity="0.35"/>
  <rect x="860" y="150" width="290" height="420" rx="18" fill="#0F172A" fill-opacity="0.7" stroke="${palette.accent}" stroke-opacity="0.45" stroke-width="2"/>
  <line x1="900" y1="220" x2="1110" y2="220" stroke="${palette.accent}" stroke-width="6" stroke-linecap="round"/>
  <line x1="900" y1="265" x2="1060" y2="265" stroke="#94A3B8" stroke-opacity="0.5" stroke-width="4" stroke-linecap="round"/>
  <line x1="900" y1="300" x2="1090" y2="300" stroke="#94A3B8" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>
  <rect x="900" y="360" width="210" height="140" rx="10" fill="${palette.secondary}" fill-opacity="0.4" stroke="#FFFFFF" stroke-opacity="0.1"/>
  <polyline points="920,470 965,425 1015,445 1085,385" fill="none" stroke="${palette.accent}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="88" y="132" fill="${palette.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="600" letter-spacing="2">DB ACADEMY · ${escapeXml(safeCategory.toUpperCase())}</text>
  <text x="88" y="310" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="700">${escapeXml(line1)}</text>
  ${line2 ? `<text x="88" y="384" fill="#E2E8F0" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="700">${escapeXml(line2)}</text>` : ''}
  <text x="88" y="610" fill="#94A3B8" font-family="ui-monospace, monospace" font-size="22">LEVEL: ${escapeXml(safeLevel.toUpperCase())} · FORMATIONAL TRACK</text>
</svg>`;

    fs.writeFileSync(filePath, svg, 'utf8');
    res.json({
      coverImage: `/generated-covers/${fileName}`,
      generatedAt: new Date().toISOString(),
    });
  });

  // Documentos legales: se sirven antes de Vite (dev) y de express.static (producción)
  // con charset UTF-8 explícito para evitar mojibake en el navegador.
  const legalDocsDir = path.resolve(__dirname, 'public', 'legal');
  app.get(/^\/legal\/([A-Za-z0-9_-]+\.md)$/, (req, res, next) => {
    const fileName = String(req.params[0] || '');
    if (!getLegalDocumentByFile(fileName)) {
      next();
      return;
    }
    fs.readFile(path.join(legalDocsDir, fileName), (err, data) => {
      if (err) {
        next();
        return;
      }
      res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.end(data);
    });
  });

  // ─── NOTIFICACIONES POR CORREO DE NUEVAS INSCRIPCIONES ─────────────────
  const sentEnrollmentEmailIds = new Set<string>();

  function escapeEmailHtml(raw: unknown): string {
    return String(raw ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getAdminNotificationRecipient(): string {
    const raw = (process.env.ADMIN_NOTIFICATION_EMAIL || AUTHORIZED_ADMIN_EMAIL).trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : AUTHORIZED_ADMIN_EMAIL;
  }

  function getEmailProviderStatus(): {
    configured: boolean;
    provider: 'resend' | 'smtp' | 'none';
    recipient: string;
  } {
    const recipient = getAdminNotificationRecipient();
    if (process.env.RESEND_API_KEY?.trim()) {
      return { configured: true, provider: 'resend', recipient };
    }
    if (process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
      return { configured: true, provider: 'smtp', recipient };
    }
    return { configured: false, provider: 'none', recipient };
  }

  async function sendTransactionalEmail(params: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<{ sent: boolean; provider: 'resend' | 'smtp' | 'none'; reason?: string }> {
    const status = getEmailProviderStatus();
    if (!status.configured) {
      return {
        sent: false,
        provider: 'none',
        reason: 'Configura SMTP_USER + SMTP_PASS (Gmail App Password) o RESEND_API_KEY en las variables de entorno del servidor.',
      };
    }

    if (status.provider === 'resend') {
      const apiKey = process.env.RESEND_API_KEY!.trim();
      const from = process.env.RESEND_FROM_EMAIL?.trim() || 'DB Academy R.D <onboarding@resend.dev>';
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!resp.ok) {
        const detail = await resp.text().catch(() => '');
        throw new Error(`Resend HTTP ${resp.status}: ${detail.slice(0, 200)}`);
      }
      return { sent: true, provider: 'resend' };
    }

    const smtpUser = process.env.SMTP_USER!.trim();
    const smtpPass = process.env.SMTP_PASS!.trim();
    const smtpHost = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpFrom = process.env.SMTP_FROM?.trim() || `DB Academy R.D <${smtpUser}>`;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: smtpFrom,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return { sent: true, provider: 'smtp' };
  }

  function buildEnrollmentEmailContent(params: {
    studentName: string;
    studentEmail: string;
    studentId: string;
    courseTitle: string;
    courseId: string;
    gateway: string;
    amountCents: number;
    currency: string;
    couponCode?: string;
    isTest?: boolean;
  }) {
    const safeName = escapeEmailHtml(params.studentName || 'Estudiante');
    const safeEmail = escapeEmailHtml(params.studentEmail || 'Sin correo');
    const safeCourse = escapeEmailHtml(params.courseTitle || params.courseId);
    const safeGateway = escapeEmailHtml(params.gateway.toUpperCase());
    const safeCoupon = params.couponCode ? escapeEmailHtml(params.couponCode) : '';
    const amountLabel =
      params.amountCents <= 0
        ? 'Gratuito'
        : `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const timestamp = new Date().toLocaleString('es-DO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const appBaseUrl = (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL'))
      ? process.env.APP_URL.replace(/\/+$/, '')
      : '';
    // Logo público para clientes de correo (debe ser URL absoluta).
    const logoUrl = appBaseUrl
      ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png`
      : 'https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png';

    const subjectPrefix = params.isTest ? '[PRUEBA] ' : '';
    const subject = `${subjectPrefix}Nueva inscripción en ${params.courseTitle.slice(0, 80)}: ${params.studentName.slice(0, 50)}`;
    const adminUrl = appBaseUrl ? `${appBaseUrl}/admin` : 'https://dbacademy.vercel.app/admin';
    const safeEmailHref = encodeURIComponent(params.studentEmail || '');
    const isFree = params.amountCents <= 0;

    const html = `
<!DOCTYPE html>
<html lang="es">
  <body style="margin:0; padding:40px 20px; background-color:#f1f5f9; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#334155;">
    <div style="max-width:600px; margin:0 auto; background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 10px 25px -5px rgba(15, 23, 42, 0.1), 0 8px 10px -6px rgba(15, 23, 42, 0.1);">
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding:32px 40px; color:#ffffff; border-bottom: 4px solid #38bdf8;">
        <img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY Logo" width="130" style="display:block; max-width:130px; height:auto; margin:0 0 20px; border:0;" />
        <span style="display:inline-block; background-color:#38bdf8; color:#0f172a; font-size:11px; font-weight:800; letter-spacing:0.1em; text-transform:uppercase; padding:4px 10px; border-radius:20px; margin-bottom:12px;">
          ${params.isTest ? 'Prueba de Matrícula' : 'Nueva Matrícula'}
        </span>
        <h1 style="margin:0; font-size:24px; line-height:1.2; font-weight:700;">
          ${params.isTest ? 'Prueba de Notificación' : 'Notificación de Inscripción'}
        </h1>
      </div>

      <div style="padding:40px;">
        <p style="margin:0 0 24px; font-size:16px; line-height:1.6; color:#475569;">
          Hola equipo de <strong>DB-ACADEMY</strong>,<br>
          Se ha registrado ${params.isTest ? 'una matrícula de prueba' : 'un nuevo alumno'} en la plataforma. Aquí tienes los detalles de la transacción:
        </p>

        <div style="background-color:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:8px 24px; margin-bottom:32px;">
          <table role="presentation" style="width:100%; border-collapse:collapse; font-size:14px;">
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b; width:160px;">👤 Alumno</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:600; color:#0f172a;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">✉️ Correo</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#1d4ed8;">
                <a href="mailto:${safeEmailHref}" style="color:#1d4ed8; text-decoration:none;">${safeEmail}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">📚 Curso</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:600; color:#0f172a;">${safeCourse}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">💳 Pasarela</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#0f172a;">
                <span style="background-color:#e2e8f0; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600;">${safeGateway}${safeCoupon ? ` · Cupón ${safeCoupon}` : ''}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">💰 Importe</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:700; color:${isFree ? '#16a34a' : '#0f172a'}; font-size:16px;">${amountLabel}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; color:#64748b;">📅 Fecha</td>
              <td style="padding:16px 0; color:#0f172a;">${escapeEmailHtml(timestamp)}</td>
            </tr>
          </table>
        </div>

        <div style="text-align:center; margin-bottom:20px;">
          <a href="${escapeEmailHtml(adminUrl)}" style="display:inline-block; background-color:#0f172a; color:#ffffff; font-size:14px; font-weight:600; text-decoration:none; padding:12px 24px; border-radius:8px;">
            Ver en el Panel de Administración
          </a>
        </div>
      </div>

      <div style="background-color:#f8fafc; padding:24px 40px; text-align:center; border-top:1px solid #e2e8f0;">
        <p style="margin:0 0 8px; font-size:12px; color:#64748b;">
          Este es un correo automático generado por el sistema de <strong>DB-ACADEMY</strong>.
        </p>
        <p style="margin:0; font-size:12px; color:#94a3b8;">
          © ${new Date().getFullYear()} DB-ACADEMY. Todos los derechos reservados.
        </p>
      </div>
    </div>
  </body>
</html>`.trim();

    const text = [
      params.isTest ? '[PRUEBA] Nueva inscripción en DB-ACADEMY' : '¡Se inscribió un alumno nuevo en DB-ACADEMY!',
      `Alumno: ${params.studentName}`,
      `Correo: ${params.studentEmail}`,
      `Curso: ${params.courseTitle}`,
      `Método: ${params.gateway.toUpperCase()}${params.couponCode ? ` (Cupón: ${params.couponCode})` : ''}`,
      `Importe: ${params.amountCents <= 0 ? 'Gratuito' : `${params.currency} ${(params.amountCents / 100).toFixed(2)}`}`,
      `Fecha: ${timestamp}`,
    ].join('\n');

    return { subject, html, text };
  }

  function buildPaymentReceiptEmailContent(params: {
    studentName: string;
    studentEmail: string;
    courseTitle: string;
    amountCents: number;
    currency: string;
    gateway: string;
    transactionRef?: string;
  }) {
    const safeName = escapeEmailHtml(params.studentName || 'Estudiante');
    const safeCourse = escapeEmailHtml(params.courseTitle || 'Curso');
    const safeGateway = escapeEmailHtml((params.gateway || 'pago').toUpperCase());
    const safeRef = escapeEmailHtml(params.transactionRef || 'N/A');
    const amountLabel = params.amountCents <= 0 ? 'Gratuito' : `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const timestamp = new Date().toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short' });
    const appBaseUrl = (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL')) ? process.env.APP_URL.replace(/\/+$/, '') : '';
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : 'https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png';
    const subject = `Confirmación de pago: ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Pago Confirmado</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">Recibimos tu pago</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Hola <strong>${safeName}</strong>,<br>Tu pago fue procesado correctamente. Aquí tienes el resumen:</p>
<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:8px 24px;margin-bottom:32px;">
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;">
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;width:160px;">📚 Curso</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;font-weight:600;color:#0f172a;">${safeCourse}</td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">💳 Método</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#0f172a;"><span style="background:#e2e8f0;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;">${safeGateway}</span></td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">💰 Importe</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;font-weight:700;color:#16a34a;font-size:16px;">${amountLabel}</td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">🧾 Referencia</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#0f172a;">${safeRef}</td></tr>
<tr><td style="padding:16px 0;color:#64748b;">📅 Fecha</td><td style="padding:16px 0;color:#0f172a;">${escapeEmailHtml(timestamp)}</td></tr>
</table></div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo automático de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">© ${new Date().getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `Confirmación de pago - DB-ACADEMY\nHola ${params.studentName}\nCurso: ${params.courseTitle}\nMétodo: ${params.gateway}\nImporte: ${amountLabel}\nReferencia: ${params.transactionRef || 'N/A'}\nFecha: ${timestamp}`;
    return { subject, html, text };
  }

  function buildCourseCompletedEmailContent(params: {
    studentName: string;
    courseTitle: string;
    verificationCode?: string;
  }) {
    const safeName = escapeEmailHtml(params.studentName || 'Estudiante');
    const safeCourse = escapeEmailHtml(params.courseTitle || 'Curso');
    const safeCode = escapeEmailHtml(params.verificationCode || '');
    const appBaseUrl = (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL')) ? process.env.APP_URL.replace(/\/+$/, '') : '';
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : 'https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png';
    const certUrl = appBaseUrl ? `${appBaseUrl}/certificates` : 'https://dbacademy.vercel.app/certificates';
    const subject = `¡Felicidades! Completaste ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#22c55e;color:#052e16;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Curso Completado</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">¡Felicidades, ${safeName}!</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Has completado exitosamente el curso <strong>${safeCourse}</strong>. Tu esfuerzo y dedicación dieron resultado.</p>
${safeCode ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px 20px;margin-bottom:24px;"><p style="margin:0;font-size:13px;color:#166534;">Código de verificación del certificado:</p><p style="margin:6px 0 0;font-size:18px;font-weight:700;color:#166534;letter-spacing:.04em;">${safeCode}</p></div>` : ''}
<div style="text-align:center;margin-bottom:20px;">
<a href="${escapeEmailHtml(certUrl)}" style="display:inline-block;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:8px;">Ver mis certificados</a>
</div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo automático de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">© ${new Date().getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `¡Felicidades ${params.studentName}! Completaste el curso "${params.courseTitle}" en DB-ACADEMY.${params.verificationCode ? `\nCódigo de verificación: ${params.verificationCode}` : ''}`;
    return { subject, html, text };
  }

  function buildGiftCardDeliveryEmailContent(params: {
    buyerName: string;
    buyerEmail: string;
    courseTitle: string;
    giftCardCode: string;
    amountCents: number;
    currency: string;
  }) {
    const safeName = escapeEmailHtml(params.buyerName || 'Cliente');
    const safeCourse = escapeEmailHtml(params.courseTitle || 'Curso');
    const safeCode = escapeEmailHtml(params.giftCardCode || '');
    const amountLabel = `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const appBaseUrl = (process.env.APP_URL && !process.env.APP_URL.includes('MY_APP_URL')) ? process.env.APP_URL.replace(/\/+$/, '') : '';
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : 'https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png';
    const redeemUrl = appBaseUrl ? `${appBaseUrl}/` : 'https://dbacademy.vercel.app/';
    const subject = `Tu Gift Card de DB-ACADEMY: ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#f59e0b;color:#111827;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Gift Card</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">Tu Gift Card está lista</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Hola <strong>${safeName}</strong>,<br>Tu pago fue confirmado y generamos tu Gift Card para el curso <strong>${safeCourse}</strong>.</p>
<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:20px 24px;margin-bottom:24px;text-align:center;">
<p style="margin:0;font-size:13px;color:#92400e;">Código de tu Gift Card</p>
<p style="margin:10px 0 0;font-size:28px;font-weight:800;color:#92400e;letter-spacing:.06em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${safeCode}</p>
<p style="margin:10px 0 0;font-size:13px;color:#92400e;">Valor: ${amountLabel}</p>
</div>
<p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">Para canjearla, crea una cuenta o inicia sesión en DB-ACADEMY y usa el código en el checkout del curso.</p>
<div style="text-align:center;margin-bottom:20px;">
<a href="${escapeEmailHtml(redeemUrl)}" style="display:inline-block;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:8px;">Ir a DB-ACADEMY</a>
</div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo automático de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">© ${new Date().getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `Tu Gift Card de DB-ACADEMY\nHola ${params.buyerName}\nCurso: ${params.courseTitle}\nCódigo: ${params.giftCardCode}\nValor: ${amountLabel}\nCanjea tu código iniciando sesión en DB-ACADEMY: ${redeemUrl}`;
    return { subject, html, text };
  }

  app.post('/api/notifications/payment-receipt', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    if (!checkRateLimit(`payment_receipt:${auth.uid}`, 20, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Límite de notificaciones alcanzado.' }); return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const to = (auth.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { res.json({ ok: true, emailed: false, reason: 'Sin email válido del usuario' }); return; }
    const courseTitle = String(body.courseTitle || 'Curso').trim().slice(0, 140);
    const amountCents = Math.max(0, Math.round(Number(body.amountCents || 0)));
    const currency = String(body.currency || 'DOP').trim().slice(0, 8).toUpperCase();
    const gateway = String(body.gateway || 'pago').trim().slice(0, 32);
    const transactionRef = String(body.transactionRef || '').trim().slice(0, 120);
    const dedupeKey = `pay:${auth.uid}:${transactionRef || courseTitle}:${amountCents}`;
    if (sentEnrollmentEmailIds.has(dedupeKey)) { res.json({ ok: true, emailed: false, deduplicated: true }); return; }
    try {
      const content = buildPaymentReceiptEmailContent({ studentName: String(body.studentName || auth.email || 'Estudiante').slice(0, 100), studentEmail: to, courseTitle, amountCents, currency, gateway, transactionRef });
      const result = await sendTransactionalEmail({ to, ...content });
      if (result.sent) { sentEnrollmentEmailIds.add(dedupeKey); if (sentEnrollmentEmailIds.size > 5000) sentEnrollmentEmailIds.clear(); }
      res.json({ ok: true, emailed: result.sent, provider: result.provider, ...(result.reason ? { reason: result.reason } : {}) });
    } catch (err) {
      res.json({ ok: true, emailed: false, reason: err instanceof Error ? err.message : 'Error enviando correo' });
    }
  });

  app.post('/api/notifications/course-completed', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    if (!checkRateLimit(`course_completed:${auth.uid}`, 20, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Límite de notificaciones alcanzado.' }); return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const to = (auth.email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) { res.json({ ok: true, emailed: false, reason: 'Sin email válido del usuario' }); return; }
    const courseId = String(body.courseId || '').trim().slice(0, 128);
    const courseTitle = String(body.courseTitle || 'Curso').trim().slice(0, 140);
    const verificationCode = String(body.verificationCode || '').trim().slice(0, 64);
    const dedupeKey = `done:${auth.uid}:${courseId}`;
    if (sentEnrollmentEmailIds.has(dedupeKey)) { res.json({ ok: true, emailed: false, deduplicated: true }); return; }
    try {
      const content = buildCourseCompletedEmailContent({ studentName: String(body.studentName || auth.email || 'Estudiante').slice(0, 100), courseTitle, verificationCode });
      const result = await sendTransactionalEmail({ to, ...content });
      if (result.sent) { sentEnrollmentEmailIds.add(dedupeKey); if (sentEnrollmentEmailIds.size > 5000) sentEnrollmentEmailIds.clear(); }
      res.json({ ok: true, emailed: result.sent, provider: result.provider, ...(result.reason ? { reason: result.reason } : {}) });
    } catch (err) {
      res.json({ ok: true, emailed: false, reason: err instanceof Error ? err.message : 'Error enviando correo' });
    }
  });

  app.post('/api/notifications/enrollment', async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;

    if (!checkRateLimit(`enroll_email:${auth.uid}`, 15, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Límite de notificaciones de matrícula alcanzado.' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const courseId = String(body.courseId || '').trim().slice(0, 128);
    const courseTitle = String(body.courseTitle || '').trim().slice(0, 140);
    if (!courseId || !courseTitle) {
      res.status(400).json({ error: 'courseId y courseTitle son obligatorios.' });
      return;
    }

    const enrollmentId = String(body.enrollmentId || `${courseId}_${auth.uid}`).trim().slice(0, 180);
    const studentEmail = (auth.email || String(body.studentEmail || '')).trim().slice(0, 200);
    const studentName = String(body.studentName || studentEmail || 'Estudiante').trim().slice(0, 100);
    const gateway = String(body.gateway || 'free').trim().slice(0, 32);
    const currency = String(body.currency || 'DOP').trim().slice(0, 8).toUpperCase();
    const amountCents = Math.max(0, Math.round(Number(body.amountCents || 0)));
    const couponCode = typeof body.couponCode === 'string' ? body.couponCode.trim().slice(0, 40) : undefined;

    if (sentEnrollmentEmailIds.has(enrollmentId)) {
      res.json({ ok: true, emailed: false, deduplicated: true, recipient: getAdminNotificationRecipient() });
      return;
    }
    if (sentEnrollmentEmailIds.size >= 5000) {
      sentEnrollmentEmailIds.clear();
    }
    sentEnrollmentEmailIds.add(enrollmentId);

    broadcastEvent({
      type: 'NEW_ENROLLMENT',
      scope: 'global',
      enrollmentId,
      courseId,
      courseTitle,
      studentId: auth.uid,
      studentName,
      studentEmail,
      gateway,
      amountCents,
      currency,
    });

    const recipient = getAdminNotificationRecipient();
    try {
      const content = buildEnrollmentEmailContent({
        studentName,
        studentEmail,
        studentId: auth.uid,
        courseTitle,
        courseId,
        gateway,
        amountCents,
        currency,
        couponCode,
      });
      const result = await sendTransactionalEmail({
        to: recipient,
        ...content,
      });
      if (!result.sent) {
        console.info(`[enrollment-email] Matrícula ${enrollmentId} registrada sin envío SMTP/Resend (${result.reason})`);
      }
      res.json({
        ok: true,
        emailed: result.sent,
        provider: result.provider,
        recipient,
        ...(result.reason ? { reason: result.reason } : {}),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error enviando correo de inscripción';
      console.error('[enrollment-email] Error al enviar notificación:', msg);
      res.json({
        ok: true,
        emailed: false,
        provider: getEmailProviderStatus().provider,
        recipient,
        reason: msg,
      });
    }
  });

  app.get('/api/admin/email-status', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    res.json(getEmailProviderStatus());
  });

  app.post('/api/admin/test-enrollment-email', async (req, res) => {
    if (!(await requireAdmin(req, res))) return;
    if (!checkRateLimit('admin_test_email', 10, 60 * 60 * 1000)) {
      res.status(429).json({ error: 'Espera unos minutos antes de enviar otro correo de prueba.' });
      return;
    }

    const status = getEmailProviderStatus();
    if (!status.configured) {
      res.status(400).json({
        error: 'Falta configurar SMTP_USER y SMTP_PASS (contraseña de aplicación de Gmail) o RESEND_API_KEY en Settings → Secrets.',
        ...status,
      });
      return;
    }

    try {
      const content = buildEnrollmentEmailContent({
        studentName: 'Alumno de Prueba',
        studentEmail: 'prueba@dbacademy.com',
        studentId: 'test-student',
        courseTitle: 'Excel Intermedio: Funciones Avanzadas',
        courseId: 'excel-intermedio-01',
        gateway: 'free',
        amountCents: 0,
        currency: 'DOP',
        isTest: true,
      });
      const result = await sendTransactionalEmail({
        to: status.recipient,
        ...content,
      });
      res.json({
        ok: true,
        emailed: result.sent,
        provider: result.provider,
        recipient: status.recipient,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo enviar el correo de prueba.';
      res.status(502).json({ error: msg, provider: status.provider, recipient: status.recipient });
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Ruta API no encontrada' });
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const server = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server, path: '/vite-ws' },
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname;
    if (pathname === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    let currentClient: SyncClient | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as Record<string, unknown>;
        if (msg.type === 'IDENTIFY' && typeof msg.uid === 'string' && typeof msg.deviceId === 'string') {
          currentClient = {
            ws,
            uid: msg.uid,
            deviceId: msg.deviceId,
            deviceLabel: typeof msg.deviceLabel === 'string' ? msg.deviceLabel : 'Web Browser',
            role: typeof msg.role === 'string' ? msg.role : 'student',
            connectedAt: new Date().toISOString(),
          };
          clients.add(currentClient);
          broadcastPresence(currentClient.uid);
          return;
        }

        if (!currentClient) return;

        if (msg.type === 'SYNC_PREFS' || msg.type === 'TASK_UPDATED') {
          broadcastEvent(msg, currentClient.uid);
          return;
        }

        if (
          msg.type === 'PROGRESS_UPDATED' ||
          msg.type === 'FORUM_POSTED' ||
          msg.type === 'CERTIFICATE_ISSUED' ||
          msg.type === 'CALENDAR_ALERT'
        ) {
          broadcastEvent({ ...msg, scope: 'global', senderUid: currentClient.uid });
          if (msg.type === 'PROGRESS_UPDATED' && typeof msg.instructorId === 'string') {
            void dispatchWebhooks(msg.instructorId, 'module.completed', msg);
          }
          if (msg.type === 'CERTIFICATE_ISSUED' && typeof msg.instructorId === 'string') {
            void dispatchWebhooks(msg.instructorId, 'certificate.issued', msg);
          }
          return;
        }

        if (msg.type === 'GIFT_CARD_REDEEMED') {
          const eventPayload = {
            type: 'GIFT_CARD_REDEEMED',
            cardCode: typeof msg.cardCode === 'string' ? msg.cardCode.slice(0, 64) : '',
            courseId: typeof msg.courseId === 'string' ? msg.courseId.slice(0, 128) : '',
            courseTitle: typeof msg.courseTitle === 'string' ? msg.courseTitle.slice(0, 140) : '',
            instructorId: typeof msg.instructorId === 'string' ? msg.instructorId.slice(0, 128) : '',
            amountAppliedCents: typeof msg.amountAppliedCents === 'number' ? msg.amountAppliedCents : 0,
            currency: typeof msg.currency === 'string' ? msg.currency.slice(0, 8) : 'DOP',
            senderUid: currentClient.uid,
          };
          broadcastEvent({ ...eventPayload, scope: 'user' }, currentClient.uid);
          if (eventPayload.instructorId && eventPayload.instructorId !== currentClient.uid) {
            broadcastEvent({ ...eventPayload, scope: 'user' }, eventPayload.instructorId);
          }
          for (const client of clients) {
            if (
              client.ws.readyState === WebSocket.OPEN &&
              client.role === 'instructor' &&
              client.uid !== currentClient.uid &&
              client.uid !== eventPayload.instructorId
            ) {
              client.ws.send(JSON.stringify({ ...eventPayload, serverTimestamp: new Date().toISOString() }));
            }
          }
          if (eventPayload.instructorId) {
            void dispatchWebhooks(eventPayload.instructorId, 'gift_card.redeemed', eventPayload);
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      if (currentClient) {
        const uid = currentClient.uid;
        clients.delete(currentClient);
        broadcastPresence(uid);
      }
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`DB Academy R.D LMS server listening on http://0.0.0.0:${PORT}`);
  });
}

if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
