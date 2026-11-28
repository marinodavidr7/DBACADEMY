import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Award,
  Check,
  ClipboardList,
  Clock,
  Flame,
  RotateCcw,
  Shield,
  Shuffle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { evaluateComparison, type ComparisonOperator } from './LogicOperatorSimulator';

export interface IfChallengeItem {
  id: number;
  boxValue: number;
  operator: ComparisonOperator;
  targetValue: number;
  trueLabel: string;
  falseLabel: string;
  explanation: string;
  contextTag: string;
}

export interface ChallengeHistoryEntry {
  challengeNumber: number;
  boxValue: number;
  operator: ComparisonOperator;
  targetValue: number;
  expected: boolean;
  userAnswer: boolean | null;
  isCorrect: boolean;
  timedOut: boolean;
  explanation: string;
}

export const TOTAL_SI_CHALLENGES = 10;
export const CHALLENGE_DURATION_SECONDS = 15;

export const CURATED_SI_CHALLENGES: IfChallengeItem[] = [
  {
    id: 1,
    boxValue: 23,
    operator: '>=',
    targetValue: 47,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Mayor o igual (>=)',
    explanation: '23 no es mayor ni igual que 47; la prueba lógica devuelve Falso.',
  },
  {
    id: 2,
    boxValue: 85,
    operator: '>',
    targetValue: 70,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Mayor estricto (>)',
    explanation: '85 es estrictamente mayor que 70; se ejecuta el valor verdadero.',
  },
  {
    id: 3,
    boxValue: 70,
    operator: '>=',
    targetValue: 70,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Límite exacto (>=)',
    explanation: 'El operador >= incluye la igualdad: 70 >= 70 evalúa como Verdadero.',
  },
  {
    id: 4,
    boxValue: 50,
    operator: '>',
    targetValue: 50,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Límite estricto (>)',
    explanation: '50 no es estrictamente mayor que 50; con > el resultado es Falso.',
  },
  {
    id: 5,
    boxValue: 18,
    operator: '<',
    targetValue: 25,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Menor estricto (<)',
    explanation: '18 está por debajo de 25; la condición < se cumple (Verdadero).',
  },
  {
    id: 6,
    boxValue: 12,
    operator: '=',
    targetValue: 12,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Igualdad (=)',
    explanation: 'En Excel el signo = compara igualdad exacta: 12 = 12 es Verdadero.',
  },
  {
    id: 7,
    boxValue: 40,
    operator: '<>',
    targetValue: 40,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Distinto de (<>)',
    explanation: 'El operador <> pregunta si son distintos; como 40 y 40 son iguales, da Falso.',
  },
  {
    id: 8,
    boxValue: 95,
    operator: '<=',
    targetValue: 95,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Menor o igual (<=)',
    explanation: 'El operador <= acepta valores menores o iguales: 95 <= 95 es Verdadero.',
  },
  {
    id: 9,
    boxValue: 0,
    operator: '<>',
    targetValue: 10,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Diferencia (<>)',
    explanation: '0 es diferente de 10; por lo tanto 0 <> 10 resulta Verdadero.',
  },
  {
    id: 10,
    boxValue: 100,
    operator: '<',
    targetValue: 100,
    trueLabel: 'Verdadero',
    falseLabel: 'Falso',
    contextTag: 'Caso límite (<)',
    explanation: '100 no es menor que 100; si quisieras incluir 100 usarías <=.',
  },
];

export function evaluateIfChallenge(
  boxValue: number,
  operator: ComparisonOperator,
  targetValue: number
): boolean {
  return evaluateComparison(boxValue, operator, targetValue);
}

export function getRankForScore(points: number, streak: number): {
  label: string;
  toneClass: string;
} {
  if (points >= 9 || streak >= 7) {
    return {
      label: 'Experto =SI()',
      toneClass:
        'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300',
    };
  }
  if (points >= 6 || streak >= 4) {
    return {
      label: 'Analista',
      toneClass:
        'border-blue-300 dark:border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
    };
  }
  if (points >= 3 || streak >= 2) {
    return {
      label: 'Aprendiz',
      toneClass:
        'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300',
    };
  }
  return {
    label: 'Novato',
    toneClass:
      'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200',
  };
}

