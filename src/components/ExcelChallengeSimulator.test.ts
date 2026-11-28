import { describe, expect, it } from 'vitest';
import {
  EXCEL_SI_CHALLENGES,
  computeChallengePoints,
  validateChallengeFormula,
} from './ExcelChallengeSimulator';

describe('ExcelChallengeSimulator 10-challenge engine', () => {
  it('defines exactly 10 challenges covering all comparison operators', () => {
    expect(EXCEL_SI_CHALLENGES).toHaveLength(10);
    const ops = new Set(EXCEL_SI_CHALLENGES.map((c) => c.operatorFocus));
    expect(ops).toEqual(new Set(['>=', '>', '<', '<=', '=', '<>']));
  });

  it('validates correct formulas across all 10 challenges using placeholder solutions', () => {
    for (const challenge of EXCEL_SI_CHALLENGES) {
      const result = validateChallengeFormula(challenge, challenge.placeholderFormula);
      expect(result.valid).toBe(true);
      expect(result.passedCases).toBe(result.totalCases);
    }
  });

  it('rejects hardcoded answers, missing equals sign, and wrong boundary operators', () => {
    const ch1 = EXCEL_SI_CHALLENGES[0]; // =SI(B2>=70;"Aprobado";"Reprobado")
    expect(validateChallengeFormula(ch1, 'Aprobado').valid).toBe(false);
    expect(validateChallengeFormula(ch1, '="Aprobado"').valid).toBe(false);
    expect(validateChallengeFormula(ch1, '=SI(B2>70;"Aprobado";"Reprobado")').valid).toBe(false);

    const ch8 = EXCEL_SI_CHALLENGES[7]; // cell-to-cell B2>=C2
    expect(validateChallengeFormula(ch8, '=SI(B2>=500;"Cumplió";"Faltó")').valid).toBe(false);

    const ch10 = EXCEL_SI_CHALLENGES[9]; // cell-to-cell B2<C2
    expect(validateChallengeFormula(ch10, '=SI(B2<900;"En rango";"Revisar")').valid).toBe(false);
  });

  it('computes per-challenge score with hint and retry penalties', () => {
    expect(computeChallengePoints(10, 1, false)).toBe(10);
    expect(computeChallengePoints(10, 1, true)).toBe(8);
    expect(computeChallengePoints(10, 3, false)).toBe(8);
    expect(computeChallengePoints(10, 10, true)).toBe(4);
  });
});
