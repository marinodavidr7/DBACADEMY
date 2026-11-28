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
import {
  ADVANCED_PROMPT_CHALLENGES,
  computePromptChallengePoints,
  evaluateAdvancedPromptChallenge,
} from './AdvancedPromptStudioSimulator';
import {
  REAL_WORLD_SCENARIOS,
  evaluateRealWorldAgent,
} from './RealWorldAgentSimulator';
import { auditCapstoneProject } from './CapstoneAgentArchitectSimulator';
import { AI_AGENTS_COURSE } from '../data/aiAgentsCourse';
import {
  hasMeaningfulContent,
  replaceSimulatorEmbedsWithPortals,
} from '../utils/richText';

describe('AI Agents No-Code Course & 5 Module Simulators', () => {
  it('configures the AI Agents course with dark/gold cover, no DB-breaking tags, 5 progressive modules, and 5 module simulators', () => {
    expect(AI_AGENTS_COURSE.published).toBe(true);
    expect(AI_AGENTS_COURSE.priceCents).toBe(0);
    expect(AI_AGENTS_COURSE.coverImage).toBe('/assets/images/cover_ai_agents_gold_1795884816631.jpg');
    expect('tags' in AI_AGENTS_COURSE).toBe(false);
    expect(AI_AGENTS_COURSE.modules).toHaveLength(5);

    const totalLessons = AI_AGENTS_COURSE.modules.reduce((acc, m) => acc + m.lessons.length, 0);
    expect(totalLessons).toBe(15);
    expect(AI_AGENTS_COURSE.totalLessons).toBe(15);
    expect(AI_AGENTS_COURSE.modules.every((m) => m.quizEnabled && (m.questions?.length ?? 0) >= 2)).toBe(true);

    const expectedTokensByModule = [
      '[[simulador:agente-prompt-lab]]',
      '[[simulador:flujo-agentes-nocode]]',
      '[[simulador:prompts-avanzados-ia]]',
      '[[simulador:agentes-mundo-real]]',
      '[[simulador:proyecto-final-ia]]',
    ];

    AI_AGENTS_COURSE.modules.forEach((mod, idx) => {
      const modText = mod.lessons.map((l) => l.content).join('\n');
      expect(modText).toContain(expectedTokensByModule[idx]);
    });
  });

  it('converts all 5 AI simulator tokens into React portal containers cleanly', () => {
    const tokens = [
      ['[[simulador:agente-prompt-lab]]', 'dba-sim-agente-prompt-lab'],
      ['[[simulador:flujo-agentes-nocode]]', 'dba-sim-flujo-agentes-nocode'],
      ['[[simulador:prompts-avanzados-ia]]', 'dba-sim-prompts-avanzados-ia'],
      ['[[simulador:agentes-mundo-real]]', 'dba-sim-agentes-mundo-real'],
      ['[[simulador:proyecto-final-ia]]', 'dba-sim-proyecto-final-ia'],
    ] as const;

    for (const [token, expectedClass] of tokens) {
      expect(hasMeaningfulContent(token)).toBe(true);
      const html = replaceSimulatorEmbedsWithPortals(`<p>${token}</p>`);
      expect(html).toContain(expectedClass);
    }
  });

  it('Module 1: approves strong 5-pillar blueprints and flags missing guardrails/tools in AgentPromptLabSimulator', () => {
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

  it('Module 2: validates all 10 Make/n8n workflow challenges and computes points accurately', () => {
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

    expect(computeWorkflowPoints(10, 1, false)).toBe(10);
    expect(computeWorkflowPoints(10, 1, true)).toBe(8);
    expect(computeWorkflowPoints(10, 3, false)).toBe(8);
    expect(computeWorkflowPoints(10, 10, true)).toBe(4);
  });

  it('Module 3: validates all 5 ChatGPT/Gemini advanced prompt engineering challenges', () => {
    expect(ADVANCED_PROMPT_CHALLENGES).toHaveLength(5);

    for (const challenge of ADVANCED_PROMPT_CHALLENGES) {
      const strongResult = evaluateAdvancedPromptChallenge(
        challenge,
        challenge.recommendedSystemPrompt,
        challenge.requiredBlocks,
        challenge.preferredModel
      );
      expect(strongResult.valid).toBe(true);
      expect(strongResult.scoreRatio).toBe(1);

      const weakResult = evaluateAdvancedPromptChallenge(
        challenge,
        challenge.starterSystemPrompt,
        [],
        challenge.preferredModel
      );
      expect(weakResult.valid).toBe(false);
    }

    expect(computePromptChallengePoints(10, 1, false)).toBe(10);
    expect(computePromptChallengePoints(10, 2, true)).toBe(7);
  });

  it('Module 4: audits real-world agent readiness across Negocio, Carrera and Vida scenarios', () => {
    expect(REAL_WORLD_SCENARIOS).toHaveLength(4);

    for (const scenario of REAL_WORLD_SCENARIOS) {
      const ready = evaluateRealWorldAgent(scenario, {
        confidenceThreshold: (scenario.minConfidence + scenario.maxConfidence) / 2,
        humanInTheLoop: true,
        schemaValidation: true,
        preFilterNoise: true,
      });
      expect(ready.readyForProduction).toBe(true);
      expect(ready.readinessScore).toBe(100);

      const risky = evaluateRealWorldAgent(scenario, {
        confidenceThreshold: 0.5,
        humanInTheLoop: false,
        schemaValidation: false,
        preFilterNoise: false,
      });
      expect(risky.readyForProduction).toBe(false);
    }
  });

  it('Module 5: validates Capstone 6-layer architecture and enforces anti-loop & orchestrator compatibility', () => {
    const approved = auditCapstoneProject({
      projectName: 'Agente Comercial WhatsApp + CRM',
      domain: 'Negocio',
      triggerType: 'whatsapp',
      aiEngine: 'chatgpt-api',
      orchestrator: 'make',
      memoryStore: 'sheets',
      safeguards: ['anti-loop', 'human-escalation', 'cost-cap', 'fallback-error'],
      targetWeeklyMinutesSaved: 240,
    });
    expect(approved.approved).toBe(true);
    expect(approved.score).toBe(100);
    expect(approved.blueprintText).toContain('LISTO PARA LANZAMIENTO');

    const badGmailLoop = auditCapstoneProject({
      projectName: 'Respuestas Gmail',
      domain: 'Negocio',
      triggerType: 'gmail',
      aiEngine: 'gemini-api',
      orchestrator: 'n8n',
      memoryStore: 'none',
      safeguards: ['human-escalation', 'cost-cap', 'fallback-error'],
      targetWeeklyMinutesSaved: 90,
    });
    expect(badGmailLoop.approved).toBe(false);
  });

  it('resolves unified AI simulation workspace for AI courses and isolates generic new courses from Excel/AI leakage', async () => {
    const {
      AI_SIMULATOR_TOOLS,
      MAKE_SCENARIOS,
      N8N_SCENARIOS,
      resolveCourseSimulatorProfile,
    } = await import('./simulators');

    expect(AI_SIMULATOR_TOOLS.map((t) => t.id)).toEqual([
      'make-workflow',
      'n8n-workflow',
      'chatgpt-playground',
      'gemini-playground',
      'module-lab',
    ]);
    expect(MAKE_SCENARIOS.length).toBeGreaterThanOrEqual(4);
    expect(N8N_SCENARIOS.length).toBeGreaterThanOrEqual(4);

    const aiProfile = resolveCourseSimulatorProfile(AI_AGENTS_COURSE, undefined, 'mod-ia-2');
    expect(aiProfile.kind).toBe('ai-nocode');
    expect(aiProfile.supportsUnifiedAiWorkspace).toBe(true);
    expect(aiProfile.hasExcelLogicTag).toBe(false);
    expect(aiProfile.defaultToolId).toBe('make-workflow');

    const genericNewCourse = {
      ...AI_AGENTS_COURSE,
      id: 'crs_marketing_123',
      title: 'Marketing Digital desde Cero',
      subtitle: 'Estrategia orgánica y pauta',
      category: 'Negocios',
      technologies: [],
      tags: [],
      modules: [],
    };
    const genericProfile = resolveCourseSimulatorProfile(genericNewCourse, null, null);
    expect(genericProfile.kind).toBe('general');
    expect(genericProfile.supportsUnifiedAiWorkspace).toBe(false);
    expect(genericProfile.hasExcelLogicTag).toBe(false);

    const taggedAiCourse = {
      ...genericNewCourse,
      id: 'crs_custom_ai',
      tags: ['ai-simulators'],
    };
    expect(resolveCourseSimulatorProfile(taggedAiCourse).supportsUnifiedAiWorkspace).toBe(true);
  });
});

