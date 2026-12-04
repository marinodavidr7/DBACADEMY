import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Database, Eye, EyeOff, HelpCircle, Loader2, Play, RotateCcw, Table2 } from 'lucide-react';

type SqlJsStatic = any;
type SqlDb = any;

export interface SqlExercise {
  id: string;
  title: string;
  prompt: string;
  difficulty?: 'Fácil' | 'Medio' | 'Difícil';
  /** SQL that defines expected result. If omitted, exercise is sandbox (no validation). */
  expectedSql?: string;
  /** Hints in progressive order, max 3. */
  hints?: string[];
  /** Reference solution SQL. Shown with explicit cost. */
  solutionSql?: string;
  /** Initial SQL shown in editor. */
  starterSql?: string;
  /** If true, DB should be writable/resettable (INSERT/UPDATE/DELETE/CREATE). */
  writable?: boolean;
  /** If true, ORDER BY is required in comparison. */
  requireOrder?: boolean;
  /** If true, exercise passes when student SQL throws an error containing expectedErrorIncludes. */
  expectError?: boolean;
  /** Substring expected in SQLite error message when expectError is true. */
  expectedErrorIncludes?: string;
}

export interface SqlTableSchema {
  name: string;
  columns: Array<{ name: string; type: string; pk?: boolean; fk?: string }>;
  sampleRowsSql?: string; // SELECT * FROM table LIMIT 5
}

export interface SqlPlaygroundConfig {
  moduleId: string;
  caseTitle: string;
  /** SQL script to create and seed the module database. */
  seedSql: string;
  tables: SqlTableSchema[];
  exercises: SqlExercise[];
  /** Optional short note shown in the playground (dialect, environment hints). */
  note?: string;
}

interface Props {
  config: SqlPlaygroundConfig;
  lessonId?: string;
  onExercisePass?: (exerciseId: string) => void;
}

type ExerciseState = 'not_started' | 'in_progress' | 'attempted' | 'completed' | 'seen_solution';

interface ResultSet {
  columns: string[];
  values: any[][];
}

function normalizeValue(v: any) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number' && Number.isNaN(v)) return null;
  return v;
}

function compareResults(actual: ResultSet, expected: ResultSet, requireOrder: boolean) {
  const diffs: string[] = [];
  const actualCols = actual.columns.map((c) => String(c));
  const expectedCols = expected.columns.map((c) => String(c));
  if (actualCols.length !== expectedCols.length || actualCols.some((c, i) => c !== expectedCols[i])) {
    const missing = expectedCols.filter((c) => !actualCols.includes(c));
    const extra = actualCols.filter((c) => !expectedCols.includes(c));
    if (missing.length) diffs.push(`Faltan columnas: ${missing.join(', ')}.`);
    if (extra.length) diffs.push(`Tu resultado tiene columnas de más: ${extra.join(', ')}.`);
    if (!missing.length && !extra.length) diffs.push('El orden o nombre de las columnas no coincide con el esperado.');
  }
  const actualRows = actual.values.map((r) => r.map(normalizeValue));
  const expectedRows = expected.values.map((r) => r.map(normalizeValue));
  if (actualRows.length !== expectedRows.length) {
    diffs.push(`Se esperaban ${expectedRows.length} filas y tu resultado tiene ${actualRows.length}.`);
  }
  const aKey = (r: any[]) => JSON.stringify(r);
  const aRows = requireOrder ? actualRows : [...actualRows].map(aKey).sort().map((s) => JSON.parse(s));
  const eRows = requireOrder ? expectedRows : [...expectedRows].map(aKey).sort().map((s) => JSON.parse(s));
  const max = Math.max(aRows.length, eRows.length);
  for (let i = 0; i < max; i++) {
    if (JSON.stringify(aRows[i]) !== JSON.stringify(eRows[i])) {
      if (diffs.length < 4) diffs.push(`Diferencia en filas (comparando ${requireOrder ? 'con orden' : 'sin importar orden de filas'}).`);
      break;
    }
  }
  return { ok: diffs.length === 0, diffs };
}

function execToResult(db: SqlDb, sql: string): ResultSet {
  const res = db.exec(sql);
  if (!res || !res.length) return { columns: [], values: [] };
  const last = res[res.length - 1];
  return { columns: last.columns || [], values: last.values || [] };
}

