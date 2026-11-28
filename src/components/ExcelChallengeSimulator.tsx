import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Table2,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  evaluateExcelFormula,
  getSheetDimensions,
  isExcelError,
  toNumeric,
  type CellPrimitive,
  type SheetCells,
} from '../utils/excelEngine';

export interface ExcelChallengeTestCase {
  label: string;
  overrides: SheetCells;
  expected: CellPrimitive;
}

export interface ExcelChallengeItem {
  id: number;
  title: string;
  operatorFocus: string;
  prompt: string;
  targetCell: string;
  sheet: SheetCells;
  placeholderFormula: string;
  hint: string;
  maxPoints: number;
  requireFunction?: 'SI';
  requireOperatorToken?: string;
  testCases: ExcelChallengeTestCase[];
}

export interface ExcelChallengeValidationResult {
  valid: boolean;
  computedValue: CellPrimitive;
  passedCases: number;
  totalCases: number;
  caseResults: Array<{
    label: string;
    expected: CellPrimitive;
    actual: CellPrimitive;
    passed: boolean;
  }>;
  feedback: string;
}

export interface ChallengeScoreEntry {
  earnedPoints: number;
  attempts: number;
  usedHint: boolean;
  submittedFormula: string;
}

export const EXCEL_SI_CHALLENGES: ExcelChallengeItem[] = [
  {
    id: 1,
    title: 'Nota mínima de aprobación',
    operatorFocus: '>=',
    prompt:
      'En la celda C2, escribe una fórmula =SI() que devuelva "Aprobado" si la nota en B2 es mayor o igual a 70, y "Reprobado" en caso contrario.',
    targetCell: 'C2',
    sheet: {
      A1: 'Estudiante', B1: 'Nota', C1: 'Estado',
      A2: 'Ana', B2: 70, C2: '',
      A3: 'Carlos', B3: 64, C3: 'Reprobado',
      A4: 'Lucía', B4: 88, C4: 'Aprobado',
    },
    placeholderFormula: '=SI(B2>=70;"Aprobado";"Reprobado")',
    hint: 'Estructura: =SI(B2>=70;"Aprobado";"Reprobado"). Recuerda encerrar los textos entre comillas dobles.',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '>=',
    testCases: [
      { label: 'Nota límite (B2 = 70)', overrides: { B2: 70 }, expected: 'Aprobado' },
      { label: 'Por debajo (B2 = 69)', overrides: { B2: 69 }, expected: 'Reprobado' },
      { label: 'Superior (B2 = 95)', overrides: { B2: 95 }, expected: 'Aprobado' },
    ],
  },
  {
    id: 2,
    title: 'Bono por superar meta de ventas',
    operatorFocus: '>',
    prompt:
      'En C2, devuelve "Sí" cuando las ventas en B2 sean estrictamente mayores que 1000, y "No" si son 1000 o menos.',
    targetCell: 'C2',
    sheet: {
      A1: 'Vendedor', B1: 'Ventas', C1: 'Bono',
      A2: 'Luis', B2: 1200, C2: '',
      A3: 'Marta', B3: 1000, C3: 'No',
      A4: 'Pedro', B4: 850, C4: 'No',
    },
    placeholderFormula: '=SI(B2>1000;"Sí";"No")',
    hint: 'Usa el operador > (estrictamente mayor): =SI(B2>1000;"Sí";"No").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '>',
    testCases: [
      { label: 'Supera meta (B2 = 1200)', overrides: { B2: 1200 }, expected: 'Sí' },
      { label: 'Exacto en 1000 (B2 = 1000)', overrides: { B2: 1000 }, expected: 'No' },
      { label: 'Debajo de meta (B2 = 800)', overrides: { B2: 800 }, expected: 'No' },
    ],
  },
  {
    id: 3,
    title: 'Alerta de inventario mínimo',
    operatorFocus: '<',
    prompt:
      'En C2, muestra "Reponer" si el stock en B2 es menor que 10 unidades, y "OK" en caso contrario.',
    targetCell: 'C2',
    sheet: {
      A1: 'Artículo', B1: 'Stock', C1: 'Alerta',
      A2: 'Teclado', B2: 8, C2: '',
      A3: 'Monitor', B3: 10, C3: 'OK',
      A4: 'Mouse', B4: 24, C4: 'OK',
    },
    placeholderFormula: '=SI(B2<10;"Reponer";"OK")',
    hint: 'Para menor estricto usa <: =SI(B2<10;"Reponer";"OK").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '<',
    testCases: [
      { label: 'Stock bajo (B2 = 8)', overrides: { B2: 8 }, expected: 'Reponer' },
      { label: 'Stock justo (B2 = 10)', overrides: { B2: 10 }, expected: 'OK' },
      { label: 'Sin existencias (B2 = 0)', overrides: { B2: 0 }, expected: 'Reponer' },
    ],
  },
  {
    id: 4,
    title: 'Tarifa estándar por peso máximo',
    operatorFocus: '<=',
    prompt:
      'En C2, devuelve "Normal" si el peso en B2 es menor o igual a 5 kg, y "Extra" si supera los 5 kg.',
    targetCell: 'C2',
    sheet: {
      A1: 'Envío', B1: 'PesoKg', C1: 'Tarifa',
      A2: 'Paquete A', B2: 5, C2: '',
      A3: 'Paquete B', B3: 7, C3: 'Extra',
      A4: 'Paquete C', B4: 3, C4: 'Normal',
    },
    placeholderFormula: '=SI(B2<=5;"Normal";"Extra")',
    hint: 'Menor o igual se escribe <=: =SI(B2<=5;"Normal";"Extra").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '<=',
    testCases: [
      { label: 'Límite exacto (B2 = 5)', overrides: { B2: 5 }, expected: 'Normal' },
      { label: 'Excede límite (B2 = 6)', overrides: { B2: 6 }, expected: 'Extra' },
      { label: 'Ligero (B2 = 2)', overrides: { B2: 2 }, expected: 'Normal' },
    ],
  },
  {
    id: 5,
    title: 'Descuento numérico por categoría exacta',
    operatorFocus: '=',
    prompt:
      'En C2, evalúa si la categoría en B2 es igual a "VIP". Si se cumple devuelve 15, de lo contrario devuelve 0.',
    targetCell: 'C2',
    sheet: {
      A1: 'Cliente', B1: 'Categoría', C1: 'Descuento %',
      A2: 'Sofía', B2: 'VIP', C2: '',
      A3: 'Diego', B3: 'Regular', C3: 0,
      A4: 'Elena', B4: 'VIP', C4: 15,
    },
    placeholderFormula: '=SI(B2="VIP";15;0)',
    hint: 'El texto "VIP" va entre comillas, pero los números 15 y 0 van sin comillas: =SI(B2="VIP";15;0).',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '=',
    testCases: [
      { label: 'Cliente VIP (B2 = "VIP")', overrides: { B2: 'VIP' }, expected: 15 },
      { label: 'Cliente Regular (B2 = "Regular")', overrides: { B2: 'Regular' }, expected: 0 },
    ],
  },
  {
    id: 6,
    title: 'Detectar celdas con contenido',
    operatorFocus: '<>',
    prompt:
      'En C2, usa el operador distinto de (<>) para devolver "Con correo" si B2 no está vacía (""), o "Falta correo" si está vacía.',
    targetCell: 'C2',
    sheet: {
      A1: 'Usuario', B1: 'Correo', C1: 'Validación',
      A2: 'U-101', B2: '', C2: '',
      A3: 'U-102', B3: 'ana@empresa.com', C3: 'Con correo',
      A4: 'U-103', B4: 'luis@empresa.com', C4: 'Con correo',
    },
    placeholderFormula: '=SI(B2<>"";"Con correo";"Falta correo")',
    hint: 'Vacío en Excel se representa con dos comillas seguidas "": =SI(B2<>"";"Con correo";"Falta correo").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '<>',
    testCases: [
      { label: 'Celda vacía (B2 = "")', overrides: { B2: '' }, expected: 'Falta correo' },
      { label: 'Con dato (B2 = "ana@empresa.com")', overrides: { B2: 'ana@empresa.com' }, expected: 'Con correo' },
    ],
  },
  {
    id: 7,
    title: 'Seguimiento de facturas no pagadas',
    operatorFocus: '<>',
    prompt:
      'En C2, muestra "Cobrar" cuando el estado en B2 sea distinto de "Pagado", y "Cerrada" cuando sea "Pagado".',
    targetCell: 'C2',
    sheet: {
      A1: 'Factura', B1: 'Estado', C1: 'Acción',
      A2: 'FAC-201', B2: 'Pendiente', C2: '',
      A3: 'FAC-202', B3: 'Pagado', C3: 'Cerrada',
      A4: 'FAC-203', B4: 'Vencida', C4: 'Cobrar',
    },
    placeholderFormula: '=SI(B2<>"Pagado";"Cobrar";"Cerrada")',
    hint: 'Compara con distinto de <>: =SI(B2<>"Pagado";"Cobrar";"Cerrada").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '<>',
    testCases: [
      { label: 'Pendiente (B2 = "Pendiente")', overrides: { B2: 'Pendiente' }, expected: 'Cobrar' },
      { label: 'Pagada (B2 = "Pagado")', overrides: { B2: 'Pagado' }, expected: 'Cerrada' },
    ],
  },
  {
    id: 8,
    title: 'Comparación entre dos celdas (Meta vs Logro)',
    operatorFocus: '>=',
    prompt:
      'En D2, compara las dos columnas: devuelve "Cumplió" si lo logrado en B2 es mayor o igual a la meta en C2, y "Faltó" en caso contrario.',
    targetCell: 'D2',
    sheet: {
      A1: 'Mes', B1: 'Logrado', C1: 'Meta', D1: 'Resultado',
      A2: 'Marzo', B2: 450, C2: 500, D2: '',
      A3: 'Abril', B3: 520, C3: 500, D3: 'Cumplió',
      A4: 'Mayo', B4: 600, C4: 600, D4: 'Cumplió',
    },
    placeholderFormula: '=SI(B2>=C2;"Cumplió";"Faltó")',
    hint: 'No uses un número fijo; compara celda contra celda: =SI(B2>=C2;"Cumplió";"Faltó").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '>=',
    testCases: [
      { label: 'Por debajo (450 vs 500)', overrides: { B2: 450, C2: 500 }, expected: 'Faltó' },
      { label: 'Meta exacta (500 vs 500)', overrides: { B2: 500, C2: 500 }, expected: 'Cumplió' },
      { label: 'Meta alta no alcanzada (580 vs 600)', overrides: { B2: 580, C2: 600 }, expected: 'Faltó' },
      { label: 'Meta dinámica superada (620 vs 600)', overrides: { B2: 620, C2: 600 }, expected: 'Cumplió' },
    ],
  },
  {
    id: 9,
    title: 'Cálculo condicional de comisión',
    operatorFocus: '>',
    prompt:
      'En C2, si la venta en B2 es mayor que 1500, calcula el 10% de la venta (B2*0.1); de lo contrario devuelve 0.',
    targetCell: 'C2',
    sheet: {
      A1: 'Agente', B1: 'Venta', C1: 'Comisión',
      A2: 'Valeria', B2: 2000, C2: '',
      A3: 'Tomás', B3: 1500, C3: 0,
      A4: 'Nora', B4: 3000, C4: 300,
    },
    placeholderFormula: '=SI(B2>1500;B2*0.1;0)',
    hint: 'El valor_si_verdadero puede ser una operación matemática: =SI(B2>1500;B2*0.1;0).',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '>',
    testCases: [
      { label: 'Aplica comisión (B2 = 2000)', overrides: { B2: 2000 }, expected: 200 },
      { label: 'Límite sin comisión (B2 = 1500)', overrides: { B2: 1500 }, expected: 0 },
      { label: 'Venta alta (B2 = 3000)', overrides: { B2: 3000 }, expected: 300 },
    ],
  },
  {
    id: 10,
    title: 'Control de presupuesto entre columnas',
    operatorFocus: '<',
    prompt:
      'En D2, devuelve "En rango" si el gasto en B2 es estrictamente menor que el presupuesto en C2, y "Revisar" si lo iguala o supera.',
    targetCell: 'D2',
    sheet: {
      A1: 'Área', B1: 'Gasto', C1: 'Presupuesto', D1: 'Control',
      A2: 'Marketing', B2: 880, C2: 900, D2: '',
      A3: 'Soporte', B3: 900, C3: 900, D3: 'Revisar',
      A4: 'TI', B4: 1100, C4: 1000, D4: 'Revisar',
    },
    placeholderFormula: '=SI(B2<C2;"En rango";"Revisar")',
    hint: 'Compara B2<C2: =SI(B2<C2;"En rango";"Revisar").',
    maxPoints: 10,
    requireFunction: 'SI',
    requireOperatorToken: '<',
    testCases: [
      { label: 'Bajo presupuesto (880 vs 900)', overrides: { B2: 880, C2: 900 }, expected: 'En rango' },
      { label: 'En el límite exacto (900 vs 900)', overrides: { B2: 900, C2: 900 }, expected: 'Revisar' },
      { label: 'Excedido (950 vs 900)', overrides: { B2: 950, C2: 900 }, expected: 'Revisar' },
      { label: 'Presupuesto mayor (950 vs 1200)', overrides: { B2: 950, C2: 1200 }, expected: 'En rango' },
    ],
  },
];

