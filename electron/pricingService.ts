export interface ModelPricingRate {
  modelKey: string;
  label: string;
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
  blendedPerMillionUsd: number;
  source: string;
}

export interface PricingSnapshot {
  updatedAt: string;
  source: string;
  isLive: boolean;
  rates: Record<string, ModelPricingRate>;
  perModel?: ModelPricingRate[];
}

export const FALLBACK_PER_MODEL_2026: ModelPricingRate[] = [
  {
    modelKey: 'gemini-4-hydrogen-medium',
    label: 'Gemini 4 Hydrogen Medium',
    inputPerMillionUsd: 0.15,
    outputPerMillionUsd: 0.6,
    blendedPerMillionUsd: 0.2625,
    source: 'Baseline 2026'
  },
  {
    modelKey: 'gemini-4-carbon-medium',
    label: 'Gemini 4 Carbon Medium',
    inputPerMillionUsd: 0.35,
    outputPerMillionUsd: 1.4,
    blendedPerMillionUsd: 0.6125,
    source: 'Baseline 2026'
  },
  {
    modelKey: 'gemini-4-neon-medium',
    label: 'Gemini 4 Neon Medium',
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 5.0,
    blendedPerMillionUsd: 2.1875,
    source: 'Baseline 2026'
  },
  {
    modelKey: 'orchestrator-gemini-4-neon-high',
    label: 'Orchestrator Gemini 4 Neon High',
    inputPerMillionUsd: 1.25,
    outputPerMillionUsd: 10.0,
    blendedPerMillionUsd: 3.4375,
    source: 'Baseline 2026'
  },
  {
    modelKey: 'claude-sonnet-5-5-medium',
    label: 'Claude Sonnet 5.5 Medium',
    inputPerMillionUsd: 3.0,
    outputPerMillionUsd: 15.0,
    blendedPerMillionUsd: 6.0,
    source: 'Baseline 2026'
  },
  {
    modelKey: 'claude-opus-5-5-medium',
    label: 'Claude Opus 5.5 Medium',
    inputPerMillionUsd: 15.0,
    outputPerMillionUsd: 75.0,
    blendedPerMillionUsd: 30.0,
    source: 'Baseline 2026'
  }
];

// 2026 fallback baseline (used only when offline)
export const FALLBACK_PRICING_2026: PricingSnapshot = {
  updatedAt: '2026-12-16T00:00:00.000Z',
  source: 'Baseline 2026 (Offline)',
  isLive: false,
  rates: {
    gemini: {
      modelKey: 'gemini',
      label: 'Gemini Models',
      inputPerMillionUsd: 1.25,
      outputPerMillionUsd: 5.0,
      blendedPerMillionUsd: 2.1875,
      source: 'Baseline 2026'
    },
    claude: {
      modelKey: 'claude',
      label: 'Claude and GPT models',
      inputPerMillionUsd: 3.0,
      outputPerMillionUsd: 15.0,
      blendedPerMillionUsd: 6.0,
      source: 'Baseline 2026'
    }
  },
  perModel: FALLBACK_PER_MODEL_2026
};

interface OpenRouterModel {
  id?: string;
  pricing?: {
    prompt?: string;
    completion?: string;
  };
}

export async function fetchLiveModelPricing(): Promise<PricingSnapshot> {
  const res = await fetch('https://openrouter.ai/api/v1/models', {
    headers: { Accept: 'application/json' }
  });
  if (!res.ok) {
    throw new Error(`Pricing API HTTP ${res.status}`);
  }

  const json = (await res.json()) as { data?: OpenRouterModel[] };
  const models = json.data ?? [];

  const pickRate = (
    predicates: Array<(id: string) => boolean>,
    fallback: ModelPricingRate
  ): ModelPricingRate => {
    for (const pred of predicates) {
      const found = models.find((m) => m.id && pred(m.id.toLowerCase()) && m.pricing?.prompt && m.pricing?.completion);
      if (found?.pricing) {
        const inUsd = Number(found.pricing.prompt) * 1_000_000;
        const outUsd = Number(found.pricing.completion) * 1_000_000;
        if (Number.isFinite(inUsd) && Number.isFinite(outUsd) && (inUsd > 0 || outUsd > 0)) {
          const blended = Number((inUsd * 0.75 + outUsd * 0.25).toFixed(4));
          return {
            modelKey: fallback.modelKey,
            label: fallback.label,
            inputPerMillionUsd: Number(inUsd.toFixed(4)),
            outputPerMillionUsd: Number(outUsd.toFixed(4)),
            blendedPerMillionUsd: blended,
            source: `OpenRouter (${found.id})`
          };
        }
      }
    }
    return fallback;
  };

  const perModel: ModelPricingRate[] = [
    pickRate(
      [
        (id) => id.includes('google/gemini-2.5-flash-lite') || id.includes('google/gemini-3-flash-lite'),
        (id) => id.startsWith('google/gemini-') && id.includes('flash')
      ],
      FALLBACK_PER_MODEL_2026[0]
    ),
    pickRate(
      [
        (id) => id.includes('google/gemini-2.5-flash') || id.includes('google/gemini-3-flash'),
        (id) => id.startsWith('google/gemini-') && id.includes('flash')
      ],
      FALLBACK_PER_MODEL_2026[1]
    ),
    pickRate(
      [
        (id) => id.includes('google/gemini-2.5-pro') || id.includes('google/gemini-3-pro'),
        (id) => id.startsWith('google/gemini-') && id.includes('pro')
      ],
      FALLBACK_PER_MODEL_2026[2]
    ),
    pickRate(
      [
        (id) => id.includes('google/gemini-2.5-pro') || id.includes('google/gemini-3-pro'),
        (id) => id.startsWith('google/gemini-') && id.includes('pro')
      ],
      FALLBACK_PER_MODEL_2026[3]
    ),
    pickRate(
      [
        (id) => id.includes('anthropic/claude-sonnet-4') || id.includes('anthropic/claude-3.7-sonnet'),
        (id) => id.startsWith('anthropic/claude-') && id.includes('sonnet')
      ],
      FALLBACK_PER_MODEL_2026[4]
    ),
    pickRate(
      [
        (id) => id.includes('anthropic/claude-opus-4') || id.includes('anthropic/claude-3-opus'),
        (id) => id.startsWith('anthropic/claude-') && id.includes('opus')
      ],
      FALLBACK_PER_MODEL_2026[5]
    )
  ];

  return {
    updatedAt: new Date().toISOString(),
    source: 'OpenRouter Live API',
    isLive: true,
    rates: {
      gemini: { ...perModel[2], modelKey: 'gemini', label: 'Gemini Models' },
      claude: { ...perModel[4], modelKey: 'claude', label: 'Claude and GPT models' }
    },
    perModel
  };
}

export function estimateTokensCostUsd(
  modelId: string,
  tokensUsed: number,
  pricing: PricingSnapshot
): number {
  const lower = modelId.toLowerCase();
  const specific = pricing.perModel?.find(
    (m) => m.modelKey === lower || m.label.toLowerCase() === lower
  );
  if (specific) {
    return (tokensUsed / 1_000_000) * specific.blendedPerMillionUsd;
  }

  const rate =
    lower.includes('claude') || lower.includes('opus') || lower.includes('sonnet') || lower.includes('gpt')
      ? pricing.rates.claude
      : pricing.rates.gemini;
  const perMillion = rate?.blendedPerMillionUsd ?? 2.5;
  return (tokensUsed / 1_000_000) * perMillion;
}