function snapshotTables(db: SqlDb, tables: string[]): Record<string, ResultSet> {
  const snap: Record<string, ResultSet> = {};
  for (const t of tables) {
    try {
      snap[t] = execToResult(db, `SELECT * FROM "${t.replace(/"/g, '""')}" ORDER BY rowid;`);
    } catch {
      snap[t] = { columns: ['__error__'], values: [[`No se pudo leer la tabla ${t}`]] };
    }
  }
  return snap;
}

function compareSnapshots(actual: Record<string, ResultSet>, expected: Record<string, ResultSet>, tableNames: string[]) {
  const diffs: string[] = [];
  for (const t of tableNames) {
    const a = actual[t] || { columns: [], values: [] };
    const e = expected[t] || { columns: [], values: [] };
    const cmp = compareResults(a, e, true);
    if (!cmp.ok) {
      diffs.push(`La tabla "${t}" no quedó en el estado esperado.`);
      for (const d of cmp.diffs.slice(0, 2)) diffs.push(`• ${t}: ${d}`);
    }
  }
  return { ok: diffs.length === 0, diffs };
}

function ResultTable({ result, label }: { result: ResultSet | null; label: string }) {
  if (!result) return <div className="text-xs text-slate-500">Sin resultado todavía.</div>;
  return (
    <div>
      <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{label} · {result.values.length} filas</div>
      <div className="overflow-auto max-h-64 border border-slate-200 dark:border-slate-700 rounded-lg">
        <table className="min-w-full text-xs">
          <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0">
            <tr>{result.columns.map((c) => <th key={c} className="px-2 py-1.5 text-left font-semibold border-b border-slate-200 dark:border-slate-700">{c}</th>)}</tr>
          </thead>
          <tbody>
            {result.values.map((row, i) => (
              <tr key={i} className="odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-800/50">
                {row.map((v, j) => <td key={j} className="px-2 py-1 border-b border-slate-100 dark:border-slate-800 whitespace-nowrap">{v === null ? <span className="text-slate-400 italic">NULL</span> : String(v)}</td>)}
              </tr>
            ))}
            {result.values.length === 0 && <tr><td className="px-2 py-3 text-slate-400" colSpan={Math.max(1, result.columns.length)}>(0 filas)</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const SqlPlayground: React.FC<Props> = ({ config, lessonId, onExercisePass }) => {
  const [sqlReady, setSqlReady] = useState(false);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const dbRef = useRef<SqlDb | null>(null);
  const SQLRef = useRef<SqlJsStatic | null>(null);
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const exercise = config.exercises[exerciseIdx];
  const [editor, setEditor] = useState(exercise?.starterSql || '');
  const [actual, setActual] = useState<ResultSet | null>(null);
  const [expected, setExpected] = useState<ResultSet | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [diffs, setDiffs] = useState<string[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [showExpected, setShowExpected] = useState(false);
  const [expectedConsulted, setExpectedConsulted] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [status, setStatus] = useState<Record<string, ExerciseState>>({});
  const [schemaOpen, setSchemaOpen] = useState(true);
  const [elapsedMs, setElapsedMs] = useState<number | null>(null);
  const storageKey = `dba-sql-progress:${config.moduleId}`;

  useEffect(() => {
    try { const raw = localStorage.getItem(storageKey); if (raw) setStatus(JSON.parse(raw)); } catch {}
  }, [storageKey]);
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(status)); } catch {} }, [status, storageKey]);

  const resetDb = useCallback(() => {
    if (!SQLRef.current) return;
    if (dbRef.current) try { dbRef.current.close(); } catch {}
    const db = new SQLRef.current.Database();
    db.run(config.seedSql);
    dbRef.current = db;
    setActual(null); setExpected(null); setRunError(null); setDiffs([]); setElapsedMs(null);
  }, [config.seedSql]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const initSqlJs = (await import('sql.js/dist/sql-wasm.js')).default;
        const SQL = await initSqlJs({ locateFile: (file: string) => `/${file}` });
        if (cancelled) return;
        SQLRef.current = SQL;
        const db = new SQL.Database();
        db.run(config.seedSql);
        dbRef.current = db;
        setSqlReady(true);
      } catch (e: any) {
        if (!cancelled) setSqlError(e?.message || 'No se pudo cargar el motor SQL.');
      }
    })();
    return () => { cancelled = true; if (dbRef.current) try { dbRef.current.close(); } catch {} };
  }, [config.seedSql]);

  useEffect(() => {
    setEditor(exercise?.starterSql || '');
    setActual(null); setExpected(null); setRunError(null); setDiffs([]); setAttempts(0);
    setShowExpected(false); setExpectedConsulted(false); setHintLevel(0); setShowSolution(false); setElapsedMs(null);
    if (exercise && !status[exercise.id]) setStatus((s) => ({ ...s, [exercise.id]: 'in_progress' }));
  }, [exerciseIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  const isMutatingSql = (sql: string) => /\b(insert|update|delete|drop|alter|create|replace|truncate)\b/i.test(sql);

  const run = useCallback(() => {
    if (!dbRef.current || !exercise || !SQLRef.current) return;
    const sql = editor.trim();
    if (!sql) { setRunError('Escribe una consulta SQL antes de ejecutar.'); return; }
    if (!exercise.writable && !exercise.expectError && isMutatingSql(sql)) {
      setRunError('Este ejercicio es de solo lectura. Usa consultas SELECT. Para practicar INSERT/UPDATE/DELETE/CREATE, usa un ejercicio marcado como escritura.');
      return;
    }
    setRunError(null); setDiffs([]);
    const t0 = performance.now();
    try {
      if (exercise.writable || exercise.expectError) {
        // Writable/expectError: each attempt starts from a clean seeded DB.
        if (dbRef.current) try { dbRef.current.close(); } catch {}
        const freshDb = new SQLRef.current.Database();
        freshDb.run(config.seedSql);
        dbRef.current = freshDb;
      }

      if (exercise.expectError) {
        let threw = false;
        let errMsg = '';
        try {
          dbRef.current.run(sql);
          // Some statements may not throw via run; try exec for completeness.
          dbRef.current.exec(sql);
        } catch (err: any) {
          threw = true;
          errMsg = String(err?.message || err);
        }
        setElapsedMs(Math.round(performance.now() - t0));
        setActual(null);
        setExpected(null);
        setAttempts((a) => a + 1);
        const expectedFragment = exercise.expectedErrorIncludes || '';
        const ok = threw && (!expectedFragment || errMsg.toLowerCase().includes(expectedFragment.toLowerCase()));
        if (ok) {
          setRunError(null);
          setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'seen_solution' ? 'seen_solution' : 'completed' }));
          onExercisePass?.(exercise.id);
        } else if (threw) {
          setRunError(`La consulta falló, pero no por el motivo esperado. Error recibido: ${errMsg}`);
          setDiffs([expectedFragment ? `Se esperaba un error que contenga "${expectedFragment}".` : 'Se esperaba un error de restricción.']);
          setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'completed' ? 'completed' : 'attempted' }));
        } else {
          setRunError(null);
          setDiffs([expectedFragment ? `Se esperaba que la consulta fallara con un error que contenga "${expectedFragment}", pero se ejecutó sin error.` : 'Se esperaba que la consulta fallara, pero se ejecutó sin error.']);
          setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'completed' ? 'completed' : 'attempted' }));
        }
        return;
      }

      const res = execToResult(dbRef.current, sql);
      setElapsedMs(Math.round(performance.now() - t0));
      setActual(res);

      if (exercise.expectedSql) {
        if (exercise.writable) {
          const tableNames = config.tables.map((t) => t.name);
          const actualSnap = snapshotTables(dbRef.current, tableNames);
          const tmpDb = new SQLRef.current.Database();
          try {
            tmpDb.run(config.seedSql);
            tmpDb.run(exercise.expectedSql);
            const expectedSnap = snapshotTables(tmpDb, tableNames);
            const changedTable = tableNames.find((t) => JSON.stringify(actualSnap[t]) !== JSON.stringify(expectedSnap[t])) || tableNames[0];
            setExpected(expectedSnap[changedTable] || null);
            const cmp = compareSnapshots(actualSnap, expectedSnap, tableNames);
            setAttempts((a) => a + 1);
            if (cmp.ok) {
              setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'seen_solution' ? 'seen_solution' : 'completed' }));
              onExercisePass?.(exercise.id);
            } else {
              setDiffs(cmp.diffs);
              setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'completed' ? 'completed' : 'attempted' }));
            }
          } finally {
            try { tmpDb.close(); } catch {}
          }
        } else {
          const exp = execToResult(dbRef.current, exercise.expectedSql);
          setExpected(exp);
          const cmp = compareResults(res, exp, !!exercise.requireOrder);
          setAttempts((a) => a + 1);
          if (cmp.ok) {
            setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'seen_solution' ? 'seen_solution' : 'completed' }));
            onExercisePass?.(exercise.id);
          } else {
            setDiffs(cmp.diffs);
            setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'completed' ? 'completed' : 'attempted' }));
          }
        }
      } else {
        setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'not_started' ? 'in_progress' : s[exercise.id] }));
      }
    } catch (e: any) {
      setElapsedMs(Math.round(performance.now() - t0));
      const msg = String(e?.message || 'Error al ejecutar la consulta.');
      setRunError(msg.includes('no such table') ? `${msg}. Revisa el nombre de la tabla en el panel de esquema.` : msg);
      setStatus((s) => ({ ...s, [exercise.id]: s[exercise.id] === 'completed' ? 'completed' : 'attempted' }));
    }
  }, [editor, exercise, onExercisePass, config.seedSql, config.tables]);

  const completedCount = config.exercises.filter((e) => status[e.id] === 'completed').length;
  const isCorrect =
    (exercise?.expectError && attempts > 0 && diffs.length === 0 && !runError && status[exercise?.id] === 'completed') ||
    (!!actual && !!expected && diffs.length === 0 && !!exercise?.expectedSql);

  if (sqlError) return <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{sqlError}</div>;
  if (!sqlReady) return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 className="w-4 h-4 animate-spin" /> Cargando motor SQL...</div>;
  if (!exercise) return <div className="p-4 text-sm text-slate-500">Este módulo aún no tiene ejercicios SQL configurados. OSCAR debe suministrar las consultas y resultados esperados.</div>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{config.caseTitle}</div>
          <div className="text-xs text-slate-500">Progreso del módulo: {completedCount}/{config.exercises.length} completados</div>
          {config.note && <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{config.note}</div>}
        </div>
        <button type="button" onClick={resetDb} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700"><RotateCcw className="w-3.5 h-3.5" /> Restablecer base de datos</button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[280px_minmax(0,1fr)] gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden">
          <button type="button" onClick={() => setSchemaOpen((v) => !v)} className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800">
            <span className="inline-flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Esquema</span>
            {schemaOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          </button>
          {schemaOpen && <div className="p-3 space-y-3 max-h-[420px] overflow-auto">
            {config.tables.map((t) => (
              <div key={t.name} className="text-xs">
                <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1"><Table2 className="w-3.5 h-3.5" /> {t.name}</div>
                <div className="mt-1 space-y-0.5">
                  {t.columns.map((c) => (
                    <div key={c.name} className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
                      <span>{c.name} <span className="text-slate-400">{c.type}</span></span>
                      <span className="text-[10px]">{c.pk ? 'PK' : ''}{c.fk ? ` FK→${c.fk}` : ''}</span>
                    </div>
                  ))}
                </div>
                <button type="button" className="mt-1 text-[11px] text-blue-600 hover:underline" onClick={() => { setEditor(`SELECT * FROM ${t.name} LIMIT 10;`); }}>Ver filas de ejemplo</button>
              </div>
            ))}
          </div>}
        </div>

        <div className="space-y-3 min-w-0">
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">Ejercicio {exerciseIdx + 1}/{config.exercises.length}</span>
              {exercise.difficulty && <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">{exercise.difficulty}</span>}
              <span className={`px-2 py-0.5 rounded ${status[exercise.id] === 'completed' ? 'bg-emerald-100 text-emerald-800' : status[exercise.id] === 'seen_solution' ? 'bg-violet-100 text-violet-800' : status[exercise.id] === 'attempted' ? 'bg-orange-100 text-orange-800' : 'bg-slate-100 text-slate-600'}`}>
                {{not_started:'No iniciado',in_progress:'En curso',attempted:'Intentado',completed:'Completado',seen_solution:'Visto con ayuda'}[status[exercise.id] || 'not_started']}
              </span>
            </div>
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-white">{exercise.title}</h4>
              <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-wrap mt-1">{exercise.prompt}</p>
            </div>
            <textarea
              value={editor}
              onChange={(e) => setEditor(e.target.value)}
              onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } }}
              spellCheck={false}
              className="w-full min-h-[140px] rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-950 text-slate-100 font-mono text-sm p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Escribe tu consulta SQL aquí... (Ctrl+Enter para ejecutar)"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={run} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 text-white px-3 py-2 text-xs font-semibold hover:bg-blue-700"><Play className="w-3.5 h-3.5" /> Ejecutar (Ctrl+Enter)</button>
              <button type="button" onClick={() => setHintLevel((h) => Math.min(3, h + 1))} disabled={!exercise.hints?.length || hintLevel >= 3} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40"><HelpCircle className="w-3.5 h-3.5" /> Pista ({Math.min(hintLevel, exercise.hints?.length || 0)}/{Math.min(3, exercise.hints?.length || 0)})</button>
              <button type="button" onClick={() => { if (!showSolution) { if (!window.confirm('Ver la solución marcará este ejercicio como "visto con ayuda" (no como completado). Tu borrador se conservará. ¿Continuar?')) return; setStatus((s)=>({...s,[exercise.id]:'seen_solution'})); } setShowSolution((v)=>!v); }} disabled={!exercise.solutionSql} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">{showSolution ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} {showSolution ? 'Ocultar solución' : 'Ver solución'}</button>
              <button
                type="button"
                disabled={!exercise.expectedSql}
                onClick={() => {
                  if (!showExpected) {
                    if (!expected && exercise.expectedSql && dbRef.current && SQLRef.current) {
                      try {
                        if (exercise.writable) {
                          const tmpDb = new SQLRef.current.Database();
                          try {
                            tmpDb.run(config.seedSql);
                            tmpDb.run(exercise.expectedSql);
                            const tableNames = config.tables.map((t) => t.name);
                            const snap = snapshotTables(tmpDb, tableNames);
                            setExpected(snap[tableNames[0]] || null);
                          } finally { try { tmpDb.close(); } catch {} }
                        } else {
                          setExpected(execToResult(dbRef.current, exercise.expectedSql));
                        }
                      } catch {}
                    }
                    setExpectedConsulted(true);
                  }
                  setShowExpected((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40"
              >Resultado esperado {showExpected ? '(ocultar)' : attempts > 0 ? '(mostrar)' : '(mostrar bajo petición)'}</button>
            </div>
            {hintLevel > 0 && exercise.hints && <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs space-y-1">{exercise.hints.slice(0, hintLevel).map((h, i) => <div key={i}><span className="font-semibold">Pista {i+1}:</span> {h}</div>)}</div>}
            {showSolution && exercise.solutionSql && <pre className="rounded-lg bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 p-3 text-xs overflow-auto"><code>{exercise.solutionSql}</code></pre>}
            {runError && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700"><div className="font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> Error al ejecutar</div><div className="mt-1 whitespace-pre-wrap">{runError}</div></div>}
            {isCorrect && <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800"><div className="font-semibold flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> Resultado correcto</div><div className="mt-1">{exercise?.expectError ? `La consulta falló con el error esperado.` : 'Todas las filas y columnas coinciden con el resultado esperado.'} Intento {attempts}. Avance: {completedCount}/{config.exercises.length}.</div></div>}
            {!isCorrect && diffs.length > 0 && <div className="rounded-lg bg-orange-50 border border-orange-200 p-3 text-xs text-orange-800"><div className="font-semibold">Resultado incorrecto (intento {attempts})</div><ul className="list-disc pl-4 mt-1 space-y-0.5">{diffs.map((d,i)=><li key={i}>{d}</li>)}</ul></div>}
            {elapsedMs !== null && <div className="text-[11px] text-slate-500">Tiempo de ejecución: {elapsedMs} ms{actual ? ` · ${actual.values.length} filas` : ''}</div>}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3"><ResultTable result={actual} label="Tu resultado" /></div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3">
              {expected && showExpected ? <ResultTable result={expected} label="Resultado esperado" /> : <div className="text-xs text-slate-500"><div className="font-semibold mb-1">Resultado esperado</div>{expected ? 'Oculto hasta que lo muestres. Se desbloquea tras ejecutar tu primer intento.' : 'Este ejercicio no tiene resultado esperado configurado.'}</div>}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button type="button" disabled={exerciseIdx===0} onClick={()=>setExerciseIdx((i)=>i-1)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold disabled:opacity-40">Anterior</button>
            <div className="text-xs text-slate-500">{exerciseIdx+1} / {config.exercises.length}</div>
            <button type="button" disabled={exerciseIdx>=config.exercises.length-1} onClick={()=>setExerciseIdx((i)=>i+1)} className="rounded-lg bg-slate-900 text-white px-3 py-2 text-xs font-semibold disabled:opacity-40">Siguiente ejercicio</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SqlPlayground;
