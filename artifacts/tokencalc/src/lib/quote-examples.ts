import { defaultQuote, type QuoteInput } from "../../../api-server/src/worker/quote-model";
import { supportChatbotExample, supportChatbotExampleSlug } from "./support-chatbot-example";

export const quoteCalculatorPath = "/ai-service-pricing-calculator";
export const agencyExampleSlug = "agency-lead-routing";
export const agentExampleSlug = "document-intake-agent";

export const agencyQuoteExample: QuoteInput = {
  ...defaultQuote,
  title: "AI lead routing and reply drafts",
  model: "Illustrative model rates",
  scope: "Connect one shared inbox to one CRM. Classify incoming leads, suggest an owner, and draft a reply for staff review. Includes routing tests, one handoff session, monthly monitoring, and the usage allowance shown. Replies require staff approval. Additional inboxes, automatic sending, and new integrations are outside scope.",
  monthlyRequests: 4000,
  callsPerRequest: 1,
  inputTokens: 1500,
  outputTokens: 250,
  inputPrice: 2,
  outputPrice: 8,
  platformCost: 55,
  supportHours: 4,
  hourlyCost: 75,
  setupHours: 24,
  contingencyPercent: 20,
  marginPercent: 50,
};

export const agentQuoteExample: QuoteInput = {
  ...defaultQuote,
  title: "Document intake agent",
  model: "Illustrative model rates",
  scope: "Read purchase orders from one inbox, check extracted fields against one approved inventory list, and route exceptions to a staff queue. A staff member approves records before they reach the inventory system. Includes acceptance testing, deployment, and monthly monitoring. Additional suppliers, integrations, or automated approvals require separate scoping.",
  monthlyRequests: 2500,
  callsPerRequest: 2,
  inputTokens: 2500,
  outputTokens: 400,
  inputPrice: 2,
  outputPrice: 10,
  platformCost: 85,
  supportHours: 5,
  hourlyCost: 80,
  setupHours: 42,
  contingencyPercent: 15,
  marginPercent: 50,
};

const examples = {
  [supportChatbotExampleSlug]: { input: supportChatbotExample, entry: "support_chatbot" },
  [agencyExampleSlug]: { input: agencyQuoteExample, entry: "agency_pricing" },
  [agentExampleSlug]: { input: agentQuoteExample, entry: "agent_development" },
} as const;

export type QuoteExampleSlug = keyof typeof examples;
export function getQuoteExample(slug: string | null) {
  return slug && Object.hasOwn(examples, slug) ? examples[slug as QuoteExampleSlug] : null;
}

export function quoteExampleUrl(slug: QuoteExampleSlug) {
  return `${quoteCalculatorPath}?example=${slug}`;
}
