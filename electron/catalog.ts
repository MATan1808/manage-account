import { PlanTier } from './types';

export interface ModelDefinition {
  modelId: string;
  modelName: string;
  minTier: PlanTier;
  quota5hLimitByTier: Record<PlanTier, number>;
  quota1wLimitByTier: Record<PlanTier, number>;
}

const TIER_RANK: Record<PlanTier, number> = {
  free: 0,
  plus: 1,
  pro: 2,
  ultra: 3
};

export const ANTIGRAVITY_MODEL_CATALOG: ModelDefinition[] = [
  {
    modelId: 'gemini-4-hydrogen-medium',
    modelName: 'Gemini 4 Hydrogen Medium',
    minTier: 'free',
    quota5hLimitByTier: { free: 250000, plus: 1000000, pro: 3000000, ultra: 10000000 },
    quota1wLimitByTier: { free: 1500000, plus: 8000000, pro: 25000000, ultra: 80000000 }
  },
  {
    modelId: 'gemini-4-carbon-medium',
    modelName: 'Gemini 4 Carbon Medium',
    minTier: 'free',
    quota5hLimitByTier: { free: 150000, plus: 750000, pro: 2500000, ultra: 8000000 },
    quota1wLimitByTier: { free: 1000000, plus: 5000000, pro: 18000000, ultra: 60000000 }
  },
  {
    modelId: 'gemini-4-neon-medium',
    modelName: 'Gemini 4 Neon Medium',
    minTier: 'plus',
    quota5hLimitByTier: { free: 0, plus: 500000, pro: 2000000, ultra: 7000000 },
    quota1wLimitByTier: { free: 0, plus: 3500000, pro: 14000000, ultra: 50000000 }
  },
  {
    modelId: 'orchestrator-gemini-4-neon-high',
    modelName: 'Orchestrator Gemini 4 Neon High',
    minTier: 'pro',
    quota5hLimitByTier: { free: 0, plus: 0, pro: 1500000, ultra: 5000000 },
    quota1wLimitByTier: { free: 0, plus: 0, pro: 10000000, ultra: 40000000 }
  },
  {
    modelId: 'claude-sonnet-5-5-medium',
    modelName: 'Claude Sonnet 5.5 Medium',
    minTier: 'pro',
    quota5hLimitByTier: { free: 0, plus: 0, pro: 1200000, ultra: 4500000 },
    quota1wLimitByTier: { free: 0, plus: 0, pro: 8000000, ultra: 35000000 }
  },
  {
    modelId: 'claude-opus-5-5-medium',
    modelName: 'Claude Opus 5.5 Medium',
    minTier: 'pro',
    quota5hLimitByTier: { free: 0, plus: 0, pro: 800000, ultra: 3500000 },
    quota1wLimitByTier: { free: 0, plus: 0, pro: 5000000, ultra: 25000000 }
  }
];

export function isModelAvailableForTier(model: ModelDefinition, tier: PlanTier): boolean {
  return TIER_RANK[tier] >= TIER_RANK[model.minTier];
}
