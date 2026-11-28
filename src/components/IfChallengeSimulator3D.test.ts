import { describe, expect, it } from 'vitest';
import {
  CURATED_SI_CHALLENGES,
  TOTAL_SI_CHALLENGES,
  evaluateIfChallenge,
  generateRandomSiChallenges,
  getRankForScore,
} from './IfChallengeSimulator3D';

describe('IfChallengeSimulator3D challenge bank & logic', () => {
  it('contains exactly 10 curated challenges covering all 6 comparison operators', () => {
    expect(CURATED_SI_CHALLENGES).toHaveLength(TOTAL_SI_CHALLENGES);
    expect(TOTAL_SI_CHALLENGES).toBe(10);

    const operators = new Set(CURATED_SI_CHALLENGES.map((c) => c.operator));
    expect(operators).toEqual(new Set(['=', '>', '<', '>=', '<=', '<>']));
  });

  it('evaluates challenge #1 (23 >= 47) as false and boundary cases accurately', () => {
    const first = CURATED_SI_CHALLENGES[0];
    expect(first.boxValue).toBe(23);
    expect(first.operator).toBe('>=');
    expect(first.targetValue).toBe(47);
    expect(evaluateIfChallenge(first.boxValue, first.operator, first.targetValue)).toBe(false);

    expect(evaluateIfChallenge(70, '>=', 70)).toBe(true);
    expect(evaluateIfChallenge(50, '>', 50)).toBe(false);
    expect(evaluateIfChallenge(40, '<>', 40)).toBe(false);
    expect(evaluateIfChallenge(0, '<>', 10)).toBe(true);
    expect(evaluateIfChallenge(95, '<=', 95)).toBe(true);
    expect(evaluateIfChallenge(100, '<', 100)).toBe(false);
    expect(evaluateIfChallenge(12, '=', 12)).toBe(true);
  });

  it('generates 10 randomized challenges with sequential IDs and valid evaluations', () => {
    const generated = generateRandomSiChallenges(10);
    expect(generated).toHaveLength(10);
    expect(generated.map((c) => c.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const ch of generated) {
      const result = evaluateIfChallenge(ch.boxValue, ch.operator, ch.targetValue);
      expect(typeof result).toBe('boolean');
      expect(ch.explanation).toContain(result ? 'Verdadero' : 'Falso');
    }
  });

  it('computes progressive ranks based on points and streak', () => {
    expect(getRankForScore(0, 0).label).toBe('Novato');
    expect(getRankForScore(3, 1).label).toBe('Aprendiz');
    expect(getRankForScore(6, 2).label).toBe('Analista');
    expect(getRankForScore(9, 0).label).toBe('Experto =SI()');
    expect(getRankForScore(2, 7).label).toBe('Experto =SI()');
  });
});
