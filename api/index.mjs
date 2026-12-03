// server.ts
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import nodemailer from "nodemailer";
import Stripe from "stripe";
import { WebSocket, WebSocketServer } from "ws";

// src/lib/supabase/serverClient.ts
import { createClient } from "@supabase/supabase-js";

// src/lib/supabase/utils.ts
function pkFor(table) {
  if (table === "users" || table === "users_private") return "uid";
  if (table === "settings") return "key";
  return "id";
}
function toSnake(key) {
  if (!/[A-Z]/.test(key)) return key;
  return key.replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2").replace(/([a-z\d])([A-Z])/g, "$1_$2").toLowerCase();
}
function snakeToCamel(key) {
  return key.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function cleanWriteValue(v) {
  if (v && typeof v === "object" && v.__serverTimestamp === true) return nowIso();
  if (v instanceof Date) return v.toISOString();
  if (v && typeof v === "object" && typeof v.toDate === "function") {
    return v.toDate().toISOString();
  }
  if (Array.isArray(v)) return v.map(cleanWriteValue);
  if (v && typeof v === "object" && !(v instanceof Uint8Array)) {
    const out = {};
    for (const k of Object.keys(v)) out[k] = cleanWriteValue(v[k]);
    return out;
  }
  return v;
}
function cleanWrite(data) {
  const out = {};
  for (const k of Object.keys(data ?? {})) {
    const key = toSnake(k);
    out[key === "id" ? "id" : key] = cleanWriteValue(data[k]);
  }
  return out;
}
function rowToSnapshot(row, table = "unknown_table") {
  const pk = pkFor(table);
  const rowId = row ? String(row[pk] ?? row.id ?? "") : "";
  const out = {};
  if (row) {
    for (const key of Object.keys(row)) {
      out[snakeToCamel(key)] = row[key];
    }
    out.id = rowId;
    if (pk !== "id") out[snakeToCamel(pk)] = rowId;
  }
  return {
    id: rowId,
    data: () => out,
    exists: () => Boolean(row),
    ref: { id: rowId, _table: table }
  };
}

// src/lib/supabase/serverClient.ts
var client = null;
function getSupabaseServerEnv() {
  const url = process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || "";
  const key = process.env.SUPABASE_SERVICE_KEY?.trim() || process.env.SUPABASE_SECRET_KEY?.trim() || "";
  return { url, key };
}
function isSupabaseAdminConfigured() {
  const { url, key } = getSupabaseServerEnv();
  return Boolean(url && key);
}
function getSupabaseServiceClient() {
  const { url, key } = getSupabaseServerEnv();
  if (!url || !key) {
    throw new Error(
      "DBACADEMY server: falta SUPABASE_URL o una clave de servicio (SUPABASE_SERVICE_KEY o SUPABASE_SECRET_KEY). Env, sin imprimir valores."
    );
  }
  if (!client) {
    client = createClient(url, key, { auth: { autoRefreshToken: false } });
  }
  return client;
}
function applyFilter(q, f) {
  const col = toSnake(f[0]);
  switch (f[1]) {
    case "==":
      return q.eq(col, f[2]);
    case "!=":
      return q.neq(col, f[2]);
    case ">":
      return q.gt(col, f[2]);
    case "<":
      return q.lt(col, f[2]);
    case ">=":
      return q.gte(col, f[2]);
    case "<=":
      return q.lte(col, f[2]);
    case "in":
      return q.in(col, f[2]);
    default:
      throw new Error(`serverClient: operador '${f[1]}' no soportado`);
  }
}
function queryRows(table, opts = {}) {
  let q = getSupabaseServiceClient().from(table).select("*");
  for (const f of opts.where ?? []) q = applyFilter(q, f);
  for (const o of opts.orderBy ?? []) q = q.order(toSnake(o.col), { ascending: o.dir === "asc" });
  if (opts.limitN) q = q.limit(opts.limitN);
  return q.then((res) => {
    if (res.error) throw new Error(`Supabase server ${table}.select: ${res.error.message}`);
    return res.data ?? [];
  });
}
function serverDocGet(table, id) {
  const pk = pkFor(table);
  return queryRows(table, { where: [[pk, "==", id]], limitN: 1 }).then((rows) => rowToSnapshot(rows[0] ?? null, table));
}
function extractMissingColumn(message) {
  if (!message) return null;
  const match = message.match(/Could not find the '([^']+)' column of '[^']+' in the schema cache/i);
  return match?.[1] ?? null;
}
function sanitizeServerPayload(table, payload) {
  if (table === "courses") {
    delete payload.tags;
  }
  return payload;
}
async function serverDocSet(table, id, data) {
  const pk = pkFor(table);
  const payload = sanitizeServerPayload(table, cleanWrite(data));
  payload[pk] = id;
  if (pk !== "id") delete payload.id;
  for (let attempt = 0; attempt < 6; attempt++) {
    const { error } = await getSupabaseServiceClient().from(table).upsert(payload, { onConflict: pk });
    if (!error) return;
    const missingCol = extractMissingColumn(error.message);
    if (missingCol && missingCol !== pk && missingCol in payload) {
      delete payload[missingCol];
      continue;
    }
    throw new Error(`Supabase server ${table}.set(${id}): ${error.message}`);
  }
}
async function serverDocUpdate(table, id, data) {
  const pk = pkFor(table);
  const payload = sanitizeServerPayload(table, cleanWrite(data));
  if (pk !== "id") delete payload.id;
  for (let attempt = 0; attempt < 6; attempt++) {
    const { error } = await getSupabaseServiceClient().from(table).update(payload).eq(pk, id).select(pk);
    if (!error) return;
    const missingCol = extractMissingColumn(error.message);
    if (missingCol && missingCol !== pk && missingCol in payload) {
      delete payload[missingCol];
      continue;
    }
    throw new Error(`Supabase server ${table}.update(${id}): ${error.message}`);
  }
}
async function serverDocDelete(table, id) {
  const pk = pkFor(table);
  const { error } = await getSupabaseServiceClient().from(table).delete().eq(pk, id);
  if (error) throw new Error(`Supabase server ${table}.delete(${id}): ${error.message}`);
}
function makeCollection(table, opts = {}) {
  return {
    doc(id) {
      return {
        id,
        get: () => serverDocGet(table, id),
        set: (data, _options) => serverDocSet(table, id, data),
        update: (data) => serverDocUpdate(table, id, data),
        delete: () => serverDocDelete(table, id)
      };
    },
    where(col, op, val) {
      return makeCollection(table, { ...opts, where: [...opts.where ?? [], [col, op, val]] });
    },
    orderBy(col, dir = "asc") {
      return makeCollection(table, { ...opts, orderBy: [...opts.orderBy ?? [], { col, dir }] });
    },
    limit(n) {
      return makeCollection(table, { ...opts, limitN: n });
    },
    async get() {
      const rows = await queryRows(table, opts);
      const docs = rows.map((r) => rowToSnapshot(r, table));
      return { docs, empty: docs.length === 0 };
    }
  };
}
async function runTransaction(fn, _tx) {
  const tx = {
    get: (ref) => serverDocGet(ref._table, ref.id),
    set: (ref, data) => serverDocSet(ref._table, ref.id, data),
    update: (ref, data) => serverDocUpdate(ref._table, ref.id, data),
    delete: (ref) => serverDocDelete(ref._table, ref.id)
  };
  return fn(tx);
}
function serverBatch() {
  const ops = [];
  return {
    update(ref, data) {
      ops.push({ type: "update", ref, data: cleanWrite(data) });
      return this;
    },
    delete(ref) {
      ops.push({ type: "delete", ref });
      return this;
    },
    async commit() {
      for (const op of ops) {
        if (op.type === "delete") await serverDocDelete(op.ref._table, op.ref.id);
        else if (op.type === "set") await serverDocSet(op.ref._table, op.ref.id, op.data);
        else await serverDocUpdate(op.ref._table, op.ref.id, op.data);
      }
    }
  };
}
var serverDb = {
  collection(table) {
    return makeCollection(table);
  },
  runTransaction,
  batch: () => serverBatch()
};

// src/services/legalDocuments.ts
var LEGAL_DOCUMENTS = [
  {
    slug: "terminos",
    file: "TERMINOS-Y-CONDICIONES.md",
    title: "T\xE9rminos y Condiciones de Uso",
    version: "v1.2-2026",
    lawRef: "Ley 358-05 \xB7 Ley 126-02 \xB7 Ley 172-13",
    description: "Contrato de adhesi\xF3n, pagos, propiedad intelectual y jurisdicci\xF3n en RD."
  },
  {
    slug: "privacidad",
    file: "POLITICA-DE-PRIVACIDAD.md",
    title: "Pol\xEDtica de Privacidad",
    version: "v1.2-2026",
    lawRef: "Constituci\xF3n art. 44 \xB7 Ley 172-13",
    description: "Datos tratados, finalidades, transferencias, conservaci\xF3n y derechos ARCO."
  },
  {
    slug: "cookies",
    file: "POLITICA-DE-COOKIES.md",
    title: "Pol\xEDtica de Cookies",
    version: "v1.1-2026",
    lawRef: "Ley 172-13 \xB7 Ley 53-07 \xB7 Ley 310-14",
    description: "Categor\xEDas de cookies, consentimiento previo, revocaci\xF3n y recursos de terceros."
  },
  {
    slug: "reembolsos",
    file: "POLITICA-CANCELACION-REEMBOLSOS.md",
    title: "Cancelaci\xF3n y Reembolsos",
    version: "v1.1-2026",
    lawRef: "Ley 358-05",
    description: "Garant\xEDa de satisfacci\xF3n, exclusiones y plazos de acreditaci\xF3n."
  },
  {
    slug: "uso-aceptable",
    file: "POLITICA-USO-ACEPTABLE.md",
    title: "Uso Aceptable y Retiro de Contenido",
    version: "v1.0-2026",
    lawRef: "Ley 65-00 \xB7 Ley 20-00 \xB7 Ley 53-07",
    description: "Conducta en foros/tareas y procedimiento de notificaci\xF3n y retiro."
  },
  {
    slug: "dpa",
    file: "ACUERDO-ENCARGADO-TRATAMIENTO.md",
    title: "Acuerdo de Encargado de Tratamiento (DPA)",
    version: "v1.0-2026",
    lawRef: "Ley 172-13 \xB7 Ley 126-02",
    description: "Anexo B2B de instrucciones, subencargados, seguridad y transferencias."
  },
  {
    slug: "auditoria",
    file: "INFORME-AUDITORIA.md",
    title: "Informe de Auditor\xEDa Legal-T\xE9cnica",
    version: "25-nov-2026",
    lawRef: "Auditor\xEDa interna",
    description: "Hallazgos, matriz de riesgos y puntos de revisi\xF3n profesional."
  }
];
var getLegalDocumentByFile = (file) => LEGAL_DOCUMENTS.find((doc) => doc.file.toLowerCase() === String(file || "").toLowerCase());

// src/server/museApi.ts
var RATE_LIMIT = 100;
var WRITE_RATE_LIMIT = 30;
var RATE_WINDOW_MS = 6e4;
var rateBuckets = /* @__PURE__ */ new Map();
var writeRateBuckets = /* @__PURE__ */ new Map();
function sendError(res, status, code, message) {
  return res.status(status).json({ error: { code, message } });
}
function getApiKeys() {
  const raw = [
    process.env.MUSE_API_KEYS,
    process.env.MUSE_API_KEY,
    process.env.MUSE_API_KEY_READ
  ].filter(Boolean).join(",");
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}
function getWriteApiKeys() {
  const raw = [process.env.MUSE_API_KEYS_WRITE, process.env.MUSE_API_KEY_WRITE].filter(Boolean).join(",");
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}
function keyFingerprint(key) {
  return key.length > 8 ? `${key.slice(0, 4)}...${key.slice(-4)}` : "****";
}
function auditWrite(req, action, resource, ok, detail) {
  const key = String(req.header("X-API-Key") || "").trim();
  const entry = {
    ts: (/* @__PURE__ */ new Date()).toISOString(),
    action,
    resource,
    ok,
    key: keyFingerprint(key),
    ip: req.ip,
    detail: detail ?? null
  };
  console.info("[muse-audit]", JSON.stringify(entry));
}
function checkRate(bucketMap, key, limit, res) {
  const now = Date.now();
  const bucket = bucketMap.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucketMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1e3));
    res.setHeader("Retry-After", String(retrySec));
    sendError(res, 429, "RATE_LIMITED", `Rate limit exceeded. Try again in ${retrySec}s.`);
    return false;
  }
  return true;
}
function museAuth(req, res, next) {
  const provided = String(req.header("X-API-Key") || "").trim();
  if (!provided) return sendError(res, 401, "UNAUTHORIZED", "Missing X-API-Key header.");
  const keys = [...getApiKeys(), ...getWriteApiKeys()];
  if (keys.length === 0) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Muse API keys are not configured on the server.");
  if (!keys.includes(provided)) return sendError(res, 401, "UNAUTHORIZED", "Invalid API key.");
  if (!checkRate(rateBuckets, provided, RATE_LIMIT, res)) return;
  return next();
}
function museWriteAuth(req, res, next) {
  const provided = String(req.header("X-API-Key") || "").trim();
  if (!provided) return sendError(res, 401, "UNAUTHORIZED", "Missing X-API-Key header.");
  const keys = getWriteApiKeys();
  if (keys.length === 0) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Muse write API keys are not configured on the server.");
  if (!keys.includes(provided)) return sendError(res, 403, "FORBIDDEN", "API key does not have write permission.");
  if (!checkRate(writeRateBuckets, provided, WRITE_RATE_LIMIT, res)) return;
  return next();
}
function parsePagination(req) {
  const limitRaw = Number(req.query.limit ?? 20);
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.floor(limitRaw))) : 20;
  let offset = 0;
  const cursor = String(req.query.cursor ?? "").trim();
  if (cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
      if (Number.isFinite(decoded?.offset) && decoded.offset >= 0) offset = Math.floor(decoded.offset);
    } catch {
    }
  }
  return { limit, offset };
}
function nextCursor(offset, limit, total) {
  const next = offset + limit;
  if (next >= total) return null;
  return Buffer.from(JSON.stringify({ offset: next }), "utf8").toString("base64url");
}
function pickCourse(c) {
  return {
    id: c.id,
    title: c.title,
    subtitle: c.subtitle ?? null,
    description: c.description ?? null,
    category: c.category ?? null,
    level: c.level ?? null,
    published: !!c.published,
    price_cents: c.price_cents ?? c.priceCents ?? 0,
    currency: c.currency ?? "DOP",
    cover_image: c.cover_image ?? c.coverImage ?? null,
    instructor_name: c.instructor_name ?? c.instructorName ?? null,
    modules_count: c.modules_count ?? c.modulesCount ?? 0,
    total_lessons: c.total_lessons ?? c.totalLessons ?? 0,
    technologies: Array.isArray(c.technologies) ? c.technologies : [],
    updated_at: c.updated_at ?? c.updatedAt ?? null
  };
}
function pickModule(m, index) {
  const lessons = Array.isArray(m?.lessons) ? m.lessons : [];
  return {
    id: m?.id ?? `module-${index + 1}`,
    title: m?.title ?? `M\xF3dulo ${index + 1}`,
    order: index + 1,
    lessons_count: lessons.length,
    duration_minutes: m?.durationMinutes ?? m?.duration_minutes ?? null
  };
}
function pickLesson(l, index, moduleId) {
  return {
    id: l?.id ?? `lesson-${index + 1}`,
    module_id: moduleId ?? null,
    title: l?.title ?? `Lecci\xF3n ${index + 1}`,
    order: index + 1,
    type: l?.type ?? "text",
    status: l?.status ?? "draft",
    duration_minutes: l?.durationMinutes ?? l?.duration_minutes ?? null,
    summary: l?.summary ?? null,
    content: l?.content ?? null,
    materials: Array.isArray(l?.materials) ? l.materials : []
  };
}
function normalizeText(v) {
  return String(v ?? "").toLowerCase();
}
async function getCourses() {
  const sb = getSupabaseServiceClient();
  const { data, error } = await sb.from("courses").select("*").order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}
