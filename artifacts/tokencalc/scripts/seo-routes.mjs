// Source of truth for prerendered routes and sitemap entries.
// Mirrors COMPARE_PAIRS in src/lib/comparePairs.ts — keep in sync.
// Re-run `node scripts/build-seo-files.mjs` after editing this list.

export const STATIC_ROUTES = [
  "/",
  "/benchmarks",
  "/margin-calculator",
  "/ai-service-pricing-calculator",
  "/agents",
  "/cost-per-user",
  "/budget-planner",
  "/pricing",
  "/llm-pricing",
  "/terms",
  "/privacy",
  "/contact",
  "/blog",
  "/blog/how-to-calculate-llm-cost-per-user",
  "/blog/ai-api-budget-planning-for-startups",
  "/blog/how-to-price-ai-support-chatbot",
  "/blog/ai-automation-retainer-pricing",
  "/blog/ai-automation-proposal-template",
  "/blog/how-to-price-ai-credits",
  "/blog/llm-budget-management",
  "/blog/ai-automation-roi",
  "/blog/ai-agent-cost-per-task",
  "/blog/ai-automation-agency-pricing",
  "/blog/ai-agent-development-cost",
  "/compare",
  "/tools",
];

export const ACQUISITION_TOOL_SLUGS = [
  "ai-saas-power-user-calculator",
  "ai-credits-pricing-calculator",
  "llm-usage-limit-calculator",
  "llm-fallback-chain-cost-calculator",
  "llm-conversation-context-cost-calculator",
  "prompt-caching-break-even-calculator",
  "ai-feature-profitability-calculator",
  "llm-price-change-impact-calculator",
];

export const COMPARE_PAIR_SLUGS = [
  // Frontier vs Frontier
  "claude-opus-4-8-vs-gpt-5-5",
  "claude-opus-4-8-vs-gemini-3-1-pro",
  "deepseek-v4-pro-vs-gpt-5-1",
  "deepseek-v4-pro-vs-claude-sonnet-4-6",
  "claude-fable-5-vs-gpt-5-5",
  "claude-fable-5-vs-gemini-3-1-pro",
  "claude-fable-5-vs-grok-4",
  "gpt-5-5-vs-claude-opus-4-7",
  "gpt-5-5-vs-gemini-3-1-pro",
  "gpt-5-5-vs-grok-4",
  "claude-opus-4-7-vs-gemini-3-1-pro",
  "claude-opus-4-7-vs-grok-4",
  "gemini-3-1-pro-vs-grok-4",
  "claude-opus-4-5-vs-gpt-5-4",
  "claude-sonnet-4-6-vs-gpt-5-1",
  "claude-sonnet-4-6-vs-gemini-3-1-pro",
  "gpt-5-1-vs-claude-sonnet-4-5",
  // New Frontier Models
  "glm-5-2-vs-gpt-5-5",
  "glm-5-2-vs-claude-fable-5",
  "glm-5-2-vs-gpt-5-1",
  "glm-5-2-vs-gpt-5-4",
  "glm-5-2-vs-gemini-2-5-pro",
  "glm-5-2-vs-deepseek-v3-2",
  "glm-5-vs-glm-5-2",
  "glm-5-vs-deepseek-v3-2",
  "claude-fable-5-vs-claude-opus-4-7",
  "claude-fable-5-vs-gpt-5-1",
  // Reasoning Models
  "deepseek-r1-vs-o1",
  "deepseek-r1-vs-o3",
  "o1-vs-o3",
  "o3-vs-o4-mini",
  "o4-mini-vs-claude-sonnet-4-6",
  "o3-vs-claude-opus-4-7",
  "o3-vs-gpt-5-1",
  "o1-vs-claude-3-7-sonnet",
  "o1-vs-gpt-4o",
  // Cheap & Fast
  "gemini-3-5-flash-vs-gpt-4o-mini",
  "gemini-3-5-flash-vs-claude-haiku-4-5",
  "deepseek-v4-flash-vs-gpt-4o-mini",
  "deepseek-v4-flash-vs-gemini-3-5-flash",
  "gpt-4o-mini-vs-claude-3-5-haiku",
  "gpt-4o-mini-vs-gemini-2-5-flash",
  "gpt-4o-mini-vs-claude-haiku-4-5",
  "gpt-4o-mini-vs-gemini-2-0-flash",
  "claude-3-5-haiku-vs-gemini-2-5-flash",
  "claude-haiku-4-5-vs-gemini-2-5-flash",
  "claude-3-5-haiku-vs-deepseek-v3",
  "gemini-2-5-flash-vs-deepseek-v3",
  "claude-3-haiku-vs-claude-3-5-haiku",
  // Open Source vs Hosted
  "deepseek-r1-vs-deepseek-v3",
  "deepseek-v4-pro-vs-deepseek-v4-flash",
  "llama-4-scout-vs-gpt-4o-mini",
  "llama-4-scout-vs-gemini-2-5-flash",
  "llama-3-3-70b-vs-gpt-4o-mini",
  "llama-3-3-70b-vs-claude-3-5-haiku",
  "deepseek-v3-vs-gpt-4o-mini",
  "deepseek-v3-2-vs-gpt-4o-mini",
  "llama-3-1-70b-vs-llama-3-3-70b",
  "mixtral-8x22b-vs-llama-3-3-70b",
  "qwen-2-5-72b-vs-llama-3-3-70b",
  "qwen-2-5-72b-vs-deepseek-v3",
  // OpenAI Lineup
  "gpt-5-5-vs-gpt-5-4",
  "gpt-5-5-vs-gpt-5-1",
  "gpt-5-4-vs-gpt-5-2",
  "gpt-5-2-vs-gpt-5-1",
  "gpt-5-1-vs-gpt-5",
  "gpt-5-vs-gpt-4o",
  "gpt-4o-vs-gpt-4o-mini",
  "gpt-4o-vs-gpt-4-turbo",
  // Anthropic Lineup
  "claude-opus-4-8-vs-claude-opus-4-7",
  "claude-fable-5-vs-claude-sonnet-4-6",
  "claude-opus-4-7-vs-claude-sonnet-4-6",
  "claude-sonnet-4-6-vs-claude-3-7-sonnet",
  "claude-3-7-sonnet-vs-claude-3-5-haiku",
  "claude-3-7-sonnet-vs-claude-haiku-4-5",
  "claude-haiku-4-5-vs-claude-3-5-haiku",
  // Google Lineup
  "gemini-3-5-flash-vs-gemini-2-5-flash",
  "gemini-3-1-pro-vs-gemini-2-5-pro",
  "gemini-2-5-pro-vs-gemini-2-5-flash",
  "gemini-2-5-flash-vs-gemini-2-0-flash",
  // Meta Lineup
  "llama-4-scout-vs-llama-4-maverick",
  "llama-3-1-70b-vs-llama-3-1-8b",
  // Specialty
  "mistral-medium-3-1-vs-gpt-4o-mini",
  "mistral-medium-3-1-vs-mistral-large",
  "mistral-large-vs-mixtral-8x22b",
  "command-r-plus-vs-gpt-4o",
  "sonar-vs-gpt-4o-mini",
  "grok-4-3-vs-gpt-5-1",
  "grok-4-vs-claude-sonnet-4-6",
  "llama-4-maverick-vs-gpt-4o-mini",
];

