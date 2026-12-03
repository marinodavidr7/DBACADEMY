import React, { useCallback, useEffect, useState } from 'react';
import { Loader2, RefreshCw, Save, Users, Percent, Clock, Gift } from 'lucide-react';
import { collection, doc, getDocs, setDoc } from '../lib/supabase/firestoreAdapter';
import { db } from '../lib/supabase/firestoreAdapter';
import type { Referral, ReferralSettings, ReferralStatus } from '../types';

const DEFAULT_SETTINGS: ReferralSettings = {
  id: 'referrals',
  welcomeDiscountPercent: 10,
  referrerRewardPercent: 10,
  referrerRewardMinCents: 0,
  retentionDays: 30,
  maxRewardsPerReferrerPerMonth: 10,
  active: false,
  updatedAt: new Date().toISOString(),
};

const STATUS_LABEL: Record<ReferralStatus, string> = {
  pending: 'Pendiente',
  qualified: 'Calificado',
  rewarded: 'Recompensado',
  rejected: 'Rechazado',
  refunded: 'Reembolsado',
};

const STATUS_CLASS: Record<ReferralStatus, string> = {
  pending: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
  qualified: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
  rewarded: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300',
  refunded: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function asDateLabel(val: unknown): string {
  if (!val) return '—';
  let d: Date | null = null;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as any).toDate === 'function') {
    d = (val as any).toDate();
  } else if (typeof val === 'string' || typeof val === 'number') {
    d = new Date(val);
  }
  if (!d || Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const ReferralsAdminPanel: React.FC = () => {
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_SETTINGS);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [settingsSnap, referralsSnap] = await Promise.all([
        getDocs(collection(db, 'referral_settings')),
        getDocs(collection(db, 'referrals')),
      ]);
      const settingsRows = settingsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as ReferralSettings[];
      const found = settingsRows.find((r) => r.id === 'referrals') || settingsRows[0];
      if (found) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...found,
          id: found.id || 'referrals',
        });
      }
      const rows = referralsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as Referral[];
      rows.sort((a, b) => {
        const ta = new Date(String(a.createdAt || 0)).getTime();
        const tb = new Date(String(b.createdAt || 0)).getTime();
        return tb - ta;
      });
      setReferrals(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo cargar el programa de referidos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload: ReferralSettings = {
        ...settings,
        id: 'referrals',
        welcomeDiscountPercent: Math.max(0, Math.min(100, Number(settings.welcomeDiscountPercent) || 0)),
        referrerRewardPercent: Math.max(0, Math.min(100, Number(settings.referrerRewardPercent) || 0)),
        referrerRewardMinCents: Math.max(0, Math.round(Number(settings.referrerRewardMinCents) || 0)),
        retentionDays: Math.max(0, Math.round(Number(settings.retentionDays) || 0)),
        maxRewardsPerReferrerPerMonth: Math.max(0, Math.round(Number(settings.maxRewardsPerReferrerPerMonth) || 0)),
        active: Boolean(settings.active),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, 'referral_settings', 'referrals'), payload);
      setSettings(payload);
      setSuccess('Configuración guardada.');
      window.setTimeout(() => setSuccess(''), 2500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Programa de referidos</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Configura incentivos y revisa las referencias registradas.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 min-h-[38px] disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {error && <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/20 px-3 py-2 text-sm text-red-700 dark:text-red-300">{error}</div>}
      {success && <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300">{success}</div>}

      <form onSubmit={save} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Gift className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Configuración</p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
            <input
              type="checkbox"
              checked={Boolean(settings.active)}
              onChange={(e) => setSettings((s) => ({ ...s, active: e.target.checked }))}
              className="rounded border-slate-300"
            />
            Programa activo
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <label className="text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 mb-1"><Percent className="w-3.5 h-3.5" />Descuento bienvenida (%)</span>
            <input type="number" min={0} max={100} step={0.1} value={settings.welcomeDiscountPercent} onChange={(e) => setSettings((s) => ({ ...s, welcomeDiscountPercent: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 mb-1"><Percent className="w-3.5 h-3.5" />Recompensa referidor (%)</span>
            <input type="number" min={0} max={100} step={0.1} value={settings.referrerRewardPercent} onChange={(e) => setSettings((s) => ({ ...s, referrerRewardPercent: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 mb-1"><Gift className="w-3.5 h-3.5" />Recompensa mínima (centavos)</span>
            <input type="number" min={0} step={1} value={settings.referrerRewardMinCents ?? 0} onChange={(e) => setSettings((s) => ({ ...s, referrerRewardMinCents: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 mb-1"><Clock className="w-3.5 h-3.5" />Retención (días)</span>
            <input type="number" min={0} step={1} value={settings.retentionDays} onChange={(e) => setSettings((s) => ({ ...s, retentionDays: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 mb-1"><Users className="w-3.5 h-3.5" />Máx. recompensas/referidor/mes</span>
            <input type="number" min={0} step={1} value={settings.maxRewardsPerReferrerPerMonth} onChange={(e) => setSettings((s) => ({ ...s, maxRewardsPerReferrerPerMonth: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm" />
          </label>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 text-sm font-semibold disabled:opacity-50 min-h-[40px]">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Guardando...' : 'Guardar configuración'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Referidos registrados</p>
          <span className="text-xs text-slate-500 dark:text-slate-400">{referrals.length} total</span>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Cargando...</div>
        ) : referrals.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">Aún no hay referidos registrados. Cuando se active el programa, aparecerán aquí.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-900/40 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="text-left px-4 py-2 font-medium">Referidor</th>
                  <th className="text-left px-4 py-2 font-medium">Referido</th>
                  <th className="text-left px-4 py-2 font-medium">Estado</th>
                  <th className="text-left px-4 py-2 font-medium">Recompensa</th>
                  <th className="text-left px-4 py-2 font-medium">Creado</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((r) => (
                  <tr key={r.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="px-4 py-2 font-mono text-xs text-slate-700 dark:text-slate-300">{r.referrerId}</td>
                    <td className="px-4 py-2 font-mono text-xs text-slate-700 dark:text-slate-300">{r.referredId}</td>
                    <td className="px-4 py-2">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_CLASS[r.status] || STATUS_CLASS.pending}`}>
                        {STATUS_LABEL[r.status] || r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-slate-700 dark:text-slate-300">{r.rewardType} · {r.rewardValue}</td>
                    <td className="px-4 py-2 text-slate-500 dark:text-slate-400">{asDateLabel(r.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
