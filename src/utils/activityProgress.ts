export interface StoredActivityResult {
  activityId: string;
  status: 'completed' | 'in-progress' | 'failed';
  bestScore: number;
  attempts: number;
  xpEarned: number;
  completedAt?: string;
  updatedAt: string;
  data?: Record<string, unknown>;
}

const keyFor = (userId: string, courseId: string, lessonId: string, activityId: string) =>
  `dba_act_${userId}_${courseId}_${lessonId}_${activityId}`;

export function loadActivityResult(userId: string, courseId: string, lessonId: string, activityId: string): StoredActivityResult | null {
  try {
    const raw = localStorage.getItem(keyFor(userId, courseId, lessonId, activityId));
    return raw ? (JSON.parse(raw) as StoredActivityResult) : null;
  } catch { return null; }
}

export function saveActivityResult(userId: string, courseId: string, lessonId: string, result: StoredActivityResult) {
  try {
    localStorage.setItem(keyFor(userId, courseId, lessonId, result.activityId), JSON.stringify(result));
  } catch { /* ignore */ }
}

export function addXp(userId: string, courseId: string, delta: number): number {
  const k = `dba_xp_${userId}_${courseId}`;
  try {
    const prev = Number(localStorage.getItem(k) || '0') || 0;
    const next = Math.max(0, prev + delta);
    localStorage.setItem(k, String(next));
    return next;
  } catch { return 0; }
}

export function getXp(userId: string, courseId: string): number {
  try { return Number(localStorage.getItem(`dba_xp_${userId}_${courseId}`) || '0') || 0; } catch { return 0; }
}

export const DEFAULT_LEVELS = [
  { id: 'l1', name: 'Novato', minXp: 0, icon: '🌱' },
  { id: 'l2', name: 'Aprendiz', minXp: 100, icon: '📘' },
  { id: 'l3', name: 'Practicante', minXp: 250, icon: '⚡' },
  { id: 'l4', name: 'Experto', minXp: 500, icon: '🎯' },
  { id: 'l5', name: 'Maestro', minXp: 1000, icon: '🏆' },
];

export function getLevel(totalXp: number, levels = DEFAULT_LEVELS) {
  let current = levels[0];
  for (const l of levels) { if (totalXp >= l.minXp) current = l; }
  const idx = levels.findIndex(l => l.id === current.id);
  const next = levels[idx + 1] || null;
  const progress = next ? Math.min(100, ((totalXp - current.minXp) / (next.minXp - current.minXp)) * 100) : 100;
  return { current, next, progress, totalXp };
}