function findModuleAndCourse(courses, moduleId) {
  for (const c of courses) {
    const modules = Array.isArray(c.modules) ? c.modules : [];
    for (let i = 0; i < modules.length; i++) {
      if (String(modules[i]?.id) === moduleId) return { course: c, module: modules[i], moduleIndex: i };
    }
  }
  return null;
}
function findLesson(courses, lessonId) {
  for (const c of courses) {
    const modules = Array.isArray(c.modules) ? c.modules : [];
    for (let mi = 0; mi < modules.length; mi++) {
      const lessons = Array.isArray(modules[mi]?.lessons) ? modules[mi].lessons : [];
      for (let li = 0; li < lessons.length; li++) {
        if (String(lessons[li]?.id) === lessonId) {
          return { course: c, module: modules[mi], moduleIndex: mi, lesson: lessons[li], lessonIndex: li };
        }
      }
    }
  }
  return null;
}
function pickPublicProfile(p) {
  return {
    slug: p.slug,
    full_name: p.full_name ?? null,
    headline: p.headline ?? null,
    bio: p.bio ?? null,
    location: p.location ?? null,
    website_url: p.website_url ?? null,
    profile_image_url: p.profile_image_url ?? null,
    cover_image_url: p.cover_image_url ?? null,
    is_public: !!p.is_public,
    status: p.status ?? null,
    updated_at: p.updated_at ?? null
  };
}
function pickCertification(c) {
  return {
    id: c.id,
    title: c.title ?? null,
    issuer: c.issuer ?? null,
    issue_date: c.issue_date ?? null,
    expiration_date: c.expiration_date ?? null,
    credential_id: c.credential_id ?? null,
    credential_url: c.credential_url ?? null,
    image_url: c.image_url ?? null,
    verification_status: c.verification_status ?? null
  };
}
function registerMuseApi(app2) {
  app2.use("/api/v1/courses", museAuth);
  app2.use("/api/v1/modules", museAuth);
  app2.use("/api/v1/lessons", museAuth);
  app2.use("/api/v1/search", museAuth);
  app2.use("/api/v1/students", museAuth);
  app2.use("/api/v1/catalog", museAuth);
  app2.get("/api/v1/courses", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const { limit, offset } = parsePagination(req);
      const q = normalizeText(req.query.q || req.query.topic || "");
      const level = normalizeText(req.query.level || "");
      const category = normalizeText(req.query.category || "");
      let courses = await getCourses();
      if (level) courses = courses.filter((c) => normalizeText(c.level) === level);
      if (category) courses = courses.filter((c) => normalizeText(c.category).includes(category));
      if (q) courses = courses.filter((c) => [c.title, c.subtitle, c.description, c.category, c.level, ...Array.isArray(c.technologies) ? c.technologies : []].some((v) => normalizeText(v).includes(q)));
      const total = courses.length;
      const items = courses.slice(offset, offset + limit).map(pickCourse);
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/courses/:id", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const courses = await getCourses();
      const course = courses.find((c) => String(c.id) === String(req.params.id));
      if (!course) return sendError(res, 404, "NOT_FOUND", "Course not found.");
      return res.json({ data: pickCourse(course) });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/courses/:id/modules", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses();
      const course = courses.find((c) => String(c.id) === String(req.params.id));
      if (!course) return sendError(res, 404, "NOT_FOUND", "Course not found.");
      const modules = Array.isArray(course.modules) ? course.modules : [];
      const total = modules.length;
      const items = modules.slice(offset, offset + limit).map((m, i) => pickModule(m, offset + i));
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/modules/:id/lessons", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses();
      const found = findModuleAndCourse(courses, String(req.params.id));
      if (!found) return sendError(res, 404, "NOT_FOUND", "Module not found.");
      const lessons = Array.isArray(found.module?.lessons) ? found.module.lessons : [];
      const total = lessons.length;
      const items = lessons.slice(offset, offset + limit).map((l, i) => pickLesson(l, offset + i, String(found.module?.id)));
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/lessons/:id", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const courses = await getCourses();
      const found = findLesson(courses, String(req.params.id));
      if (!found) return sendError(res, 404, "NOT_FOUND", "Lesson not found.");
      return res.json({ data: { ...pickLesson(found.lesson, found.lessonIndex, String(found.module?.id)), course_id: found.course.id, course_title: found.course.title, module_title: found.module?.title ?? null } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/search", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const q = normalizeText(req.query.q || "");
      if (!q) return sendError(res, 400, "BAD_REQUEST", "Query parameter q is required.");
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses();
      const results = [];
      for (const c of courses) {
        const courseHay = [c.title, c.subtitle, c.description, c.category, c.level, ...Array.isArray(c.technologies) ? c.technologies : []].map(normalizeText).join(" ");
        if (courseHay.includes(q)) results.push({ type: "course", id: c.id, title: c.title, snippet: c.subtitle || c.description || null, course_id: c.id });
        const modules = Array.isArray(c.modules) ? c.modules : [];
        for (const m of modules) {
          const lessons = Array.isArray(m?.lessons) ? m.lessons : [];
          for (const l of lessons) {
            const hay = [l?.title, l?.summary, l?.content].map(normalizeText).join(" ");
            if (hay.includes(q)) results.push({ type: "lesson", id: l?.id, title: l?.title, snippet: l?.summary || null, course_id: c.id, course_title: c.title, module_id: m?.id, module_title: m?.title });
          }
        }
      }
      const sb = getSupabaseServiceClient();
      const { data: profiles, error: pErr } = await sb.from("portfolio_profiles").select("*").eq("is_public", true);
      if (!pErr && Array.isArray(profiles)) {
        for (const p of profiles) {
          const hay = [p.full_name, p.headline, p.bio, p.location, p.slug].map(normalizeText).join(" ");
          if (hay.includes(q)) results.push({ type: "student", id: p.slug, title: p.full_name, snippet: p.headline || p.bio || null, slug: p.slug });
        }
      }
      const total = results.length;
      const items = results.slice(offset, offset + limit);
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/students/:slug", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const { data: profile, error } = await sb.from("portfolio_profiles").select("*").eq("slug", slug).eq("is_public", true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, "NOT_FOUND", "Student not found.");
      const { data: certs } = await sb.from("portfolio_certificates").select("*").eq("portfolio_id", profile.id).eq("is_visible", true).order("sort_order", { ascending: true });
      return res.json({ data: { ...pickPublicProfile(profile), certifications: Array.isArray(certs) ? certs.map(pickCertification) : [] } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/students/:slug/certifications", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const { data: profile, error } = await sb.from("portfolio_profiles").select("id,slug,is_public").eq("slug", slug).eq("is_public", true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, "NOT_FOUND", "Student not found.");
      const { data: certs, error: cErr } = await sb.from("portfolio_certificates").select("*").eq("portfolio_id", profile.id).eq("is_visible", true).order("sort_order", { ascending: true });
      if (cErr) throw new Error(cErr.message);
      const { limit, offset } = parsePagination(req);
      const list = Array.isArray(certs) ? certs : [];
      const total = list.length;
      return res.json({ data: list.slice(offset, offset + limit).map(pickCertification), pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/students/:slug/progress", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const courseId = String(req.query.course_id || "").trim();
      if (!courseId) return sendError(res, 400, "BAD_REQUEST", "Query parameter course_id is required.");
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || "").trim().toLowerCase();
      const { data: profile, error } = await sb.from("portfolio_profiles").select("id,slug,user_uid,is_public").eq("slug", slug).eq("is_public", true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, "NOT_FOUND", "Student not found.");
      const { data: enrollment, error: eErr } = await sb.from("enrollments").select("*").eq("student_id", profile.user_uid).eq("course_id", courseId).maybeSingle();
      if (eErr) throw new Error(eErr.message);
      if (!enrollment) return sendError(res, 404, "NOT_FOUND", "Enrollment/progress not found for this course.");
      return res.json({ data: {
        student_slug: profile.slug,
        course_id: enrollment.course_id,
        course_title: enrollment.course_title ?? null,
        progress_percent: enrollment.progress_percent ?? 0,
        completed_lessons_count: Array.isArray(enrollment.completed_lesson_ids) ? enrollment.completed_lesson_ids.length : 0,
        completed_module_ids: Array.isArray(enrollment.completed_module_ids) ? enrollment.completed_module_ids : [],
        status: enrollment.status ?? null,
        enrolled_at: enrollment.enrolled_at ?? null,
        updated_at: enrollment.updated_at ?? null
      } });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.get("/api/v1/catalog/export", async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from("courses").select("*").order("created_at", { ascending: true });
      if (error) return sendError(res, 500, "INTERNAL_ERROR", error.message);
      const courses = data ?? [];
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="dbacademy-catalog-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`);
      return res.json({
        exported_at: (/* @__PURE__ */ new Date()).toISOString(),
        total_courses: courses.length,
        courses
      });
    } catch (e) {
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  const ALLOWED_COURSE_FIELDS = /* @__PURE__ */ new Set([
    "id",
    "title",
    "subtitle",
    "description",
    "category",
    "level",
    "price_cents",
    "currency",
    "cover_image",
    "instructor_id",
    "instructor_name",
    "published",
    "modules_count",
    "total_lessons",
    "prerequisites",
    "technologies",
    "modules"
  ]);
  function sanitizeCoursePayload(body, isCreate) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "Body must be a JSON object." };
    const out = {};
    for (const [k, v] of Object.entries(body)) {
      if (ALLOWED_COURSE_FIELDS.has(k)) out[k] = v;
    }
    if (isCreate) {
      const id = String(out.id || "").trim();
      const title = String(out.title || "").trim();
      if (!id) return { error: 'Field "id" is required.' };
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return { error: "Invalid course id format." };
      if (!title) return { error: 'Field "title" is required.' };
      out.id = id;
      out.title = title;
    }
    if ("modules" in out && !Array.isArray(out.modules)) return { error: 'Field "modules" must be an array.' };
    if (Array.isArray(out.modules)) {
      out.modules_count = out.modules.length;
      out.total_lessons = out.modules.reduce((acc, m) => acc + (Array.isArray(m?.lessons) ? m.lessons.length : 0), 0);
    }
    return { data: out };
  }
  app2.post("/api/v1/courses", museWriteAuth, async (req, res) => {
    const action = "course.create";
    try {
      if (!isSupabaseAdminConfigured()) {
        auditWrite(req, action, "course", false, "db_not_configured");
        return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      }
      const parsed = sanitizeCoursePayload(req.body, true);
      if (parsed.error) {
        auditWrite(req, action, String(req.body?.id || ""), false, parsed.error);
        return sendError(res, 400, "BAD_REQUEST", parsed.error);
      }
      const payload = parsed.data;
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from("courses").insert(payload).select("*").single();
      if (error) {
        auditWrite(req, action, String(payload.id), false, error.message);
        return sendError(res, 400, "WRITE_FAILED", error.message);
      }
      auditWrite(req, action, String(payload.id), true);
      return res.status(201).json({ data: pickCourse(data) });
    } catch (e) {
      auditWrite(req, action, String(req.body?.id || ""), false, e?.message);
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.patch("/api/v1/courses/:id", museWriteAuth, async (req, res) => {
    const id = String(req.params.id || "").trim();
    const action = "course.update";
    try {
      if (!isSupabaseAdminConfigured()) {
        auditWrite(req, action, id, false, "db_not_configured");
        return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      }
      const parsed = sanitizeCoursePayload(req.body, false);
      if (parsed.error) {
        auditWrite(req, action, id, false, parsed.error);
        return sendError(res, 400, "BAD_REQUEST", parsed.error);
      }
      const payload = parsed.data;
      delete payload.id;
      if (Object.keys(payload).length === 0) {
        auditWrite(req, action, id, false, "empty");
        return sendError(res, 400, "BAD_REQUEST", "No valid fields to update.");
      }
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from("courses").update(payload).eq("id", id).select("*").maybeSingle();
      if (error) {
        auditWrite(req, action, id, false, error.message);
        return sendError(res, 400, "WRITE_FAILED", error.message);
      }
      if (!data) {
        auditWrite(req, action, id, false, "not_found");
        return sendError(res, 404, "NOT_FOUND", "Course not found.");
      }
      auditWrite(req, action, id, true, Object.keys(payload));
      return res.json({ data: pickCourse(data) });
    } catch (e) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.put("/api/v1/courses/:id/modules", museWriteAuth, async (req, res) => {
    const id = String(req.params.id || "").trim();
    const action = "course.modules.replace";
    try {
      if (!isSupabaseAdminConfigured()) {
        auditWrite(req, action, id, false, "db_not_configured");
        return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      }
      const modules = req.body?.modules;
      if (!Array.isArray(modules)) {
        auditWrite(req, action, id, false, "modules_not_array");
        return sendError(res, 400, "BAD_REQUEST", 'Body must include "modules" as an array.');
      }
      const modules_count = modules.length;
      const total_lessons = modules.reduce((acc, m) => acc + (Array.isArray(m?.lessons) ? m.lessons.length : 0), 0);
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from("courses").update({ modules, modules_count, total_lessons }).eq("id", id).select("*").maybeSingle();
      if (error) {
        auditWrite(req, action, id, false, error.message);
        return sendError(res, 400, "WRITE_FAILED", error.message);
      }
      if (!data) {
        auditWrite(req, action, id, false, "not_found");
        return sendError(res, 404, "NOT_FOUND", "Course not found.");
      }
      auditWrite(req, action, id, true, { modules_count, total_lessons });
      return res.json({ data: { id: data.id, modules_count, total_lessons } });
    } catch (e) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
  app2.patch("/api/v1/courses/:id/publish", museWriteAuth, async (req, res) => {
    const id = String(req.params.id || "").trim();
    const action = "course.publish";
    try {
      if (!isSupabaseAdminConfigured()) {
        auditWrite(req, action, id, false, "db_not_configured");
        return sendError(res, 503, "SERVICE_UNAVAILABLE", "Database is not configured.");
      }
      const published = req.body?.published;
      if (typeof published !== "boolean") {
        auditWrite(req, action, id, false, "published_not_boolean");
        return sendError(res, 400, "BAD_REQUEST", 'Body must include "published" as boolean.');
      }
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from("courses").update({ published }).eq("id", id).select("id,title,published").maybeSingle();
      if (error) {
        auditWrite(req, action, id, false, error.message);
        return sendError(res, 400, "WRITE_FAILED", error.message);
      }
      if (!data) {
        auditWrite(req, action, id, false, "not_found");
        return sendError(res, 404, "NOT_FOUND", "Course not found.");
      }
      auditWrite(req, action, id, true, { published });
      return res.json({ data });
    } catch (e) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, "INTERNAL_ERROR", e?.message || "Unexpected error.");
    }
  });
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config({ path: path.resolve(__dirname, ".env.local"), override: true });
var supabaseAdminConfigured = isSupabaseAdminConfigured();
if (!supabaseAdminConfigured) {
  console.warn(
    "[server] Falta SUPABASE_URL o la clave de servicio (SUPABASE_SERVICE_KEY / SUPABASE_SECRET_KEY): las escrituras de administrador fallar\xE1n."
  );
}
var PORT = Number(process.env.PORT || 3e3);
var isProduction = process.env.NODE_ENV === "production";
var AUTHORIZED_ADMIN_EMAILS = ["marinodavidr7@gmail.com", "oscarmuse.dbacademy@gmail.com"];
var AUTHORIZED_ADMIN_EMAIL = AUTHORIZED_ADMIN_EMAILS[0];
var isAuthorizedAdminEmailServer = (email) => {
  const normalized = email?.trim().toLowerCase();
  return Boolean(normalized && AUTHORIZED_ADMIN_EMAILS.includes(normalized));
};
var SERVER_IDLE_TIMEOUT_MS = 15 * 60 * 1e3;
var sessionActivity = /* @__PURE__ */ new Map();
var rateLimitMap = /* @__PURE__ */ new Map();
function checkRateLimit(identifier, maxRequests, windowMs) {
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
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) rateLimitMap.delete(key);
  }
  for (const [uid, session] of sessionActivity.entries()) {
    if (now - session.lastSeen > 24 * 60 * 60 * 1e3) sessionActivity.delete(uid);
  }
}, 6e4);
var FIREBASE_CERT_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
function loadFirebaseConfig() {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, "firebase-applet-config.json"), "utf8");
    const parsed = JSON.parse(raw);
    return {
      projectId: parsed.projectId || process.env.FIREBASE_PROJECT_ID || "river-pipe-m6tvw",
      firestoreDatabaseId: parsed.firestoreDatabaseId || "(default)",
      apiKey: parsed.apiKey || ""
    };
  } catch {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID || "river-pipe-m6tvw",
      firestoreDatabaseId: "(default)",
      apiKey: ""
    };
  }
}
var FIREBASE_APP_CONFIG = loadFirebaseConfig();
var FIREBASE_PROJECT_ID = FIREBASE_APP_CONFIG.projectId;
var cachedGoogleCerts = {
  certs: {},
  expiresAt: 0
};
async function getGooglePublicCerts(forceRefresh = false) {
  if (!forceRefresh && Date.now() < cachedGoogleCerts.expiresAt && Object.keys(cachedGoogleCerts.certs).length > 0) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(FIREBASE_CERT_URL);
  if (!resp.ok) {
    throw new Error("Unable to fetch Firebase public verification certificates");
  }
  const cacheControl = resp.headers.get("cache-control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const certs = await resp.json();
  cachedGoogleCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1e3
  };
  return certs;
}
var AuthValidationError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
async function verifyFirebaseAdminBearerToken(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthValidationError(401, "Token de autenticaci\xF3n requerido.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new AuthValidationError(401, "Formato de token inv\xE1lido.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new AuthValidationError(401, "Token JWT malformado.");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new AuthValidationError(401, "Algoritmo o identificador de clave no v\xE1lido.");
  }
  let certs = await getGooglePublicCerts(false);
  let cert = certs[header.kid];
  if (!cert) {
    certs = await getGooglePublicCerts(true);
    cert = certs[header.kid];
  }
  if (!cert) {
    throw new AuthValidationError(401, "Certificado de firma no reconocido.");
  }
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(cert, Buffer.from(sigB64, "base64url"));
  if (!isSignatureValid) {
    throw new AuthValidationError(401, "Firma del token de Firebase inv\xE1lida.");
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` || typeof payload.sub !== "string" || payload.sub.length === 0 || typeof payload.exp !== "number" || payload.exp <= nowSec || typeof payload.iat !== "number" || payload.iat > nowSec + 60) {
    throw new AuthValidationError(401, "Token expirado o emitido para otro proyecto.");
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (payload.email_verified !== true || !isAuthorizedAdminEmailServer(email)) {
    throw new AuthValidationError(
      403,
      "Permiso denegado: solo Marinodavidr7@gmail.com tiene permisos de escritura."
    );
  }
  return { uid: payload.sub, email };
}
async function verifyFirebaseTokenAny(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AuthValidationError(401, "Token de autenticaci\xF3n requerido.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length !== 3) throw new AuthValidationError(401, "Formato de token inv\xE1lido.");
  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    throw new AuthValidationError(401, "Token JWT malformado.");
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new AuthValidationError(401, "Algoritmo o identificador de clave no v\xE1lido.");
  }
  let certs = await getGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await getGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) throw new AuthValidationError(401, "Certificado de firma no reconocido.");
  const verifier = crypto.createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  if (!verifier.verify(certPem, Buffer.from(sigB64, "base64url"))) {
    throw new AuthValidationError(401, "Firma del token de Firebase inv\xE1lida.");
  }
  const nowSec = Math.floor(Date.now() / 1e3);
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` || typeof payload.sub !== "string" || payload.sub.length === 0 || typeof payload.exp !== "number" || payload.exp <= nowSec || typeof payload.iat !== "number" || payload.iat > nowSec + 60) {
    throw new AuthValidationError(401, "Token expirado o emitido para otro proyecto.");
  }
  const nowMs = Date.now();
  const tokenIat = payload.iat;
  const session = sessionActivity.get(payload.sub);
  if (!session || tokenIat > session.tokenIat) {
    sessionActivity.set(payload.sub, { tokenIat, lastSeen: nowMs });
  } else {
    if (nowMs - session.lastSeen > SERVER_IDLE_TIMEOUT_MS) {
      throw new AuthValidationError(401, "Sesi\xF3n expirada por inactividad. Inicia sesi\xF3n nuevamente.");
    }
    session.lastSeen = nowMs;
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : null;
  return { uid: payload.sub, email, emailVerified: payload.email_verified === true };
}
async function requireAdmin(req, res) {
  try {
    const auth = await verifyFirebaseTokenAny(req.headers.authorization);
    if (auth.emailVerified !== true || !isAuthorizedAdminEmailServer(auth.email)) {
      res.status(403).json({ error: "Admin access required" });
      return false;
    }
    return true;
  } catch (err) {
    const status = err instanceof AuthValidationError ? err.status : 401;
    res.status(status).json({ error: err instanceof Error ? err.message : "Invalid token" });
    return false;
  }
}
async function requireAuth(req, res) {
  try {
    const auth = await verifyFirebaseTokenAny(req.headers.authorization);
    return { uid: auth.uid, email: auth.email };
  } catch (err) {
    const status = err instanceof AuthValidationError ? err.status : 401;
    res.status(status).json({ error: err instanceof Error ? err.message : "Invalid token" });
    return null;
  }
}
var clients = /* @__PURE__ */ new Set();
var registeredKeys = /* @__PURE__ */ new Map();
var cloudBackups = /* @__PURE__ */ new Map();
var recentWebhooks = [];
function getUserDeviceCount(uid) {
  const uniqueDevices = /* @__PURE__ */ new Set();
  for (const client2 of clients) {
    if (client2.uid === uid && client2.ws.readyState === WebSocket.OPEN) {
      uniqueDevices.add(client2.deviceId);
    }
  }
  return uniqueDevices.size;
}
function broadcastPresence(uid) {
  const deviceCount = getUserDeviceCount(uid);
  const devices = [];
  const seen = /* @__PURE__ */ new Set();
  for (const client2 of clients) {
    if (client2.uid === uid && client2.ws.readyState === WebSocket.OPEN && !seen.has(client2.deviceId)) {
      seen.add(client2.deviceId);
      devices.push({
        deviceId: client2.deviceId,
        deviceLabel: client2.deviceLabel,
        connectedAt: client2.connectedAt
      });
    }
  }
  const payload = JSON.stringify({
    type: "PRESENCE_SYNC",
    uid,
    deviceCount,
    devices,
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  for (const client2 of clients) {
    if (client2.uid === uid && client2.ws.readyState === WebSocket.OPEN) {
      client2.ws.send(payload);
    }
  }
}
function broadcastEvent(message, targetUid) {
  const encoded = JSON.stringify({
    ...message,
    serverTimestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
  for (const client2 of clients) {
    if (client2.ws.readyState !== WebSocket.OPEN) continue;
    if (!targetUid || client2.uid === targetUid || message.scope === "global") {
      client2.ws.send(encoded);
    }
  }
}
async function dispatchWebhooks(ownerId, event, data) {
  for (const key of registeredKeys.values()) {
    if (key.ownerId === ownerId && key.webhookUrl) {
      const body = JSON.stringify({
        event,
        timestamp: (/* @__PURE__ */ new Date()).toISOString(),
        data
      });
      const signature = crypto.createHmac("sha256", key.keyHash).update(body).digest("hex");
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3e3);
        const resp = await fetch(key.webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-DBA-Event": event,
            "X-DBA-Signature": `sha256=${signature}`
          },
          body,
          signal: controller.signal
        });
        clearTimeout(timeout);
        recentWebhooks.unshift({
          id: crypto.randomUUID(),
          event,
          targetUrl: key.webhookUrl,
          status: resp.status,
          dispatchedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      } catch {
        recentWebhooks.unshift({
          id: crypto.randomUUID(),
          event,
          targetUrl: key.webhookUrl,
          status: 0,
          dispatchedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
      }
      if (recentWebhooks.length > 25) recentWebhooks.pop();
    }
  }
}
var pendingLemonCheckouts = /* @__PURE__ */ new Map();
var verifiedLemonOrders = /* @__PURE__ */ new Map();
async function readFirestoreDoc(collectionName, docId, _bearerHeader) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(docId)) {
    return null;
  }
  const snap = await serverDb.collection(collectionName).doc(docId).get();
  return snap.exists() ? snap.data() : null;
}
function getLemonSqueezyConfig() {
  const apiKey = (process.env.LEMONSQUEEZY_API_KEY || "").trim();
  const storeId = (process.env.LEMONSQUEEZY_STORE_ID || "").trim();
  const defaultVariantId = (process.env.LEMONSQUEEZY_DEFAULT_VARIANT_ID || "").trim();
  const webhookSecret = (process.env.LEMONSQUEEZY_WEBHOOK_SECRET || "").trim();
  const testMode = process.env.LEMONSQUEEZY_TEST_MODE === "true";
  const storeCurrency = (process.env.LEMONSQUEEZY_STORE_CURRENCY || "USD").trim().toUpperCase();
  const dopPerUsd = Math.max(1, Number(process.env.LEMONSQUEEZY_DOP_PER_USD || 60));
  const mxnPerUsd = Math.max(1, Number(process.env.LEMONSQUEEZY_MXN_PER_USD || 18));
  let variantMap = {};
  const rawMap = (process.env.LEMONSQUEEZY_VARIANT_MAP || "").trim();
  if (rawMap) {
    try {
      const parsed = JSON.parse(rawMap);
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" || typeof v === "number") {
          variantMap[k] = String(v).trim();
        }
      }
    } catch {
    }
  }
  const missingKeys = [];
  if (!apiKey) missingKeys.push("LEMONSQUEEZY_API_KEY");
  if (!storeId) missingKeys.push("LEMONSQUEEZY_STORE_ID");
  if (!defaultVariantId && Object.keys(variantMap).length === 0) {
    missingKeys.push("LEMONSQUEEZY_DEFAULT_VARIANT_ID");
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
    missingKeys
  };
}
function resolveAppBaseUrl(req) {
  const configured = (process.env.APP_URL || "").trim();
  if (configured && configured !== "MY_APP_URL") {
    try {
      const u = new URL(configured);
      if (u.protocol === "https:" || u.protocol === "http:") {
        return u.origin;
      }
    } catch {
    }
  }
  const protoHeader = req.headers["x-forwarded-proto"];
  const proto = typeof protoHeader === "string" ? protoHeader.split(",")[0].trim() : req.protocol || "http";
  const host = req.get("host") || `localhost:${PORT}`;
  return `${proto === "https" ? "https" : "http"}://${host}`;
}
function convertCourseCentsToStoreCents(amountCents, courseCurrency, config) {
  if (amountCents <= 0) return 0;
  if (courseCurrency === config.storeCurrency) {
    return Math.max(50, Math.round(amountCents));
  }
  if (config.storeCurrency === "USD") {
    if (courseCurrency === "DOP") {
      return Math.max(50, Math.round(amountCents / config.dopPerUsd));
    }
    if (courseCurrency === "MXN") {
      return Math.max(50, Math.round(amountCents / config.mxnPerUsd));
    }
  }
  return Math.max(50, Math.round(amountCents));
}
function createApp() {
  const app2 = express();
  app2.disable("x-powered-by");
  app2.set("trust proxy", 1);
  app2.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Permissions-Policy", 'camera=(), microphone=(), geolocation=(), payment=(self "https://www.paypal.com" "https://www.sandbox.paypal.com")');
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    res.setHeader(
      "Content-Security-Policy-Report-Only",
      "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; img-src 'self' data: blob: https:; font-src 'self' data: https:; style-src 'self' 'unsafe-inline' https:; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.paypal.com https://www.sandbox.paypal.com https://apis.google.com; connect-src 'self' https: wss:; frame-src 'self' https:; worker-src 'self' blob:;"
    );
    next();
  });
  app2.use(
    express.json({
      // Las imágenes optimizadas pueden viajar como Data URL dentro del JSON
      // del curso; 2 MB las rechazaba con 413 y el material nunca se guardaba.
      limit: "20mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app2.get("/api/v1/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "dbacademy-lms-api",
      version: "1.0.0",
      connectedSockets: clients.size,
      // Booleano: permite a QA verificar la inyección de ENV sin exponer secretos.
      supabaseAdminConfigured,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  const museOpenApiSpec = (baseUrl) => ({
    openapi: "3.1.0",
    info: {
      title: "DB Academy R.D Muse Read API",
      version: "1.0.0",
      description: "Read-only REST API for Muse (Meta personal agent). Authentication via X-API-Key header. v1 provides read-only access to courses, modules, lessons, search, and public student profiles/progress/certifications."
    },
    servers: [{ url: `${baseUrl}/api/v1` }],
    components: {
      securitySchemes: {
        ApiKeyAuth: { type: "apiKey", in: "header", name: "X-API-Key" }
      },
      schemas: {
        Error: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: { type: "string" },
                message: { type: "string" }
              },
              required: ["code", "message"]
            }
          },
          required: ["error"]
        },
        Pagination: {
          type: "object",
          properties: {
            limit: { type: "integer" },
            offset: { type: "integer" },
            total: { type: "integer" },
            next_cursor: { type: ["string", "null"] }
          }
        }
      }
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      "/health": { get: { summary: "API health check", security: [] } },
      "/courses": {
        get: {
          summary: "List courses",
          parameters: [
            { name: "q", in: "query", schema: { type: "string" }, description: "Search by topic/text" },
            { name: "level", in: "query", schema: { type: "string" } },
            { name: "category", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Course list" }, "401": { description: "Unauthorized", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } } }
        },
        post: {
          summary: "Create course (write, permission 3)",
          description: "Requires X-API-Key in MUSE_API_KEYS_WRITE.",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
          responses: { "201": { description: "Created" }, "400": { description: "Bad request" }, "401": { description: "Unauthorized" }, "403": { description: "Forbidden" } }
        }
      },
      "/courses/{id}": {
        get: {
          summary: "Get course detail",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Course detail" }, "404": { description: "Not found" } }
        },
        patch: {
          summary: "Update course metadata (write, permission 3)",
          description: "Requires X-API-Key in MUSE_API_KEYS_WRITE.",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object" } } } },
          responses: { "200": { description: "Updated" }, "400": { description: "Bad request" }, "403": { description: "Forbidden" }, "404": { description: "Not found" } }
        }
      },
      "/courses/{id}/modules": {
        get: {
          summary: "List course modules",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Module list" }, "404": { description: "Not found" } }
        },
        put: {
          summary: "Replace course modules/lessons (write, permission 3)",
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE. Body: { "modules": [...] }',
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { modules: { type: "array", items: { type: "object" } } }, required: ["modules"] } } } },
          responses: { "200": { description: "Updated" }, "400": { description: "Bad request" }, "403": { description: "Forbidden" }, "404": { description: "Not found" } }
        }
      },
      "/courses/{id}/publish": {
        patch: {
          summary: "Publish/unpublish course (write, permission 3)",
          description: 'Requires X-API-Key in MUSE_API_KEYS_WRITE. Body: { "published": true|false }',
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", properties: { published: { type: "boolean" } }, required: ["published"] } } } },
          responses: { "200": { description: "Updated" }, "400": { description: "Bad request" }, "403": { description: "Forbidden" }, "404": { description: "Not found" } }
        }
      },
      "/modules/{id}/lessons": {
        get: {
          summary: "List module lessons",
          parameters: [
            { name: "id", in: "path", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Lesson list" }, "404": { description: "Not found" } }
        }
      },
      "/lessons/{id}": {
        get: {
          summary: "Get lesson content",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Lesson detail" }, "404": { description: "Not found" } }
        }
      },
      "/search": {
        get: {
          summary: "Search courses, lessons, and public student profiles",
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Search results" }, "400": { description: "Bad request" } }
        }
      },
      "/catalog/export": {
        get: {
          summary: "Export full course catalog backup (JSON)",
          description: "Returns all courses including modules/lessons/materials. Authenticated X-API-Key required.",
          responses: { "200": { description: "Catalog export JSON" }, "401": { description: "Unauthorized" } }
        }
      },
      "/students/{slug}": {
        get: {
          summary: "Get public student profile",
          parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Student profile" }, "404": { description: "Not found" } }
        }
      },
      "/students/{slug}/certifications": {
        get: {
          summary: "List public student certifications",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer", default: 20, maximum: 100 } },
            { name: "cursor", in: "query", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Certifications" }, "404": { description: "Not found" } }
        }
      },
      "/students/{slug}/progress": {
        get: {
          summary: "Get student progress in a course",
          parameters: [
            { name: "slug", in: "path", required: true, schema: { type: "string" } },
            { name: "course_id", in: "query", required: true, schema: { type: "string" } }
          ],
          responses: { "200": { description: "Progress" }, "400": { description: "Missing course_id" }, "404": { description: "Not found" } }
        }
      }
    }
  });
  app2.get("/api/v1/openapi.json", (req, res) => {
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    res.json(museOpenApiSpec(baseUrl));
  });
  app2.get("/api/v1/docs", (req, res) => {
    const baseUrl = `${req.protocol}://${req.get("host")}`;
    const specUrl = `${baseUrl}/api/v1/openapi.json`;
    res.type("html").send(`<!doctype html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>DB Academy R.D API Docs</title>
<link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" /></head>
<body><div id="swagger-ui"></div>
<script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script>window.ui = SwaggerUIBundle({ url: ${JSON.stringify(specUrl)}, dom_id: '#swagger-ui', presets: [SwaggerUIBundle.presets.apis], layout: 'BaseLayout' });</script>
</body></html>`);
  });
  registerMuseApi(app2);
  app2.get("/api/v1/payments/lemonsqueezy/status", (_req, res) => {
    const cfg = getLemonSqueezyConfig();
    res.json({
      configured: cfg.configured,
      webhookConfigured: cfg.webhookConfigured,
      testMode: cfg.testMode,
      providerUrl: "https://app.lemonsqueezy.com",
      storeCurrency: cfg.storeCurrency,
      missingKeys: cfg.missingKeys
    });
  });
  app2.post("/api/v1/payments/lemonsqueezy/checkout", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { courseId, couponCode, giftCardCode, customerName } = req.body ?? {};
    const safeCourseId = typeof courseId === "string" ? courseId.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeCourseId)) {
      res.status(400).json({ error: "Identificador de curso inv\xE1lido." });
      return;
    }
    try {
      const course = await readFirestoreDoc("courses", safeCourseId, req.headers.authorization);
      if (!course) {
        res.status(404).json({ error: "Curso no encontrado en Firestore." });
        return;
      }
      const courseTitle = String(course.title || "Curso DB Academy R.D").slice(0, 140);
      const instructorId = String(course.instructorId || "");
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const rawCurr = String(course.currency || "DOP");
      const currency = rawCurr === "EUR" || rawCurr === "MXN" || rawCurr === "USD" ? rawCurr : "DOP";
      let discountCents = 0;
      let discountSource = "none";
      let appliedCouponCode;
      let appliedGiftCardCode;
      const normalizedGiftCard = typeof giftCardCode === "string" && giftCardCode.trim() ? normalizeCode(giftCardCode) : "";
      const normalizedCoupon = typeof couponCode === "string" && couponCode.trim() ? normalizeCode(couponCode) : "";
      if (normalizedGiftCard && originalAmountCents > 0) {
        if (!/^[A-Z0-9_-]{6,64}$/.test(normalizedGiftCard)) {
          res.status(400).json({ error: "Formato de Gift Card inv\xE1lido." });
          return;
        }
        const card = await readFirestoreDoc("giftCards", normalizedGiftCard, req.headers.authorization);
        if (!card || card.active !== true || card.status !== "active") {
          res.status(400).json({ error: "La Gift Card no est\xE1 activa o no existe." });
          return;
        }
        if (card.courseId && String(card.courseId) !== safeCourseId) {
          res.status(400).json({ error: "Esta Gift Card no aplica a este curso." });
          return;
        }
        if (String(card.currency) !== currency) {
          res.status(400).json({ error: "La moneda de la Gift Card no coincide con el curso." });
          return;
        }
        const remaining = Math.max(0, Math.round(Number(card.remainingAmountCents ?? 0)));
        if (remaining <= 0) {
          res.status(400).json({ error: "La Gift Card no tiene saldo disponible." });
          return;
        }
        discountCents = Math.min(originalAmountCents, remaining);
        discountSource = "gift_card";
        appliedGiftCardCode = normalizedGiftCard;
      } else if (normalizedCoupon && originalAmountCents > 0) {
        if (!/^[A-Z0-9_-]{3,64}$/.test(normalizedCoupon)) {
          res.status(400).json({ error: "Formato de cup\xF3n inv\xE1lido." });
          return;
        }
        const couponDoc = await readFirestoreDoc("coupons", normalizedCoupon, req.headers.authorization);
        if (!couponDoc) {
          res.status(400).json({ error: "C\xF3digo de cup\xF3n no encontrado." });
          return;
        }
        const coupon = couponDoc;
        if (!isCouponActive(coupon)) {
          res.status(400).json({ error: "El cup\xF3n no est\xE1 activo, expir\xF3 o agot\xF3 sus usos." });
          return;
        }
        if (coupon.appliesTo === "courses" && !coupon.courseIds?.includes(safeCourseId)) {
          res.status(400).json({ error: "Este cup\xF3n no aplica a este curso." });
          return;
        }
        if (coupon.minPurchaseCents && originalAmountCents < coupon.minPurchaseCents) {
          res.status(400).json({ error: "El monto del curso no alcanza el m\xEDnimo requerido por el cup\xF3n." });
          return;
        }
        discountCents = calculateDiscount(coupon, originalAmountCents).discountCents;
        discountSource = "coupon";
        appliedCouponCode = normalizedCoupon;
      }
      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      const paymentId = `pay_ls_${crypto.randomBytes(8).toString("hex")}`;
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
          giftCardCode: appliedGiftCardCode
        });
        return;
      }
      const lsConfig = getLemonSqueezyConfig();
      const resolvedVariantId = lsConfig.variantMap[safeCourseId] || lsConfig.defaultVariantId;
      if (!lsConfig.apiKey || !lsConfig.storeId || !resolvedVariantId) {
        res.status(503).json({
          code: "LEMONSQUEEZY_NOT_CONFIGURED",
          error: "Falta configurar las credenciales de Lemon Squeezy en Secrets del servidor (LEMONSQUEEZY_API_KEY, LEMONSQUEEZY_STORE_ID y LEMONSQUEEZY_DEFAULT_VARIANT_ID).",
          missingKeys: lsConfig.missingKeys
        });
        return;
      }
      const appBaseUrl = resolveAppBaseUrl(req);
      const redirectUrl = `${appBaseUrl}/?ls_checkout=success&course_id=${encodeURIComponent(safeCourseId)}&payment_id=${encodeURIComponent(paymentId)}`;
      const chargedCents = convertCourseCentsToStoreCents(finalAmountCents, currency, lsConfig);
      const checkoutPayload = {
        data: {
          type: "checkouts",
          attributes: {
            custom_price: chargedCents,
            product_options: {
              name: courseTitle,
              description: `Acceso completo en DB Academy R.D \xB7 ${currency} ${(finalAmountCents / 100).toFixed(2)}`,
              redirect_url: redirectUrl,
              receipt_button_text: "Volver al curso en DB Academy R.D",
              receipt_link_url: redirectUrl
            },
            checkout_options: {
              embed: false,
              media: true,
              logo: true
            },
            checkout_data: {
              ...auth.email ? { email: auth.email } : {},
              ...typeof customerName === "string" && customerName.trim() ? { name: customerName.trim().slice(0, 100) } : {},
              custom: {
                payment_id: paymentId,
                course_id: safeCourseId,
                user_id: auth.uid,
                coupon_code: appliedCouponCode || "",
                gift_card_code: appliedGiftCardCode || ""
              }
            },
            test_mode: lsConfig.testMode
          },
          relationships: {
            store: {
              data: {
                type: "stores",
                id: lsConfig.storeId
              }
            },
            variant: {
              data: {
                type: "variants",
                id: resolvedVariantId
              }
            }
          }
        }
      };
      const lsResp = await fetch("https://api.lemonsqueezy.com/v1/checkouts", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${lsConfig.apiKey}`,
          Accept: "application/vnd.api+json",
          "Content-Type": "application/vnd.api+json"
        },
        body: JSON.stringify(checkoutPayload)
      });
      const lsBody = await lsResp.json().catch(() => ({}));
      const checkoutUrl = lsBody.data?.attributes?.url;
      const checkoutId = lsBody.data?.id;
      if (!lsResp.ok || !checkoutUrl || !checkoutId) {
        const detail = lsBody.errors?.map((e) => e.detail || e.title).filter(Boolean).join("; ") || `HTTP ${lsResp.status}`;
        res.status(502).json({
          error: `Lemon Squeezy rechaz\xF3 la creaci\xF3n del checkout: ${detail}`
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
        createdAtMs: Date.now()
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
        testMode: lsConfig.testMode
      });
    } catch (err) {
      console.error("Lemon Squeezy checkout error:", err);
      res.status(500).json({
        error: err instanceof Error ? err.message : "Error creando el checkout en Lemon Squeezy."
      });
    }
  });
  app2.post("/api/v1/payments/lemonsqueezy/webhook", (req, res) => {
    const lsConfig = getLemonSqueezyConfig();
    if (!lsConfig.webhookSecret) {
      res.status(503).json({ error: "LEMONSQUEEZY_WEBHOOK_SECRET not configured" });
      return;
    }
    const signatureHeader = req.headers["x-signature"];
    const signatureHex = typeof signatureHeader === "string" ? signatureHeader.trim() : "";
    const rawBody = req.rawBody;
    if (!signatureHex || !rawBody || rawBody.length === 0) {
      res.status(401).json({ error: "Missing webhook signature or payload" });
      return;
    }
    const expectedHex = crypto.createHmac("sha256", lsConfig.webhookSecret).update(rawBody).digest("hex");
    const sigBuf = Buffer.from(signatureHex, "utf8");
    const expBuf = Buffer.from(expectedHex, "utf8");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: "Invalid Lemon Squeezy webhook signature" });
      return;
    }
    const payload = req.body ?? {};
    const eventName = payload.meta?.event_name || "";
    const customData = payload.meta?.custom_data || {};
    const paymentId = typeof customData.payment_id === "string" ? customData.payment_id : "";
    const courseId = typeof customData.course_id === "string" ? customData.course_id : "";
    const userId = typeof customData.user_id === "string" ? customData.user_id : "";
    const orderId = String(payload.data?.id || "");
    const attrs = payload.data?.attributes || {};
    if (paymentId && (eventName === "order_created" || eventName === "order_refunded")) {
      const orderStatus = eventName === "order_refunded" || attrs.status === "refunded" ? "refunded" : "paid";
      if (orderStatus === "paid" && attrs.status && attrs.status !== "paid") {
        res.json({ received: true, ignoredStatus: attrs.status });
        return;
      }
      const verifiedRecord = {
        paymentId,
        orderId,
        orderNumber: String(attrs.order_number || orderId),
        identifier: String(attrs.identifier || orderId),
        courseId,
        userId,
        status: orderStatus,
        receiptUrl: attrs.urls?.receipt,
        totalCents: Number(attrs.total ?? 0),
        currency: String(attrs.currency || "USD"),
        verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      verifiedLemonOrders.set(paymentId, verifiedRecord);
      if (orderStatus === "paid" && userId) {
        const pending = pendingLemonCheckouts.get(paymentId);
        const eventPayload = {
          paymentId,
          courseId: courseId || pending?.courseId || "",
          courseTitle: pending?.courseTitle || "",
          studentId: userId,
          instructorId: pending?.instructorId || "",
          amountCents: pending?.amountCents ?? verifiedRecord.totalCents,
          currency: pending?.currency || verifiedRecord.currency,
          gateway: "lemonsqueezy",
          status: "succeeded",
          transactionRef: `LS-${verifiedRecord.orderNumber}`,
          authorizedAt: verifiedRecord.verifiedAt
        };
        broadcastEvent({ type: "PAYMENT_COMPLETED", scope: "user", ...eventPayload }, userId);
        if (pending?.instructorId) {
          broadcastEvent({ type: "INSTRUCTOR_SALE", scope: "user", ...eventPayload }, pending.instructorId);
          void dispatchWebhooks(pending.instructorId, "payment.succeeded", eventPayload);
        }
      }
    }
    res.json({ received: true });
  });
  app2.get("/api/v1/payments/lemonsqueezy/verify", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const paymentId = typeof req.query.paymentId === "string" ? req.query.paymentId.trim() : "";
    const courseId = typeof req.query.courseId === "string" ? req.query.courseId.trim() : "";
    const orderIdQuery = typeof req.query.orderId === "string" ? req.query.orderId.trim() : "";
    if (!paymentId || !/^[a-zA-Z0-9_-]{4,128}$/.test(paymentId)) {
      res.status(400).json({ error: "paymentId inv\xE1lido." });
      return;
    }
    const pending = pendingLemonCheckouts.get(paymentId);
    if (pending && pending.userId !== auth.uid) {
      res.status(403).json({ error: "Esta sesi\xF3n de pago pertenece a otro usuario." });
      return;
    }
    if (pending && courseId && pending.courseId !== courseId) {
      res.status(400).json({ error: "El curso no coincide con la sesi\xF3n de pago." });
      return;
    }
    let verified = verifiedLemonOrders.get(paymentId);
    if (verified && verified.userId && verified.userId !== auth.uid) {
      res.status(403).json({ error: "La orden verificada pertenece a otro usuario." });
      return;
    }
    const lsConfig = getLemonSqueezyConfig();
    if (!verified && lsConfig.apiKey && lsConfig.storeId && (pending || orderIdQuery)) {
      try {
        if (orderIdQuery && /^[0-9]+$/.test(orderIdQuery)) {
          const orderResp = await fetch(`https://api.lemonsqueezy.com/v1/orders/${orderIdQuery}`, {
            headers: {
              Authorization: `Bearer ${lsConfig.apiKey}`,
              Accept: "application/vnd.api+json"
            }
          });
          if (orderResp.ok) {
            const orderJson = await orderResp.json();
            const attrs = orderJson.data?.attributes;
            const emailMatches = !auth.email || !attrs?.user_email || attrs.user_email.trim().toLowerCase() === auth.email.toLowerCase();
            if (orderJson.data?.id && attrs?.status === "paid" && emailMatches) {
              verified = {
                paymentId,
                orderId: String(orderJson.data.id),
                orderNumber: String(attrs.order_number || orderJson.data.id),
                identifier: String(attrs.identifier || orderJson.data.id),
                courseId: pending?.courseId || courseId,
                userId: auth.uid,
                status: "paid",
                receiptUrl: attrs.urls?.receipt,
                totalCents: Number(attrs.total ?? 0),
                currency: String(attrs.currency || "USD"),
                verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
              };
              verifiedLemonOrders.set(paymentId, verified);
            }
          }
        } else if (pending && auth.email) {
          const ordersUrl = new URL("https://api.lemonsqueezy.com/v1/orders");
          ordersUrl.searchParams.set("filter[store_id]", lsConfig.storeId);
          ordersUrl.searchParams.set("filter[user_email]", auth.email);
          ordersUrl.searchParams.set("sort", "-createdAt");
          ordersUrl.searchParams.set("page[size]", "10");
          const ordersResp = await fetch(ordersUrl.toString(), {
            headers: {
              Authorization: `Bearer ${lsConfig.apiKey}`,
              Accept: "application/vnd.api+json"
            }
          });
          if (ordersResp.ok) {
            const ordersJson = await ordersResp.json();
            const matched = (ordersJson.data ?? []).find((ord) => {
              const a = ord.attributes;
              if (!a || a.status !== "paid") return false;
              const createdMs = a.created_at ? new Date(a.created_at).getTime() : 0;
              const afterCheckout = createdMs >= pending.createdAtMs - 6e4;
              const variantOk = !a.first_order_item?.variant_id || String(a.first_order_item.variant_id) === String(pending.variantId);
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
                status: "paid",
                receiptUrl: matched.attributes.urls?.receipt,
                totalCents: Number(matched.attributes.total ?? 0),
                currency: String(matched.attributes.currency || "USD"),
                verifiedAt: (/* @__PURE__ */ new Date()).toISOString()
              };
              verifiedLemonOrders.set(paymentId, verified);
            }
          }
        }
      } catch (err) {
        console.error("Lemon Squeezy verify lookup error:", err);
      }
    }
    if (!verified || verified.status !== "paid") {
      res.json({
        verified: false,
        status: verified?.status === "refunded" ? "refunded" : "pending",
        paymentId,
        courseId: pending?.courseId || courseId,
        message: verified?.status === "refunded" ? "Esta orden fue reembolsada en Lemon Squeezy." : "El pago a\xFAn aparece pendiente de confirmaci\xF3n en Lemon Squeezy."
      });
      return;
    }
    res.json({
      verified: true,
      status: "paid",
      paymentId,
      courseId: pending?.courseId || verified.courseId || courseId,
      courseTitle: pending?.courseTitle,
      instructorId: pending?.instructorId,
      transactionRef: `LS-${verified.orderNumber}`,
      amountCents: pending?.amountCents,
      originalAmountCents: pending?.originalAmountCents,
      discountCents: pending?.discountCents,
      discountSource: pending?.discountSource ?? "none",
      couponCode: pending?.couponCode,
      giftCardCode: pending?.giftCardCode,
      currency: pending?.currency,
      receiptUrl: verified.receiptUrl
    });
  });
  const getStripeClient = () => {
    const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
    const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || "").trim();
    if (!secretKey) {
      return { stripe: null, testMode: false, webhookConfigured: Boolean(webhookSecret) };
    }
    return {
      stripe: new Stripe(secretKey),
      testMode: secretKey.startsWith("sk_test_"),
      webhookConfigured: Boolean(webhookSecret),
      webhookSecret
    };
  };
  app2.get("/api/v1/payments/stripe/status", (_req, res) => {
    const { stripe, testMode, webhookConfigured } = getStripeClient();
    res.json({
      configured: Boolean(stripe),
      webhookConfigured,
      testMode,
      currency: "DOP"
    });
  });
  app2.post("/api/v1/payments/stripe/checkout", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { stripe, testMode } = getStripeClient();
    if (!stripe) {
      res.status(503).json({
        error: "Stripe no est\xE1 configurado en el servidor (falta STRIPE_SECRET_KEY)."
      });
      return;
    }
    const { courseId, couponCode, giftCardCode } = req.body ?? {};
    const safeCourseId = typeof courseId === "string" ? courseId.trim() : "";
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(safeCourseId)) {
      res.status(400).json({ error: "Identificador de curso inv\xE1lido." });
      return;
    }
    try {
      const course = await readFirestoreDoc("courses", safeCourseId, req.headers.authorization);
      if (!course) {
        res.status(404).json({ error: "Curso no encontrado." });
        return;
      }
      const courseTitle = String(course.title || "Curso DB Academy R.D").slice(0, 140);
      const courseSubtitle = String(course.subtitle || "Formaci\xF3n t\xE9cnico profesional en DB Academy R.D").slice(0, 240);
      const instructorId = String(course.instructorId || "");
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      let discountCents = 0;
      let discountSource = "none";
      let appliedCouponCode;
      let appliedGiftCardCode;
      const normalizedGiftCard = typeof giftCardCode === "string" && giftCardCode.trim() ? normalizeCode(giftCardCode) : "";
      const normalizedCoupon = typeof couponCode === "string" && couponCode.trim() ? normalizeCode(couponCode) : "";
      if (normalizedGiftCard) {
        const cardSnap = await serverDb.collection("gift_cards").doc(normalizedGiftCard).get();
        const card = cardSnap.exists() ? cardSnap.data() : null;
        if (!card) {
          res.status(400).json({ error: "Tarjeta de regalo no encontrada." });
          return;
        }
        if (card.active !== true) {
          res.status(400).json({ error: "Esta tarjeta de regalo est\xE1 desactivada." });
          return;
        }
        if (card.expiresAt && new Date(String(card.expiresAt)).getTime() < Date.now()) {
          res.status(400).json({ error: "Esta tarjeta de regalo ha expirado." });
          return;
        }
        const remaining = Number(card.remainingUses ?? 0);
        if (remaining <= 0) {
          res.status(400).json({ error: "Esta tarjeta de regalo ya agot\xF3 sus usos." });
          return;
        }
        if (card.courseId && String(card.courseId) !== safeCourseId) {
          res.status(400).json({ error: "Esta tarjeta aplica para otro curso espec\xEDfico." });
          return;
        }
        const valueCents = Math.max(0, Math.round(Number(card.valueCents ?? originalAmountCents)));
        discountCents = Math.min(originalAmountCents, valueCents);
        discountSource = "gift_card";
        appliedGiftCardCode = normalizedGiftCard;
      } else if (normalizedCoupon) {
        const couponDoc = await readFirestoreDoc("coupons", normalizedCoupon, req.headers.authorization);
        if (!couponDoc) {
          res.status(400).json({ error: "Cup\xF3n no v\xE1lido." });
          return;
        }
        const c = couponDoc;
        if (!isCouponActive(c)) {
          res.status(400).json({ error: "El cup\xF3n no est\xE1 activo, expir\xF3 o agot\xF3 sus usos." });
          return;
        }
        if (c.appliesTo === "courses" && !c.courseIds?.includes(safeCourseId)) {
          res.status(400).json({ error: "Este cup\xF3n no aplica para el curso seleccionado." });
          return;
        }
        if (c.minPurchaseCents != null && originalAmountCents < c.minPurchaseCents) {
          res.status(400).json({ error: "El curso no alcanza el monto m\xEDnimo del cup\xF3n." });
          return;
        }
        discountCents = calculateDiscount(c, originalAmountCents).discountCents;
        discountSource = "coupon";
        appliedCouponCode = normalizedCoupon;
      }
      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      const paymentId = `pay_${crypto.randomBytes(8).toString("hex")}`;
      if (finalAmountCents === 0) {
        res.json({
          freeBypass: true,
          paymentId,
          courseId: safeCourseId,
          amountCents: 0,
          originalAmountCents,
          discountCents,
          discountSource,
          currency: "DOP",
          testMode
        });
        return;
      }
      const protoHeader = req.headers["x-forwarded-proto"] || req.protocol || "http";
      const hostHeader = req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000";
      const appBaseUrl = process.env.APP_URL && !process.env.APP_URL.includes("MY_APP_URL") ? process.env.APP_URL.replace(/\/+$/, "") : `${protoHeader.split(",")[0].trim()}://${hostHeader.split(",")[0].trim()}`;
      const successUrl = `${appBaseUrl}/?stripe_checkout=success&session_id={CHECKOUT_SESSION_ID}&course_id=${encodeURIComponent(safeCourseId)}&payment_id=${encodeURIComponent(paymentId)}`;
      const cancelUrl = `${appBaseUrl}/?stripe_checkout=cancelled&course_id=${encodeURIComponent(safeCourseId)}`;
      const baseSessionParams = {
        mode: "payment",
        customer_email: auth.email || void 0,
        line_items: [
          {
            price_data: {
              currency: "dop",
              unit_amount: finalAmountCents,
              product_data: {
                name: courseTitle,
                description: courseSubtitle
              }
            },
            quantity: 1
          }
        ],
        invoice_creation: {
          enabled: true
        },
        tax_id_collection: {
          enabled: true
        },
        automatic_tax: {
          enabled: true
        },
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          paymentId,
          courseId: safeCourseId,
          courseTitle,
          studentId: auth.uid,
          instructorId,
          couponCode: appliedCouponCode || "",
          giftCardCode: appliedGiftCardCode || "",
          discountSource,
          originalAmountCents: String(originalAmountCents),
          discountCents: String(discountCents)
        }
      };
      let session;
      let automaticTaxApplied = true;
      try {
        session = await stripe.checkout.sessions.create(baseSessionParams);
      } catch (taxErr) {
        const msg = taxErr instanceof Error ? taxErr.message : "";
        if (/automatic[_\s]tax|head office address|origin address|tax settings|settings\/tax/i.test(msg)) {
          console.warn("[stripe] Stripe Tax a\xFAn no configurado en Dashboard; reintentando sin automatic_tax:", msg);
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
        currency: "DOP",
        testMode,
        automaticTaxApplied
      });
    } catch (err) {
      console.error("[stripe] Error creando Checkout Session:", err);
      res.status(502).json({
        error: err instanceof Error ? err.message : "No se pudo iniciar Stripe Checkout."
      });
    }
  });
  app2.get("/api/v1/payments/stripe/verify", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { stripe } = getStripeClient();
    if (!stripe) {
      res.status(503).json({ error: "Stripe no est\xE1 configurado en el servidor." });
      return;
    }
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId.trim() : "";
    const courseId = typeof req.query.courseId === "string" ? req.query.courseId.trim() : "";
    if (!sessionId) {
      res.status(400).json({ error: "Se requiere sessionId de Stripe." });
      return;
    }
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["payment_intent", "invoice"]
      });
      const meta = session.metadata || {};
      if (meta.studentId && meta.studentId !== auth.uid) {
        res.status(403).json({ error: "Esta sesi\xF3n de pago pertenece a otro usuario." });
        return;
      }
      if (session.payment_status !== "paid") {
        res.json({
          verified: false,
          status: "pending",
          message: "El pago en Stripe a\xFAn est\xE1 en proceso o no se ha completado."
        });
        return;
      }
      const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || session.id;
      const invoiceObj = session.invoice && typeof session.invoice === "object" ? session.invoice : null;
      res.json({
        verified: true,
        status: "paid",
        paymentId: meta.paymentId || `pay_${session.id.slice(-12)}`,
        courseId: meta.courseId || courseId,
        courseTitle: meta.courseTitle,
        instructorId: meta.instructorId,
        transactionRef: paymentIntentId,
        invoiceUrl: invoiceObj?.hosted_invoice_url || void 0,
        invoicePdf: invoiceObj?.invoice_pdf || void 0,
        amountCents: session.amount_total ?? 0,
        originalAmountCents: meta.originalAmountCents ? Number(meta.originalAmountCents) : void 0,
        discountCents: meta.discountCents ? Number(meta.discountCents) : void 0,
        discountSource: meta.discountSource || "none",
        couponCode: meta.couponCode || void 0,
        giftCardCode: meta.giftCardCode || void 0,
        currency: (session.currency || "dop").toUpperCase()
      });
    } catch (err) {
      console.error("[stripe] Error verificando sesi\xF3n:", err);
      res.status(502).json({
        error: err instanceof Error ? err.message : "No se pudo verificar la sesi\xF3n en Stripe."
      });
    }
  });
  app2.post("/api/v1/payments/stripe/webhook", (req, res) => {
    const { stripe, webhookSecret } = getStripeClient();
    if (!stripe || !webhookSecret) {
      res.status(503).json({ error: "STRIPE_WEBHOOK_SECRET no configurado." });
      return;
    }
    const sig = req.headers["stripe-signature"];
    const rawBody = req.rawBody;
    if (!sig || !rawBody) {
      res.status(400).json({ error: "Falta firma stripe-signature o rawBody." });
      return;
    }
    let event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch (err) {
      res.status(401).json({
        error: err instanceof Error ? err.message : "Firma de webhook Stripe inv\xE1lida."
      });
      return;
    }
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const meta = session.metadata || {};
      const studentId = meta.studentId || "";
      const instructorId = meta.instructorId || "";
      const receipt = {
        paymentId: meta.paymentId || `pay_${session.id.slice(-12)}`,
        courseId: meta.courseId || "",
        courseTitle: meta.courseTitle || "",
        studentId,
        instructorId,
        amountCents: session.amount_total ?? 0,
        currency: (session.currency || "dop").toUpperCase(),
        gateway: "stripe",
        status: session.payment_status === "paid" ? "succeeded" : "pending",
        transactionRef: typeof session.payment_intent === "string" ? session.payment_intent : session.id,
        authorizedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (studentId) {
        broadcastEvent({ type: "PAYMENT_COMPLETED", scope: "user", ...receipt }, studentId);
      }
      if (instructorId) {
        broadcastEvent({ type: "INSTRUCTOR_SALE", scope: "user", ...receipt }, instructorId);
        void dispatchWebhooks(instructorId, "payment.succeeded", receipt);
      }
    }
    res.json({ received: true, eventType: event.type });
  });
  const getPayPalConfig = () => {
    const clientId = String(process.env.PAYPAL_CLIENT_ID || process.env.VITE_PAYPAL_CLIENT_ID || "").trim();
    const clientSecret = String(process.env.PAYPAL_CLIENT_SECRET || "").trim();
    const env = String(process.env.PAYPAL_ENV || "live").trim().toLowerCase();
    const baseUrl = env === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
    return { clientId, clientSecret, env, baseUrl, configured: Boolean(clientId && clientSecret) };
  };
  const getPayPalAccessToken = async () => {
    const cfg = getPayPalConfig();
    if (!cfg.configured) throw new Error("PayPal no est\xE1 configurado en el servidor.");
    const auth = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
    const resp = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded"
      },
      body: "grant_type=client_credentials"
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || !json?.access_token) {
      throw new Error("No se pudo autenticar con PayPal.");
    }
    return String(json.access_token);
  };
  const getExpectedPayPalAmount = (amountCents, currency) => {
    if (currency === "DOP") {
      const rate = Number(process.env.DOP_TO_USD_RATE || process.env.VITE_DOP_TO_USD_RATE || 60);
      const usd = amountCents / 100 / (rate > 0 ? rate : 60);
      return { value: usd.toFixed(2), currency: "USD" };
    }
    return { value: (amountCents / 100).toFixed(2), currency };
  };
  const verifyPayPalOrder = async (params) => {
    const { orderId, expectedAmountCents, expectedCurrency } = params;
    const cfg = getPayPalConfig();
    if (!cfg.configured) throw new Error("PayPal no est\xE1 configurado en el servidor.");
    const accessToken = await getPayPalAccessToken();
    const resp = await fetch(`${cfg.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" }
    });
    const order = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(order?.message || "No se pudo verificar la orden de PayPal.");
    }
    const status = String(order?.status || "");
    if (status !== "COMPLETED") {
      throw new Error(`La orden de PayPal no est\xE1 completada (estado: ${status || "desconocido"}).`);
    }
    const purchaseUnit = Array.isArray(order?.purchase_units) ? order.purchase_units[0] : null;
    const capture = Array.isArray(purchaseUnit?.payments?.captures) ? purchaseUnit.payments.captures[0] : null;
    const captureStatus = String(capture?.status || "");
    if (captureStatus !== "COMPLETED") {
      throw new Error(`La captura de PayPal no est\xE1 completada (estado: ${captureStatus || "desconocido"}).`);
    }
    const amount = capture?.amount || purchaseUnit?.amount || {};
    const paidValue = String(amount?.value || "");
    const paidCurrency = String(amount?.currency_code || "").toUpperCase();
    const expected = getExpectedPayPalAmount(expectedAmountCents, expectedCurrency);
    const paidNumber = Number(paidValue);
    const expectedNumber = Number(expected.value);
    if (!Number.isFinite(paidNumber) || Math.abs(paidNumber - expectedNumber) > 0.01) {
      throw new Error(`El monto pagado en PayPal no coincide con el esperado (${expected.currency} ${expected.value}).`);
    }
    if (paidCurrency !== expected.currency.toUpperCase()) {
      throw new Error(`La moneda pagada en PayPal no coincide (${paidCurrency || "desconocida"}).`);
    }
    return {
      verified: true,
      orderId: String(order?.id || orderId),
      captureId: String(capture?.id || ""),
      status
    };
  };
  const DEFAULT_REFERRAL_SETTINGS = {
    id: "referrals",
    welcomeDiscountPercent: 10,
    referrerRewardPercent: 10,
    referrerRewardMinCents: 0,
    retentionDays: 30,
    maxRewardsPerReferrerPerMonth: 10,
    active: false,
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  async function readSettingsJson(key) {
    if (isSupabaseAdminConfigured()) {
      const { data, error } = await getSupabaseServiceClient().from("settings").select("value").eq("key", key).maybeSingle();
      if (!error && data && data.value != null) return data.value;
      return null;
    }
    const snap = await serverDb.collection("settings").doc(key).get();
    return snap.exists() ? snap.data() : null;
  }
  async function writeSettingsJson(key, value) {
    if (isSupabaseAdminConfigured()) {
      const { error } = await getSupabaseServiceClient().from("settings").upsert({ key, value, updated_at: (/* @__PURE__ */ new Date()).toISOString() }, { onConflict: "key" });
      if (error) throw new Error(error.message);
      return;
    }
    await serverDb.collection("settings").doc(key).set(value);
  }
  async function getReferralSettingsServer(db) {
    try {
      const docSnap = await db.collection("referral_settings").doc("referrals").get();
      if (docSnap.exists()) {
        return { ...DEFAULT_REFERRAL_SETTINGS, ...docSnap.data(), id: "referrals" };
      }
      const listSnap = await db.collection("referral_settings").limit(1).get();
      if (!listSnap.empty) {
        const first = listSnap.docs[0];
        return { ...DEFAULT_REFERRAL_SETTINGS, ...first.data(), id: first.id };
      }
    } catch {
    }
    return DEFAULT_REFERRAL_SETTINGS;
  }
  async function getUserReferralMeta(db, uid) {
    const userSnap = await db.collection("users").doc(uid).get();
    const userData = userSnap.exists() ? userSnap.data() : {};
    const fallback = await readSettingsJson(`referral_meta:${uid}`).catch(() => null);
    return {
      referralCode: userData.referralCode || fallback?.referralCode,
      referredBy: userData.referredBy || fallback?.referredBy,
      referredCourseId: userData.referredCourseId || fallback?.referredCourseId,
      referredAt: userData.referredAt || fallback?.referredAt
    };
  }
  function generateReferralCodeCandidate() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "DBA-";
    for (let i = 0; i < 6; i++) {
      out += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    return out;
  }
  async function resolveReferrerByCode(db, rawCode) {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{4,32}$/.test(code)) return null;
    const mapped = await readSettingsJson(`referral_code:${code}`).catch(() => null);
    if (mapped?.uid) return String(mapped.uid);
    try {
      const snap = await db.collection("users").where("referralCode", "==", code).limit(1).get();
      if (!snap.empty) return snap.docs[0].id;
    } catch {
    }
    return null;
  }
  async function ensureUserReferralCode(db, uid) {
    const existing = await getUserReferralMeta(db, uid);
    if (existing.referralCode) {
      await writeSettingsJson(`referral_code:${existing.referralCode}`, { uid }).catch(() => void 0);
      return existing.referralCode;
    }
    let code = "";
    for (let i = 0; i < 8; i++) {
      const candidate = generateReferralCodeCandidate();
      const taken = await resolveReferrerByCode(db, candidate);
      if (!taken) {
        code = candidate;
        break;
      }
    }
    if (!code) code = `DBA-${uid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`;
    const nextMeta = { ...existing, referralCode: code };
    await writeSettingsJson(`referral_meta:${uid}`, nextMeta);
    await writeSettingsJson(`referral_code:${code}`, { uid });
    await db.collection("users").doc(uid).update({ referralCode: code }).catch(() => void 0);
    return code;
  }
  async function setUserReferredBy(db, uid, referrerUid, courseId) {
    const existing = await getUserReferralMeta(db, uid);
    const nextMeta = {
      ...existing,
      referredBy: referrerUid,
      ...courseId ? { referredCourseId: courseId } : {},
      referredAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await writeSettingsJson(`referral_meta:${uid}`, nextMeta);
    await db.collection("users").doc(uid).update({ referredBy: referrerUid }).catch(() => void 0);
  }
  async function hasUserPaidBefore(db, uid) {
    const snap = await db.collection("payments").where("studentId", "==", uid).where("status", "==", "succeeded").get();
    return snap.docs.some((d) => Number(d.data()?.amountCents ?? 0) > 0);
  }
  app2.post("/api/v1/payments/paypal/verify", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { orderId, courseId, couponCode, referralWelcome } = req.body ?? {};
    if (!orderId || !courseId) {
      res.status(400).json({ error: "Missing orderId or courseId" });
      return;
    }
    try {
      const db = serverDb;
      const courseSnap = await db.collection("courses").doc(String(courseId)).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: "Curso no encontrado" });
        return;
      }
      const course = courseSnap.data();
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = course.currency === "EUR" || course.currency === "MXN" || course.currency === "USD" ? course.currency : "DOP";
      let discountCents = 0;
      let discountSource = "none";
      let appliedCouponCode;
      let welcomeDiscountCents = 0;
      if (referralWelcome === true && originalAmountCents > 0) {
        const settings = await getReferralSettingsServer(db);
        if (settings.active) {
          const meta = await getUserReferralMeta(db, auth.uid);
          if (meta.referredBy && meta.referredBy !== auth.uid) {
            const paidBefore = await hasUserPaidBefore(db, auth.uid);
            if (!paidBefore) {
              const pct = Math.min(100, Math.max(0, Number(settings.welcomeDiscountPercent ?? 10)));
              welcomeDiscountCents = Math.min(originalAmountCents, Math.round(originalAmountCents * pct / 100));
            }
          }
        }
      }
      let couponDiscountCents = 0;
      const normalizedCoupon = typeof couponCode === "string" && couponCode.trim() ? normalizeCode(couponCode) : "";
      if (normalizedCoupon && originalAmountCents > 0) {
        const couponSnap = await db.collection("coupons").doc(normalizedCoupon).get();
        if (couponSnap.exists()) {
          const couponToApply = couponSnap.data();
          if (isCouponActive(couponToApply) && (couponToApply.appliesTo !== "courses" || couponToApply.courseIds?.includes(String(courseId)))) {
            couponDiscountCents = calculateDiscount(couponToApply, originalAmountCents).discountCents;
          }
        }
      }
      if (couponDiscountCents >= welcomeDiscountCents && couponDiscountCents > 0) {
        discountCents = couponDiscountCents;
        discountSource = "coupon";
        appliedCouponCode = normalizedCoupon;
      } else if (welcomeDiscountCents > 0) {
        discountCents = welcomeDiscountCents;
        discountSource = "referral_welcome";
      }
      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      if (finalAmountCents <= 0) {
        res.json({ verified: true, free: true, orderId: String(orderId), captureId: "" });
        return;
      }
      const verified = await verifyPayPalOrder({
        orderId: String(orderId),
        expectedAmountCents: finalAmountCents,
        expectedCurrency: currency
      });
      res.json({ ...verified, finalAmountCents, currency, discountCents, discountSource, couponCode: appliedCouponCode });
    } catch (err) {
      console.error("PayPal verify error:", err);
      const message = err instanceof Error ? err.message : "Error verificando el pago con PayPal.";
      res.status(400).json({ error: message });
    }
  });
  const generateGiftCardCodeServer = () => {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let p1 = "", p2 = "";
    for (let i = 0; i < 4; i++) {
      p1 += alphabet[Math.floor(Math.random() * alphabet.length)];
      p2 += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `DBA-${p1}-${p2}`;
  };
  app2.post("/api/v1/gift-cards/purchase", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { orderId, amountCents, currency } = req.body ?? {};
    const amount = Math.round(Number(amountCents));
    const allowedCurrencies = ["DOP", "USD", "EUR", "MXN"];
    const cur = String(currency || "DOP").toUpperCase();
    if (!orderId || !Number.isFinite(amount) || amount < 100 || amount > 5e5) {
      res.status(400).json({ error: "Datos de compra inv\xE1lidos." });
      return;
    }
    if (!allowedCurrencies.includes(cur)) {
      res.status(400).json({ error: "Moneda no soportada." });
      return;
    }
    try {
      const verified = await verifyPayPalOrder({
        orderId: String(orderId),
        expectedAmountCents: amount,
        expectedCurrency: cur
      });
      const db = serverDb;
      let code = generateGiftCardCodeServer();
      for (let i = 0; i < 8; i++) {
        const exists = await db.collection("giftCards").doc(code).get();
        if (!exists.exists) break;
        code = generateGiftCardCodeServer();
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const card = {
        id: code,
        code,
        initialAmountCents: amount,
        remainingAmountCents: amount,
        currency: cur,
        singleUse: false,
        status: "active",
        active: true,
        redemptionCount: 0,
        note: `Comprada en tienda por ${auth.email || auth.uid}`,
        createdBy: auth.uid,
        purchasedBy: auth.uid,
        purchasedByEmail: auth.email || "",
        purchaseOrderId: String(verified.orderId),
        purchaseCaptureId: String(verified.captureId),
        createdAt: now,
        updatedAt: now
      };
      await db.collection("giftCards").doc(code).set(card);
      res.json({ ok: true, card });
    } catch (err) {
      console.error("Gift card purchase error:", err);
      const message = err instanceof Error ? err.message : "Error procesando la compra de la Gift Card.";
      res.status(400).json({ error: message });
    }
  });
  app2.post("/api/public/gift-cards/purchase", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (!checkRateLimit(`giftcard_purchase:${clientIp}`, 10, 60 * 60 * 1e3)) {
      res.status(429).json({ error: "Demasiados intentos. Intenta m\xE1s tarde." });
      return;
    }
    const { orderId, courseId, buyerEmail, buyerName } = req.body ?? {};
    const cleanOrderId = String(orderId || "").trim();
    const cleanCourseId = String(courseId || "").trim().slice(0, 128);
    const cleanBuyerEmail = String(buyerEmail || "").trim().toLowerCase().slice(0, 200);
    const cleanBuyerName = String(buyerName || "").trim().slice(0, 100) || cleanBuyerEmail.split("@")[0] || "Cliente";
    if (!cleanOrderId || !cleanCourseId) {
      res.status(400).json({ error: "orderId y courseId son obligatorios." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanBuyerEmail)) {
      res.status(400).json({ error: "Debes indicar un correo v\xE1lido para recibir la Gift Card." });
      return;
    }
    try {
      const db = serverDb;
      const courseSnap = await db.collection("courses").doc(cleanCourseId).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: "Curso no encontrado." });
        return;
      }
      const course = courseSnap.data();
      if (course.published === false) {
        res.status(400).json({ error: "Este curso no est\xE1 disponible." });
        return;
      }
      const amountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = course.currency === "EUR" || course.currency === "MXN" || course.currency === "USD" ? course.currency : "DOP";
      if (amountCents < 100) {
        res.status(400).json({ error: "Este curso no admite compra de Gift Card." });
        return;
      }
      const existingByOrder = await db.collection("giftCards").where("purchaseOrderId", "==", cleanOrderId).limit(1).get();
      if (!existingByOrder.empty) {
        const existing = existingByOrder.docs[0].data();
        res.json({ ok: true, card: { code: existing.code, courseId: existing.courseId, courseTitle: existing.courseTitle, amountCents: existing.initialAmountCents, currency: existing.currency }, emailed: true, deduplicated: true });
        return;
      }
      const verified = await verifyPayPalOrder({
        orderId: cleanOrderId,
        expectedAmountCents: amountCents,
        expectedCurrency: currency
      });
      let code = generateGiftCardCodeServer();
      for (let i = 0; i < 8; i++) {
        const exists = await db.collection("giftCards").doc(code).get();
        if (!exists.exists) break;
        code = generateGiftCardCodeServer();
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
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
        status: "active",
        active: true,
        redemptionCount: 0,
        note: `Comprada en landing por ${cleanBuyerEmail}`.slice(0, 200),
        createdBy: "public-store",
        purchasedByEmail: cleanBuyerEmail,
        purchasedByName: cleanBuyerName,
        purchaseOrderId: String(verified.orderId),
        purchaseCaptureId: String(verified.captureId),
        createdAt: now,
        updatedAt: now
      };
      await db.collection("giftCards").doc(code).set(card);
      let emailed = false;
      try {
        const emailContent = buildGiftCardDeliveryEmailContent({
          buyerName: cleanBuyerName,
          buyerEmail: cleanBuyerEmail,
          courseTitle,
          giftCardCode: code,
          amountCents,
          currency
        });
        const emailResult = await sendTransactionalEmail({ to: cleanBuyerEmail, ...emailContent });
        emailed = emailResult.sent;
      } catch (emailErr) {
        console.error("[gift-card-purchase] Error enviando correo:", emailErr);
      }
      res.json({ ok: true, emailed, card: { code, courseId: cleanCourseId, courseTitle, amountCents, currency } });
    } catch (err) {
      console.error("Public gift card purchase error:", err);
      const message = err instanceof Error ? err.message : "Error procesando la compra de la Gift Card.";
      res.status(400).json({ error: message });
    }
  });
  app2.post("/api/v1/payments/checkout", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const { courseId, gateway, couponCode, referralWelcome, testMode } = req.body ?? {};
    const isTestModeAdmin = testMode === true && isAuthorizedAdminEmailServer(auth.email);
    if (!courseId || !gateway) {
      res.status(400).json({ error: "Missing required payment fields" });
      return;
    }
    const allowedGateways = ["paypal"];
    if (!allowedGateways.includes(String(gateway))) {
      res.status(400).json({ error: "Unsupported payment gateway. Only PayPal is accepted." });
      return;
    }
    try {
      const db = serverDb;
      const courseSnap = await db.collection("courses").doc(String(courseId)).get();
      if (!courseSnap.exists()) {
        res.status(404).json({ error: "Curso no encontrado" });
        return;
      }
      const course = courseSnap.data();
      const originalAmountCents = Math.max(0, Math.round(Number(course.priceCents ?? 0)));
      const currency = course.currency === "EUR" || course.currency === "MXN" || course.currency === "USD" ? course.currency : "DOP";
      let discountCents = 0;
      let appliedCouponCode;
      let redemptionId;
      let discountSource = "none";
      let welcomeDiscountCents = 0;
      if (referralWelcome === true && originalAmountCents > 0) {
        const settings = await getReferralSettingsServer(db);
        if (settings.active) {
          const meta = await getUserReferralMeta(db, auth.uid);
          if (meta.referredBy && meta.referredBy !== auth.uid) {
            const paidBefore = await hasUserPaidBefore(db, auth.uid);
            if (!paidBefore) {
              const pct = Math.min(100, Math.max(0, Number(settings.welcomeDiscountPercent ?? 10)));
              welcomeDiscountCents = Math.min(originalAmountCents, Math.round(originalAmountCents * pct / 100));
            }
          }
        }
      }
      let couponDiscountCents = 0;
      let couponToApply = null;
      const normalizedCoupon = typeof couponCode === "string" && couponCode.trim() ? normalizeCode(couponCode) : "";
      if (normalizedCoupon && originalAmountCents > 0) {
        const couponRef = db.collection("coupons").doc(normalizedCoupon);
        const couponSnap = await couponRef.get();
        if (!couponSnap.exists()) {
          res.status(400).json({ error: "C\xF3digo de cup\xF3n no encontrado." });
          return;
        }
        couponToApply = couponSnap.data();
        if (!isCouponActive(couponToApply)) {
          res.status(400).json({ error: "El cup\xF3n no est\xE1 activo, expir\xF3 o agot\xF3 sus usos." });
          return;
        }
        if (couponToApply.appliesTo === "courses" && !couponToApply.courseIds?.includes(String(courseId))) {
          res.status(400).json({ error: "Este cup\xF3n no aplica a este curso." });
          return;
        }
        if (couponToApply.minPurchaseCents && originalAmountCents < couponToApply.minPurchaseCents) {
          res.status(400).json({ error: `Compra m\xEDnima requerida: ${couponToApply.minPurchaseCents / 100} ${couponToApply.currency}.` });
          return;
        }
        couponDiscountCents = calculateDiscount(couponToApply, originalAmountCents).discountCents;
      }
      if (couponDiscountCents >= welcomeDiscountCents && couponDiscountCents > 0) {
        discountCents = couponDiscountCents;
        discountSource = "coupon";
        appliedCouponCode = normalizedCoupon;
      } else if (welcomeDiscountCents > 0) {
        discountCents = welcomeDiscountCents;
        discountSource = "referral_welcome";
      }
      const finalAmountCents = Math.max(0, originalAmountCents - discountCents);
      if (discountSource === "coupon" && couponToApply && appliedCouponCode && !isTestModeAdmin) {
        const couponRef = db.collection("coupons").doc(appliedCouponCode);
        redemptionId = `cr_${crypto.randomBytes(8).toString("hex")}`;
        const redemptionRef = db.collection("couponRedemptions").doc(redemptionId);
        await db.runTransaction(async (tx) => {
          const freshCouponSnap = await tx.get(couponRef);
          if (!freshCouponSnap.exists()) throw new Error("Cup\xF3n no encontrado.");
          const freshCoupon = freshCouponSnap.data();
          if (!isCouponActive(freshCoupon)) throw new Error("El cup\xF3n ya no est\xE1 disponible.");
          if (freshCoupon.appliesTo === "courses" && !freshCoupon.courseIds?.includes(String(courseId))) {
            throw new Error("Este cup\xF3n no aplica a este curso.");
          }
          if (freshCoupon.maxRedemptions !== void 0 && freshCoupon.redemptionCount >= freshCoupon.maxRedemptions) {
            throw new Error("El cup\xF3n ha agotado sus usos.");
          }
          const userRedemptionsSnap = await tx.get(
            db.collection("couponRedemptions").where("couponCode", "==", appliedCouponCode).where("userId", "==", auth.uid)
          );
          const usedByUser = userRedemptionsSnap.docs.filter((d) => {
            const st = d.data().status;
            return st === "pending" || st === "confirmed";
          }).length;
          if (usedByUser >= (freshCoupon.maxPerUser ?? 1)) {
            throw new Error("Ya has usado este cup\xF3n el m\xE1ximo de veces permitido.");
          }
          const now = (/* @__PURE__ */ new Date()).toISOString();
          const redemption = {
            id: redemptionId,
            couponCode: appliedCouponCode,
            userId: auth.uid,
            courseId: String(courseId),
            discountCents,
            status: "confirmed",
            // mock payment succeeded immediately
            createdAt: now
          };
          tx.set(redemptionRef, redemption);
          tx.update(couponRef, {
            redemptionCount: (freshCoupon.redemptionCount ?? 0) + 1,
            updatedAt: now
          });
        });
      }
      const isFree = finalAmountCents === 0;
      if (!isFree && !isTestModeAdmin) {
        res.status(400).json({
          error: "No se pudo verificar el pago con el proveedor. Completa la captura en PayPal y vuelve a intentarlo.",
          code: "PAYMENT_VERIFICATION_REQUIRED"
        });
        return;
      }
      const prefix = isFree ? "free" : "pp_test";
      const transactionRef = `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
      const paymentId = `pay_${crypto.randomBytes(8).toString("hex")}`;
      const receipt = {
        paymentId,
        courseId: String(courseId),
        courseTitle: String(course.title || ""),
        studentId: auth.uid,
        instructorId: String(course.instructorId || ""),
        amountCents: finalAmountCents,
        originalAmountCents,
        discountCents,
        discountSource,
        couponCode: appliedCouponCode,
        redemptionId,
        currency,
        gateway: isFree ? "free" : String(gateway),
        status: "succeeded",
        transactionRef,
        authorizedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      if (!isTestModeAdmin) {
        broadcastEvent({ type: "PAYMENT_COMPLETED", scope: "user", ...receipt }, auth.uid);
        if (course.instructorId) {
          broadcastEvent({ type: "INSTRUCTOR_SALE", scope: "user", ...receipt }, String(course.instructorId));
          void dispatchWebhooks(String(course.instructorId), "payment.succeeded", receipt);
        }
      }
      res.json(receipt);
    } catch (err) {
      console.error("Checkout error:", err);
      const message = err instanceof Error ? err.message : "Error procesando el pago.";
      res.status(400).json({ error: message });
    }
  });
  function normalizeCode(code) {
    return String(code).trim().toUpperCase().replace(/\s+/g, "");
  }
  function isCouponActive(coupon) {
    const now = Date.now();
    if (!coupon.active) return false;
    if (coupon.startsAt && new Date(String(coupon.startsAt)).getTime() > now) return false;
    if (coupon.expiresAt && new Date(String(coupon.expiresAt)).getTime() < now) return false;
    if (coupon.maxRedemptions !== void 0 && coupon.redemptionCount >= coupon.maxRedemptions) return false;
    return true;
  }
  function calculateDiscount(coupon, priceCents) {
    if (coupon.type === "percent") {
      const discount2 = Math.round(priceCents * coupon.value / 100);
      return {
        discountCents: Math.min(discount2, priceCents),
        // nunca más que el precio
        finalPriceCents: Math.max(0, priceCents - Math.min(discount2, priceCents))
      };
    }
    const discount = Math.min(coupon.value, priceCents);
    return {
      discountCents: discount,
      finalPriceCents: Math.max(0, priceCents - discount)
    };
  }
  app2.post("/api/coupons/validate", async (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || "unknown";
    if (!checkRateLimit(clientIp, 30, 6e4)) {
      res.status(429).json({ error: "Demasiadas solicitudes. Intenta de nuevo m\xE1s tarde." });
      return;
    }
    const { code, courseId, priceCents } = req.body ?? {};
    if (!code || typeof courseId !== "string" || typeof priceCents !== "number" || priceCents < 0) {
      res.status(400).json({ error: "Par\xE1metros inv\xE1lidos: code, courseId y priceCents son requeridos." });
      return;
    }
    try {
      const db = serverDb;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection("coupons").doc(normalizedCode);
      const couponSnap = await couponRef.get();
      if (!couponSnap.exists()) {
        res.status(404).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: "USD",
          reason: "C\xF3digo de cup\xF3n no encontrado."
        });
        return;
      }
      const coupon = couponSnap.data();
      if (!isCouponActive(coupon)) {
        let reason = "El cup\xF3n no est\xE1 activo.";
        if (!coupon.active) reason = "El cup\xF3n ha sido desactivado.";
        else if (coupon.expiresAt && new Date(String(coupon.expiresAt)).getTime() < Date.now()) {
          reason = "El cup\xF3n ha expirado.";
        } else if (coupon.maxRedemptions !== void 0 && coupon.redemptionCount >= coupon.maxRedemptions) {
          reason = "El cup\xF3n ha agotado sus usos disponibles.";
        }
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason
        });
        return;
      }
      if (coupon.appliesTo === "courses" && (!coupon.courseIds || !coupon.courseIds.includes(courseId))) {
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason: "Este cup\xF3n no aplica a este curso."
        });
        return;
      }
      if (coupon.minPurchaseCents && priceCents < coupon.minPurchaseCents) {
        res.status(400).json({
          valid: false,
          originalPriceCents: priceCents,
          discountCents: 0,
          finalPriceCents: priceCents,
          currency: coupon.currency,
          reason: `Compra m\xEDnima requerida: ${coupon.minPurchaseCents / 100} ${coupon.currency}.`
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
          value: coupon.value
        }
      });
    } catch (err) {
      console.error("Coupon validation error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error validando cup\xF3n." });
    }
  });
  app2.get("/api/admin/courses", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const snap = await serverDb.collection("courses").get();
      res.json(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al listar cursos" });
    }
  });
  app2.put("/api/admin/courses/:id", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id } = req.params;
    if (!id) {
      res.status(400).json({ error: "Se requiere el id del curso." });
      return;
    }
    try {
      const docRef = serverDb.collection("courses").doc(id);
      const existing = await docRef.get();
      const merged = { ...existing.exists() ? existing.data() : {}, ...req.body, id };
      await docRef.set(merged);
      res.json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al actualizar curso" });
    }
  });
  app2.post("/api/admin/courses", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const data = req.body;
    const id = data.id?.trim();
    if (!id) {
      res.status(400).json({ error: 'El cuerpo debe incluir un campo "id".' });
      return;
    }
    try {
      await serverDb.collection("courses").doc(id).set(data);
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al crear curso" });
    }
  });
  app2.delete("/api/admin/courses/:id", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id } = req.params;
    try {
      await serverDb.collection("courses").doc(id).delete();
      res.json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al eliminar curso" });
    }
  });
  const ADMIN_PROXY_TABLES = /* @__PURE__ */ new Set([
    "gift_cards",
    "gift_card_redemptions",
    "enrollments",
    "payments",
    "certificates",
    "users_private",
    "referrals",
    "referral_settings"
  ]);
  const isAdminProxyTable = (table) => ADMIN_PROXY_TABLES.has(table);
  app2.get("/api/admin/:table", async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) {
      return next();
    }
    const selfService = table === "payments" || table === "enrollments" || table === "users_private";
    const ownerField = table === "users_private" ? "uid" : "studentId";
    let authUser = null;
    if (selfService) {
      try {
        authUser = await verifyFirebaseTokenAny(req.headers.authorization);
      } catch {
        res.status(401).json({ error: "Invalid token" });
        return;
      }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const snap = await serverDb.collection(table).get();
      let rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      if (selfService && !isAdmin && authUser) {
        rows = rows.filter((r) => String(r[ownerField] ?? r.student_id ?? r.uid ?? "") === authUser.uid);
      }
      res.json(rows);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al listar" });
    }
  });
  app2.get("/api/admin/:table/:id", async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) {
      return next();
    }
    const selfService = table === "payments" || table === "enrollments" || table === "users_private";
    const ownerField = table === "users_private" ? "uid" : "studentId";
    let authUser = null;
    if (selfService) {
      try {
        authUser = await verifyFirebaseTokenAny(req.headers.authorization);
      } catch {
        res.status(401).json({ error: "Invalid token" });
        return;
      }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const snap = await serverDb.collection(table).doc(req.params.id).get();
      if (!snap.exists()) {
        res.status(404).json({ error: "No encontrado" });
        return;
      }
      const row = { id: snap.id, ...snap.data() };
      if (selfService && !isAdmin && authUser && String(row[ownerField] ?? row.student_id ?? row.uid ?? "") !== authUser.uid) {
        res.status(403).json({ error: "No autorizado" });
        return;
      }
      res.json(row);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al leer" });
    }
  });
  app2.put("/api/admin/:table/:id", async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) {
      return next();
    }
    const selfService = table === "payments" || table === "enrollments" || table === "users_private";
    const ownerField = table === "users_private" ? "uid" : "studentId";
    let authUser = null;
    if (selfService) {
      try {
        authUser = await verifyFirebaseTokenAny(req.headers.authorization);
      } catch (e) {
        res.status(401).json({ error: "Invalid token" });
        return;
      }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    try {
      const docRef = serverDb.collection(table).doc(req.params.id);
      const existing = await docRef.get();
      const merged = { ...existing.exists() ? existing.data() : {}, ...req.body, id: req.params.id };
      if (selfService && !isAdmin) {
        const owner = String(merged[ownerField] ?? merged.student_id ?? merged.uid ?? "");
        const idOwner = table === "users_private" ? req.params.id : owner;
        if (!authUser || owner && owner !== authUser.uid || table === "users_private" && idOwner !== authUser.uid) {
          res.status(403).json({ error: "No autorizado" });
          return;
        }
        if (existing.exists()) {
          const ex = existing.data();
          const exOwner = String(ex[ownerField] ?? ex.student_id ?? ex.uid ?? "");
          if (exOwner && exOwner !== authUser.uid) {
            res.status(403).json({ error: "No autorizado" });
            return;
          }
        }
      }
      await docRef.set(merged);
      res.json({ ok: true, id: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al guardar" });
    }
  });
  app2.post("/api/admin/:table", async (req, res, next) => {
    const table = req.params.table;
    if (!isAdminProxyTable(table)) {
      return next();
    }
    const selfService = table === "payments" || table === "enrollments" || table === "users_private";
    const ownerField = table === "users_private" ? "uid" : "studentId";
    let authUser = null;
    if (selfService) {
      try {
        authUser = await verifyFirebaseTokenAny(req.headers.authorization);
      } catch (e) {
        res.status(401).json({ error: "Invalid token" });
        return;
      }
    } else {
      if (!await requireAdmin(req, res)) return;
    }
    const isAdmin = isAuthorizedAdminEmailServer(authUser?.email);
    const body = req.body ?? {};
    const id = String(body.id || "").trim();
    if (!id) {
      res.status(400).json({ error: 'Se requiere el campo "id".' });
      return;
    }
    if (selfService && !isAdmin) {
      const owner = String(body[ownerField] ?? body.student_id ?? body.uid ?? "");
      const idOwner = table === "users_private" ? id : owner;
      if (!authUser || owner && owner !== authUser.uid || table === "users_private" && idOwner !== authUser.uid) {
        res.status(403).json({ error: "No autorizado" });
        return;
      }
    }
    try {
      await serverDb.collection(table).doc(id).set(req.body);
      res.status(201).json({ ok: true, id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al crear" });
    }
  });
  app2.delete("/api/admin/:table/:id", async (req, res, next) => {
    if (!isAdminProxyTable(req.params.table)) {
      return next();
    }
    if (!await requireAdmin(req, res)) return;
    try {
      await serverDb.collection(req.params.table).doc(req.params.id).delete();
      res.json({ ok: true, id: req.params.id });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al eliminar" });
    }
  });
  app2.get("/api/gift-cards/:code", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    const code = String(req.params.code || "").trim().toUpperCase();
    if (!/^[A-Z0-9_-]{6,64}$/.test(code)) {
      res.status(400).json({ error: "C\xF3digo inv\xE1lido" });
      return;
    }
    try {
      const snap = await serverDb.collection("gift_cards").doc(code).get();
      if (!snap.exists()) {
        res.status(404).json({ error: "Gift Card no encontrada" });
        return;
      }
      res.json({ id: snap.id, ...snap.data() });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al verificar" });
    }
  });
  app2.get("/api/gift-card-redemptions", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const snap = await serverDb.collection("gift_card_redemptions").where("studentId", "==", auth.uid).get();
      res.json(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al listar canjes" });
    }
  });
  const LANDING_CONFIG_KEY = "landing_config";
  app2.get("/api/landing-config", async (_req, res) => {
    if (!isSupabaseAdminConfigured()) {
      res.json({ config: null });
      return;
    }
    try {
      const { data, error } = await getSupabaseServiceClient().from("settings").select("value").eq("key", LANDING_CONFIG_KEY).maybeSingle();
      if (error) throw new Error(error.message);
      res.json({ config: data?.value ?? null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al leer configuraci\xF3n" });
    }
  });
  app2.put("/api/landing-config", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    if (!req.body || typeof req.body !== "object") {
      res.status(400).json({ error: "Cuerpo inv\xE1lido" });
      return;
    }
    try {
      const { error } = await getSupabaseServiceClient().from("settings").upsert(
        { key: LANDING_CONFIG_KEY, value: req.body, updated_at: (/* @__PURE__ */ new Date()).toISOString() },
        { onConflict: "key" }
      );
      if (error) throw new Error(error.message);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : "Error al guardar configuraci\xF3n" });
    }
  });
  app2.get("/api/coupons", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const snap = await db.collection("coupons").orderBy("createdAt", "desc").get();
      const coupons = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      res.json({ coupons });
    } catch (err) {
      console.error("List coupons error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error listando cupones." });
    }
  });
  app2.post("/api/coupons", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const {
        code,
        description,
        type,
        value,
        currency,
        appliesTo,
        courseIds,
        startsAt,
        expiresAt,
        maxRedemptions,
        maxPerUser,
        minPurchaseCents
      } = req.body ?? {};
      if (!code || !description || !type || typeof value !== "number") {
        res.status(400).json({ error: "Faltan campos requeridos: code, description, type, value." });
        return;
      }
      const normalizedCode = normalizeCode(code);
      const couponId = normalizedCode;
      if (type === "percent" && (value < 1 || value > 100)) {
        res.status(400).json({ error: "El porcentaje debe estar entre 1 y 100." });
        return;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const coupon = {
        id: couponId,
        code: normalizedCode,
        description: String(description).trim(),
        type,
        value,
        currency: currency || "USD",
        appliesTo: appliesTo || "all",
        courseIds: Array.isArray(courseIds) ? courseIds : [],
        startsAt: startsAt || void 0,
        expiresAt: expiresAt || void 0,
        maxRedemptions: typeof maxRedemptions === "number" ? maxRedemptions : void 0,
        maxPerUser: typeof maxPerUser === "number" && maxPerUser > 0 ? maxPerUser : 1,
        minPurchaseCents: typeof minPurchaseCents === "number" ? minPurchaseCents : void 0,
        redemptionCount: 0,
        active: true,
        createdBy: "admin",
        createdAt: now,
        updatedAt: now
      };
      await db.collection("coupons").doc(couponId).set(coupon);
      res.status(201).json({ coupon });
    } catch (err) {
      console.error("Create coupon error:", err);
      if (err instanceof Error && err.message.includes("already-exists")) {
        res.status(409).json({ error: "Ya existe un cup\xF3n con ese c\xF3digo." });
        return;
      }
      res.status(500).json({ error: err instanceof Error ? err.message : "Error creando cup\xF3n." });
    }
  });
  app2.put("/api/coupons/:code", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection("coupons").doc(normalizedCode);
      const snap = await couponRef.get();
      if (!snap.exists()) {
        res.status(404).json({ error: "Cup\xF3n no encontrado." });
        return;
      }
      const updates = { ...req.body, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      delete updates.id;
      delete updates.code;
      await couponRef.update(updates);
      const updatedSnap = await couponRef.get();
      res.json({ coupon: { id: updatedSnap.id, ...updatedSnap.data() } });
    } catch (err) {
      console.error("Update coupon error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error actualizando cup\xF3n." });
    }
  });
  app2.delete("/api/coupons/:code", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const couponRef = db.collection("coupons").doc(normalizedCode);
      const snap = await couponRef.get();
      if (!snap.exists()) {
        res.status(404).json({ error: "Cup\xF3n no encontrado." });
        return;
      }
      const coupon = snap.data();
      if (coupon.redemptionCount > 0) {
        res.status(400).json({ error: "No se puede eliminar un cup\xF3n con redenciones. Desact\xEDvalo en su lugar." });
        return;
      }
      await couponRef.delete();
      res.json({ success: true });
    } catch (err) {
      console.error("Delete coupon error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error eliminando cup\xF3n." });
    }
  });
  app2.post("/api/coupons/:code/toggle", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const { active } = req.body ?? {};
      if (typeof active !== "boolean") {
        res.status(400).json({ error: "El campo active es requerido (boolean)." });
        return;
      }
      const couponRef = db.collection("coupons").doc(normalizedCode);
      await couponRef.update({ active, updatedAt: (/* @__PURE__ */ new Date()).toISOString() });
      res.json({ success: true, active });
    } catch (err) {
      console.error("Toggle coupon error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error cambiando estado del cup\xF3n." });
    }
  });
  app2.get("/api/coupons/:code/redemptions", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { code } = req.params;
      const normalizedCode = normalizeCode(code);
      const snap = await db.collection("couponRedemptions").where("couponCode", "==", normalizedCode).orderBy("createdAt", "desc").get();
      const redemptions = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const totalDiscount = redemptions.filter((r) => r.status === "confirmed").reduce((acc, r) => acc + r.discountCents, 0);
      res.json({ redemptions, totalDiscountCents: totalDiscount });
    } catch (err) {
      console.error("List redemptions error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error listando redenciones." });
    }
  });
  app2.get("/api/referrals/settings", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const settings = await getReferralSettingsServer(db);
      res.json({ settings });
    } catch (err) {
      console.error("Get referral settings error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error obteniendo configuraci\xF3n de referidos." });
    }
  });
  app2.put("/api/referrals/settings", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const current = await getReferralSettingsServer(db);
      const { welcomeDiscountPercent, referrerRewardPercent, referrerRewardMinCents, retentionDays, maxRewardsPerReferrerPerMonth, active } = req.body ?? {};
      const next = {
        ...current,
        id: "referrals",
        ...typeof welcomeDiscountPercent === "number" ? { welcomeDiscountPercent: Math.max(0, Math.min(100, welcomeDiscountPercent)) } : {},
        ...typeof referrerRewardPercent === "number" ? { referrerRewardPercent: Math.max(0, Math.min(100, referrerRewardPercent)) } : {},
        ...typeof referrerRewardMinCents === "number" ? { referrerRewardMinCents: Math.max(0, Math.round(referrerRewardMinCents)) } : {},
        ...typeof retentionDays === "number" ? { retentionDays: Math.max(0, Math.round(retentionDays)) } : {},
        ...typeof maxRewardsPerReferrerPerMonth === "number" ? { maxRewardsPerReferrerPerMonth: Math.max(0, Math.round(maxRewardsPerReferrerPerMonth)) } : {},
        ...typeof active === "boolean" ? { active } : {},
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      await db.collection("referral_settings").doc("referrals").set(next);
      res.json({ settings: next });
    } catch (err) {
      console.error("Update referral settings error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error actualizando configuraci\xF3n de referidos." });
    }
  });
  app2.get("/api/referrals", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const snap = await db.collection("referrals").orderBy("createdAt", "desc").get();
      const referrals = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      res.json({ referrals });
    } catch (err) {
      console.error("List referrals error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error listando referidos." });
    }
  });
  app2.get("/api/referrals/my", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const userId = auth.uid;
      const [referralCode, meta, settings, referralsSnap] = await Promise.all([
        ensureUserReferralCode(db, userId),
        getUserReferralMeta(db, userId),
        getReferralSettingsServer(db),
        db.collection("referrals").where("referrerId", "==", userId).orderBy("createdAt", "desc").get()
      ]);
      const myReferrals = referralsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const totalRewards = myReferrals.filter((r) => r.status === "rewarded").reduce((acc, r) => acc + Number(r.rewardValue || 0), 0);
      const pendingRewards = myReferrals.filter((r) => r.status === "pending" || r.status === "qualified").reduce((acc, r) => acc + Number(r.rewardValue || 0), 0);
      res.json({
        referralCode,
        referredBy: meta.referredBy,
        program: {
          active: settings.active,
          welcomeDiscountPercent: settings.welcomeDiscountPercent,
          referrerRewardPercent: settings.referrerRewardPercent,
          referrerRewardMinCents: settings.referrerRewardMinCents ?? 0,
          retentionDays: settings.retentionDays,
          maxRewardsPerReferrerPerMonth: settings.maxRewardsPerReferrerPerMonth
        },
        myReferrals,
        totalRewardsCents: totalRewards,
        pendingRewardsCents: pendingRewards
      });
    } catch (err) {
      console.error("Get my referrals error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error obteniendo referidos." });
    }
  });
  app2.post("/api/referrals/claim", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const { code, courseId } = req.body ?? {};
      const normalized = String(code || "").trim().toUpperCase();
      if (!/^[A-Z0-9_-]{4,32}$/.test(normalized)) {
        res.status(400).json({ error: "C\xF3digo de referido inv\xE1lido." });
        return;
      }
      const referrerUid = await resolveReferrerByCode(db, normalized);
      if (!referrerUid) {
        res.status(404).json({ error: "C\xF3digo de referido no encontrado." });
        return;
      }
      if (referrerUid === auth.uid) {
        res.status(400).json({ error: "No puedes usar tu propio enlace de referido." });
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
            welcomeDiscountPercent: settings.welcomeDiscountPercent
          });
          return;
        }
        res.status(409).json({ error: "Tu cuenta ya tiene un referidor asignado." });
        return;
      }
      if (await hasUserPaidBefore(db, auth.uid)) {
        res.status(400).json({ error: "El enlace de referido solo aplica antes de tu primera compra." });
        return;
      }
      const safeCourseId = typeof courseId === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(courseId) ? courseId : void 0;
      await setUserReferredBy(db, auth.uid, referrerUid, safeCourseId);
      res.json({
        ok: true,
        referredBy: referrerUid,
        programActive: settings.active,
        welcomeDiscountPercent: settings.welcomeDiscountPercent
      });
    } catch (err) {
      console.error("Claim referral error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error aplicando el c\xF3digo de referido." });
    }
  });
  app2.get("/api/referrals/welcome-eligibility", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const [settings, meta, paidBefore] = await Promise.all([
        getReferralSettingsServer(db),
        getUserReferralMeta(db, auth.uid),
        hasUserPaidBefore(db, auth.uid)
      ]);
      const eligible = Boolean(
        settings.active && meta.referredBy && meta.referredBy !== auth.uid && !paidBefore && Number(settings.welcomeDiscountPercent ?? 0) > 0
      );
      res.json({
        eligible,
        programActive: settings.active,
        welcomeDiscountPercent: eligible ? Number(settings.welcomeDiscountPercent) : 0,
        referredBy: meta.referredBy
      });
    } catch (err) {
      console.error("Referral welcome eligibility error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error verificando elegibilidad de referido." });
    }
  });
  app2.post("/api/referrals/complete", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    try {
      const db = serverDb;
      const { orderId, courseId } = req.body ?? {};
      const safeOrderId = typeof orderId === "string" ? orderId.trim() : "";
      const safeCourseId = typeof courseId === "string" ? courseId.trim() : "";
      if (!safeOrderId || !safeCourseId) {
        res.status(400).json({ error: "Faltan orderId o courseId." });
        return;
      }
      const [settings, meta, paymentSnap] = await Promise.all([
        getReferralSettingsServer(db),
        getUserReferralMeta(db, auth.uid),
        db.collection("payments").doc(safeOrderId).get()
      ]);
      if (!settings.active) {
        res.json({ recorded: false, reason: "program_inactive" });
        return;
      }
      if (!meta.referredBy || meta.referredBy === auth.uid) {
        res.json({ recorded: false, reason: "no_referrer" });
        return;
      }
      if (!paymentSnap.exists()) {
        res.status(404).json({ error: "Pago no encontrado." });
        return;
      }
      const payment = paymentSnap.data();
      if (payment.studentId !== auth.uid || payment.courseId !== safeCourseId || payment.status !== "succeeded") {
        res.status(403).json({ error: "Pago no v\xE1lido para registrar referido." });
        return;
      }
      const paidCents = Math.max(0, Math.round(Number(payment.amountCents ?? 0)));
      if (paidCents <= 0) {
        res.json({ recorded: false, reason: "free_order" });
        return;
      }
      const existing = await db.collection("referrals").where("referredId", "==", auth.uid).limit(1).get();
      if (!existing.empty) {
        res.json({ recorded: false, reason: "already_recorded" });
        return;
      }
      const maxPerMonth = Number(settings.maxRewardsPerReferrerPerMonth ?? 0);
      if (maxPerMonth > 0) {
        const monthPrefix = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
        const refSnap = await db.collection("referrals").where("referrerId", "==", meta.referredBy).get();
        const monthlyCount = refSnap.docs.filter((d) => {
          const row = d.data();
          return row.status !== "rejected" && row.status !== "refunded" && String(row.createdAt || "").startsWith(monthPrefix);
        }).length;
        if (monthlyCount >= maxPerMonth) {
          res.json({ recorded: false, reason: "monthly_limit_reached" });
          return;
        }
      }
      const pct = Math.max(0, Math.min(100, Number(settings.referrerRewardPercent ?? 0)));
      const minCents = Math.max(0, Math.round(Number(settings.referrerRewardMinCents ?? 0)));
      const computedCents = Math.round(paidCents * pct / 100);
      const rewardValue = Math.max(minCents, computedCents);
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const referral = {
        id: `ref_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        referrerId: meta.referredBy,
        referredId: auth.uid,
        orderId: safeOrderId,
        courseId: safeCourseId,
        status: "pending",
        rewardType: "referrer_credit",
        rewardValue,
        createdAt: now
      };
      await db.collection("referrals").doc(referral.id).set(referral);
      res.status(201).json({ recorded: true, referral });
    } catch (err) {
      console.error("Complete referral error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error registrando referido." });
    }
  });
  app2.post("/api/referrals/record", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const { referrerId, referredId, orderId, courseId, rewardValue } = req.body ?? {};
      if (!referrerId || !referredId || !orderId || typeof rewardValue !== "number") {
        res.status(400).json({ error: "Faltan campos requeridos." });
        return;
      }
      if (referrerId === referredId) {
        res.status(400).json({ error: "No se permite autorreferido." });
        return;
      }
      const existing = await db.collection("referrals").where("referredId", "==", referredId).limit(1).get();
      if (!existing.empty) {
        res.status(400).json({ error: "El usuario ya tiene un referidor asignado." });
        return;
      }
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const referral = {
        id: `ref_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
        referrerId,
        referredId,
        orderId,
        ...typeof courseId === "string" && courseId ? { courseId } : {},
        status: "pending",
        rewardType: "referrer_credit",
        rewardValue,
        createdAt: now
      };
      await db.collection("referrals").doc(referral.id).set(referral);
      res.status(201).json({ referral });
    } catch (err) {
      console.error("Record referral error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error registrando referido." });
    }
  });
  app2.post("/api/referrals/reconcile", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    try {
      const db = serverDb;
      const settings = await getReferralSettingsServer(db);
      if (!settings.active) {
        res.json({ processed: 0 });
        return;
      }
      const retentionMs = (settings.retentionDays || 7) * 24 * 60 * 60 * 1e3;
      const cutoff = new Date(Date.now() - retentionMs).toISOString();
      const pendingSnap = await db.collection("referrals").where("status", "==", "pending").get();
      const batch = db.batch();
      let processed = 0;
      for (const docSnap of pendingSnap.docs) {
        const referral = docSnap.data();
        if (referral.createdAt && String(referral.createdAt) <= cutoff) {
          batch.update(docSnap.ref, { status: "qualified", qualifiedAt: (/* @__PURE__ */ new Date()).toISOString() });
          processed++;
        }
      }
      if (processed > 0) await batch.commit();
      res.json({ processed });
    } catch (err) {
      console.error("Reconcile referrals error:", err);
      res.status(500).json({ error: err instanceof Error ? err.message : "Error reconociendo referidos." });
    }
  });
  const isBlockedWebhookHostname = (hostname) => {
    const h = hostname.toLowerCase().replace(/\.$/, "");
    if (h === "localhost" || h === "::1" || h === "0.0.0.0") return true;
    if (h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return true;
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const [a, b] = ipv4.slice(1, 3).map(Number);
      if (a === 10 || a === 127 || a === 0) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
    }
    if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80:")) return true;
    return false;
  };
  const isAllowedWebhookUrl = (value) => {
    try {
      const u = new URL(value);
      if (u.protocol !== "https:" && u.protocol !== "http:") return false;
      if (u.username || u.password) return false;
      if (isBlockedWebhookHostname(u.hostname)) return false;
      return true;
    } catch {
      return false;
    }
  };
  app2.post("/api/v1/webhooks/register", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { id, ownerId, keyHash, label, webhookUrl } = req.body ?? {};
    if (!id || !ownerId || !keyHash) {
      res.status(400).json({ error: "Missing id, ownerId, or keyHash" });
      return;
    }
    const normalizedWebhookUrl = webhookUrl ? String(webhookUrl) : void 0;
    if (normalizedWebhookUrl && !isAllowedWebhookUrl(normalizedWebhookUrl)) {
      res.status(400).json({ error: "webhookUrl inv\xE1lida o apunta a un destino no permitido." });
      return;
    }
    registeredKeys.set(String(id), {
      id: String(id),
      ownerId: String(ownerId),
      keyHash: String(keyHash),
      label: String(label || "Integration Key"),
      webhookUrl: normalizedWebhookUrl
    });
    res.json({ registered: true, id, activeKeys: registeredKeys.size });
  });
  app2.post("/api/v1/webhooks/test", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    const { ownerId, event, webhookUrl, samplePayload } = req.body ?? {};
    const eventName = String(event || "course.progress.updated");
    const payload = {
      event: eventName,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      data: samplePayload || {
        courseId: "excel-basico-05",
        progressPercent: 100,
        certificateIssued: true
      }
    };
    const hmacSecret = crypto.createHash("sha256").update(String(ownerId || "dbacademy")).digest("hex");
    const signature = crypto.createHmac("sha256", hmacSecret).update(JSON.stringify(payload)).digest("hex");
    let deliveryStatus = 200;
    let deliveryNote = "Verified local HMAC-SHA256 payload signed";
    if (webhookUrl && typeof webhookUrl === "string") {
      if (!isAllowedWebhookUrl(webhookUrl)) {
        res.status(400).json({ error: "webhookUrl inv\xE1lida o apunta a un destino no permitido." });
        return;
      }
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3e3);
        const resp = await fetch(webhookUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-DBA-Event": eventName,
            "X-DBA-Signature": `sha256=${signature}`
          },
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        clearTimeout(timer);
        deliveryStatus = resp.status;
        deliveryNote = `Delivered HTTP ${resp.status} to ${webhookUrl}`;
      } catch (err) {
        deliveryStatus = 502;
        deliveryNote = err instanceof Error ? err.message : "External endpoint unreachable";
      }
    }
    recentWebhooks.unshift({
      id: crypto.randomUUID(),
      event: eventName,
      targetUrl: String(webhookUrl || "local-sandbox"),
      status: deliveryStatus,
      dispatchedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (recentWebhooks.length > 25) recentWebhooks.pop();
    res.json({
      dispatched: true,
      signature: `sha256=${signature}`,
      deliveryStatus,
      deliveryNote,
      payload,
      recentDeliveries: recentWebhooks.slice(0, 8)
    });
  });
  app2.get("/api/v1/webhooks/logs", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    res.json({ deliveries: recentWebhooks });
  });
  app2.post("/api/v1/cloud-storage/sync", (req, res) => {
    const { ownerId, provider, folder, encryptedEnvelope } = req.body ?? {};
    if (!ownerId || !provider || !encryptedEnvelope || encryptedEnvelope.algorithm !== "AES-GCM-256") {
      res.status(400).json({ error: "Encrypted AES-GCM-256 envelope required for zero-knowledge cloud sync" });
      return;
    }
    const serialized = JSON.stringify(encryptedEnvelope);
    const checksumSha256 = crypto.createHash("sha256").update(serialized).digest("hex");
    const record = {
      ownerId: String(ownerId),
      provider: String(provider),
      folder: String(folder || "/DBAcademy-Backups"),
      checksumSha256,
      bytes: Buffer.byteLength(serialized, "utf8"),
      syncedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    const existing = cloudBackups.get(String(ownerId)) ?? [];
    existing.unshift(record);
    cloudBackups.set(String(ownerId), existing.slice(0, 15));
    res.json({
      ok: true,
      ...record,
      history: existing.slice(0, 5)
    });
  });
  const generatedCoversDir = path.resolve(__dirname, "public", "generated-covers");
  try {
    fs.mkdirSync(generatedCoversDir, { recursive: true });
    app2.use("/generated-covers", express.static(generatedCoversDir));
  } catch {
  }
  app2.post("/api/v1/courses/generate-cover", async (req, res) => {
    try {
      await verifyFirebaseAdminBearerToken(req.headers.authorization);
    } catch (err) {
      if (err instanceof AuthValidationError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(401).json({ error: "No autorizado para generar portadas." });
      return;
    }
    const { title, category, level } = req.body ?? {};
    const safeTitle = String(title || "Nuevo Curso T\xE9cnico").trim().slice(0, 64);
    const safeCategory = String(category || "DB Academy R.D").trim().slice(0, 32);
    const safeLevel = String(level || "intermediate").trim();
    const escapeXml = (str) => str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const palettes = {
      Productividad: { bg: "#0A1914", accent: "#10B981", secondary: "#064E3B" },
      Ingenier\u00EDa: { bg: "#090F1E", accent: "#3B82F6", secondary: "#1E3A8A" },
      Datos: { bg: "#0B1120", accent: "#0EA5E9", secondary: "#0C4A6E" },
      Dise\u00F1o: { bg: "#18141C", accent: "#F59E0B", secondary: "#78350F" },
      Seguridad: { bg: "#111318", accent: "#EF4444", secondary: "#7F1D1D" }
    };
    const palette = palettes[safeCategory] || { bg: "#0F172A", accent: "#2563EB", secondary: "#1E293B" };
    const slug = safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "course";
    const fileName = `${slug}-${Date.now().toString(36)}.svg`;
    const filePath = path.join(generatedCoversDir, fileName);
    const words = safeTitle.split(/\s+/);
    const line1 = words.slice(0, Math.ceil(words.length / 2)).join(" ");
    const line2 = words.slice(Math.ceil(words.length / 2)).join(" ");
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
  <text x="88" y="132" fill="${palette.accent}" font-family="system-ui, -apple-system, sans-serif" font-size="24" font-weight="600" letter-spacing="2">DB ACADEMY \xB7 ${escapeXml(safeCategory.toUpperCase())}</text>
  <text x="88" y="310" fill="#F8FAFC" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="700">${escapeXml(line1)}</text>
  ${line2 ? `<text x="88" y="384" fill="#E2E8F0" font-family="system-ui, -apple-system, sans-serif" font-size="56" font-weight="700">${escapeXml(line2)}</text>` : ""}
  <text x="88" y="610" fill="#94A3B8" font-family="ui-monospace, monospace" font-size="22">LEVEL: ${escapeXml(safeLevel.toUpperCase())} \xB7 FORMATIONAL TRACK</text>
</svg>`;
    fs.writeFileSync(filePath, svg, "utf8");
    res.json({
      coverImage: `/generated-covers/${fileName}`,
      generatedAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  const legalDocsDir = path.resolve(__dirname, "public", "legal");
  app2.get(/^\/legal\/([A-Za-z0-9_-]+\.md)$/, (req, res, next) => {
    const fileName = String(req.params[0] || "");
    if (!getLegalDocumentByFile(fileName)) {
      next();
      return;
    }
    fs.readFile(path.join(legalDocsDir, fileName), (err, data) => {
      if (err) {
        next();
        return;
      }
      res.setHeader("Content-Type", "text/markdown; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.end(data);
    });
  });
  const sentEnrollmentEmailIds = /* @__PURE__ */ new Set();
  function escapeEmailHtml(raw) {
    return String(raw ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function getAdminNotificationRecipient() {
    const raw = (process.env.ADMIN_NOTIFICATION_EMAIL || AUTHORIZED_ADMIN_EMAIL).trim();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? raw : AUTHORIZED_ADMIN_EMAIL;
  }
  function getEmailProviderStatus() {
    const recipient = getAdminNotificationRecipient();
    if (process.env.RESEND_API_KEY?.trim()) {
      return { configured: true, provider: "resend", recipient };
    }
    if (process.env.SMTP_USER?.trim() && process.env.SMTP_PASS?.trim()) {
      return { configured: true, provider: "smtp", recipient };
    }
    return { configured: false, provider: "none", recipient };
  }
  async function sendTransactionalEmail(params) {
    const status = getEmailProviderStatus();
    if (!status.configured) {
      return {
        sent: false,
        provider: "none",
        reason: "Configura SMTP_USER + SMTP_PASS (Gmail App Password) o RESEND_API_KEY en las variables de entorno del servidor."
      };
    }
    if (status.provider === "resend") {
      const apiKey = process.env.RESEND_API_KEY.trim();
      const from = process.env.RESEND_FROM_EMAIL?.trim() || "DB Academy R.D <onboarding@resend.dev>";
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text
        })
      });
      if (!resp.ok) {
        const detail = await resp.text().catch(() => "");
        throw new Error(`Resend HTTP ${resp.status}: ${detail.slice(0, 200)}`);
      }
      return { sent: true, provider: "resend" };
    }
    const smtpUser = process.env.SMTP_USER.trim();
    const smtpPass = process.env.SMTP_PASS.trim();
    const smtpHost = (process.env.SMTP_HOST || "smtp.gmail.com").trim();
    const smtpPort = Number(process.env.SMTP_PORT || 465);
    const smtpFrom = process.env.SMTP_FROM?.trim() || `DB Academy R.D <${smtpUser}>`;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass
      }
    });
    await transporter.sendMail({
      from: smtpFrom,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html
    });
    return { sent: true, provider: "smtp" };
  }
  function buildEnrollmentEmailContent(params) {
    const safeName = escapeEmailHtml(params.studentName || "Estudiante");
    const safeEmail = escapeEmailHtml(params.studentEmail || "Sin correo");
    const safeCourse = escapeEmailHtml(params.courseTitle || params.courseId);
    const safeGateway = escapeEmailHtml(params.gateway.toUpperCase());
    const safeCoupon = params.couponCode ? escapeEmailHtml(params.couponCode) : "";
    const amountLabel = params.amountCents <= 0 ? "Gratuito" : `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const timestamp = (/* @__PURE__ */ new Date()).toLocaleString("es-DO", {
      dateStyle: "medium",
      timeStyle: "short"
    });
    const appBaseUrl = process.env.APP_URL && !process.env.APP_URL.includes("MY_APP_URL") ? process.env.APP_URL.replace(/\/+$/, "") : "";
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : "https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png";
    const subjectPrefix = params.isTest ? "[PRUEBA] " : "";
    const subject = `${subjectPrefix}Nueva inscripci\xF3n en ${params.courseTitle.slice(0, 80)}: ${params.studentName.slice(0, 50)}`;
    const adminUrl = appBaseUrl ? `${appBaseUrl}/admin` : "https://dbacademy.vercel.app/admin";
    const safeEmailHref = encodeURIComponent(params.studentEmail || "");
    const isFree = params.amountCents <= 0;
    const html = `
<!DOCTYPE html>
<html lang="es">
  <body style="margin:0; padding:40px 20px; background-color:#f1f5f9; font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color:#334155;">
    <div style="max-width:600px; margin:0 auto; background-color:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 10px 25px -5px rgba(15, 23, 42, 0.1), 0 8px 10px -6px rgba(15, 23, 42, 0.1);">
      <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding:32px 40px; color:#ffffff; border-bottom: 4px solid #38bdf8;">
        <img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY Logo" width="130" style="display:block; max-width:130px; height:auto; margin:0 0 20px; border:0;" />
        <span style="display:inline-block; background-color:#38bdf8; color:#0f172a; font-size:11px; font-weight:800; letter-spacing:0.1em; text-transform:uppercase; padding:4px 10px; border-radius:20px; margin-bottom:12px;">
          ${params.isTest ? "Prueba de Matr\xEDcula" : "Nueva Matr\xEDcula"}
        </span>
        <h1 style="margin:0; font-size:24px; line-height:1.2; font-weight:700;">
          ${params.isTest ? "Prueba de Notificaci\xF3n" : "Notificaci\xF3n de Inscripci\xF3n"}
        </h1>
      </div>

      <div style="padding:40px;">
        <p style="margin:0 0 24px; font-size:16px; line-height:1.6; color:#475569;">
          Hola equipo de <strong>DB-ACADEMY</strong>,<br>
          Se ha registrado ${params.isTest ? "una matr\xEDcula de prueba" : "un nuevo alumno"} en la plataforma. Aqu\xED tienes los detalles de la transacci\xF3n:
        </p>

        <div style="background-color:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:8px 24px; margin-bottom:32px;">
          <table role="presentation" style="width:100%; border-collapse:collapse; font-size:14px;">
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b; width:160px;">\u{1F464} Alumno</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:600; color:#0f172a;">${safeName}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">\u2709\uFE0F Correo</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#1d4ed8;">
                <a href="mailto:${safeEmailHref}" style="color:#1d4ed8; text-decoration:none;">${safeEmail}</a>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">\u{1F4DA} Curso</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:600; color:#0f172a;">${safeCourse}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">\u{1F4B3} Pasarela</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#0f172a;">
                <span style="background-color:#e2e8f0; padding:4px 8px; border-radius:6px; font-size:12px; font-weight:600;">${safeGateway}${safeCoupon ? ` \xB7 Cup\xF3n ${safeCoupon}` : ""}</span>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; color:#64748b;">\u{1F4B0} Importe</td>
              <td style="padding:16px 0; border-bottom:1px dashed #cbd5e1; font-weight:700; color:${isFree ? "#16a34a" : "#0f172a"}; font-size:16px;">${amountLabel}</td>
            </tr>
            <tr>
              <td style="padding:16px 0; color:#64748b;">\u{1F4C5} Fecha</td>
              <td style="padding:16px 0; color:#0f172a;">${escapeEmailHtml(timestamp)}</td>
            </tr>
          </table>
        </div>

        <div style="text-align:center; margin-bottom:20px;">
          <a href="${escapeEmailHtml(adminUrl)}" style="display:inline-block; background-color:#0f172a; color:#ffffff; font-size:14px; font-weight:600; text-decoration:none; padding:12px 24px; border-radius:8px;">
            Ver en el Panel de Administraci\xF3n
          </a>
        </div>
      </div>

      <div style="background-color:#f8fafc; padding:24px 40px; text-align:center; border-top:1px solid #e2e8f0;">
        <p style="margin:0 0 8px; font-size:12px; color:#64748b;">
          Este es un correo autom\xE1tico generado por el sistema de <strong>DB-ACADEMY</strong>.
        </p>
        <p style="margin:0; font-size:12px; color:#94a3b8;">
          \xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} DB-ACADEMY. Todos los derechos reservados.
        </p>
      </div>
    </div>
  </body>
</html>`.trim();
    const text = [
      params.isTest ? "[PRUEBA] Nueva inscripci\xF3n en DB-ACADEMY" : "\xA1Se inscribi\xF3 un alumno nuevo en DB-ACADEMY!",
      `Alumno: ${params.studentName}`,
      `Correo: ${params.studentEmail}`,
      `Curso: ${params.courseTitle}`,
      `M\xE9todo: ${params.gateway.toUpperCase()}${params.couponCode ? ` (Cup\xF3n: ${params.couponCode})` : ""}`,
      `Importe: ${params.amountCents <= 0 ? "Gratuito" : `${params.currency} ${(params.amountCents / 100).toFixed(2)}`}`,
      `Fecha: ${timestamp}`
    ].join("\n");
    return { subject, html, text };
  }
  function buildPaymentReceiptEmailContent(params) {
    const safeName = escapeEmailHtml(params.studentName || "Estudiante");
    const safeCourse = escapeEmailHtml(params.courseTitle || "Curso");
    const safeGateway = escapeEmailHtml((params.gateway || "pago").toUpperCase());
    const safeRef = escapeEmailHtml(params.transactionRef || "N/A");
    const amountLabel = params.amountCents <= 0 ? "Gratuito" : `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const timestamp = (/* @__PURE__ */ new Date()).toLocaleString("es-DO", { dateStyle: "medium", timeStyle: "short" });
    const appBaseUrl = process.env.APP_URL && !process.env.APP_URL.includes("MY_APP_URL") ? process.env.APP_URL.replace(/\/+$/, "") : "";
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : "https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png";
    const subject = `Confirmaci\xF3n de pago: ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#38bdf8;color:#0f172a;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Pago Confirmado</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">Recibimos tu pago</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Hola <strong>${safeName}</strong>,<br>Tu pago fue procesado correctamente. Aqu\xED tienes el resumen:</p>
<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:8px 24px;margin-bottom:32px;">
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px;">
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;width:160px;">\u{1F4DA} Curso</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;font-weight:600;color:#0f172a;">${safeCourse}</td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">\u{1F4B3} M\xE9todo</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#0f172a;"><span style="background:#e2e8f0;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;">${safeGateway}</span></td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">\u{1F4B0} Importe</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;font-weight:700;color:#16a34a;font-size:16px;">${amountLabel}</td></tr>
<tr><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#64748b;">\u{1F9FE} Referencia</td><td style="padding:16px 0;border-bottom:1px dashed #cbd5e1;color:#0f172a;">${safeRef}</td></tr>
<tr><td style="padding:16px 0;color:#64748b;">\u{1F4C5} Fecha</td><td style="padding:16px 0;color:#0f172a;">${escapeEmailHtml(timestamp)}</td></tr>
</table></div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo autom\xE1tico de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `Confirmaci\xF3n de pago - DB-ACADEMY
Hola ${params.studentName}
Curso: ${params.courseTitle}
M\xE9todo: ${params.gateway}
Importe: ${amountLabel}
Referencia: ${params.transactionRef || "N/A"}
Fecha: ${timestamp}`;
    return { subject, html, text };
  }
  function buildCourseCompletedEmailContent(params) {
    const safeName = escapeEmailHtml(params.studentName || "Estudiante");
    const safeCourse = escapeEmailHtml(params.courseTitle || "Curso");
    const safeCode = escapeEmailHtml(params.verificationCode || "");
    const appBaseUrl = process.env.APP_URL && !process.env.APP_URL.includes("MY_APP_URL") ? process.env.APP_URL.replace(/\/+$/, "") : "";
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : "https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png";
    const certUrl = appBaseUrl ? `${appBaseUrl}/certificates` : "https://dbacademy.vercel.app/certificates";
    const subject = `\xA1Felicidades! Completaste ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#22c55e;color:#052e16;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Curso Completado</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">\xA1Felicidades, ${safeName}!</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Has completado exitosamente el curso <strong>${safeCourse}</strong>. Tu esfuerzo y dedicaci\xF3n dieron resultado.</p>
${safeCode ? `<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px 20px;margin-bottom:24px;"><p style="margin:0;font-size:13px;color:#166534;">C\xF3digo de verificaci\xF3n del certificado:</p><p style="margin:6px 0 0;font-size:18px;font-weight:700;color:#166534;letter-spacing:.04em;">${safeCode}</p></div>` : ""}
<div style="text-align:center;margin-bottom:20px;">
<a href="${escapeEmailHtml(certUrl)}" style="display:inline-block;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:8px;">Ver mis certificados</a>
</div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo autom\xE1tico de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `\xA1Felicidades ${params.studentName}! Completaste el curso "${params.courseTitle}" en DB-ACADEMY.${params.verificationCode ? `
C\xF3digo de verificaci\xF3n: ${params.verificationCode}` : ""}`;
    return { subject, html, text };
  }
  function buildGiftCardDeliveryEmailContent(params) {
    const safeName = escapeEmailHtml(params.buyerName || "Cliente");
    const safeCourse = escapeEmailHtml(params.courseTitle || "Curso");
    const safeCode = escapeEmailHtml(params.giftCardCode || "");
    const amountLabel = `${escapeEmailHtml(params.currency)} ${(params.amountCents / 100).toFixed(2)}`;
    const appBaseUrl = process.env.APP_URL && !process.env.APP_URL.includes("MY_APP_URL") ? process.env.APP_URL.replace(/\/+$/, "") : "";
    const logoUrl = appBaseUrl ? `${appBaseUrl}/assets/aistudio/logo-db-academy-mark-dark.png` : "https://dbacademy.vercel.app/assets/aistudio/logo-db-academy-mark-dark.png";
    const redeemUrl = appBaseUrl ? `${appBaseUrl}/` : "https://dbacademy.vercel.app/";
    const subject = `Tu Gift Card de DB-ACADEMY: ${params.courseTitle.slice(0, 80)}`;
    const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:40px 20px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#334155;">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 10px 25px -5px rgba(15,23,42,.1);">
<div style="background:linear-gradient(135deg,#0f172a 0%,#1e293b 100%);padding:32px 40px;color:#fff;border-bottom:4px solid #38bdf8;">
<img src="${escapeEmailHtml(logoUrl)}" alt="DB-ACADEMY" width="130" style="display:block;max-width:130px;height:auto;margin:0 0 20px;border:0;" />
<span style="display:inline-block;background:#f59e0b;color:#111827;font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;border-radius:20px;margin-bottom:12px;">Gift Card</span>
<h1 style="margin:0;font-size:24px;line-height:1.2;font-weight:700;">Tu Gift Card est\xE1 lista</h1>
</div>
<div style="padding:40px;">
<p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#475569;">Hola <strong>${safeName}</strong>,<br>Tu pago fue confirmado y generamos tu Gift Card para el curso <strong>${safeCourse}</strong>.</p>
<div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:20px 24px;margin-bottom:24px;text-align:center;">
<p style="margin:0;font-size:13px;color:#92400e;">C\xF3digo de tu Gift Card</p>
<p style="margin:10px 0 0;font-size:28px;font-weight:800;color:#92400e;letter-spacing:.06em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">${safeCode}</p>
<p style="margin:10px 0 0;font-size:13px;color:#92400e;">Valor: ${amountLabel}</p>
</div>
<p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">Para canjearla, crea una cuenta o inicia sesi\xF3n en DB-ACADEMY y usa el c\xF3digo en el checkout del curso.</p>
<div style="text-align:center;margin-bottom:20px;">
<a href="${escapeEmailHtml(redeemUrl)}" style="display:inline-block;background-color:#0f172a;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:8px;">Ir a DB-ACADEMY</a>
</div></div>
<div style="background:#f8fafc;padding:24px 40px;text-align:center;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 8px;font-size:12px;color:#64748b;">Este es un correo autom\xE1tico de <strong>DB-ACADEMY</strong>.</p>
<p style="margin:0;font-size:12px;color:#94a3b8;">\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} DB-ACADEMY. Todos los derechos reservados.</p>
</div></div></body></html>`;
    const text = `Tu Gift Card de DB-ACADEMY
Hola ${params.buyerName}
Curso: ${params.courseTitle}
C\xF3digo: ${params.giftCardCode}
Valor: ${amountLabel}
Canjea tu c\xF3digo iniciando sesi\xF3n en DB-ACADEMY: ${redeemUrl}`;
    return { subject, html, text };
  }
  app2.post("/api/notifications/payment-receipt", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    if (!checkRateLimit(`payment_receipt:${auth.uid}`, 20, 60 * 60 * 1e3)) {
      res.status(429).json({ error: "L\xEDmite de notificaciones alcanzado." });
      return;
    }
    const body = req.body ?? {};
    const to = (auth.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.json({ ok: true, emailed: false, reason: "Sin email v\xE1lido del usuario" });
      return;
    }
    const courseTitle = String(body.courseTitle || "Curso").trim().slice(0, 140);
    const amountCents = Math.max(0, Math.round(Number(body.amountCents || 0)));
    const currency = String(body.currency || "DOP").trim().slice(0, 8).toUpperCase();
    const gateway = String(body.gateway || "pago").trim().slice(0, 32);
    const transactionRef = String(body.transactionRef || "").trim().slice(0, 120);
    const dedupeKey = `pay:${auth.uid}:${transactionRef || courseTitle}:${amountCents}`;
    if (sentEnrollmentEmailIds.has(dedupeKey)) {
      res.json({ ok: true, emailed: false, deduplicated: true });
      return;
    }
    try {
      const content = buildPaymentReceiptEmailContent({ studentName: String(body.studentName || auth.email || "Estudiante").slice(0, 100), studentEmail: to, courseTitle, amountCents, currency, gateway, transactionRef });
      const result = await sendTransactionalEmail({ to, ...content });
      if (result.sent) {
        sentEnrollmentEmailIds.add(dedupeKey);
        if (sentEnrollmentEmailIds.size > 5e3) sentEnrollmentEmailIds.clear();
      }
      res.json({ ok: true, emailed: result.sent, provider: result.provider, ...result.reason ? { reason: result.reason } : {} });
    } catch (err) {
      res.json({ ok: true, emailed: false, reason: err instanceof Error ? err.message : "Error enviando correo" });
    }
  });
  app2.post("/api/notifications/course-completed", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    if (!checkRateLimit(`course_completed:${auth.uid}`, 20, 60 * 60 * 1e3)) {
      res.status(429).json({ error: "L\xEDmite de notificaciones alcanzado." });
      return;
    }
    const body = req.body ?? {};
    const to = (auth.email || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      res.json({ ok: true, emailed: false, reason: "Sin email v\xE1lido del usuario" });
      return;
    }
    const courseId = String(body.courseId || "").trim().slice(0, 128);
    const courseTitle = String(body.courseTitle || "Curso").trim().slice(0, 140);
    const verificationCode = String(body.verificationCode || "").trim().slice(0, 64);
    const dedupeKey = `done:${auth.uid}:${courseId}`;
    if (sentEnrollmentEmailIds.has(dedupeKey)) {
      res.json({ ok: true, emailed: false, deduplicated: true });
      return;
    }
    try {
      const content = buildCourseCompletedEmailContent({ studentName: String(body.studentName || auth.email || "Estudiante").slice(0, 100), courseTitle, verificationCode });
      const result = await sendTransactionalEmail({ to, ...content });
      if (result.sent) {
        sentEnrollmentEmailIds.add(dedupeKey);
        if (sentEnrollmentEmailIds.size > 5e3) sentEnrollmentEmailIds.clear();
      }
      res.json({ ok: true, emailed: result.sent, provider: result.provider, ...result.reason ? { reason: result.reason } : {} });
    } catch (err) {
      res.json({ ok: true, emailed: false, reason: err instanceof Error ? err.message : "Error enviando correo" });
    }
  });
  app2.post("/api/notifications/enrollment", async (req, res) => {
    const auth = await requireAuth(req, res);
    if (!auth) return;
    if (!checkRateLimit(`enroll_email:${auth.uid}`, 15, 60 * 60 * 1e3)) {
      res.status(429).json({ error: "L\xEDmite de notificaciones de matr\xEDcula alcanzado." });
      return;
    }
    const body = req.body ?? {};
    const courseId = String(body.courseId || "").trim().slice(0, 128);
    const courseTitle = String(body.courseTitle || "").trim().slice(0, 140);
    if (!courseId || !courseTitle) {
      res.status(400).json({ error: "courseId y courseTitle son obligatorios." });
      return;
    }
    const enrollmentId = String(body.enrollmentId || `${courseId}_${auth.uid}`).trim().slice(0, 180);
    const studentEmail = (auth.email || String(body.studentEmail || "")).trim().slice(0, 200);
    const studentName = String(body.studentName || studentEmail || "Estudiante").trim().slice(0, 100);
    const gateway = String(body.gateway || "free").trim().slice(0, 32);
    const currency = String(body.currency || "DOP").trim().slice(0, 8).toUpperCase();
    const amountCents = Math.max(0, Math.round(Number(body.amountCents || 0)));
    const couponCode = typeof body.couponCode === "string" ? body.couponCode.trim().slice(0, 40) : void 0;
    if (sentEnrollmentEmailIds.has(enrollmentId)) {
      res.json({ ok: true, emailed: false, deduplicated: true, recipient: getAdminNotificationRecipient() });
      return;
    }
    if (sentEnrollmentEmailIds.size >= 5e3) {
      sentEnrollmentEmailIds.clear();
    }
    sentEnrollmentEmailIds.add(enrollmentId);
    broadcastEvent({
      type: "NEW_ENROLLMENT",
      scope: "global",
      enrollmentId,
      courseId,
      courseTitle,
      studentId: auth.uid,
      studentName,
      studentEmail,
      gateway,
      amountCents,
      currency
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
        couponCode
      });
      const result = await sendTransactionalEmail({
        to: recipient,
        ...content
      });
      if (!result.sent) {
        console.info(`[enrollment-email] Matr\xEDcula ${enrollmentId} registrada sin env\xEDo SMTP/Resend (${result.reason})`);
      }
      res.json({
        ok: true,
        emailed: result.sent,
        provider: result.provider,
        recipient,
        ...result.reason ? { reason: result.reason } : {}
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error enviando correo de inscripci\xF3n";
      console.error("[enrollment-email] Error al enviar notificaci\xF3n:", msg);
      res.json({
        ok: true,
        emailed: false,
        provider: getEmailProviderStatus().provider,
        recipient,
        reason: msg
      });
    }
  });
  app2.get("/api/admin/email-status", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    res.json(getEmailProviderStatus());
  });
  app2.post("/api/admin/test-enrollment-email", async (req, res) => {
    if (!await requireAdmin(req, res)) return;
    if (!checkRateLimit("admin_test_email", 10, 60 * 60 * 1e3)) {
      res.status(429).json({ error: "Espera unos minutos antes de enviar otro correo de prueba." });
      return;
    }
    const status = getEmailProviderStatus();
    if (!status.configured) {
      res.status(400).json({
        error: "Falta configurar SMTP_USER y SMTP_PASS (contrase\xF1a de aplicaci\xF3n de Gmail) o RESEND_API_KEY en Settings \u2192 Secrets.",
        ...status
      });
      return;
    }
    try {
      const content = buildEnrollmentEmailContent({
        studentName: "Alumno de Prueba",
        studentEmail: "prueba@dbacademy.com",
        studentId: "test-student",
        courseTitle: "Excel Intermedio: Funciones Avanzadas",
        courseId: "excel-intermedio-01",
        gateway: "free",
        amountCents: 0,
        currency: "DOP",
        isTest: true
      });
      const result = await sendTransactionalEmail({
        to: status.recipient,
        ...content
      });
      res.json({
        ok: true,
        emailed: result.sent,
        provider: result.provider,
        recipient: status.recipient
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo enviar el correo de prueba.";
      res.status(502).json({ error: msg, provider: status.provider, recipient: status.recipient });
    }
  });
  app2.use("/api", (_req, res) => {
    res.status(404).json({ error: "Ruta API no encontrada" });
  });
  return app2;
}
async function startServer() {
  const app2 = createApp();
  const server = http.createServer(app2);
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== "true",
        ws: { server, path: "/vite-ws" },
        allowedHosts: true
      },
      appType: "spa"
    });
    app2.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app2.use(express.static(distPath));
    app2.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }
  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (request, socket, head) => {
    const pathname = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`).pathname;
    if (pathname === "/ws") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });
  wss.on("connection", (ws) => {
    let currentClient = null;
    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "IDENTIFY" && typeof msg.uid === "string" && typeof msg.deviceId === "string") {
          currentClient = {
            ws,
            uid: msg.uid,
            deviceId: msg.deviceId,
            deviceLabel: typeof msg.deviceLabel === "string" ? msg.deviceLabel : "Web Browser",
            role: typeof msg.role === "string" ? msg.role : "student",
            connectedAt: (/* @__PURE__ */ new Date()).toISOString()
          };
          clients.add(currentClient);
          broadcastPresence(currentClient.uid);
          return;
        }
        if (!currentClient) return;
        if (msg.type === "SYNC_PREFS" || msg.type === "TASK_UPDATED") {
          broadcastEvent(msg, currentClient.uid);
          return;
        }
        if (msg.type === "PROGRESS_UPDATED" || msg.type === "FORUM_POSTED" || msg.type === "CERTIFICATE_ISSUED" || msg.type === "CALENDAR_ALERT") {
          broadcastEvent({ ...msg, scope: "global", senderUid: currentClient.uid });
          if (msg.type === "PROGRESS_UPDATED" && typeof msg.instructorId === "string") {
            void dispatchWebhooks(msg.instructorId, "module.completed", msg);
          }
          if (msg.type === "CERTIFICATE_ISSUED" && typeof msg.instructorId === "string") {
            void dispatchWebhooks(msg.instructorId, "certificate.issued", msg);
          }
          return;
        }
        if (msg.type === "GIFT_CARD_REDEEMED") {
          const eventPayload = {
            type: "GIFT_CARD_REDEEMED",
            cardCode: typeof msg.cardCode === "string" ? msg.cardCode.slice(0, 64) : "",
            courseId: typeof msg.courseId === "string" ? msg.courseId.slice(0, 128) : "",
            courseTitle: typeof msg.courseTitle === "string" ? msg.courseTitle.slice(0, 140) : "",
            instructorId: typeof msg.instructorId === "string" ? msg.instructorId.slice(0, 128) : "",
            amountAppliedCents: typeof msg.amountAppliedCents === "number" ? msg.amountAppliedCents : 0,
            currency: typeof msg.currency === "string" ? msg.currency.slice(0, 8) : "DOP",
            senderUid: currentClient.uid
          };
          broadcastEvent({ ...eventPayload, scope: "user" }, currentClient.uid);
          if (eventPayload.instructorId && eventPayload.instructorId !== currentClient.uid) {
            broadcastEvent({ ...eventPayload, scope: "user" }, eventPayload.instructorId);
          }
          for (const client2 of clients) {
            if (client2.ws.readyState === WebSocket.OPEN && client2.role === "instructor" && client2.uid !== currentClient.uid && client2.uid !== eventPayload.instructorId) {
              client2.ws.send(JSON.stringify({ ...eventPayload, serverTimestamp: (/* @__PURE__ */ new Date()).toISOString() }));
            }
          }
          if (eventPayload.instructorId) {
            void dispatchWebhooks(eventPayload.instructorId, "gift_card.redeemed", eventPayload);
          }
        }
      } catch {
      }
    });
    ws.on("close", () => {
      if (currentClient) {
        const uid = currentClient.uid;
        clients.delete(currentClient);
        broadcastPresence(uid);
      }
    });
  });
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`DB Academy R.D LMS server listening on http://0.0.0.0:${PORT}`);
  });
}
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

// src/vercelApi.ts
var app = createApp();
var vercelApi_default = app;
export {
  vercelApi_default as default
};
