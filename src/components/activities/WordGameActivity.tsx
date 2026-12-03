import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { LessonActivity } from '../../types';
import { addXp, loadActivityResult, saveActivityResult } from '../../utils/activityProgress';

interface Props { activity: Extract<LessonActivity, { type: 'word-game' }>; userId: string; courseId: string; lessonId: string; }

function normalize(w: string) { return w.toUpperCase().replace(/[^A-ZÑ0-9]/g, ''); }

function buildWordSearch(words: string[], size: number) {
  const grid = Array.from({ length: size }, () => Array.from({ length: size }, () => ''));
  const dirs = [[1,0],[0,1],[1,1],[1,-1]];
  const placements: Record<string, [number,number][]> = {};
  for (const raw of words) {
    const w = normalize(raw); if (!w) continue;
    let placed = false;
    for (let attempt=0; attempt<200 && !placed; attempt++) {
      const [dx,dy] = dirs[Math.floor(Math.random()*dirs.length)];
      const x0 = Math.floor(Math.random()*size), y0 = Math.floor(Math.random()*size);
      const coords: [number,number][] = [];
      let ok = true;
      for (let i=0;i<w.length;i++){ const x=x0+dx*i, y=y0+dy*i; if(x<0||y<0||x>=size||y>=size){ok=false;break;} const c=grid[y][x]; if(c && c!==w[i]){ok=false;break;} coords.push([x,y]); }
      if (ok) { coords.forEach(([x,y],i)=>grid[y][x]=w[i]); placements[w]=coords; placed=true; }
    }
  }
  const letters='ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(!grid[y][x]) grid[y][x]=letters[Math.floor(Math.random()*letters.length)];
  return { grid, placements };
}

export const WordGameActivity: React.FC<Props> = ({ activity, userId, courseId, lessonId }) => {
  const cfg = activity.config;
  if (cfg.mode === 'wordsearch') return <WordSearch activity={activity} userId={userId} courseId={courseId} lessonId={lessonId} />;
  return <CrosswordSimple activity={activity} userId={userId} courseId={courseId} lessonId={lessonId} />;
};

function WordSearch({ activity, userId, courseId, lessonId }: Props) {
  const cfg = activity.config;
  const words = (cfg.words||[]).map(w=>({ ...w, norm: normalize(w.word) })).filter(w=>w.norm.length>0);
  const size = Math.max(10, Math.min(14, Math.max(...words.map(w=>w.norm.length), 10)));
  const { grid, placements } = useMemo(()=>buildWordSearch(words.map(w=>w.norm), size), [activity.id]); // eslint-disable-line
  const [found, setFound] = useState<Set<string>>(new Set());
  const [sel, setSel] = useState<[number,number][]>([]);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);

  const toggle = (x:number,y:number) => {
    const key = `${x},${y}`;
    const exists = sel.some(([sx,sy])=>sx===x&&sy===y);
    const next = exists ? sel.filter(([sx,sy])=>!(sx===x&&sy===y)) : [...sel,[x,y] as [number,number]];
    setSel(next);
    // check if selection matches any word
    for (const w of words) {
      if (found.has(w.norm)) continue;
      const coords = placements[w.norm]; if(!coords) continue;
      const same = coords.length===next.length && coords.every(([cx,cy])=>next.some(([sx,sy])=>sx===cx&&sy===cy));
      if (same) {
        const nf = new Set(found); nf.add(w.norm); setFound(nf); setSel([]);
        const score = Math.round((nf.size/words.length)*100);
        const xp = nf.size * 10 + (nf.size===words.length?20:0);
        const prevXp = prev?.xpEarned ?? 0;
        if (xp > prevXp) addXp(userId, courseId, xp - prevXp);
        saveActivityResult(userId, courseId, lessonId, { activityId: activity.id, status: nf.size===words.length?'completed':'in-progress', bestScore: Math.max(prev?.bestScore ?? 0, score), attempts: (prev?.attempts ?? 0) + (nf.size===words.length?1:0), xpEarned: Math.max(prevXp, xp), updatedAt: new Date().toISOString() });
      }
    }
  };

  const isFound = (x:number,y:number) => Array.from(found).some(w => (placements[w]||[]).some(([cx,cy])=>cx===x&&cy===y));
  const isSel = (x:number,y:number) => sel.some(([sx,sy])=>sx===x&&sy===y);

  return (
    <section className="my-4 rounded-xl border border-lime-200 dark:border-lime-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Sopa de letras'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      <div className="overflow-auto">
        <div className="inline-grid gap-1" style={{gridTemplateColumns:`repeat(${size}, minmax(28px, 34px))`}}>
          {grid.map((row,y)=>row.map((ch,x)=>(
            <button key={`${x}-${y}`} type="button" onClick={()=>toggle(x,y)} className={`h-8 sm:h-9 rounded text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-lime-400 ${isFound(x,y)?'bg-lime-200 text-lime-900 dark:bg-lime-900/50 dark:text-lime-200':isSel(x,y)?'bg-amber-200 dark:bg-amber-900/50':'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200'}`}>{ch}</button>
          )))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {words.map(w=> <span key={w.id} className={`text-xs px-2 py-1 rounded border ${found.has(w.norm)?'bg-lime-100 border-lime-300 text-lime-800 line-through dark:bg-lime-950/30 dark:text-lime-200':'border-slate-300 dark:border-slate-600'}`}>{w.word}</span>)}
      </div>
      <div className="mt-2 text-xs text-slate-500">{found.size}/{words.length} encontradas</div>
    </section>
  );
}

