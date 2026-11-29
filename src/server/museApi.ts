import type { Express, Request, Response, NextFunction } from 'express';
import { getSupabaseServiceClient, isSupabaseAdminConfigured } from '../lib/supabase/serverClient.ts';

type JsonObj = Record<string, unknown>;

const RATE_LIMIT = 100;
const RATE_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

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

function museAuth(req: Request, res: Response, next: NextFunction) {
  const provided = String(req.header('X-API-Key') || '').trim();
  if (!provided) return sendError(res, 401, 'UNAUTHORIZED', 'Missing X-API-Key header.');
  const keys = getApiKeys();
  if (keys.length === 0) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Muse API keys are not configured on the server.');
  if (!keys.includes(provided)) return sendError(res, 401, 'UNAUTHORIZED', 'Invalid API key.');

  const now = Date.now();
  const bucket = rateBuckets.get(provided);
  if (!bucket || now >= bucket.resetAt) {
    rateBuckets.set(provided, { count: 1, resetAt: now + RATE_WINDOW_MS });
  } else {
    bucket.count += 1;
    if (bucket.count > RATE_LIMIT) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return sendError(res, 429, 'RATE_LIMITED', `Rate limit exceeded. Try again in ${retrySec}s.`);
    }
  }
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

  app.get('/api/v1/courses', async (req, res) => {
    try {
      if (!isSupabaseAdminConfigured()) return sendError(res, 503, 'SERVICE_UNAVAILABLE', 'Database is not configured.');
      const { limit, offset } = parsePagination(req);
      const q = normalizeText(req.query.q || req.query.topic || '');
      const level = normalizeText(req.query.level || '');
      const category = normalizeText(req.query.category || '');
      let courses = await getCourses();
      courses = courses.filter((c) => c.published === true);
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
      const course = courses.find((c) => String(c.id) === String(req.params.id) && c.published === true);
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
      const course = courses.find((c) => String(c.id) === String(req.params.id) && c.published === true);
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
      const found = findModuleAndCourse(courses.filter((c) => c.published === true), String(req.params.id));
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
      const found = findLesson(courses.filter((c) => c.published === true), String(req.params.id));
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
      const courses = (await getCourses()).filter((c) => c.published === true);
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
}
