import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'drag-drop' }>; userId: string; courseId: string; lessonId: string; }

function shuffle<T>(arr: T[]) { const a = [...arr]; for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }

export const DragDropActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  if (cfg.variant === 'match') return <MatchView activity={activity} userId={userId} courseId={courseId} lessonId={lessonId} />;
  if (cfg.variant === 'order') return <OrderView activity={activity} userId={userId} courseId={courseId} lessonId={lessonId} />;
  return <ClassifyView activity={activity} userId={userId} courseId={courseId} lessonId={lessonId} />;
};

function Shell({ title, instructions, children, onCheck, onReset, checked, score }: any) {
  return (
    <section className="my-4 rounded-xl border border-violet-200 dark:border-violet-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      {instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{instructions}</p>}
      {children}
      <div className="mt-4 flex gap-2 items-center">
        <button type="button" onClick={onCheck} className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-sm font-semibold">Comprobar</button>
        <button type="button" onClick={onReset} className="inline-flex items-center gap-1 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-sm"><RotateCcw className="w-4 h-4" />Reiniciar</button>
        {checked && <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Puntaje: {score}%</span>}
      </div>
    </section>
  );
}

function MatchView({ activity, userId, courseId, lessonId }: Props) {
  const cfg = activity.config;
  const pairs = cfg.pairs || [];
  const [rightOrder, setRightOrder] = useState(() => shuffle(pairs.map(p => p.id)));
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [assign, setAssign] = useState<Record<string, string>>({}); // leftId -> rightId
  const [checked, setChecked] = useState(false);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  const place = (rightId: string) => {
    if (!selectedLeft) return;
    setAssign(a => ({ ...a, [selectedLeft]: rightId }));
    setSelectedLeft(null); setChecked(false);
  };
  const correctCount = pairs.filter(p => assign[p.id] === p.id).length;
  const score = pairs.length ? Math.round((correctCount / pairs.length) * 100) : 0;
  const check = () => {
    setChecked(true);
    const xp = correctCount * 5 + (score === 100 ? 20 : 0);
    const prevXp = prev?.xpEarned ?? 0;
    if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
    saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: score >= 70 ? 'completed' : 'failed', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + 1, xpEarned: Math.max(prevXp, xp), completedAt: score >= 70 ? new Date().toISOString() : prev?.completedAt, updatedAt: new Date().toISOString() });
  };
  const reset = () => { setRightOrder(shuffle(pairs.map(p => p.id))); setAssign({}); setSelectedLeft(null); setChecked(false); };

  return (
    <Shell title={activity.title || 'Emparejar'} instructions={activity.instructions || 'Selecciona un término y luego su definición.'} onCheck={check} onReset={reset} checked={checked} score={score}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-2">
          {pairs.map(p => {
            const assigned = assign[p.id];
            const rightText = pairs.find(x => x.id === assigned)?.right;
            const ok = checked && assigned === p.id;
            const bad = checked && assigned && assigned !== p.id;
            return (
              <button key={p.id} type="button" onClick={() => { setSelectedLeft(p.id); setChecked(false); }} className={`w-full text-left p-3 rounded-lg border text-sm ${selectedLeft===p.id?'border-violet-500 bg-violet-50 dark:bg-violet-950/30':'border-slate-200 dark:border-slate-700'} ${ok?'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20':''} ${bad?'border-red-400 bg-red-50 dark:bg-red-950/20':''}`}>
                <div className="font-medium text-slate-900 dark:text-slate-100">{p.left}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{rightText ? `→ ${rightText}` : 'Sin emparejar'}</div>
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {rightOrder.map(rid => {
            const p = pairs.find(x => x.id === rid);
            const used = Object.values(assign).includes(rid);
            return (
              <button key={rid} type="button" onClick={() => place(rid)} disabled={used} className={`w-full text-left p-3 rounded-lg border text-sm ${used?'opacity-50 border-slate-200 dark:border-slate-700':'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                {p?.right}
              </button>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

function OrderView({ activity, userId, courseId, lessonId }: Props) {
  const cfg = activity.config;
  const correct = cfg.steps || [];
  const [order, setOrder] = useState(() => shuffle(correct.map(s => s.id)));
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);
  const move = (idx: number) => {
    if (selected === null) { setSelected(idx); return; }
    if (selected === idx) { setSelected(null); return; }
    const next = [...order]; const [item] = next.splice(selected,1); next.splice(idx,0,item); setOrder(next); setSelected(null); setChecked(false);
  };
  const correctCount = order.filter((id,i) => correct[i]?.id === id).length;
  const score = correct.length ? Math.round((correctCount/correct.length)*100) : 0;
  const check = () => { setChecked(true); const xp = correctCount*5 + (score===100?20:0); const prevXp=prev?.xpEarned??0; if(xp>prevXp) addXp(userId,courseId,xp-prevXp); saveActivityResult(userId,courseId,lessonId,{activityId:activity.id,status:score>=70?'completed':'failed',bestScore:Math.max(prev?.bestScore??0,score),attempts:(prev?.attempts??0)+1,xpEarned:Math.max(prevXp,xp),completedAt:score>=70?new Date().toISOString():prev?.completedAt,updatedAt:new Date().toISOString()}); };
  return (
    <Shell title={activity.title || 'Ordenar pasos'} instructions={activity.instructions || 'Toca un paso y luego la posición a donde quieres moverlo.'} onCheck={check} onReset={() => { setOrder(shuffle(correct.map(s=>s.id))); setSelected(null); setChecked(false); }} checked={checked} score={score}>
      <div className="space-y-2">
        {order.map((id, idx) => { const s = correct.find(x=>x.id===id); const ok = checked && correct[idx]?.id===id; const bad = checked && correct[idx]?.id!==id; return (
          <button key={id} type="button" onClick={() => move(idx)} className={`w-full text-left p-3 rounded-lg border text-sm flex items-center gap-3 ${selected===idx?'border-violet-500 bg-violet-50 dark:bg-violet-950/30':'border-slate-200 dark:border-slate-700'} ${ok?'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20':''} ${bad?'border-red-400 bg-red-50 dark:bg-red-950/20':''}`}>
            <span className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold">{idx+1}</span>
            <span className="flex-1 text-slate-800 dark:text-slate-200">{s?.text}</span>
            {checked && ok && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
          </button>
        ); })}
      </div>
    </Shell>
  );
}

function ClassifyView({ activity, userId, courseId, lessonId }: Props) {
  const cfg = activity.config;
  const cats = cfg.categories || [];
  const cards = cfg.cards || [];
  const [placements, setPlacements] = useState<Record<string,string>>({}); // cardId -> categoryId
  const [selectedCard, setSelectedCard] = useState<string|null>(null);
  const [checked, setChecked] = useState(false);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);
  const correctCount = cards.filter(c => placements[c.id] === c.categoryId).length;
  const score = cards.length ? Math.round((correctCount/cards.length)*100) : 0;
  const check = () => { setChecked(true); const xp = correctCount*5 + (score===100?20:0); const prevXp=prev?.xpEarned??0; if(xp>prevXp) addXp(userId,courseId,xp-prevXp); saveActivityResult(userId,courseId,lessonId,{activityId:activity.id,status:score>=70?'completed':'failed',bestScore:Math.max(prev?.bestScore??0,score),attempts:(prev?.attempts??0)+1,xpEarned:Math.max(prevXp,xp),completedAt:score>=70?new Date().toISOString():prev?.completedAt,updatedAt:new Date().toISOString()}); };
  return (
    <Shell title={activity.title || 'Clasificar'} instructions={activity.instructions || 'Selecciona una tarjeta y luego la categoría donde va.'} onCheck={check} onReset={() => { setPlacements({}); setSelectedCard(null); setChecked(false); }} checked={checked} score={score}>
      <div className="mb-3 flex flex-wrap gap-2">
        {cards.filter(c => !placements[c.id]).map(c => (
          <button key={c.id} type="button" onClick={() => { setSelectedCard(c.id); setChecked(false); }} className={`px-3 py-2 rounded-lg border text-sm ${selectedCard===c.id?'border-violet-500 bg-violet-50 dark:bg-violet-950/30':'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800'}`}>{c.text}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {cats.map(cat => (
          <div key={cat.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 min-h-[100px]">
            <button type="button" onClick={() => { if(selectedCard){ setPlacements(p=>({...p,[selectedCard]:cat.id})); setSelectedCard(null); setChecked(false); } }} className="w-full text-left font-semibold text-sm text-slate-900 dark:text-slate-100 mb-2">{cat.name} <span className="text-xs font-normal text-slate-500">(toca para colocar)</span></button>
            <div className="flex flex-wrap gap-2">
              {cards.filter(c => placements[c.id]===cat.id).map(c => { const ok = checked && c.categoryId===cat.id; const bad = checked && c.categoryId!==cat.id; return (
                <button key={c.id} type="button" onClick={() => { setPlacements(p=>{const n={...p}; delete n[c.id]; return n;}); setChecked(false); }} className={`px-2 py-1 rounded border text-xs ${ok?'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/20':bad?'border-red-400 bg-red-50 dark:bg-red-950/20':'border-slate-300 dark:border-slate-600'}`}>{c.text}</button>
              ); })}
            </div>
          </div>
        ))}
      </div>
    </Shell>
  );
}
