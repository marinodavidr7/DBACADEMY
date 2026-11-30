import type { Express, Request, Response, NextFunction } from 'express';
import { getSupabaseServiceClient, isSupabaseAdminConfigured } from '../lib/supabase/serverClient.ts';

type JsonObj = Record<string, unknown>;

const RATE_LIMIT = 100;
const WRITE_RATE_LIMIT = 30;
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const writeRateBuckets = new Map<string, { count: number; resetAt: number }>();

function sendError(res: Response, status: number, code: string, message: string) {
  return res.status(status).json({ error: { code, message } });
}

function getApiKeys(): string[] {
  const raw = [
    process.env.MUSE_API_KEYS,
    process.env.MUSE_API_KEY,
    process.env.MUSE_API_KEY_READ,
  ]
    .filter(Boolean)
    .join(',');
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function getWriteApiKeys(): string[] {
  const raw = [process.env.MUSE_API_KEYS_WRITE, process.env.MUSE_API_KEY_WRITE]
    .filter(Boolean)
    .join(',');
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function keyFingerprint(key: string) {
  return key.length > 8 ? `${key.slice(0, 4)}...${key.slice(-4)}` : '****';
}

function auditWrite(req: Request, action: string, resource: string, ok: boolean, detail?: unknown) {
  const key = String(req.header('X-API-Key') || '').trim();
  const entry = {
    ts: new Date().toISOString(),
    action,
    resource,
    ok,
    key: keyFingerprint(key),
    ip: req.ip,
    detail: detail ?? null,
  };
  console.info('[muse-audit]', JSON.stringify(entry));
}

function checkRate(bucketMap: Map<string, { count: number; resetAt: number }>, key: string, limit: number, res: Response) {
  const now = Date.now();
  const bucket = bucketMap.get(key);
  if (!bucket || now >= bucket.resetAt) {
    bucketMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retrySec));
    sendError(res, 429, 'RATE_LIMITED', `Rate limit exceeded. Try again in ${retrySec}s.`);
    return false;
  }
  return true;
}

function museAuth(req: Request, res: Response, next: NextFunction) {
  const provided = String(req.header('X-API-Key') || '').trim();
  if (!provided) return sendError(res, 401, 'UNAUTHORIZED', 'Missing X-API-Key header.');
  const keys = [...getApiKeys(), ...getWriteApiKeys()];
  if (keys.length === 0) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Muse API keys are not configured on the server.');
  if (!keys.includes(provided)) return sendError(res, 401, 'UNAUTHORIZED', 'Invalid API key.');
  if (!checkRate(rateBuckets, provided, RATE_LIMIT, res)) return;
  return next();
}

function museWriteAuth(req: Request, res: Response, next: NextFunction) {
  const provided = String(req.header('X-API-Key') || '').trim();
  if (!provided) return sendError(res, 401, 'UNAUTHORIZED', 'Missing X-API-Key header.');
  const keys = getWriteApiKeys();
  if (keys.length === 0) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Muse write API keys are not configured on the server.');
  if (!keys.includes(provided)) return sendError(res, 403, 'FORBIDDEN', 'API key does not have write permission.');
  if (!checkRate(writeRateBuckets, provided, WRITE_RATE_LIMIT, res)) return;
  return next();
}

function parsePagination(req: Request) {
  const limitRaw = Number(req.query.limit ?? 20);
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.floor(limitRaw))) : 20;
  let offset = 0;
  const cursor = String(req.query.cursor ?? '').trim();
  if (cursor) {
    try {
      const decoded = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
      if (Number.isFinite(decoded?.offset) && decoded.offset >= 0) offset = Math.floor(decoded.offset);
    } catch {
      // ignore invalid cursor, start at 0
    }
  }
  return { limit, offset };
}

function nextCursor(offset: number, limit: number, total: number) {
  const next = offset + limit;
  if (next >= total) return null;
  return Buffer.from(JSON.stringify({ offset: next }), 'utf8').toString('base64url');
}

