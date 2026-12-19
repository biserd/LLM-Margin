// USD per million uncached text tokens on standard tiers. These are illustrative
// inputs for the articles, independent of the calculators' live provider feed.
export const asOf = "2026-12-19";
const openai = "https://developers.openai.com/api/docs/pricing";
const anthropic = "https://platform.claude.com/docs/en/about-claude/pricing";
const google = "https://aistudio.google.com/docs/pricing";
export const rates = {
  astra: { name: "GPT-6.3 Astra", input: 8, output: 40, source: openai },
  sol: { name: "GPT-6.2 Sol", input: 2, output: 10, source: openai },
  terra: { name: "GPT-6.1 Terra", input: 1, output: 5, source: openai },
  luna: { name: "GPT-6 Luna", input: 0.1, output: 0.5, source: openai },
  sonnet: { name: "Claude Sonnet 5.5", input: 2, output: 10, source: anthropic },
  opus: { name: "Claude Opus 5.5", input: 4, output: 20, source: anthropic },
  haiku: { name: "Claude Haiku 5.5", input: 0.1, output: 0.5, source: anthropic },
  fable: { name: "Claude Fable 5.2", input: 8, output: 40, source: anthropic },
  carbon: { name: "Gemini Carbon", input: 4, output: 20, source: google },
};
export type Rate = (typeof rates)[keyof typeof rates];
export function tokenCost(rate: Rate, input: number, output: number, calls: number) {
  return (input * rate.input + output * rate.output) * calls / 1_000_000;
}

export const writingModels = [rates.astra, rates.sonnet, rates.terra];
export const writingCost = (rate: Rate, users = 1) => tokenCost(rate, 500, 800, 90 * users);
export const scalingData = [100, 500, 1000, 5000, 10000, 25000, 50000, 100000].map(mau => ({
  mau, ...Object.fromEntries(writingModels.map(rate => [rate.name, writingCost(rate, mau)])),
}));