export function generateRandomSiChallenges(
  count: number = TOTAL_SI_CHALLENGES
): IfChallengeItem[] {
  const ops: ComparisonOperator[] = ['>=', '>', '<=', '<', '=', '<>'];
  const items: IfChallengeItem[] = [];
  for (let i = 0; i < count; i++) {
    const op = ops[i % ops.length];
    const target = 10 + Math.floor(Math.random() * 85);
    const roll = Math.random();
    let box = target;
    if (roll < 0.32) {
      box = target; // boundary check
    } else if (roll < 0.66) {
      box = Math.max(0, target - (1 + Math.floor(Math.random() * 28)));
    } else {
      box = Math.min(120, target + (1 + Math.floor(Math.random() * 28)));
    }
    const expected = evaluateIfChallenge(box, op, target);
    items.push({
      id: i + 1,
      boxValue: box,
      operator: op,
      targetValue: target,
      trueLabel: 'Verdadero',
      falseLabel: 'Falso',
      contextTag: `Operador ${op}`,
      explanation: `${box} ${op} ${target} evalúa como ${expected ? 'Verdadero' : 'Falso'}.`,
    });
  }
  // Fisher-Yates shuffle while re-indexing id 1..count
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items.map((item, idx) => ({ ...item, id: idx + 1 }));
}

type AnimationPhase = 'entering' | 'waiting' | 'routing' | 'finished';

interface SceneControllerState {
  phase: AnimationPhase;
  boxValue: number;
  targetX: number;
  targetZ: number;
  crateX: number;
  crateZ: number;
  crateRotY: number;
  laserHue: 'idle' | 'true' | 'false';
  flashTimer: number;
  beltSpeed: number;
}

const _tmpMatrix = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3(1, 1, 1);

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function drawCrateNumberCanvas(
  canvas: HTMLCanvasElement,
  value: number,
  accentColor: string
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Warm corrugated amber surface
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#fbbf24');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle recessed border frame
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(14, 14, w - 28, h - 28);

  // Center numeric label with crisp shadow for readability
  ctx.font = '800 116px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(120, 53, 15, 0.35)';
  ctx.fillText(String(value), w / 2 + 3, h / 2 + 5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(value), w / 2, h / 2);
}

function createSignCanvasTexture(
  label: string,
  textColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 72px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.strokeText(label, canvas.width / 2, canvas.height / 2);
    ctx.fillStyle = textColor;
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
    grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.2)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function playFeedbackTone(kind: 'correct' | 'wrong' | 'arrive', muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (kind === 'correct') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (kind === 'wrong') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(155, now + 0.18);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.27);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(392, now);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.start(now);
      osc.stop(now + 0.13);
    }
    osc.onended = () => {
      void ctx.close().catch(() => undefined);
    };
  } catch {
    // Ignore audio context autoplay errors
  }
}

export interface IfChallengeSimulator3DProps {
  onInteract?: () => void;
  className?: string;
}

/**
 * Simulador 3D interactivo "El Desafío de =SI()" con 10 retos de operadores de comparación.
 * Construido de forma modular con Three.js + React, pensado para la sección teórica de Excel Intermedio.
 */
