import { describe, expect, it } from 'vitest';
import {
  AGENT_LAB_SCENARIOS,
  evaluateAgentBlueprint,
} from './AgentPromptLabSimulator';
import {
  NOCODE_WORKFLOW_CHALLENGES,
  computeWorkflowPoints,
  validateWorkflowChallenge,
} from './NoCodeWorkflowSimulator';
import { AI_AGENTS_COURSE } from '../data/aiAgentsCourse';

describe('AI Agents No-Code Course & Simulators', () => {
  it('configures the AI Agents course as published, free, 5 modules, 15 lessons', () => {
    expect(AI_AGENTS_COURSE.published).toBe(true);
    expect(AI_AGENTS_COURSE.priceCents).toBe(0);
    expect(AI_AGENTS_COURSE.modules).toHaveLength(5);
    const totalLessons = AI_AGENTS_COURSE.modules.reduce((acc, m) => acc + m.lessons.length, 0);
    expect(totalLessons).toBe(15);
    expect(AI_AGENTS_COURSE.totalLessons).toBe(15);
    expect(AI_AGENTS_COURSE.modules.every((m) => m.quizEnabled && (m.questions?.length ?? 0) >= 1)).toBe(true);
  });

  it('approves strong 5-pillar blueprints and flags missing guardrails/tools in AgentPromptLabSimulator', () => {
    for (const scenario of AGENT_LAB_SCENARIOS) {
      const strongResult = evaluateAgentBlueprint(scenario, {
        platform: 'workflow',
        roleText: scenario.defaultRole,
        instructionsText: scenario.samplePrompts.strong,
        selectedGuardrails: scenario.requiredGuardrails,
        selectedTools: scenario.requiredTools,
        outputFormat: scenario.expectedFormat,
      });
      expect(strongResult.passed).toBe(true);
      expect(strongResult.score).toBeGreaterThanOrEqual(85);

      const weakResult = evaluateAgentBlueprint(scenario, {
        platform: 'chatgpt',
        roleText: '',
        instructionsText: scenario.starterPrompt,
        selectedGuardrails: [],
        selectedTools: [],
        outputFormat: 'text',
      });
      expect(weakResult.passed).toBe(false);
    }
  });

  it('validates all 10 Make/n8n workflow challenges when properly wired and rejects wrong selections', () => {
    expect(NOCODE_WORKFLOW_CHALLENGES).toHaveLength(10);

    for (const challenge of NOCODE_WORKFLOW_CHALLENGES) {
      const validResult = validateWorkflowChallenge(challenge, challenge.expected);
      expect(validResult.valid).toBe(true);
      expect(validResult.nodeResults.every((n) => n.passed)).toBe(true);

      const brokenResult = validateWorkflowChallenge(challenge, {
        ...challenge.expected,
        logicId: challenge.logicOptions.find((o) => o.id !== challenge.expected.logicId)!.id,
      });
      expect(brokenResult.valid).toBe(false);
    }
  });

  it('computes per-challenge workflow points with hint and retry penalties', () => {
    expect(computeWorkflowPoints(10, 1, false)).toBe(10);
    expect(computeWorkflowPoints(10, 1, true)).toBe(8);
    expect(computeWorkflowPoints(10, 3, false)).toBe(8);
    expect(computeWorkflowPoints(10, 10, true)).toBe(4);
  });
});