function valuesMatch(actual: CellPrimitive, expected: CellPrimitive): boolean {
  if (isExcelError(actual)) return false;
  const expNum = toNumeric(expected);
  const actNum = toNumeric(actual);
  if (expNum !== null && actNum !== null) {
    return Math.abs(actNum - expNum) < 0.001;
  }
  return String(actual).trim().toLowerCase() === String(expected).trim().toLowerCase();
}

export function validateChallengeFormula(
  challenge: ExcelChallengeItem,
  rawFormula: string
): ExcelChallengeValidationResult {
  const formula = rawFormula.trim();

  if (!formula) {
    return {
      valid: false,
      computedValue: '',
      passedCases: 0,
      totalCases: challenge.testCases.length,
      caseResults: [],
      feedback: 'Escribe una fórmula que comience con el signo = antes de validar.',
    };
  }

  if (!formula.startsWith('=')) {
    return {
      valid: false,
      computedValue: formula,
      passedCases: 0,
      totalCases: challenge.testCases.length,
      caseResults: [],
      feedback: 'Toda fórmula en Excel debe iniciar con el signo igual (=).',
    };
  }

  if (challenge.requireFunction === 'SI' && !/^=\s*(SI|IF)\s*\(/i.test(formula)) {
    return {
      valid: false,
      computedValue: evaluateExcelFormula(formula, challenge.sheet),
      passedCases: 0,
      totalCases: challenge.testCases.length,
      caseResults: [],
      feedback: 'Este reto requiere utilizar la función =SI(...) (o =IF(...) en inglés).',
    };
  }

  const computedOnLiveSheet = evaluateExcelFormula(formula, challenge.sheet);
  if (isExcelError(computedOnLiveSheet)) {
    return {
      valid: false,
      computedValue: computedOnLiveSheet,
      passedCases: 0,
      totalCases: challenge.testCases.length,
      caseResults: [],
      feedback: `Error de sintaxis o cálculo en Excel (${String(computedOnLiveSheet)}). Revisa paréntesis, comillas y separadores (;).`,
    };
  }

  const caseResults = challenge.testCases.map((tc) => {
    const testSheet: SheetCells = { ...challenge.sheet, ...tc.overrides };
    const actual = evaluateExcelFormula(formula, testSheet);
    return {
      label: tc.label,
      expected: tc.expected,
      actual,
      passed: valuesMatch(actual, tc.expected),
    };
  });

  const passedCases = caseResults.filter((c) => c.passed).length;
  const totalCases = caseResults.length;

  if (passedCases < totalCases) {
    const failed = caseResults.find((c) => !c.passed)!;
    return {
      valid: false,
      computedValue: computedOnLiveSheet,
      passedCases,
      totalCases,
      caseResults,
      feedback: `Falló en "${failed.label}": tu fórmula devolvió "${String(failed.actual)}" y se esperaba "${String(failed.expected)}".`,
    };
  }

  if (
    challenge.requireOperatorToken &&
    !formula.slice(1).includes(challenge.requireOperatorToken)
  ) {
    return {
      valid: false,
      computedValue: computedOnLiveSheet,
      passedCases,
      totalCases,
      caseResults,
      feedback: `El resultado coincide, pero recuerda practicar específicamente el operador ${challenge.requireOperatorToken} indicado en el reto.`,
    };
  }

  return {
    valid: true,
    computedValue: computedOnLiveSheet,
    passedCases,
    totalCases,
    caseResults,
    feedback: `¡Excelente! Tu fórmula aprobó los ${totalCases} casos de prueba.`,
  };
}

export function computeChallengePoints(
  maxPoints: number,
  attemptsBeforeSuccess: number,
  usedHint: boolean
): number {
  let penalty = 0;
  if (usedHint) penalty += 2;
  if (attemptsBeforeSuccess > 1) {
    penalty += Math.min(4, (attemptsBeforeSuccess - 1) * 1);
  }
  return Math.max(4, maxPoints - penalty);
}

export interface ExcelChallengeSimulatorProps {
  onInteract?: () => void;
  className?: string;
}

const SNIPPET_BUTTONS = ['=SI(', '>=', '<=', '<>', '>', '<', '=', ';', '""'] as const;

/**
 * Motor interactivo de 10 retos tipo hoja de cálculo sobre "=SI() y operadores de comparación".
 * Utiliza el evaluador nativo de fórmulas (`evaluateExcelFormula`) con pruebas de casos límite.
 */
export const ExcelChallengeSimulator: React.FC<ExcelChallengeSimulatorProps> = ({
  onInteract,
  className = '',
}) => {
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [formulaInput, setFormulaInput] = useState<string>('=SI(');
  const [showHint, setShowHint] = useState<boolean>(false);
  const [hintUsedForCurrent, setHintUsedForCurrent] = useState<boolean>(false);
  const [attemptsForCurrent, setAttemptsForCurrent] = useState<number>(0);
  const [validation, setValidation] = useState<ExcelChallengeValidationResult | null>(null);
  const [scoresByChallenge, setScoresByChallenge] = useState<Record<number, ChallengeScoreEntry>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  const challenge = EXCEL_SI_CHALLENGES[currentIdx] ?? EXCEL_SI_CHALLENGES[0];
  const currentSavedScore = scoresByChallenge[challenge.id];
  const totalChallenges = EXCEL_SI_CHALLENGES.length;
  const maxTotalPoints = useMemo(
    () => EXCEL_SI_CHALLENGES.reduce((acc, c) => acc + c.maxPoints, 0),
    []
  );
  const earnedTotalPoints = useMemo(
    () =>
      Object.values(scoresByChallenge).reduce(
        (acc, entry) => acc + entry.earnedPoints,
        0
      ),
    [scoresByChallenge]
  );
  const completedCount = Object.keys(scoresByChallenge).length;
  const allCompleted = completedCount === totalChallenges;

  const { cols, rows } = useMemo(
    () => getSheetDimensions(challenge.sheet, challenge.targetCell, 4, 4),
    [challenge.sheet, challenge.targetCell]
  );

  // Vista en vivo de la hoja con la fórmula que escribe el alumno en targetCell
  const liveSheet = useMemo<SheetCells>(() => {
    const next: SheetCells = { ...challenge.sheet };
    const trimmed = formulaInput.trim();
    if (trimmed) {
      next[challenge.targetCell] = trimmed;
    }
    return next;
  }, [challenge.sheet, challenge.targetCell, formulaInput]);

  const selectChallenge = useCallback(
    (idx: number) => {
      const target = EXCEL_SI_CHALLENGES[idx];
      if (!target) return;
      setCurrentIdx(idx);
      const saved = scoresByChallenge[target.id];
      setFormulaInput(saved ? saved.submittedFormula : '=SI(');
      setShowHint(false);
      setHintUsedForCurrent(Boolean(saved?.usedHint));
      setAttemptsForCurrent(saved?.attempts ?? 0);
      setValidation(saved ? validateChallengeFormula(target, saved.submittedFormula) : null);
    },
    [scoresByChallenge]
  );

  const handleInsertToken = useCallback((token: string) => {
    const input = inputRef.current;
    if (!input) {
      setFormulaInput((prev) => prev + token);
      return;
    }
    const start = input.selectionStart ?? formulaInput.length;
    const end = input.selectionEnd ?? formulaInput.length;
    const nextVal = formulaInput.slice(0, start) + token + formulaInput.slice(end);
    setFormulaInput(nextVal);
    window.requestAnimationFrame(() => {
      input.focus();
      const cursor = start + token.length;
      input.setSelectionRange(cursor, cursor);
    });
  }, [formulaInput]);

  const handleCellClick = useCallback(
    (addr: string) => {
      if (addr === challenge.targetCell) {
        inputRef.current?.focus();
        return;
      }
      handleInsertToken(addr);
    },
    [challenge.targetCell, handleInsertToken]
  );

  const handleValidate = useCallback(() => {
    const nextAttempts = attemptsForCurrent + 1;
    setAttemptsForCurrent(nextAttempts);
    const result = validateChallengeFormula(challenge, formulaInput);
    setValidation(result);
    onInteract?.();

    if (result.valid) {
      setScoresByChallenge((prev) => {
        if (prev[challenge.id]) return prev;
        const pts = computeChallengePoints(
          challenge.maxPoints,
          nextAttempts,
          hintUsedForCurrent
        );
        return {
          ...prev,
          [challenge.id]: {
            earnedPoints: pts,
            attempts: nextAttempts,
            usedHint: hintUsedForCurrent,
            submittedFormula: formulaInput.trim(),
          },
        };
      });
    }
  }, [attemptsForCurrent, challenge, formulaInput, hintUsedForCurrent, onInteract]);

  const handleToggleHint = useCallback(() => {
    setShowHint((prev) => {
      const next = !prev;
      if (next) setHintUsedForCurrent(true);
      return next;
    });
  }, []);

  const handleResetAll = useCallback(() => {
    setScoresByChallenge({});
    setCurrentIdx(0);
    setFormulaInput('=SI(');
    setShowHint(false);
    setHintUsedForCurrent(false);
    setAttemptsForCurrent(0);
    setValidation(null);
  }, []);

  const formatCellDisplay = (addr: string): { text: string; isError: boolean } => {
    const raw = liveSheet[addr] ?? '';
    if (typeof raw === 'string' && raw.startsWith('=')) {
      const evaluated = evaluateExcelFormula(raw, liveSheet);
      if (isExcelError(evaluated)) {
        return { text: String(evaluated), isError: true };
      }
      const num = toNumeric(evaluated);
      if (num !== null && typeof evaluated === 'number') {
        return {
          text: num.toLocaleString('es-ES', { maximumFractionDigits: 2 }),
          isError: false,
        };
      }
      return { text: String(evaluated), isError: false };
    }
    return { text: String(raw), isError: false };
  };

  return (
    <section
      aria-label="Laboratorio de 10 retos de fórmulas =SI()"
      data-testid="excel-challenge-simulator"
      className={`w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5 shadow-sm ${className}`}
    >
      {/* Cabecera y marcador global */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#107C41] text-white font-mono font-extrabold text-sm flex items-center justify-center shrink-0">
            fx
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight text-balance">
              Práctica de Fórmulas: <span className="font-mono text-[#107C41] dark:text-emerald-400">=SI()</span> y Operadores
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Escribe la fórmula en la hoja de cálculo y valida todos los casos límite
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            <Table2 className="w-3.5 h-3.5 text-[#107C41] dark:text-emerald-400" aria-hidden="true" />
            <span>Completados: {completedCount}/{totalChallenges}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{earnedTotalPoints} / {maxTotalPoints} pts</span>
          </span>
          <button
            type="button"
            onClick={handleResetAll}
            title="Reiniciar los 10 retos"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors min-h-[34px]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reiniciar</span>
          </button>
        </div>
      </header>

      {/* Selector numérico de los 10 retos */}
      <nav
        aria-label="Navegación de retos"
        className="grid grid-cols-5 sm:grid-cols-10 gap-1.5"
      >
        {EXCEL_SI_CHALLENGES.map((item, idx) => {
          const isActive = idx === currentIdx;
          const solved = scoresByChallenge[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectChallenge(idx)}
              aria-current={isActive ? 'step' : undefined}
              className={`min-h-[38px] rounded-lg border px-2 py-1.5 text-xs font-bold font-mono tabular-nums transition-all flex items-center justify-center gap-1 ${
                isActive
                  ? 'border-[#107C41] bg-[#107C41] text-white shadow-sm ring-2 ring-emerald-500/25'
                  : solved
                    ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:border-emerald-500'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 hover:border-blue-400'
              }`}
            >
              <span>{item.id}</span>
              {solved && !isActive && <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />}
            </button>
          );
        })}
      </nav>

      {/* Consigna del reto actual */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-[#107C41] dark:text-emerald-400 uppercase tracking-wider">
              Reto {challenge.id} de {totalChallenges}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              Operador {challenge.operatorFocus}
            </span>
            <span className="text-slate-400" aria-hidden="true">·</span>
            <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              {currentSavedScore
                ? `Logrado: ${currentSavedScore.earnedPoints}/${challenge.maxPoints} pts`
                : `Valor: ${challenge.maxPoints} pts`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleToggleHint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/80 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showHint ? 'Ocultar pista' : 'Ver pista (-2 pts)'}</span>
          </button>
        </div>

        <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
          {challenge.title}
        </h4>
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {challenge.prompt}
        </p>

        {showHint && (
          <p className="rounded-lg border border-amber-200 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 font-mono">
            {challenge.hint}
          </p>
        )}
      </div>

      {/* Barra de fórmulas tipo Excel + botones rápidos */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            title={`Celda objetivo: ${challenge.targetCell}`}
            className="min-w-[44px] h-[44px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-xs font-extrabold text-slate-800 dark:text-slate-100"
          >
            {challenge.targetCell}
          </span>
          <div className="relative flex-1 min-w-[220px]">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-extrabold italic text-[#107C41] dark:text-emerald-400 select-none">
              fx
            </span>
            <input
              ref={inputRef}
              type="text"
              value={formulaInput}
              onChange={(e) => {
                setFormulaInput(e.target.value);
                if (validation) setValidation(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleValidate();
                }
              }}
              placeholder={challenge.placeholderFormula}
              aria-label={`Fórmula para la celda ${challenge.targetCell}`}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3 py-2 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#107C41]"
            />
          </div>
          <button
            type="button"
            onClick={handleValidate}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#107C41] hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Validar fórmula</span>
          </button>
        </div>

        {/* Atajos rápidos de operadores y referencias */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1">
            Insertar:
          </span>
          {SNIPPET_BUTTONS.map((token) => (
            <button
              key={token}
              type="button"
              onClick={() => handleInsertToken(token)}
              className="min-h-[30px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 font-mono text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-[#107C41] hover:text-[#107C41] dark:hover:text-emerald-400 transition-colors"
            >
              {token}
            </button>
          ))}
          <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-auto hidden sm:inline">
            Haz clic en cualquier celda de la tabla para insertar su referencia
          </span>
        </div>
      </div>

      {/* Cuadrícula de hoja de cálculo en vivo */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
        <table className="w-full min-w-[460px] border-collapse">
          <thead>
            <tr className="bg-slate-100 dark:bg-slate-800/90">
              <th className="w-10 border border-slate-200 dark:border-slate-700 py-1.5 text-[11px] font-mono font-bold text-slate-400">
                #
              </th>
              {cols.map((col) => (
                <th
                  key={col}
                  className={`border border-slate-200 dark:border-slate-700 py-1.5 text-xs font-mono font-bold ${
                    challenge.targetCell.startsWith(col)
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#107C41] dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row}>
                <td
                  className={`border border-slate-200 dark:border-slate-700 text-center text-xs font-mono font-bold ${
                    challenge.targetCell.endsWith(String(row))
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#107C41] dark:text-emerald-400'
                      : 'bg-slate-100 dark:bg-slate-800/90 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {row}
                </td>
                {cols.map((col) => {
                  const addr = `${col}${row}`;
                  const isTarget = addr === challenge.targetCell;
                  const cell = formatCellDisplay(addr);
                  return (
                    <td
                      key={addr}
                      onClick={() => handleCellClick(addr)}
                      title={
                        isTarget
                          ? `Celda objetivo (${addr})`
                          : `Clic para insertar ${addr} en la fórmula`
                      }
                      className={`border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-mono cursor-pointer transition-colors ${
                        row === 1
                          ? 'font-bold bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-center'
                          : isTarget
                            ? 'bg-emerald-50/90 dark:bg-emerald-950/40 ring-2 ring-inset ring-[#107C41] font-bold text-center'
                            : 'hover:bg-blue-50/60 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200 text-center'
                      }`}
                    >
                      {cell.isError ? (
                        <span className="text-rose-600 dark:text-rose-400 font-bold">
                          {cell.text}
                        </span>
                      ) : cell.text !== '' ? (
                        <span className="tabular-nums">{cell.text}</span>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700">
                          {isTarget ? '?' : ''}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Feedback inmediato + casos de validación */}
      {validation && (
        <div
          aria-live="polite"
          className={`rounded-xl border p-4 space-y-3 ${
            validation.valid
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30'
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {validation.valid ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div className="space-y-1">
                <p
                  className={`text-sm font-bold ${
                    validation.valid
                      ? 'text-emerald-900 dark:text-emerald-200'
                      : 'text-rose-900 dark:text-rose-200'
                  }`}
                >
                  {validation.feedback}
                </p>
                {validation.valid && currentSavedScore && (
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                    Puntos obtenidos en este reto: +{currentSavedScore.earnedPoints} pts
                  </p>
                )}
              </div>
            </div>

            {validation.valid && currentIdx + 1 < totalChallenges && (
              <button
                type="button"
                onClick={() => selectChallenge(currentIdx + 1)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] hover:bg-emerald-700 px-4 py-1.5 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Siguiente reto</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {validation.caseResults.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {validation.caseResults.map((tc) => (
                <div
                  key={tc.label}
                  className={`rounded-lg border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
                    tc.passed
                      ? 'border-emerald-200 dark:border-emerald-800/80 bg-white/90 dark:bg-slate-900/70 text-emerald-800 dark:text-emerald-300'
                      : 'border-rose-200 dark:border-rose-800/80 bg-white/90 dark:bg-slate-900/70 text-rose-800 dark:text-rose-300'
                  }`}
                >
                  <span className="truncate font-medium">{tc.label}</span>
                  <span className="font-mono font-bold shrink-0">
                    {tc.passed ? `✓ ${String(tc.actual)}` : `✕ ${String(tc.actual)}`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Resumen al completar los 10 retos */}
      {allCompleted && (
        <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50/90 dark:bg-emerald-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-[#107C41] dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-extrabold text-emerald-900 dark:text-emerald-100">
                ¡Completaste los {totalChallenges} retos de fórmulas =SI()!
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 tabular-nums">
                Puntuación total acumulada: <strong>{earnedTotalPoints} / {maxTotalPoints} puntos</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAll}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-[#107C41] hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Practicar de nuevo</span>
          </button>
        </div>
      )}
    </section>
  );
};

export default ExcelChallengeSimulator;