export const IfChallengeSimulator3D: React.FC<IfChallengeSimulator3DProps> = ({
  onInteract,
  className = '',
}) => {
  const [challenges, setChallenges] = useState<IfChallengeItem[]>(() => CURATED_SI_CHALLENGES);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [secondsLeft, setSecondsLeft] = useState<number>(CHALLENGE_DURATION_SECONDS);
  const [phase, setPhase] = useState<AnimationPhase>('entering');
  const [history, setHistory] = useState<ChallengeHistoryEntry[]>([]);
  const [lastFeedback, setLastFeedback] = useState<{
    isCorrect: boolean;
    timedOut: boolean;
    expected: boolean;
    message: string;
  } | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<boolean>(false);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const updateCrateNumberFnRef = useRef<((val: number, accent?: string) => void) | null>(null);
  const mutedRef = useRef<boolean>(muted);
  mutedRef.current = muted;

  const sceneStateRef = useRef<SceneControllerState>({
    phase: 'entering',
    boxValue: CURATED_SI_CHALLENGES[0].boxValue,
    targetX: 0,
    targetZ: 0,
    crateX: 0,
    crateZ: -5.8,
    crateRotY: 0,
    laserHue: 'idle',
    flashTimer: 0,
    beltSpeed: 2.2,
  });

  const currentChallenge = challenges[currentIdx] ?? challenges[0];
  const rank = useMemo(() => getRankForScore(score, streak), [score, streak]);
  const isFinished = phase === 'finished';

  // Sincronizar textura y destino cuando cambia el reto actual
  useEffect(() => {
    if (isFinished) return;
    const ch = challenges[currentIdx];
    if (!ch) return;
    sceneStateRef.current.phase = 'entering';
    sceneStateRef.current.boxValue = ch.boxValue;
    sceneStateRef.current.crateX = 0;
    sceneStateRef.current.crateZ = -5.8;
    sceneStateRef.current.targetX = 0;
    sceneStateRef.current.targetZ = 0;
    sceneStateRef.current.crateRotY = 0;
    sceneStateRef.current.laserHue = 'idle';
    sceneStateRef.current.beltSpeed = 2.4;
    updateCrateNumberFnRef.current?.(ch.boxValue, '#92400e');
    setPhase('entering');
    setSecondsLeft(CHALLENGE_DURATION_SECONDS);
    setLastFeedback(null);

    const arriveTimer = window.setTimeout(() => {
      setPhase((prev) => (prev === 'entering' ? 'waiting' : prev));
      if (sceneStateRef.current.phase === 'entering') {
        sceneStateRef.current.phase = 'waiting';
        sceneStateRef.current.beltSpeed = 0.25;
        playFeedbackTone('arrive', mutedRef.current);
      }
    }, 650);

    return () => window.clearTimeout(arriveTimer);
  }, [currentIdx, challenges, isFinished]);

  const resolveChallenge = useCallback(
    (userAnswer: boolean | null, timedOut: boolean) => {
      if (phase !== 'waiting' && phase !== 'entering') return;
      const ch = challenges[currentIdx];
      if (!ch) return;

      const expected = evaluateIfChallenge(ch.boxValue, ch.operator, ch.targetValue);
      const isCorrect = !timedOut && userAnswer === expected;

      playFeedbackTone(isCorrect ? 'correct' : 'wrong', mutedRef.current);

      setPhase('routing');
      sceneStateRef.current.phase = 'routing';
      sceneStateRef.current.targetX = expected ? 6.2 : -6.2;
      sceneStateRef.current.targetZ = 0;
      sceneStateRef.current.laserHue = expected ? 'true' : 'false';
      sceneStateRef.current.flashTimer = 1.0;
      sceneStateRef.current.beltSpeed = 3.6;

      updateCrateNumberFnRef.current?.(
        ch.boxValue,
        isCorrect ? '#047857' : '#b91c1c'
      );

      if (isCorrect) {
        setScore((s) => s + 1);
        setStreak((st) => {
          const next = st + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
      } else {
        setStreak(0);
      }

      const expectedWord = expected ? 'VERDADERO' : 'FALSO';
      setLastFeedback({
        isCorrect,
        timedOut,
        expected,
        message: isCorrect
          ? `¡Correcto! ${ch.boxValue} ${ch.operator} ${ch.targetValue} es ${expectedWord}.`
          : timedOut
            ? `Tiempo agotado: ${ch.boxValue} ${ch.operator} ${ch.targetValue} pasa a ${expectedWord}.`
            : `Incorrecto: ${ch.boxValue} ${ch.operator} ${ch.targetValue} es ${expectedWord}.`,
      });

      setHistory((prev) => [
        {
          challengeNumber: currentIdx + 1,
          boxValue: ch.boxValue,
          operator: ch.operator,
          targetValue: ch.targetValue,
          expected,
          userAnswer,
          isCorrect,
          timedOut,
          explanation: ch.explanation,
        },
        ...prev,
      ]);

      onInteract?.();
    },
    [phase, challenges, currentIdx, onInteract]
  );

  // Temporizador por reto
  useEffect(() => {
    if (phase !== 'waiting') return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          resolveChallenge(null, true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, resolveChallenge]);

  // Avance automático tras mostrar animación en la cinta
  useEffect(() => {
    if (phase !== 'routing') return;
    const advanceTimer = window.setTimeout(() => {
      if (currentIdx + 1 >= challenges.length) {
        setPhase('finished');
        sceneStateRef.current.phase = 'finished';
        sceneStateRef.current.beltSpeed = 0;
      } else {
        setCurrentIdx((idx) => idx + 1);
      }
    }, 1350);
    return () => window.clearTimeout(advanceTimer);
  }, [phase, currentIdx, challenges.length]);

  // Atajos de teclado (V / Flecha derecha = Verdadero, F / Flecha izquierda = Falso)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'waiting') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'v' || e.key === 'V' || e.key === 'ArrowRight') {
        e.preventDefault();
        resolveChallenge(true, false);
      } else if (e.key === 'f' || e.key === 'F' || e.key === 'ArrowLeft') {
        e.preventDefault();
        resolveChallenge(false, false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase, resolveChallenge]);

  const handleRestart = useCallback((randomized: boolean) => {
    const nextDeck = randomized
      ? generateRandomSiChallenges(TOTAL_SI_CHALLENGES)
      : CURATED_SI_CHALLENGES;
    setChallenges(nextDeck);
    setCurrentIdx(0);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setHistory([]);
    setLastFeedback(null);
    setSecondsLeft(CHALLENGE_DURATION_SECONDS);
    setPhase('entering');
  }, []);

  // Escena Three.js montada una sola vez en ref dedicado
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 300);
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xdce5f2);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(0xdce5f2, 16, 36);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(0, 4.4, 7.6);
    const defaultTarget = new THREE.Vector3(0, 0.65, -0.35);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 14.5;
    controls.minPolarAngle = 0.25;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.update();

    resetCameraFnRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Iluminación de estudio de 3 puntos
    const hemiLight = new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 0.9);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(5.5, 9.5, 6.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 28;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.7);
    rimLight.position.set(-6, 5, -7);
    scene.add(rimLight);

    // Rastreo de recursos para dispose limpio
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    // Suelo de estudio
    const floorGeo = track(new THREE.PlaneGeometry(60, 60));
    const floorMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xdce5f2,
        roughness: 0.92,
        metalness: 0.02,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Materiales metálicos y de cintas
    const steelMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.32,
        metalness: 0.75,
      })
    );
    const padMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.62,
        metalness: 0.25,
      })
    );
    const incomingBeltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.8,
        metalness: 0.08,
      })
    );
    const falseBeltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf87171,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const trueBeltMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x4ade80,
        roughness: 0.72,
        metalness: 0.05,
      })
    );

    // Plataforma central del escáner
    const centerPad = new THREE.Mesh(track(new THREE.BoxGeometry(2.5, 0.14, 2.5)), padMat);
    centerPad.position.set(0, 0.07, 0);
    centerPad.receiveShadow = true;
    scene.add(centerPad);

    const padTrim = new THREE.Mesh(track(new THREE.BoxGeometry(2.62, 0.06, 2.62)), steelMat);
    padTrim.position.set(0, 0.03, 0);
    scene.add(padTrim);

    // Cinta entrante (-Z -> 0)
    const incomingTrack = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.7, 0.08, 9.0)),
      incomingBeltMat
    );
    incomingTrack.position.set(0, 0.04, -5.7);
    incomingTrack.receiveShadow = true;
    scene.add(incomingTrack);

    const railGeo = track(new THREE.BoxGeometry(0.08, 0.14, 9.0));
    const railL = new THREE.Mesh(railGeo, steelMat);
    railL.position.set(-0.9, 0.07, -5.7);
    const railR = new THREE.Mesh(railGeo, steelMat);
    railR.position.set(0.9, 0.07, -5.7);
    scene.add(railL, railR);

    // Slats animados de la cinta de entrada (InstancedMesh)
    const SLAT_COUNT = 16;
    const slatGeo = track(new THREE.BoxGeometry(1.52, 0.02, 0.12));
    const slatMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.65,
        metalness: 0.2,
      })
    );
    const slatsMesh = new THREE.InstancedMesh(slatGeo, slatMat, SLAT_COUNT);
    slatsMesh.frustumCulled = false;
    scene.add(slatsMesh);

    // Ramal FALSO (-X) y VERDADERO (+X)
    const branchGeo = track(new THREE.BoxGeometry(9.0, 0.08, 1.7));
    const falseBranch = new THREE.Mesh(branchGeo, falseBeltMat);
    falseBranch.position.set(-5.7, 0.04, 0);
    falseBranch.receiveShadow = true;
    scene.add(falseBranch);

    const trueBranch = new THREE.Mesh(branchGeo, trueBeltMat);
    trueBranch.position.set(5.7, 0.04, 0);
    trueBranch.receiveShadow = true;
    scene.add(trueBranch);

    const sideRailGeo = track(new THREE.BoxGeometry(9.0, 0.12, 0.07));
    [-0.9, 0.9].forEach((zOff) => {
      const fRail = new THREE.Mesh(sideRailGeo, steelMat);
      fRail.position.set(-5.7, 0.06, zOff);
      const tRail = new THREE.Mesh(sideRailGeo, steelMat);
      tRail.position.set(5.7, 0.06, zOff);
      scene.add(fRail, tRail);
    });

    // Etiquetas 3D FALSO y VERDADERO sobre los ramales
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
    const falseSignTex = track(createSignCanvasTexture('FALSO', '#dc2626', maxAniso));
    const trueSignTex = track(createSignCanvasTexture('VERDADERO', '#16a34a', maxAniso));
    const signGeo = track(new THREE.PlaneGeometry(3.2, 0.8));

    const falseSign = new THREE.Mesh(
      signGeo,
      track(
        new THREE.MeshBasicMaterial({
          map: falseSignTex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    falseSign.position.set(-3.1, 1.85, -1.35);
    falseSign.rotation.x = -0.25;
    scene.add(falseSign);

    const trueSign = new THREE.Mesh(
      signGeo,
      track(
        new THREE.MeshBasicMaterial({
          map: trueSignTex,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );
    trueSign.position.set(3.1, 1.85, -1.35);
    trueSign.rotation.x = -0.25;
    scene.add(trueSign);

    // Arco del Escáner Óptico (modelo compuesto de 6+ piezas)
    const archGroup = new THREE.Group();
    const archBlueMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    const postGeo = track(new THREE.BoxGeometry(0.28, 2.2, 0.34));
    const leftPost = new THREE.Mesh(postGeo, archBlueMat);
    leftPost.position.set(-1.12, 1.15, 0);
    leftPost.castShadow = true;

    const rightPost = new THREE.Mesh(postGeo, archBlueMat);
    rightPost.position.set(1.12, 1.15, 0);
    rightPost.castShadow = true;

    const footGeo = track(new THREE.BoxGeometry(0.42, 0.14, 0.5));
    const leftFoot = new THREE.Mesh(footGeo, steelMat);
    leftFoot.position.set(-1.12, 0.14, 0);
    const rightFoot = new THREE.Mesh(footGeo, steelMat);
    rightFoot.position.set(1.12, 0.14, 0);

    const topBeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.6, 0.34, 0.42)),
      archBlueMat
    );
    topBeam.position.set(0, 2.28, 0);
    topBeam.castShadow = true;

    const emitterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: new THREE.Color(0x0284c7),
        emissiveIntensity: 1.6,
        roughness: 0.18,
        metalness: 0.2,
      })
    );
    const emitterBar = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.9, 0.08, 0.18)),
      emitterMat
    );
    emitterBar.position.set(0, 2.09, 0);

    const laserSheetMat = track(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.18,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const laserSheet = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.86, 1.95)),
      laserSheetMat
    );
    laserSheet.position.set(0, 1.1, 0);

    archGroup.add(leftPost, rightPost, leftFoot, rightFoot, topBeam, emitterBar, laserSheet);
    scene.add(archGroup);

    // Caja 3D compuesta (6+ piezas + textura dinámica de número)
    const crateGroup = new THREE.Group();
    const crateCanvas = document.createElement('canvas');
    crateCanvas.width = 256;
    crateCanvas.height = 256;
    drawCrateNumberCanvas(crateCanvas, sceneStateRef.current.boxValue, '#92400e');

    const crateNumTex = track(new THREE.CanvasTexture(crateCanvas));
    crateNumTex.colorSpace = THREE.SRGBColorSpace;
    crateNumTex.anisotropy = maxAniso;

    updateCrateNumberFnRef.current = (val: number, accent = '#92400e') => {
      drawCrateNumberCanvas(crateCanvas, val, accent);
      crateNumTex.needsUpdate = true;
    };

    const crateSideMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        roughness: 0.36,
        metalness: 0.08,
      })
    );
    const crateFaceMat = track(
      new THREE.MeshStandardMaterial({
        map: crateNumTex,
        roughness: 0.32,
        metalness: 0.05,
      })
    );

    const crateBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.06, 1.06, 1.06)),
      [
        crateFaceMat,
        crateFaceMat,
        crateFaceMat,
        crateSideMat,
        crateFaceMat,
        crateSideMat,
      ]
    );
    crateBody.position.set(0, 0.53, 0);
    crateBody.castShadow = true;
    crateBody.receiveShadow = true;
    crateGroup.add(crateBody);

    const bumperMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.72,
        metalness: 0.25,
      })
    );
    const cornerGeo = track(new THREE.BoxGeometry(0.11, 1.08, 0.11));
    [
      [-0.51, -0.51],
      [0.51, -0.51],
      [-0.51, 0.51],
      [0.51, 0.51],
    ].forEach(([cx, cz]) => {
      const bumper = new THREE.Mesh(cornerGeo, bumperMat);
      bumper.position.set(cx, 0.54, cz);
      crateGroup.add(bumper);
    });

    crateGroup.position.set(0, 0.14, sceneStateRef.current.crateZ);
    scene.add(crateGroup);

    // Sombra de contacto suave bajo la caja
    const contactShadowTex = track(createContactShadowTexture());
    const contactShadow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.55, 1.55)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        })
      )
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.155, sceneStateRef.current.crateZ);
    scene.add(contactShadow);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize responsive mediante ResizeObserver
    const handleResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 280);
      const h = Math.max(container.clientHeight, 260);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const handleContextRestored = () => {
      setWebglError(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    let frameId = 0;
    let disposed = false;
    let beltOffset = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const pollSync = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(pollSync, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(pollSync, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      const st = sceneStateRef.current;

      // Suavizado exponencial de posición de caja
      const dampLambda = st.phase === 'routing' ? 5.2 : 6.8;
      st.crateX = THREE.MathUtils.damp(st.crateX, st.targetX, dampLambda, delta);
      st.crateZ = THREE.MathUtils.damp(st.crateZ, st.targetZ, dampLambda, delta);

      const targetRot =
        st.phase === 'routing' ? (st.targetX > 0 ? -0.14 : 0.14) : 0;
      st.crateRotY = THREE.MathUtils.damp(st.crateRotY, targetRot, 5.5, delta);

      const bob =
        st.phase === 'waiting' ? Math.sin(elapsed * 3.4) * 0.025 : 0;
      crateGroup.position.set(st.crateX, 0.14 + Math.max(0, bob), st.crateZ);
      crateGroup.rotation.y = st.crateRotY;
      crateGroup.visible = st.phase !== 'finished';

      contactShadow.position.set(st.crateX, 0.155, st.crateZ);
      contactShadow.visible = st.phase !== 'finished';

      // Cinta transportadora animada
      beltOffset = (beltOffset + delta * st.beltSpeed) % 0.6;
      for (let i = 0; i < SLAT_COUNT; i++) {
        const z = -9.9 + i * 0.6 + beltOffset;
        _tmpPos.set(0, 0.085, z);
        _tmpMatrix.compose(_tmpPos, _tmpQuat, _tmpScale);
        slatsMesh.setMatrixAt(i, _tmpMatrix);
      }
      slatsMesh.instanceMatrix.needsUpdate = true;

      // Estado óptico del escáner
      if (st.laserHue === 'true') {
        emitterMat.color.setHex(0x4ade80);
        emitterMat.emissive.setHex(0x16a34a);
        laserSheetMat.color.setHex(0x22c55e);
        laserSheetMat.opacity = 0.28;
      } else if (st.laserHue === 'false') {
        emitterMat.color.setHex(0xf87171);
        emitterMat.emissive.setHex(0xdc2626);
        laserSheetMat.color.setHex(0xef4444);
        laserSheetMat.opacity = 0.28;
      } else {
        emitterMat.color.setHex(0x38bdf8);
        emitterMat.emissive.setHex(0x0284c7);
        laserSheetMat.color.setHex(0x38bdf8);
        laserSheetMat.opacity = 0.14 + Math.sin(elapsed * 4.5) * 0.05;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = window.requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      aria-label="Simulador 3D El Desafío de =SI()"
      data-testid="if-challenge-simulator-3d"
      className={`w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm ${className}`}
    >
      <div className="flex flex-col lg:flex-row">
        {/* Zona principal: cabecera, barra de fórmula, controles y escenario 3D */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 space-y-4">
          {/* Cabecera */}
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white font-mono font-extrabold text-base flex items-center justify-center shrink-0 shadow-sm">
                fx
              </div>
              <div className="min-w-0">
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-tight text-balance">
                  El Desafío de{' '}
                  <span className="font-mono text-emerald-700 dark:text-emerald-400">
                    =SI()
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  10 retos interactivos de operadores de comparación
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                title={muted ? 'Activar sonido' : 'Silenciar sonido'}
                aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => handleRestart(false)}
                title="Reiniciar los 10 retos"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors min-h-[36px] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reiniciar</span>
              </button>
            </div>
          </header>

          {/* Indicadores de progreso y racha */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span>Reto:</span>
              <strong className="text-slate-900 dark:text-white">
                {Math.min(currentIdx + 1, TOTAL_SI_CHALLENGES)} / {TOTAL_SI_CHALLENGES}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              <span>Puntos:</span>
              <strong className="text-emerald-700 dark:text-emerald-400">
                {score} / {TOTAL_SI_CHALLENGES}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{secondsLeft} s</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Racha: {streak}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold ${rank.toneClass}`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{rank.label}</span>
            </span>
          </div>

          {/* Barra de fórmula =SI() */}
          {!isFinished && currentChallenge && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 px-3.5 py-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 font-mono text-sm sm:text-base">
              <span className="font-bold text-slate-800 dark:text-slate-100">=SI(</span>
              <span
                title={`Valor actual de la caja: ${currentChallenge.boxValue}`}
                className="rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 font-bold text-blue-700 dark:text-blue-300 tabular-nums"
              >
                [Caja: {currentChallenge.boxValue}]
              </span>
              <span className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1 font-extrabold text-slate-900 dark:text-white">
                {currentChallenge.operator}
              </span>
              <span className="rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2.5 py-1 font-bold text-slate-900 dark:text-white tabular-nums">
                {currentChallenge.targetValue}
              </span>
              <span className="font-bold text-slate-500">;</span>
              <span className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300">
                &quot;{currentChallenge.trueLabel}&quot;
              </span>
              <span className="font-bold text-slate-500">;</span>
              <span className="rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1 font-bold text-rose-700 dark:text-rose-300">
                &quot;{currentChallenge.falseLabel}&quot;
              </span>
              <span className="font-bold text-slate-800 dark:text-slate-100">)</span>
            </div>
          )}

          {/* Botones de decisión VERDADERO / FALSO */}
          {!isFinished ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={phase !== 'waiting'}
                onClick={() => resolveChallenge(true, false)}
                className="min-w-[168px] min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed text-white font-extrabold text-sm tracking-wide inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                <span>VERDADERO</span>
              </button>
              <button
                type="button"
                disabled={phase !== 'waiting'}
                onClick={() => resolveChallenge(false, false)}
                className="min-w-[168px] min-h-[44px] px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 active:scale-[0.98] disabled:opacity-55 disabled:cursor-not-allowed text-white font-extrabold text-sm tracking-wide inline-flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <X className="w-4 h-4 stroke-[3]" aria-hidden="true" />
                <span>FALSO</span>
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/80 dark:bg-emerald-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-sm font-extrabold text-emerald-800 dark:text-emerald-200">
                  <Award className="w-4 h-4" aria-hidden="true" />
                  <span>¡Completaste los {TOTAL_SI_CHALLENGES} retos de =SI()!</span>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                  Puntuación final: <strong>{score} / {TOTAL_SI_CHALLENGES}</strong> · Mejor racha:{' '}
                  <strong>{bestStreak}</strong> · Nivel alcanzado: <strong>{rank.label}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRestart(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-bold text-white transition-colors min-h-[40px] whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Repetir 10 retos</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRestart(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 px-4 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 transition-colors min-h-[40px] whitespace-nowrap shrink-0"
                >
                  <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>10 retos aleatorios</span>
                </button>
              </div>
            </div>
          )}

          {/* Escenario 3D Three.js */}
          <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#dce5f2] h-[330px] sm:h-[380px]">
            <div ref={mountRef} className="w-full h-full" />

            {/* Respaldo si WebGL falla */}
            {webglError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center space-y-2">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  Vista previa 2D del escáner =SI()
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Caja actual: <strong className="font-mono">{currentChallenge?.boxValue}</strong> — Usa los botones VERDADERO o FALSO arriba para resolver los 10 retos.
                </p>
              </div>
            )}

            {/* Indicador discreto de cámara (sin backdrop-filter sobre WebGL) */}
            <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => resetCameraFnRef.current?.()}
                title="Restablecer vista de cámara"
                className="rounded-lg border border-slate-300 bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm hover:bg-white transition-colors"
              >
                Arrastra para rotar la cámara
              </button>
            </div>

            {/* Retroalimentación inmediata del reto */}
            {lastFeedback && (
              <div
                aria-live="polite"
                className={`absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:max-w-md z-10 rounded-xl border px-3.5 py-2.5 text-xs font-bold shadow-md flex items-center gap-2 ${
                  lastFeedback.isCorrect
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-rose-600 border-rose-500 text-white'
                }`}
              >
                {lastFeedback.isCorrect ? (
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <X className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{lastFeedback.message}</span>
              </div>
            )}
          </div>
        </div>

        {/* Panel derecho: Historial y guía de juego */}
        <aside className="w-full lg:w-72 xl:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 flex flex-col">
          <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-800 dark:text-slate-100">
              <ClipboardList className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Historial</span>
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {history.length} / {TOTAL_SI_CHALLENGES}
            </span>
          </div>

          <div className="bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/80 dark:border-amber-900/50 px-4 py-3 space-y-1">
            <p className="text-xs font-extrabold text-slate-800 dark:text-amber-200">
              ¿Cómo jugar?
            </p>
            <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-0.5 list-decimal list-inside">
              <li>Una caja llegará al escáner.</li>
              <li>Lee la fórmula arriba.</li>
              <li>Haz clic antes de que pase.</li>
            </ol>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[360px] lg:max-h-[470px] divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {history.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                Responde el reto #1 para registrar tu historial de evaluación lógica.
              </div>
            ) : (
              history.map((entry) => (
                <div key={entry.challengeNumber} className="p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      Reto #{entry.challengeNumber}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        entry.isCorrect
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {entry.isCorrect ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Correcto</span>
                        </>
                      ) : entry.timedOut ? (
                        <>
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          <span>Tiempo</span>
                        </>
                      ) : (
                        <>
                          <X className="w-3 h-3" aria-hidden="true" />
                          <span>Incorrecto</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="font-mono text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                    =SI({entry.boxValue} {entry.operator} {entry.targetValue}) →{' '}
                    <span
                      className={
                        entry.expected
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }
                    >
                      {entry.expected ? 'VERDADERO' : 'FALSO'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    {entry.explanation}
                  </p>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>
    </section>
  );
};

export default IfChallengeSimulator3D;
