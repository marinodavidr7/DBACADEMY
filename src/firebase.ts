import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
  type FirestoreSettings,
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
const firebaseConfig = {
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  firestoreDatabaseId: import.meta.env.VITE_FIREBASE_FIRESTORE_DATABASE_ID || '(default)',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || '',
  oAuthClientId: import.meta.env.VITE_FIREBASE_OAUTH_CLIENT_ID || '',
  recaptchaSiteKey: import.meta.env.VITE_FIREBASE_RECAPTCHA_SITE_KEY || '',
};

if (import.meta.env.DEV) {
  const missing = Object.entries({
    VITE_FIREBASE_PROJECT_ID: firebaseConfig.projectId,
    VITE_FIREBASE_APP_ID: firebaseConfig.appId,
    VITE_FIREBASE_API_KEY: firebaseConfig.apiKey,
    VITE_FIREBASE_AUTH_DOMAIN: firebaseConfig.authDomain,
  }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length > 0) {
    console.warn(`[firebase] Faltan variables de entorno: ${missing.join(', ')}`);
  }
}

const app = initializeApp(firebaseConfig);

function initDb(): Firestore {
  const settings: FirestoreSettings = {
    experimentalAutoDetectLongPolling: true,
    ignoreUndefinedProperties: true,
  };
  try {
    return initializeFirestore(app, settings, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = initDb();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
export const storage = getStorage(app);

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_AUTH_SETTINGS_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`;

export const AUTHORIZED_ADMIN_EMAILS = [
  'marinodavidr7@gmail.com',
  'oscarmuse.dbacademy@gmail.com',
] as const;

export const AUTHORIZED_ADMIN_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];

export function isAuthorizedAdminEmail(email?: string | null): boolean {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && AUTHORIZED_ADMIN_EMAILS.includes(normalized as (typeof AUTHORIZED_ADMIN_EMAILS)[number]));
}

export function isPlaceholderCampusEmail(email?: string | null): boolean {
  if (!email) return true;
  const normalized = email.trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'user@dbacademy.campus' ||
    normalized === 'estudiante@dbacademy.app' ||
    normalized === 'user@dbacademy.app' ||
    normalized.endsWith('@dbacademy.campus')
  );
}

export function resolveFirebaseUserEmail(firebaseUser?: User | null): string {
  if (!firebaseUser) return '';
  if (!isPlaceholderCampusEmail(firebaseUser.email)) {
    return firebaseUser.email!.trim().slice(0, 200);
  }
  const providerMatch = firebaseUser.providerData?.find(
    (p) => !isPlaceholderCampusEmail(p?.email)
  );
  if (providerMatch?.email) {
    return providerMatch.email.trim().slice(0, 200);
  }
  return '';
}

export async function assertPlatformAdminWrite(
  actionLabel: string,
  sessionUser?: User | null
): Promise<User> {
  const currentUser = auth.currentUser ?? sessionUser ?? null;
  if (!currentUser) {
    throw new Error(
      `Acceso denegado (${actionLabel}): se requiere una cuenta administradora autorizada.`
    );
  }
  if (sessionUser && currentUser.uid !== sessionUser.uid) {
    throw new Error(
      `Acceso denegado (${actionLabel}): la sesión activa no coincide con el usuario autenticado.`
    );
  }
  if (!isAuthorizedAdminEmail(currentUser.email)) {
    throw new Error(
      `Permiso denegado (${actionLabel}): se requiere una cuenta administradora autorizada.`
    );
  }

  const tokenResult = await currentUser.getIdTokenResult();
  const claimEmail =
    typeof tokenResult.claims.email === 'string'
      ? tokenResult.claims.email
      : currentUser.email;

  if (!isAuthorizedAdminEmail(claimEmail)) {
    throw new Error(
      `Validación de token denegada (${actionLabel}): se requiere una cuenta administradora autorizada.`
    );
  }

  return currentUser;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  // Log completo solo en consola (incluye contexto de auth para depuración).
  console.error('Firestore Error:', errInfo);
  // No exponer authInfo/email/IDs en el mensaje mostrado al usuario.
  throw new Error(JSON.stringify({ error: errInfo.error, operationType, path }));
}

export function isFirestoreOfflineError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = (
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : ''
  ).toLowerCase();
  const name = error instanceof Error ? error.name.toLowerCase() : '';
  const code =
    error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  return (
    name === 'aborterror' ||
    msg.includes('the client is offline') ||
    msg.includes("backend didn't respond") ||
    msg.includes('networkerror when attempting to fetch resource') ||
    msg.includes('failed to fetch') ||
    msg.includes('load failed') ||
    msg.includes('network request failed') ||
    msg.includes('the internet connection appears to be offline') ||
    msg.includes('err_network') ||
    msg.includes('the operation was aborted') ||
    msg.includes('429') ||
    msg.includes('rate exceeded') ||
    msg.includes('too many requests') ||
    code === 'unavailable'
  );
}

export async function testConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
      return false;
    }
    return true;
  }
}

void testConnection();