function CrosswordSimple({ activity, userId, courseId, lessonId }: Props) {
  const cfg = activity.config;
  const words = cfg.words || [];
  const [vals, setVals] = useState<Record<string,string>>({});
  const [checked, setChecked] = useState(false);
  const prev = loadActivityResult(userId, courseId, lessonId, activity.id);
  const ok = (w: any) => normalize(vals[w.id]||'') === normalize(w.word);
  const score = words.length ? Math.round((words.filter(ok).length/words.length)*100) : 0;
  const check = () => { setChecked(true); const xp = words.filter(ok).length*10 + (score===100?20:0); const prevXp=prev?.xpEarned??0; if(xp>prevXp) addXp(userId,courseId,xp-prevXp); saveActivityResult(userId,courseId,lessonId,{activityId:activity.id,status:score>=70?'completed':'failed',bestScore:Math.max(prev?.bestScore??0,score),attempts:(prev?.attempts??0)+1,xpEarned:Math.max(prevXp,xp),updatedAt:new Date().toISOString()}); };
  return (
    <section className="my-4 rounded-xl border border-lime-200 dark:border-lime-900/50 bg-white dark:bg-slate-900 p-5">
      <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">{activity.title || 'Crucigrama'}</h3>
      {activity.instructions && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 mb-3">{activity.instructions}</p>}
      <div className="space-y-3">
        {words.map((w,i)=>(
          <div key={w.id} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
            <div className="text-sm text-slate-800 dark:text-slate-200 mb-2"><span className="font-semibold mr-2">{i+1}.</span>{w.clue} <span className="text-xs text-slate-500">({normalize(w.word).length} letras)</span></div>
            <div className="flex items-center gap-2">
              <input value={vals[w.id]||''} onChange={e=>{setVals(v=>({...v,[w.id]:e.target.value})); setChecked(false);}} className="border rounded px-3 py-2 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 uppercase w-full max-w-xs" aria-label={`Respuesta ${i+1}`} />
              {checked && (ok(w) ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <span className="text-xs text-red-600">Respuesta: {w.word}</span>)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex gap-2 items-center">
        <button type="button" onClick={check} className="px-4 py-2 rounded-lg bg-lime-600 hover:bg-lime-700 text-white text-sm font-semibold">Comprobar</button>
        {checked && <span className="text-sm">Puntaje: {score}%</span>}
      </div>
    </section>
  );
}
