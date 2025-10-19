// ⚠️ AI Model Pricing - REQUIRES MANUAL VERIFICATION ⚠️
// Last Updated: January 2025
//
// 🚨 CRITICAL: These prices MUST be verified manually:
//
// 1. OpenRouter (Your actual provider):
//    → https://openrouter.ai/models
//    → Search for "anthropic/claude-sonnet-4.5" and "google/gemini-2.5-flash"
//    → OpenRouter adds markup (~10-20%) over base pricing
//    → Use OPENROUTER prices, not base Anthropic/Google prices!
//
// 2. Anthropic Direct (for reference only, NOT what you pay):
//    → https://www.anthropic.com/pricing
//
// 3. Google Gemini Direct (for reference only, NOT what you pay):
//    → https://ai.google.dev/pricing
//
// 4. OpenAI Direct:
//    → https://openai.com/api/pricing
//
// ⚠️ IMPORTANT: Prices below are ESTIMATES and may be OUTDATED
// Always verify with OpenRouter's actual pricing page before relying on these numbers

export interface ModelPricing {
  input: number; // Cost per 1M input tokens (USD)
  output: number; // Cost per 1M output tokens (USD)
}

// Anthropic Claude pricing (Direct API - NOT OpenRouter pricing!)
// ⚠️ WARNING: These are BASE prices. OpenRouter charges MORE than this.
// Verify at: https://openrouter.ai/models (search for "anthropic/claude")
const anthropicPricing: Record<string, ModelPricing> = {
  "claude-sonnet-4-20250514": {
    input: 3.0, // ⚠️ VERIFY: Base Anthropic price
    output: 15.0, // ⚠️ VERIFY: Base Anthropic price
  },
  "claude-sonnet-4.5": {
    input: 3.0, // ⚠️ VERIFY: Base Anthropic price
    output: 15.0, // ⚠️ VERIFY: Base Anthropic price
  },
  "claude-3-5-sonnet-20241022": {
    input: 3.0,
    output: 15.0,
  },
  "claude-3-5-sonnet-20240620": {
    input: 3.0,
    output: 15.0,
  },
  "claude-3-opus-20240229": {
    input: 15.0,
    output: 75.0,
  },
  "claude-3-haiku-20240307": {
    input: 0.25,
    output: 1.25,
  },
};

// OpenAI pricing (Direct API)
// Verified January 2025 from web search
// Source: https://openai.com/api/pricing
const openaiPricing: Record<string, ModelPricing> = {
  "gpt-4o": {
    input: 2.5, // ✅ Verified: Standard tier pricing
    output: 10.0, // ✅ Verified: Standard tier pricing
  },
  "gpt-4o-mini": {
    input: 0.15, // ✅ Verified: Standard tier pricing
    output: 0.6, // ✅ Verified: Standard tier pricing
  },
  "gpt-4-turbo": {
    input: 10.0, // ✅ Verified
    output: 30.0, // ✅ Verified
  },
  "gpt-4": {
    input: 30.0, // ✅ Verified: Legacy model pricing
    output: 60.0, // ✅ Verified: Legacy model pricing
  },
  "gpt-3.5-turbo": {
    input: 0.5, // ✅ Verified
    output: 1.5, // ✅ Verified
  },
  "o1-preview": {
    input: 15.0, // ⚠️ Verify at OpenAI pricing page
    output: 60.0, // ⚠️ Verify at OpenAI pricing page
  },
  "o1-mini": {
    input: 3.0, // ⚠️ Verify at OpenAI pricing page
    output: 12.0, // ⚠️ Verify at OpenAI pricing page
  },
};

// Google Gemini pricing (via OpenRouter)
const googlePricing: Record<string, ModelPricing> = {
  "gemini-2.5-flash": {
    input: 0.075,
    output: 0.3,
  },
  "gemini-2.0-flash-001": {
    input: 0.1,
    output: 0.4,
  },
  "gemini-1.5-pro": {
    input: 1.25,
    output: 5.0,
  },
  "gemini-1.5-flash": {
    input: 0.075,
    output: 0.3,
  },
};

