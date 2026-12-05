import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Copy, Gift, Link2, Loader2, MessageCircle, Share2, Sparkles, Users } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { Course, ReferralStatus } from '../types';
import { formatCurrency } from '../utils/currency';
import {
  buildCourseReferralLink,
  claimReferralCode,
  fetchMyReferrals,
  REFERRAL_UPDATED_EVENT,
  type MyReferralsResponse,
} from '../services/referralService';

interface StudentReferralsCardProps {
  variant?: 'full' | 'course';
  course?: Course;
}

const STATUS_LABELS: Record<ReferralStatus, string> = {
  pending: 'En retención',
  qualified: 'Calificado',
  rewarded: 'Recompensado',
  rejected: 'Rechazado',
  refunded: 'Reembolsado',
};

const STATUS_BADGES: Record<ReferralStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  qualified: 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300',
  rewarded: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  refunded: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function formatDate(val: unknown): string {
  if (!val) return '—';
  const d = new Date(String(val));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const StudentReferralsCard: React.FC<StudentReferralsCardProps> = ({
  variant = 'full',
  course,
}) => {
  const { user, courses, signInWithGoogle, t } = usePlatform();
  const [data, setData] = useState<MyReferralsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(() => course?.id || '');
  const [copiedKey, setCopiedKey] = useState<'link' | 'code' | null>(null);
  const [manualCode, setManualCode] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (course?.id) setSelectedCourseId(course.id);
  }, [course?.id]);

  const loadMyReferrals = useCallback(async () => {
    if (!user) {
      setData(null);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const idToken = await user.getIdToken();
      const resp = await fetchMyReferrals(idToken);
      setData(resp);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu enlace de referidos.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadMyReferrals();
  }, [loadMyReferrals]);

  useEffect(() => {
    const onUpdated = () => void loadMyReferrals();
    window.addEventListener(REFERRAL_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(REFERRAL_UPDATED_EVENT, onUpdated);
  }, [loadMyReferrals]);

  const publishedCourses = useMemo(
    () => courses.filter((c) => c.published),
    [courses]
  );

  const activeTargetCourse = useMemo(() => {
    if (course) return course;
    if (!selectedCourseId) return undefined;
    return courses.find((c) => c.id === selectedCourseId);
  }, [course, selectedCourseId, courses]);

  const shareLink = useMemo(() => {
    if (!data?.referralCode) return '';
    return buildCourseReferralLink(data.referralCode, activeTargetCourse?.id);
  }, [data?.referralCode, activeTargetCourse?.id]);

  const copyText = async (value: string, key: 'link' | 'code') => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Fallback via temporary input
      const el = document.createElement('textarea');
      el.value = value;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2200);
    }
  };

  const buildShareText = () => {
    const courseTitle = activeTargetCourse?.title || 'DB Academy R.D';
    const discountNote =
      data?.program.active && data.program.welcomeDiscountPercent > 0
        ? ` Usa mi invitación para obtener ${data.program.welcomeDiscountPercent}% de descuento en tu primera compra:`
        : '';
    return `Te recomiendo "${courseTitle}" en DB Academy R.D.${discountNote}`;
  };

  const handleWhatsAppShare = () => {
    if (!shareLink) return;
    const text = buildShareText();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(`${text} ${shareLink}`)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShare = async () => {
    if (!shareLink) return;
    const text = buildShareText();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: activeTargetCourse?.title || 'DB Academy R.D', text, url: shareLink });
        return;
      } catch {
        // User cancelled or unsupported — fall back to WhatsApp share
      }
    }
    handleWhatsAppShare();
  };

  const handleClaimManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !manualCode.trim()) return;
    setClaiming(true);
    setClaimMsg(null);
    try {
      const idToken = await user.getIdToken();
      const res = await claimReferralCode(idToken, manualCode.trim(), activeTargetCourse?.id);
      if (res.ok) {
        setClaimMsg({
          ok: true,
          text:
            res.programActive && (res.welcomeDiscountPercent ?? 0) > 0
              ? `Código aplicado. Tendrás ${res.welcomeDiscountPercent}% de descuento en tu primera compra.`
              : 'Código de referido vinculado a tu cuenta.',
        });
        setManualCode('');
        await loadMyReferrals();
      } else {
        setClaimMsg({ ok: false, text: res.error || 'No se pudo aplicar el código.' });
      }
    } catch (err) {
      setClaimMsg({
        ok: false,
        text: err instanceof Error ? err.message : 'No se pudo aplicar el código.',
      });
    } finally {
      setClaiming(false);
    }
  };

  if (variant === 'course') {
    return (
      <div className="pt-4 border-t border-[var(--dba-border)] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--dba-text-primary)]">
            <Share2 className="w-3.5 h-3.5 text-[var(--dba-accent-ink)] shrink-0" />
            <span>Referir este curso</span>
          </div>
          {data?.program.active && data.program.welcomeDiscountPercent > 0 && (
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              -{data.program.welcomeDiscountPercent}% amigo
            </span>
          )}
        </div>

        {!user ? (
          <div className="space-y-2">
            <p className="text-xs text-[var(--dba-text-secondary)] leading-relaxed">
              Inicia sesión para generar tu enlace personal y compartir este curso con tus contactos.
            </p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--dba-border-strong)] bg-[var(--dba-bg-canvas)] hover:bg-stone-100 dark:hover:bg-zinc-800 px-3 py-2 text-xs font-semibold text-[var(--dba-text-primary)] transition-colors min-h-[38px]"
            >
              <Link2 className="w-3.5 h-3.5 text-[var(--dba-accent-ink)]" />
              <span>Obtener mi enlace de referido</span>
            </button>
          </div>
        ) : loading && !data ? (
          <div className="flex items-center gap-2 text-xs text-[var(--dba-text-secondary)] py-1">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Generando enlace...</span>
          </div>
        ) : error ? (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        ) : data ? (
          <div className="space-y-2">
            <p className="text-xs text-[var(--dba-text-secondary)] leading-relaxed">
              {data.program.active
                ? `Comparte tu link: tu invitado recibe ${data.program.welcomeDiscountPercent}% en su primera compra y tú ganas ${data.program.referrerRewardPercent}% de recompensa.`
                : 'Comparte este enlace personal para invitar compañeros a este curso.'}
            </p>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                readOnly
                value={shareLink}
                onFocus={(e) => e.target.select()}
                aria-label="Enlace de referido para este curso"
                className="min-w-0 flex-1 rounded-lg border border-[var(--dba-border)] bg-[var(--dba-bg-canvas)] px-2.5 py-2 text-[11px] font-mono text-[var(--dba-text-primary)] truncate"
              />
              <button
                type="button"
                onClick={() => void copyText(shareLink, 'link')}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--dba-accent)] hover:bg-[var(--dba-accent-hover)] text-[var(--dba-accent-foreground)] px-3 py-2 text-xs font-semibold transition-colors shrink-0 min-h-[36px]"
                title={t('copyReferralLink')}
              >
                {copiedKey === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleWhatsAppShare}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors shrink-0 min-h-[36px]"
                title="Compartir por WhatsApp"
                aria-label="Compartir por WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">WhatsApp</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-amber-500" />
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              {t('referralsTitle')} · {t('inviteAndEarn')}
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            {data?.program.active
              ? `Comparte un curso o la plataforma: tus invitados reciben ${data.program.welcomeDiscountPercent}% de descuento en su primera compra y tú acumulas ${data.program.referrerRewardPercent}% de recompensa.`
              : 'Genera tu enlace personal por curso o para toda la academia y compártelo con tus contactos.'}
          </p>
        </div>
        {data && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              data.program.active
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {data.program.active ? 'Programa activo' : 'Enlace listo'}
          </span>
        )}
      </div>

      {loading && !data ? (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-4">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Cargando tu enlace de referidos...</span>
        </div>
      ) : error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/20 px-3 py-2 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : data ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)] gap-4 items-end">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                {t('yourReferralCode')}
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  readOnly
                  value={data.referralCode}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => void copyText(data.referralCode, 'code')}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[42px]"
                  title="Copiar código"
                >
                  {copiedKey === 'code' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="referral-course-select"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Curso a referir
              </label>
              <select
                id="referral-course-select"
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 min-h-[42px]"
              >
                <option value="">Todos los cursos (enlace general de la academia)</option>
                {publishedCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Tu enlace para compartir
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={shareLink}
                onFocus={(e) => e.target.select()}
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2.5 text-xs sm:text-sm font-mono text-slate-800 dark:text-slate-200"
              />
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void copyText(shareLink, 'link')}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white min-h-[42px]"
                >
                  {copiedKey === 'link' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t('referralCopied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>{t('copyReferralLink')}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 px-3.5 py-2.5 text-xs sm:text-sm font-semibold min-h-[42px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                {t('totalInvites')}
              </p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {data.myReferrals.length}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Pendientes / Calificados</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(data.pendingRewardsCents, 'DOP')}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">{t('rewardsEarned')}</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {formatCurrency(data.totalRewardsCents, 'DOP')}
              </p>
            </div>
          </div>

          {!data.referredBy && (
            <form
              onSubmit={(e) => void handleClaimManual(e)}
              className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3.5 space-y-2"
            >
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                ¿Te invitó un compañero? Ingresa su código antes de tu primera compra:
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="Ej: DBA-7K9M2P"
                  maxLength={32}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono uppercase text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={claiming || !manualCode.trim()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 min-h-[38px]"
                >
                  {claiming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Aplicar código'}
                </button>
              </div>
              {claimMsg && (
                <p
                  className={`text-xs ${
                    claimMsg.ok
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {claimMsg.text}
                </p>
              )}
            </form>
          )}

          {data.myReferrals.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Curso</th>
                    <th className="text-left px-3 py-2 font-medium">Estado</th>
                    <th className="text-left px-3 py-2 font-medium">Recompensa</th>
                    <th className="text-left px-3 py-2 font-medium">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {data.myReferrals.map((r) => {
                    const matchedCourse = r.courseId ? courses.find((c) => c.id === r.courseId) : undefined;
                    return (
                      <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-200">
                          {matchedCourse?.title || r.courseId || 'Inscripción en plataforma'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                              STATUS_BADGES[r.status] || STATUS_BADGES.pending
                            }`}
                          >
                            {STATUS_LABELS[r.status] || r.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatCurrency(Number(r.rewardValue || 0), 'DOP')}
                        </td>
                        <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                          {formatDate(r.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
};
