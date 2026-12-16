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
}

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
      blendedPerMillionUsd: 2.5,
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
  }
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
          // Typical coding workload ratio ~75% input + ~25% output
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

  const geminiRate = pickRate(
    [
      (id) => id.includes('google/gemini-2.5-pro') || id.includes('google/gemini-3') || id.includes('google/gemini-4'),
      (id) => id.startsWith('google/gemini-') && id.includes('pro')
    ],
    FALLBACK_PRICING_2026.rates.gemini
  );

  const claudeRate = pickRate(
    [
      (id) => id.includes('anthropic/claude-sonnet-4') || id.includes('anthropic/claude-3.7-sonnet') || id.includes('anthropic/claude-sonnet'),
      (id) => id.startsWith('anthropic/claude-') && id.includes('sonnet')
    ],
    FALLBACK_PRICING_2026.rates.claude
  );

  return {
    updatedAt: new Date().toISOString(),
    source: 'OpenRouter Live API',
    isLive: true,
    rates: {
      gemini: geminiRate,
      claude: claudeRate
    }
  };
}

export function estimateTokensCostUsd(
  modelId: string,
  tokensUsed: number,
  pricing: PricingSnapshot
): number {
  const lower = modelId.toLowerCase();
  const rate =
    lower.includes('claude') || lower.includes('opus') || lower.includes('sonnet') || lower.includes('gpt')
      ? pricing.rates.claude
      : pricing.rates.gemini;
  const perMillion = rate?.blendedPerMillionUsd ?? 2.5;
  return (tokensUsed / 1_000_000) * perMillion;
}
