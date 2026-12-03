# Portafolio DB Academy R.D - F1 Checklist (DB/RLS/Storage)

Estado: borrador implementado en `supabase/migrations/0007_portfolio.sql`. No aplicado a producción todavía.

## 1. Decisiones cerradas
- [x] Certificados externos: Google Drive + cualquier URL HTTPS de imagen.
- [x] Portafolio privado por defecto (`is_public=false`).
- [x] Certificados externos sin aprobación admin previa.
- [x] Foto de perfil: estudiante puede subir imagen o pegar URL; proyectos/certificados externos por URL imagen; admin puede subir assets directos.
- [x] Nombre completo editable.
- [x] URL pública `https://portfolio.dbacademy.com/{slug}`.
- [x] Edición en app portafolio; DB Academy R.D solo enlace/resumen.
- [x] Opción A: certificados DB Academy R.D auto-vinculados al emitir; crea portafolio privado si no existe.
- [x] Admin también tiene portafolio.

## 2. Artefactos F1
- [x] Migración SQL: `supabase/migrations/0007_portfolio.sql`
- [ ] Revisar migración en entorno local/staging Supabase.
- [ ] Crear bucket Storage `portfolio-assets`.
- [ ] Definir políticas Storage (lectura pública controlada, escritura admin + usuario solo `profile_image` en su carpeta).
- [ ] Definir mecanismo de admin en RLS (hoy admin se resuelve por email/claim en app; RLS usa service_role para admin).

## 3. Tablas creadas
- [x] `portfolio_profiles`
- [x] `portfolio_social_links`
- [x] `portfolio_experience`
- [x] `portfolio_projects`
- [x] `portfolio_education`
- [x] `portfolio_skills`
- [x] `portfolio_certificates`
- [x] `portfolio_asset_uploads`

## 4. Reglas críticas a validar antes de aplicar
- [ ] `portfolio_certificates`: no aceptar PDF (`file_type='image'` + validación backend MIME/content-type).
- [ ] `portfolio_certificates`: source `dbacademy` requiere `dbacademy_certificate_id`; `external` requiere `image_url`.
- [ ] Unique parcial DB Academy R.D: un certificado DB Academy R.D no se duplica en el mismo portafolio.
- [ ] `slug` único y formato `a-z0-9-`.
- [ ] Auto-sync Opción A: upsert idempotente al emitir certificado.

## 5. RLS / Auth - riesgo importante
- [ ] Confirmar estrategia de auth para app portafolio. Las políticas owner usan `auth.uid()::text`.
  - Si la app usa **Supabase Auth**, encaja directo.
  - Si la app usa **Firebase Auth** (como DB Academy R.D hoy), se necesita backend/service role o intercambio de token/JWT compatible con Supabase RLS.
- [ ] Admin: operaciones admin por backend con `service_role` o claim JWT explícito. No depender solo de `users.role`.

## 6. Storage (pendiente aplicar)
- [ ] Bucket: `portfolio-assets`
- [ ] Límite sugerido: 5MB por imagen, MIME `image/jpeg,image/png,image/webp,image/avif`.
- [ ] Ruta sugerida: `profiles/{user_uid}/profile/{uuid}.{ext}`, `projects/{user_uid}/{uuid}.{ext}`, `certificates/admin/{uuid}.{ext}`.
- [ ] Escritura usuario: solo su carpeta de perfil. Escritura admin: cualquier ruta permitida.
- [ ] Lectura: pública para assets usados en portafolios públicos; evaluar signed URLs si se requiere más control.

## 7. Siguientes fases
- [ ] F2: App `dbacademy-portfolio` (Next.js), auth, perfil, slug, página pública.
- [ ] F3: CRUD experiencia/proyectos/educación/skills/links.
- [ ] F4: Certificados DB Academy R.D auto-sync + externos URL/Drive sin PDF.
- [ ] F5: Integración DB Academy R.D (CTA, resumen, auto-link al emitir).
- [ ] F6: QA/SEO/seguridad/moderación.
