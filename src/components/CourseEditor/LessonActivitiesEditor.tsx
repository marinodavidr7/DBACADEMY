import React, { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import type { LessonActivity, LessonActivityType } from '../../types';
import { newId } from '../../utils/courseEditor';

interface Props {
  activities: LessonActivity[];
  onChange: (next: LessonActivity[]) => void;
  disabled?: boolean;
}

const TYPES: { type: LessonActivityType; label: string }[] = [
  { type: 'quiz', label: '2. Quiz a tu ritmo' },
  { type: 'true-false', label: '3. Ronda relámpago V/F' },
  { type: 'cloze', label: '4. Completar la palabra' },
  { type: 'code-fill', label: '5. Completar código' },
  { type: 'drag-drop', label: '6. Arrastrar y soltar' },
  { type: 'flashcards', label: '7. Tarjetas de memoria' },
  { type: 'word-game', label: '8. Crucigrama / Sopa de letras' },
  { type: 'memory-match', label: '9. Juego de memoria' },
  { type: 'gamification', label: '12. Retos con puntos (XP)' },
];

function defaultActivity(type: LessonActivityType): LessonActivity {
  const base = { id: newId('act'), type, title: TYPES.find(t=>t.type===type)?.label || 'Actividad', instructions: '', xp: 10, passingScore: 70, attemptsAllowed: 'unlimited' as const, showAnswerAfter: true };
  switch (type) {
    case 'quiz': return { ...base, type, config: { questions: [{ id: newId('act'), prompt: 'Pregunta de ejemplo', options: [{id:newId('act'),text:'Opción A'},{id:newId('act'),text:'Opción B'},{id:newId('act'),text:'Opción C'},{id:newId('act'),text:'Opción D'}], correctOptionId: '', explanation: 'Explicación' }], shuffle: true, timePerQuestionSec: null, pointsPerCorrect: 10, passingScore: 70 } } as any;
    case 'true-false': return { ...base, type, config: { durationSec: 60, items: [{ id: newId('act'), statement: 'Afirmación de ejemplo', correct: true, explanation: 'Explicación' }], pointsPerCorrect: 5, shuffle: true } } as any;
    case 'cloze': return { ...base, type, config: { text: 'La ciberseguridad protege la {{b1}} de la información.', blanks: [{ id:'b1', answer:'confidencialidad', alternatives:['privacidad'], hint:'Empieza por C', explanation:'La confidencialidad es uno de los pilares de la tríada CIA.' }], mode:'write', pointsPerBlank:5 } } as any;
    case 'code-fill': return { ...base, type, config: { language:'sql', code:'SELECT {{b1}} FROM ventas WHERE total > 1000;', blanks:[{id:'b1', answer:'*', alternatives:['nombre, total'], hint:'Selecciona columnas'}], expectedOutput:'' } } as any;
    case 'drag-drop': return { ...base, type, config: { variant:'match', pairs:[{id:newId('act'), left:'AES', right:'Cifrado simétrico'},{id:newId('act'), left:'RSA', right:'Cifrado asimétrico'}] } } as any;
    case 'flashcards': return { ...base, type, config: { cards:[{id:newId('act'), front:'¿Qué es CIA?', back:'Confidencialidad, Integridad, Disponibilidad'}], shuffle:true, sessionSize:10 } } as any;
    case 'word-game': return { ...base, type, config: { mode:'wordsearch', words:[{id:newId('act'), word:'AES', clue:'Algoritmo simétrico estándar'},{id:newId('act'), word:'HASH', clue:'Función de integridad'}] } } as any;
    case 'memory-match': return { ...base, type, config: { pairs:[{id:newId('act'), concept:'AES', example:'Cifrar Wi-Fi de casa'},{id:newId('act'), concept:'Hash', example:'Verificar integridad de archivo'}], showAttempts:true, showTimer:false } } as any;
    case 'gamification': return { ...base, type, title:'Tu progreso y recompensas', config: { leaderboardEnabled:false } } as any;
  }
}

export const LessonActivitiesEditor: React.FC<Props> = ({ activities, onChange, disabled }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const add = (type: LessonActivityType) => onChange([...(activities||[]), defaultActivity(type)]);
  const update = (id: string, patch: any) => onChange(activities.map(a => a.id===id ? { ...a, ...patch } : a));
  const remove = (id: string) => onChange(activities.filter(a => a.id!==id));
  const updateConfig = (id: string, patch: any) => onChange(activities.map(a => a.id===id ? { ...a, config: { ...(a as any).config, ...patch } } as any : a));

  return (
    <div className="mt-6 rounded-xl border border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/10 p-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Actividades interactivas</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">Añade actividades configurables a la lección (sin código).</p>
        </div>
        <select disabled={disabled} defaultValue="" onChange={e=>{ if(e.target.value){ add(e.target.value as LessonActivityType); e.target.value=''; } }} className="text-sm border rounded-lg px-2 py-1.5 bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600">
          <option value="">+ Agregar actividad...</option>
          {TYPES.map(t => <option key={t.type} value={t.type}>{t.label}</option>)}
        </select>
      </div>

      <div className="space-y-3">
        {(activities||[]).map((a, idx) => (
          <div key={a.id} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex items-center gap-2 px-3 py-2">
              <button type="button" onClick={()=>setOpenId(openId===a.id?null:a.id)} className="flex-1 text-left text-sm font-medium text-slate-900 dark:text-slate-100">
                {idx+1}. {a.title} <span className="text-xs text-slate-500">({a.type})</span>
              </button>
              <button type="button" onClick={()=>setOpenId(openId===a.id?null:a.id)} className="p-1 text-slate-500">{openId===a.id?<ChevronUp className="w-4 h-4"/>:<ChevronDown className="w-4 h-4"/>}</button>
              <button type="button" disabled={disabled} onClick={()=>remove(a.id)} className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded"><Trash2 className="w-4 h-4" /></button>
            </div>
            {openId===a.id && (
              <div className="px-3 pb-3 space-y-3 border-t border-slate-200 dark:border-slate-700 pt-3">
                <label className="block text-xs"><span className="text-slate-600 dark:text-slate-300">Título</span><input className="mt-1 w-full border rounded px-2 py-1.5 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600" value={a.title} onChange={e=>update(a.id,{title:e.target.value})} /></label>
                <label className="block text-xs"><span className="text-slate-600 dark:text-slate-300">Instrucciones</span><textarea className="mt-1 w-full border rounded px-2 py-1.5 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600" rows={2} value={a.instructions||''} onChange={e=>update(a.id,{instructions:e.target.value})} /></label>
                <div className="grid grid-cols-3 gap-2">
                  <label className="text-xs"><span className="text-slate-600 dark:text-slate-300">XP</span><input type="number" className="mt-1 w-full border rounded px-2 py-1.5 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600" value={a.xp ?? 10} onChange={e=>update(a.id,{xp:Number(e.target.value)})} /></label>
                  <label className="text-xs"><span className="text-slate-600 dark:text-slate-300">Nota mínima %</span><input type="number" className="mt-1 w-full border rounded px-2 py-1.5 text-sm bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600" value={a.passingScore ?? 70} onChange={e=>update(a.id,{passingScore:Number(e.target.value)})} /></label>
                </div>

                {/* Type-specific minimal config */}
                {a.type === 'quiz' && <QuizCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'true-false' && <TFCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'cloze' && <ClozeCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'code-fill' && <CodeFillCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'drag-drop' && <DragDropCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'flashcards' && <FlashCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'word-game' && <WordCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'memory-match' && <MemoryCfg a={a as any} updateConfig={updateConfig} />}
                {a.type === 'gamification' && <p className="text-xs text-slate-500">Panel de XP/niveles/insignias. Usa configuración por defecto o edítalo en versión avanzada.</p>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

function MiniBtn({ children, onClick, red }: any) { return <button type="button" onClick={onClick} className={`text-xs px-2 py-1 rounded border ${red?'border-red-300 text-red-600':'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`}>{children}</button>; }

function QuizCfg({ a, updateConfig }: any) {
  const qs = a.config.questions || [];
  const setQs = (questions: any[]) => updateConfig(a.id, { questions });
  return <div className="space-y-2">
    <div className="text-xs font-semibold">Preguntas</div>
    {qs.map((q:any,qi:number)=>(
      <div key={q.id} className="border rounded p-2 space-y-1">
        <input className="w-full border rounded px-2 py-1 text-xs" value={q.prompt} onChange={e=>setQs(qs.map((x:any)=>x.id===q.id?{...x,prompt:e.target.value}:x))} placeholder="Pregunta" />
        {q.options.map((o:any,oi:number)=>(
          <div key={o.id} className="flex gap-1 items-center">
            <input type="radio" checked={q.correctOptionId===o.id} onChange={()=>setQs(qs.map((x:any)=>x.id===q.id?{...x,correctOptionId:o.id}:x))} />
            <input className="flex-1 border rounded px-2 py-1 text-xs" value={o.text} onChange={e=>setQs(qs.map((x:any)=>x.id===q.id?{...x,options:x.options.map((op:any)=>op.id===o.id?{...op,text:e.target.value}:op)}:x))} placeholder={`Opción ${oi+1}`} />
          </div>
        ))}
        <input className="w-full border rounded px-2 py-1 text-xs" value={q.explanation||''} onChange={e=>setQs(qs.map((x:any)=>x.id===q.id?{...x,explanation:e.target.value}:x))} placeholder="Explicación" />
        <MiniBtn red onClick={()=>setQs(qs.filter((x:any)=>x.id!==q.id))}>Eliminar pregunta</MiniBtn>
      </div>
    ))}
    <MiniBtn onClick={()=>setQs([...qs,{id:crypto.randomUUID(),prompt:'',options:[1,2,3,4].map(()=>({id:crypto.randomUUID(),text:''})),correctOptionId:'',explanation:''}])}>+ Pregunta</MiniBtn>
  </div>;
}

function TFCfg({ a, updateConfig }: any) {
  const items = a.config.items || [];
  const setItems = (items:any[]) => updateConfig(a.id, { items });
  return <div className="space-y-2">
    <label className="text-xs block">Duración (seg)<input type="number" className="mt-1 w-full border rounded px-2 py-1 text-xs" value={a.config.durationSec ?? 60} onChange={e=>updateConfig(a.id,{durationSec:Number(e.target.value)})} /></label>
    {items.map((it:any)=>(
      <div key={it.id} className="border rounded p-2 space-y-1">
        <input className="w-full border rounded px-2 py-1 text-xs" value={it.statement} onChange={e=>setItems(items.map((x:any)=>x.id===it.id?{...x,statement:e.target.value}:x))} placeholder="Afirmación" />
        <label className="text-xs flex gap-2 items-center">Correcta: <select className="border rounded px-1 py-0.5 text-xs" value={it.correct?'true':'false'} onChange={e=>setItems(items.map((x:any)=>x.id===it.id?{...x,correct:e.target.value==='true'}:x))}><option value="true">Verdadero</option><option value="false">Falso</option></select></label>
        <input className="w-full border rounded px-2 py-1 text-xs" value={it.explanation||''} onChange={e=>setItems(items.map((x:any)=>x.id===it.id?{...x,explanation:e.target.value}:x))} placeholder="Explicación" />
        <MiniBtn red onClick={()=>setItems(items.filter((x:any)=>x.id!==it.id))}>Eliminar</MiniBtn>
      </div>
    ))}
    <MiniBtn onClick={()=>setItems([...items,{id:crypto.randomUUID(),statement:'',correct:true,explanation:''}])}>+ Afirmación</MiniBtn>
  </div>;
}

function ClozeCfg({ a, updateConfig }: any) {
  const blanks = a.config.blanks || [];
  return <div className="space-y-2">
    <label className="text-xs block">Texto (usa {'{{id}}'} para huecos)<textarea className="mt-1 w-full border rounded px-2 py-1 text-xs" rows={3} value={a.config.text||''} onChange={e=>updateConfig(a.id,{text:e.target.value})} /></label>
    <div className="text-xs font-semibold">Huecos</div>
    {blanks.map((b:any)=>(
      <div key={b.id} className="border rounded p-2 grid grid-cols-2 gap-1">
        <input className="border rounded px-2 py-1 text-xs" value={b.id} onChange={e=>updateConfig(a.id,{blanks:blanks.map((x:any)=>x.id===b.id?{...x,id:e.target.value}:x)})} placeholder="id" />
        <input className="border rounded px-2 py-1 text-xs" value={b.answer} onChange={e=>updateConfig(a.id,{blanks:blanks.map((x:any)=>x.id===b.id?{...x,answer:e.target.value}:x)})} placeholder="respuesta" />
        <input className="border rounded px-2 py-1 text-xs col-span-2" value={b.hint||''} onChange={e=>updateConfig(a.id,{blanks:blanks.map((x:any)=>x.id===b.id?{...x,hint:e.target.value}:x)})} placeholder="pista (opcional)" />
      </div>
    ))}
    <MiniBtn onClick={()=>updateConfig(a.id,{blanks:[...blanks,{id:`b${blanks.length+1}`,answer:'',hint:''}]})}>+ Hueco</MiniBtn>
  </div>;
}

function CodeFillCfg({ a, updateConfig }: any) {
  const blanks = a.config.blanks || [];
  return <div className="space-y-2">
    <label className="text-xs block">Lenguaje<select className="mt-1 w-full border rounded px-2 py-1 text-xs" value={a.config.language} onChange={e=>updateConfig(a.id,{language:e.target.value})}><option value="sql">SQL</option><option value="python">Python</option><option value="excel">Excel</option></select></label>
    <label className="text-xs block">Código (usa {'{{id}}'})<textarea className="mt-1 w-full border rounded px-2 py-1 text-xs font-mono" rows={4} value={a.config.code||''} onChange={e=>updateConfig(a.id,{code:e.target.value})} /></label>
    {blanks.map((b:any)=>(
      <div key={b.id} className="border rounded p-2 grid grid-cols-2 gap-1">
        <input className="border rounded px-2 py-1 text-xs" value={b.id} onChange={e=>updateConfig(a.id,{blanks:blanks.map((x:any)=>x.id===b.id?{...x,id:e.target.value}:x)})} placeholder="id" />
        <input className="border rounded px-2 py-1 text-xs" value={b.answer} onChange={e=>updateConfig(a.id,{blanks:blanks.map((x:any)=>x.id===b.id?{...x,answer:e.target.value}:x)})} placeholder="respuesta" />
      </div>
    ))}
    <MiniBtn onClick={()=>updateConfig(a.id,{blanks:[...blanks,{id:`b${blanks.length+1}`,answer:''}]})}>+ Hueco</MiniBtn>
  </div>;
}

function DragDropCfg({ a, updateConfig }: any) {
  const c = a.config;
  return <div className="space-y-2">
    <label className="text-xs block">Variante<select className="mt-1 w-full border rounded px-2 py-1 text-xs" value={c.variant} onChange={e=>{ const v=e.target.value; if(v==='match') updateConfig(a.id,{variant:v,pairs:c.pairs||[{id:crypto.randomUUID(),left:'',right:''}]}); else if(v==='order') updateConfig(a.id,{variant:v,steps:c.steps||[{id:crypto.randomUUID(),text:''}]}); else updateConfig(a.id,{variant:v,categories:c.categories||[{id:crypto.randomUUID(),name:'Categoría A'},{id:crypto.randomUUID(),name:'Categoría B'}],cards:c.cards||[{id:crypto.randomUUID(),text:'',categoryId:''}]}); }}><option value="match">Emparejar</option><option value="order">Ordenar</option><option value="classify">Clasificar</option></select></label>
    {c.variant==='match' && (c.pairs||[]).map((p:any)=>(
      <div key={p.id} className="grid grid-cols-2 gap-1"><input className="border rounded px-2 py-1 text-xs" value={p.left} onChange={e=>updateConfig(a.id,{pairs:c.pairs.map((x:any)=>x.id===p.id?{...x,left:e.target.value}:x)})} placeholder="Término" /><input className="border rounded px-2 py-1 text-xs" value={p.right} onChange={e=>updateConfig(a.id,{pairs:c.pairs.map((x:any)=>x.id===p.id?{...x,right:e.target.value}:x)})} placeholder="Definición" /></div>
    ))}
    {c.variant==='match' && <MiniBtn onClick={()=>updateConfig(a.id,{pairs:[...(c.pairs||[]),{id:crypto.randomUUID(),left:'',right:''}]})}>+ Par</MiniBtn>}
    {c.variant==='order' && (c.steps||[]).map((s:any,i:number)=>(
      <div key={s.id} className="flex gap-1"><span className="text-xs py-1">{i+1}.</span><input className="flex-1 border rounded px-2 py-1 text-xs" value={s.text} onChange={e=>updateConfig(a.id,{steps:c.steps.map((x:any)=>x.id===s.id?{...x,text:e.target.value}:x)})} placeholder="Paso" /></div>
    ))}
    {c.variant==='order' && <MiniBtn onClick={()=>updateConfig(a.id,{steps:[...(c.steps||[]),{id:crypto.randomUUID(),text:''}]})}>+ Paso</MiniBtn>}
    {c.variant==='classify' && <>
      <div className="text-xs font-semibold">Categorías</div>
      {(c.categories||[]).map((cat:any)=>(<input key={cat.id} className="w-full border rounded px-2 py-1 text-xs mb-1" value={cat.name} onChange={e=>updateConfig(a.id,{categories:c.categories.map((x:any)=>x.id===cat.id?{...x,name:e.target.value}:x)})} />))}
      <div className="text-xs font-semibold">Tarjetas (texto | id categoría)</div>
      {(c.cards||[]).map((card:any)=>(<div key={card.id} className="grid grid-cols-2 gap-1"><input className="border rounded px-2 py-1 text-xs" value={card.text} onChange={e=>updateConfig(a.id,{cards:c.cards.map((x:any)=>x.id===card.id?{...x,text:e.target.value}:x)})} placeholder="Tarjeta" /><select className="border rounded px-2 py-1 text-xs" value={card.categoryId} onChange={e=>updateConfig(a.id,{cards:c.cards.map((x:any)=>x.id===card.id?{...x,categoryId:e.target.value}:x)})}><option value="">Categoría...</option>{(c.categories||[]).map((cat:any)=><option key={cat.id} value={cat.id}>{cat.name}</option>)}</select></div>))}
      <MiniBtn onClick={()=>updateConfig(a.id,{cards:[...(c.cards||[]),{id:crypto.randomUUID(),text:'',categoryId:c.categories?.[0]?.id||''}]})}>+ Tarjeta</MiniBtn>
    </>}
  </div>;
}

function FlashCfg({ a, updateConfig }: any) { const cards=a.config.cards||[]; const setCards=(cards:any[])=>updateConfig(a.id,{cards}); return <div className="space-y-2">{cards.map((c:any)=>(<div key={c.id} className="border rounded p-2 space-y-1"><input className="w-full border rounded px-2 py-1 text-xs" value={c.front} onChange={e=>setCards(cards.map((x:any)=>x.id===c.id?{...x,front:e.target.value}:x))} placeholder="Frente" /><input className="w-full border rounded px-2 py-1 text-xs" value={c.back} onChange={e=>setCards(cards.map((x:any)=>x.id===c.id?{...x,back:e.target.value}:x))} placeholder="Reverso" /><MiniBtn red onClick={()=>setCards(cards.filter((x:any)=>x.id!==c.id))}>Eliminar</MiniBtn></div>))}<MiniBtn onClick={()=>setCards([...cards,{id:crypto.randomUUID(),front:'',back:''}])}>+ Tarjeta</MiniBtn></div>; }
function WordCfg({ a, updateConfig }: any) { const words=a.config.words||[]; const setWords=(words:any[])=>updateConfig(a.id,{words}); return <div className="space-y-2"><label className="text-xs block">Modo<select className="mt-1 w-full border rounded px-2 py-1 text-xs" value={a.config.mode} onChange={e=>updateConfig(a.id,{mode:e.target.value})}><option value="wordsearch">Sopa de letras</option><option value="crossword">Crucigrama</option></select></label>{words.map((w:any)=>(<div key={w.id} className="grid grid-cols-2 gap-1"><input className="border rounded px-2 py-1 text-xs" value={w.word} onChange={e=>setWords(words.map((x:any)=>x.id===w.id?{...x,word:e.target.value}:x))} placeholder="Palabra" /><input className="border rounded px-2 py-1 text-xs" value={w.clue} onChange={e=>setWords(words.map((x:any)=>x.id===w.id?{...x,clue:e.target.value}:x))} placeholder="Pista" /></div>))}<MiniBtn onClick={()=>setWords([...words,{id:crypto.randomUUID(),word:'',clue:''}])}>+ Palabra</MiniBtn></div>; }
function MemoryCfg({ a, updateConfig }: any) { const pairs=a.config.pairs||[]; const setPairs=(pairs:any[])=>updateConfig(a.id,{pairs}); return <div className="space-y-2">{pairs.map((p:any)=>(<div key={p.id} className="grid grid-cols-2 gap-1"><input className="border rounded px-2 py-1 text-xs" value={p.concept} onChange={e=>setPairs(pairs.map((x:any)=>x.id===p.id?{...x,concept:e.target.value}:x))} placeholder="Concepto" /><input className="border rounded px-2 py-1 text-xs" value={p.example} onChange={e=>setPairs(pairs.map((x:any)=>x.id===p.id?{...x,example:e.target.value}:x))} placeholder="Ejemplo" /></div>))}<MiniBtn onClick={()=>setPairs([...pairs,{id:crypto.randomUUID(),concept:'',example:''}])}>+ Par</MiniBtn></div>; }