// 🎯 OpenRouter pricing - THIS IS WHAT YOU ACTUALLY PAY
// ⚠️ CRITICAL: Verify ALL prices at https://openrouter.ai/models
// OpenRouter typically adds 10-30% markup over base model pricing
// These prices MUST match what OpenRouter shows, not base provider prices!
const openrouterPricing: Record<string, ModelPricing> = {
  // Anthropic via OpenRouter
  "anthropic/claude-sonnet-4.5": {
    input: 3.0, // 🚨 VERIFY AT: https://openrouter.ai/models/anthropic/claude-sonnet-4.5
    output: 15.0, // 🚨 VERIFY AT: https://openrouter.ai/models/anthropic/claude-sonnet-4.5
  },
  "anthropic/claude-3-5-sonnet": {
    input: 3.0, // 🚨 VERIFY AT: https://openrouter.ai/models/anthropic/claude-3-5-sonnet
    output: 15.0, // 🚨 VERIFY AT: https://openrouter.ai/models/anthropic/claude-3-5-sonnet
  },
  "anthropic/claude-3-opus": {
    input: 15.0,
    output: 75.0,
  },
  "anthropic/claude-3-haiku": {
    input: 0.25,
    output: 1.25,
  },
  // Google via OpenRouter
  "google/gemini-2.5-flash": {
    input: 0.075, // 🚨 VERIFY AT: https://openrouter.ai/models/google/gemini-2.5-flash
    output: 0.3, // 🚨 VERIFY AT: https://openrouter.ai/models/google/gemini-2.5-flash
  },
  "google/gemini-2.0-flash-exp": {
    input: 0.0, // May be free experimental model - verify!
    output: 0.0,
  },
  "google/gemini-1.5-pro": {
    input: 1.25, // 🚨 VERIFY AT: https://openrouter.ai/models/google/gemini-1.5-pro
    output: 5.0, // 🚨 VERIFY AT: https://openrouter.ai/models/google/gemini-1.5-pro
  },
  // Meta via OpenRouter
  "meta-llama/llama-3.3-70b-instruct": {
    input: 0.88,
    output: 0.88,
  },
  // Mistral via OpenRouter
  "mistralai/mistral-large": {
    input: 2.0,
    output: 6.0,
  },
};

// Combined pricing lookup
const allPricing: Record<string, ModelPricing> = {
  ...anthropicPricing,
  ...openaiPricing,
  ...googlePricing,
  ...openrouterPricing,
};

/**
 * Calculate the cost in USD for a given model and token usage
 * @param modelName - The name of the AI model (e.g., "claude-sonnet-4.5", "gpt-4o")
 * @param promptTokens - Number of input/prompt tokens
 * @param completionTokens - Number of output/completion tokens
 * @returns Cost in USD, or null if model pricing is not found
 */
export function calculateCost(
  modelName: string,
  promptTokens: number,
  completionTokens: number
): number | null {
  // Normalize model name
  const normalizedModel = modelName.toLowerCase().trim();

  // Try to find exact match
  let pricing = allPricing[normalizedModel];

  // If not found, try to find a partial match
  if (!pricing) {
    const modelKey = Object.keys(allPricing).find(
      (key) =>
        normalizedModel.includes(key.toLowerCase()) ||
        key.toLowerCase().includes(normalizedModel)
    );

    if (modelKey) {
      pricing = allPricing[modelKey];
    }
  }

  // If still not found, return null
  if (!pricing) {
    console.warn(`Pricing not found for model: ${modelName}`);
    return null;
  }

  // Calculate cost
  const inputCost = (promptTokens / 1_000_000) * pricing.input;
  const outputCost = (completionTokens / 1_000_000) * pricing.output;

  return inputCost + outputCost;
}

/**
 * Get pricing information for a model
 * @param modelName - The name of the AI model
 * @returns Pricing info or null if not found
 */
export function getModelPricing(modelName: string): ModelPricing | null {
  const normalizedModel = modelName.toLowerCase().trim();

  let pricing = allPricing[normalizedModel];

  if (!pricing) {
    const modelKey = Object.keys(allPricing).find(
      (key) =>
        normalizedModel.includes(key.toLowerCase()) ||
        key.toLowerCase().includes(normalizedModel)
    );

    if (modelKey) {
      pricing = allPricing[modelKey];
    }
  }

  return pricing || null;
}

/**
 * Format cost as a readable string
 * @param costUSD - Cost in USD
 * @returns Formatted string (e.g., "$0.0123" or "$0.00" or "< $0.0001")
 */
export function formatCost(costUSD: number): string {
  if (costUSD === 0) return "$0.00";
  if (costUSD < 0.0001) return "< $0.0001";
  if (costUSD < 0.01) return `$${costUSD.toFixed(4)}`;
  if (costUSD < 1) return `$${costUSD.toFixed(3)}`;
  return `$${costUSD.toFixed(2)}`;
}

/**
 * Format token count as a readable string
 * @param tokens - Number of tokens
 * @returns Formatted string (e.g., "1.2K", "15.3K", "1.5M")
 */
export function formatTokens(tokens: number): string {
  if (tokens < 1000) return tokens.toString();
  if (tokens < 1_000_000) return `${(tokens / 1000).toFixed(1)}K`;
  return `${(tokens / 1_000_000).toFixed(2)}M`;
}