function pickCourse(c: any) {
  return {
    id: c.id,
    title: c.title,
    subtitle: c.subtitle ?? null,
    description: c.description ?? null,
    category: c.category ?? null,
    level: c.level ?? null,
    published: !!c.published,
    price_cents: c.price_cents ?? c.priceCents ?? 0,
    currency: c.currency ?? 'DOP',
    cover_image: c.cover_image ?? c.coverImage ?? null,
    instructor_name: c.instructor_name ?? c.instructorName ?? null,
    modules_count: c.modules_count ?? c.modulesCount ?? 0,
    total_lessons: c.total_lessons ?? c.totalLessons ?? 0,
    technologies: Array.isArray(c.technologies) ? c.technologies : [],
    updated_at: c.updated_at ?? c.updatedAt ?? null,
  };
}

function pickModule(m: any, index: number) {
  const lessons = Array.isArray(m?.lessons) ? m.lessons : [];
  return {
    id: m?.id ?? `module-${index + 1}`,
    title: m?.title ?? `Módulo ${index + 1}`,
    order: index + 1,
    lessons_count: lessons.length,
    duration_minutes: m?.durationMinutes ?? m?.duration_minutes ?? null,
  };
}

function pickLesson(l: any, index: number, moduleId?: string) {
  return {
    id: l?.id ?? `lesson-${index + 1}`,
    module_id: moduleId ?? null,
    title: l?.title ?? `Lección ${index + 1}`,
    order: index + 1,
    type: l?.type ?? 'text',
    status: l?.status ?? 'draft',
    duration_minutes: l?.durationMinutes ?? l?.duration_minutes ?? null,
    summary: l?.summary ?? null,
    content: l?.content ?? null,
    materials: Array.isArray(l?.materials) ? l.materials : [],
  };
}

function normalizeText(v: unknown): string {
  return String(v ?? '').toLowerCase();
}

