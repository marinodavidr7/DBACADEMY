import React, { useMemo } from 'react';
import { Trophy, Star, Flame } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { DEFAULT_LEVELS, getLevel, getXp } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'gamification' }>; userId: string; courseId: string; lessonId: string; }

export const GamificationPanel: React.FC<Props> = ({ activity, userId, courseId }) => {
  const cfg = activity.config;
  const levels = (cfg.levels?.length ? cfg.levels : DEFAULT_LEVELS).map(l => ({ ...l, icon: l.icon || '•' }));
  const xp = getXp(userId, courseId);
  const info = useMemo(() => getLevel(xp, levels), [xp, levels]);

  return (
    <section className="my-4 rounded-xl border border-amber-200 dark:border-amber-900/50 bg-gradient-to-br from-amber-50 to-white dark:from-slate-900 dark:to-slate-900 p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300"><Trophy className="w-5 h-5" /></div>
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Tu progreso y recompensas'}</h3>
          {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300">{activity.instructions}</p>}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-white dark:bg-slate-800/50">
          <div className="text-xs text-slate-500">XP total</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{xp}</div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-white dark:bg-slate-800/50">
          <div className="text-xs text-slate-500">Nivel</div>
          <div className="text-lg font-bold text-slate-900 dark:text-slate-100">{info.current.icon} {info.current.name}</div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 bg-white dark:bg-slate-800/50">
          <div className="text-xs text-slate-500">Siguiente nivel</div>
          <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{info.next ? `${info.next.icon || ''} ${info.next.name} (${info.next.minXp} XP)` : 'Máximo alcanzado'}</div>
        </div>
      </div>

      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Progreso al siguiente nivel</span><span>{Math.round(info.progress)}%</span></div>
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div className="h-full bg-amber-500 rounded-full" style={{ width: `${info.progress}%` }} /></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2"><Star className="w-4 h-4 text-amber-500" />Insignias</div>
          <div className="flex flex-wrap gap-2">
            {(cfg.badges?.length ? cfg.badges : [
              { id:'b1', name:'Primera actividad', description:'Completa 1 actividad', icon:'🎯' },
              { id:'b2', name:'Constante', description:'7 días seguidos', icon:'🔥' },
              { id:'b3', name:'Perfeccionista', description:'100% en un quiz', icon:'💯' },
            ]).map(b => (
              <span key={b.id} title={b.description} className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-300">{b.icon || '🏅'} {b.name}</span>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2"><Flame className="w-4 h-4 text-orange-500" />Reto semanal</div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{cfg.weeklyChallenge?.title || 'Completa 3 actividades esta semana'} {cfg.weeklyChallenge?.bonusXp ? <span className="font-semibold text-amber-600">(+{cfg.weeklyChallenge.bonusXp} XP)</span> : <span className="font-semibold text-amber-600">(+50 XP)</span>}</p>
        </div>
      </div>
    </section>
  );
};