export const COMPARE_ROUTES = COMPARE_PAIR_SLUGS.map((s) => `/compare/${s}`);
export const ACQUISITION_TOOL_ROUTES = ACQUISITION_TOOL_SLUGS.map((s) => `/tools/${s}`);

import { existsSync, readdirSync, readFileSync } from "node:fs";

const directory = new URL("../src/content/guides/", import.meta.url);
const fixed = [...STATIC_ROUTES, ...ACQUISITION_TOOL_ROUTES, ...COMPARE_ROUTES];
const files = existsSync(directory) ? readdirSync(directory).filter(f => f.endsWith(".json")).sort() : [];
export const GUIDE_ROUTES = files.map(file => "/blog/" + file.slice(0, -5));
export const ALL_ROUTES = [...fixed, ...GUIDE_ROUTES];
const titles = new Set();
for (const file of files) {
  const page = JSON.parse(readFileSync(new URL(file, directory), "utf8"));
  const plain = value => typeof value === "string" && value.trim() && !/[<>]/.test(value);
  const links = page.links;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.json$/.test(file) ||
      fixed.includes("/blog/" + file.slice(0, -5)) ||
      ![page.query, page.title, page.seoTitle, page.intro, page.description].every(plain) ||
      titles.has(page.seoTitle) || !/^\d{4}-\d{2}-\d{2}$/.test(page.date) ||
      new Date(page.date).toISOString().slice(0, 10) !== page.date ||
      !Array.isArray(page.sections) || page.sections.length < 2 ||
      !page.sections.every(s => plain(s.title) && Array.isArray(s.paragraphs) &&
        s.paragraphs.length && s.paragraphs.every(plain) && (!s.code || typeof s.code === "string")) ||
      !Array.isArray(page.faq) || !page.faq.length ||
      !page.faq.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(plain)) ||
      !Array.isArray(links) || !links.every(([label, href]) => plain(label) && plain(href) &&
        (ALL_ROUTES.includes(href) || /^https:\/\/[a-z0-9.-]+\//i.test(href))) ||
      !links.some(([, href]) => fixed.includes(href)) || !links.some(([, href]) => href.startsWith("https://"))) {
    throw new Error("Invalid, duplicate or unsourced guide " + file);
  }
  titles.add(page.seoTitle);
}