async function getCourses() {
  const sb = getSupabaseServiceClient();
  const { data, error } = await sb.from('courses').select('*').order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

function findModuleAndCourse(courses: any[], moduleId: string) {
  for (const c of courses) {
    const modules = Array.isArray(c.modules) ? c.modules : [];
    for (let i = 0; i < modules.length; i++) {
      if (String(modules[i]?.id) === moduleId) return { course: c, module: modules[i], moduleIndex: i };
    }
  }
  return null;
}

function findLesson(courses: any[], lessonId: string) {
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

function pickPublicProfile(p: any) {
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
    updated_at: p.updated_at ?? null,
  };
}

function pickCertification(c: any) {
  return {
    id: c.id,
    title: c.title ?? null,
    issuer: c.issuer ?? null,
    issue_date: c.issue_date ?? null,
    expiration_date: c.expiration_date ?? null,
    credential_id: c.credential_id ?? null,
    credential_url: c.credential_url ?? null,
    image_url: c.image_url ?? null,
    verification_status: c.verification_status ?? null,
  };
}

export function registerMuseApi(app: Express) {
  // Auth middleware only for Muse v1 read endpoints
  app.use('/api/v1/courses', museAuth);
  app.use('/api/v1/modules', museAuth);
  app.use('/api/v1/lessons', museAuth);
  app.use('/api/v1/search', museAuth);
  app.use('/api/v1/students', museAuth);
  app.use('/api/v1/catalog', museAuth);

  app.get('/api/v1/courses', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const { limit, offset } = parsePagination(req);
      const q = normalizeText(req.query.q || req.query.topic || '');
      const level = normalizeText(req.query.level || '');
      const category = normalizeText(req.query.category || '');
      let courses = await getCourses();
      // Muse API (X-API-Key auth): return all courses, including unpublished. Public storefront keeps its own filter.
      if (level) courses = courses.filter((c) => normalizeText(c.level) === level);
      if (category) courses = courses.filter((c) => normalizeText(c.category).includes(category));
      if (q) courses = courses.filter((c) => [c.title, c.subtitle, c.description, c.category, c.level, ...(Array.isArray(c.technologies)?c.technologies:[])].some((v) => normalizeText(v).includes(q)));
      const total = courses.length;
      const items = courses.slice(offset, offset + limit).map(pickCourse);
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/courses/:id', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const courses = await getCourses();
      const course = courses.find((c) => String(c.id) === String(req.params.id));
      if (!course) return sendError(res, 404, 'NOT_FOUND', 'Course not found.');
      return res.json({ data: pickCourse(course) });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/courses/:id/modules', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses();
      const course = courses.find((c) => String(c.id) === String(req.params.id));
      if (!course) return sendError(res, 404, 'NOT_FOUND', 'Course not found.');
      const modules = Array.isArray(course.modules) ? course.modules : [];
      const total = modules.length;
      const items = modules.slice(offset, offset + limit).map((m: any, i: number) => pickModule(m, offset + i));
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/modules/:id/lessons', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses();
      const found = findModuleAndCourse(courses, String(req.params.id));
      if (!found) return sendError(res, 404, 'NOT_FOUND', 'Module not found.');
      const lessons = Array.isArray(found.module?.lessons) ? found.module.lessons : [];
      const total = lessons.length;
      const items = lessons.slice(offset, offset + limit).map((l: any, i: number) => pickLesson(l, offset + i, String(found.module?.id)));
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/lessons/:id', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const courses = await getCourses();
      const found = findLesson(courses, String(req.params.id));
      if (!found) return sendError(res, 404, 'NOT_FOUND', 'Lesson not found.');
      return res.json({ data: { ...pickLesson(found.lesson, found.lessonIndex, String(found.module?.id)), course_id: found.course.id, course_title: found.course.title, module_title: found.module?.title ?? null } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/search', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const q = normalizeText(req.query.q || '');
      if (!q) return sendError(res, 400, 'BAD_REQUEST', 'Query parameter q is required.');
      const { limit, offset } = parsePagination(req);
      const courses = await getCourses(); // Muse API: include unpublished for authenticated key holders
      const results: JsonObj[] = [];

      for (const c of courses) {
        const courseHay = [c.title,c.subtitle,c.description,c.category,c.level,...(Array.isArray(c.technologies)?c.technologies:[])].map(normalizeText).join(' ');
        if (courseHay.includes(q)) results.push({ type: 'course', id: c.id, title: c.title, snippet: c.subtitle || c.description || null, course_id: c.id });
        const modules = Array.isArray(c.modules) ? c.modules : [];
        for (const m of modules) {
          const lessons = Array.isArray(m?.lessons) ? m.lessons : [];
          for (const l of lessons) {
            const hay = [l?.title,l?.summary,l?.content].map(normalizeText).join(' ');
            if (hay.includes(q)) results.push({ type: 'lesson', id: l?.id, title: l?.title, snippet: l?.summary || null, course_id: c.id, course_title: c.title, module_id: m?.id, module_title: m?.title });
          }
        }
      }

      // public student profiles
      const sb = getSupabaseServiceClient();
      const { data: profiles, error: pErr } = await sb.from('portfolio_profiles').select('*').eq('is_public', true);
      if (!pErr && Array.isArray(profiles)) {
        for (const p of profiles) {
          const hay = [p.full_name,p.headline,p.bio,p.location,p.slug].map(normalizeText).join(' ');
          if (hay.includes(q)) results.push({ type: 'student', id: p.slug, title: p.full_name, snippet: p.headline || p.bio || null, slug: p.slug });
        }
      }

      const total = results.length;
      const items = results.slice(offset, offset + limit);
      return res.json({ data: items, pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/students/:slug', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const { data: profile, error } = await sb.from('portfolio_profiles').select('*').eq('slug', slug).eq('is_public', true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, 'NOT_FOUND', 'Student not found.');
      const { data: certs } = await sb.from('portfolio_certificates').select('*').eq('portfolio_id', profile.id).eq('is_visible', true).order('sort_order', { ascending: true });
      return res.json({ data: { ...pickPublicProfile(profile), certifications: Array.isArray(certs) ? certs.map(pickCertification) : [] } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/students/:slug/certifications', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const { data: profile, error } = await sb.from('portfolio_profiles').select('id,slug,is_public').eq('slug', slug).eq('is_public', true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, 'NOT_FOUND', 'Student not found.');
      const { data: certs, error: cErr } = await sb.from('portfolio_certificates').select('*').eq('portfolio_id', profile.id).eq('is_visible', true).order('sort_order', { ascending: true });
      if (cErr) throw new Error(cErr.message);
      const { limit, offset } = parsePagination(req);
      const list = Array.isArray(certs) ? certs : [];
      const total = list.length;
      return res.json({ data: list.slice(offset, offset + limit).map(pickCertification), pagination: { limit, offset, total, next_cursor: nextCursor(offset, limit, total) } });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.get('/api/v1/students/:slug/progress', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const courseId = String(req.query.course_id || '').trim();
      if (!courseId) return sendError(res, 400, 'BAD_REQUEST', 'Query parameter course_id is required.');
      const sb = getSupabaseServiceClient();
      const slug = String(req.params.slug || '').trim().toLowerCase();
      const { data: profile, error } = await sb.from('portfolio_profiles').select('id,slug,user_uid,is_public').eq('slug', slug).eq('is_public', true).maybeSingle();
      if (error) throw new Error(error.message);
      if (!profile) return sendError(res, 404, 'NOT_FOUND', 'Student not found.');
      const { data: enrollment, error: eErr } = await sb.from('enrollments').select('*').eq('student_id', profile.user_uid).eq('course_id', courseId).maybeSingle();
      if (eErr) throw new Error(eErr.message);
      if (!enrollment) return sendError(res, 404, 'NOT_FOUND', 'Enrollment/progress not found for this course.');
      return res.json({ data: {
        student_slug: profile.slug,
        course_id: enrollment.course_id,
        course_title: enrollment.course_title ?? null,
        progress_percent: enrollment.progress_percent ?? 0,
        completed_lessons_count: Array.isArray(enrollment.completed_lesson_ids) ? enrollment.completed_lesson_ids.length : 0,
        completed_module_ids: Array.isArray(enrollment.completed_module_ids) ? enrollment.completed_module_ids : [],
        status: enrollment.status ?? null,
        enrolled_at: enrollment.enrolled_at ?? null,
        updated_at: enrollment.updated_at ?? null,
      }});
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  // ─── CATALOG EXPORT (P0 backup) ───────────────────────────────────────────
  app.get('/api/v1/catalog/export', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from('courses').select('*').order('created_at', { ascending: true });
      if (error) return sendError(res, 500, 'INTERNAL_ERROR', error.message);
      const courses = data ?? [];
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="dbacademy-catalog-${new Date().toISOString().slice(0,10)}.json"`);
      return res.json({
        exported_at: new Date().toISOString(),
        total_courses: courses.length,
        courses,
      });
    } catch (e: any) {
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  // ─── WRITE v2 (Permiso 3) ─────────────────────────────────────────────────
  const ALLOWED_COURSE_FIELDS = new Set([
    'id','title','subtitle','description','category','level','price_cents','currency','cover_image',
    'instructor_id','instructor_name','published','modules_count','total_lessons','prerequisites','technologies','modules'
  ]);

  function sanitizeCoursePayload(body: any, isCreate: boolean) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Body must be a JSON object.' };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(body)) {
      if (ALLOWED_COURSE_FIELDS.has(k)) out[k] = v;
    }
    if (isCreate) {
      const id = String(out.id || '').trim();
      const title = String(out.title || '').trim();
      if (!id) return { error: 'Field "id" is required.' };
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return { error: 'Invalid course id format.' };
      if (!title) return { error: 'Field "title" is required.' };
      out.id = id;
      out.title = title;
    }
    if ('modules' in out && !Array.isArray(out.modules)) return { error: 'Field "modules" must be an array.' };
    if (Array.isArray(out.modules)) {
      out.modules_count = out.modules.length;
      out.total_lessons = out.modules.reduce((acc: number, m: any) => acc + (Array.isArray(m?.lessons) ? m.lessons.length : 0), 0);
    }
    return { data: out };
  }

  app.post('/api/v1/courses', museWriteAuth, async (req, res) => {
    const action = 'course.create';
    try {
      if (!isSupabaseAdminConfigured()) { auditWrite(req, action, 'course', false, 'db_not_configured'); return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); }
      const parsed = sanitizeCoursePayload(req.body, true);
      if (parsed.error) { auditWrite(req, action, String(req.body?.id||''), false, parsed.error); return sendError(res, 400, 'BAD_REQUEST', parsed.error); }
      const payload = parsed.data!;
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from('courses').insert(payload).select('*').single();
      if (error) { auditWrite(req, action, String(payload.id), false, error.message); return sendError(res, 400, 'WRITE_FAILED', error.message); }
      auditWrite(req, action, String(payload.id), true);
      return res.status(201).json({ data: pickCourse(data) });
    } catch (e: any) {
      auditWrite(req, action, String(req.body?.id||''), false, e?.message);
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.patch('/api/v1/courses/:id', museWriteAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const action = 'course.update';
    try {
      if (!isSupabaseAdminConfigured()) { auditWrite(req, action, id, false, 'db_not_configured'); return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); }
      const parsed = sanitizeCoursePayload(req.body, false);
      if (parsed.error) { auditWrite(req, action, id, false, parsed.error); return sendError(res, 400, 'BAD_REQUEST', parsed.error); }
      const payload = parsed.data!;
      delete payload.id;
      if (Object.keys(payload).length === 0) { auditWrite(req, action, id, false, 'empty'); return sendError(res, 400, 'BAD_REQUEST', 'No valid fields to update.'); }
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from('courses').update(payload).eq('id', id).select('*').maybeSingle();
      if (error) { auditWrite(req, action, id, false, error.message); return sendError(res, 400, 'WRITE_FAILED', error.message); }
      if (!data) { auditWrite(req, action, id, false, 'not_found'); return sendError(res, 404, 'NOT_FOUND', 'Course not found.'); }
      auditWrite(req, action, id, true, Object.keys(payload));
      return res.json({ data: pickCourse(data) });
    } catch (e: any) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.put('/api/v1/courses/:id/modules', museWriteAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const action = 'course.modules.replace';
    try {
      if (!isSupabaseAdminConfigured()) { auditWrite(req, action, id, false, 'db_not_configured'); return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); }
      const modules = req.body?.modules;
      if (!Array.isArray(modules)) { auditWrite(req, action, id, false, 'modules_not_array'); return sendError(res, 400, 'BAD_REQUEST', 'Body must include "modules" as an array.'); }
      const modules_count = modules.length;
      const total_lessons = modules.reduce((acc: number, m: any) => acc + (Array.isArray(m?.lessons) ? m.lessons.length : 0), 0);
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from('courses').update({ modules, modules_count, total_lessons }).eq('id', id).select('*').maybeSingle();
      if (error) { auditWrite(req, action, id, false, error.message); return sendError(res, 400, 'WRITE_FAILED', error.message); }
      if (!data) { auditWrite(req, action, id, false, 'not_found'); return sendError(res, 404, 'NOT_FOUND', 'Course not found.'); }
      auditWrite(req, action, id, true, { modules_count, total_lessons });
      return res.json({ data: { id: data.id, modules_count, total_lessons } });
    } catch (e: any) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });

  app.patch('/api/v1/courses/:id/publish', museWriteAuth, async (req, res) => {
    const id = String(req.params.id || '').trim();
    const action = 'course.publish';
    try {
      if (!isSupabaseAdminConfigured()) { auditWrite(req, action, id, false, 'db_not_configured'); return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.'); }
      const published = req.body?.published;
      if (typeof published !== 'boolean') { auditWrite(req, action, id, false, 'published_not_boolean'); return sendError(res, 400, 'BAD_REQUEST', 'Body must include "published" as boolean.'); }
      const sb = getSupabaseServiceClient();
      const { data, error } = await sb.from('courses').update({ published }).eq('id', id).select('id,title,published').maybeSingle();
      if (error) { auditWrite(req, action, id, false, error.message); return sendError(res, 400, 'WRITE_FAILED', error.message); }
      if (!data) { auditWrite(req, action, id, false, 'not_found'); return sendError(res, 404, 'NOT_FOUND', 'Course not found.'); }
      auditWrite(req, action, id, true, { published });
      return res.json({ data });
    } catch (e: any) {
      auditWrite(req, action, id, false, e?.message);
      return sendError(res, 500, 'INTERNAL_ERROR', e?.message || 'Unexpected error.');
    }
  });
}
