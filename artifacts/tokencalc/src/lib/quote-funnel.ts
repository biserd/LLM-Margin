import { quoteCalculatorPath } from "./quote-examples";

const entryPoints = ["calculator", "agency_pricing", "support_chatbot", "agent_development", "automation_roi", "saved_quote"] as const;
export type QuoteEntry = typeof entryPoints[number];
type QuoteEvent = "quote_builder_opened" | "quote_estimate_started" | "quote_preview_viewed" | "quote_saved" | "quote_checkout_started" | "quote_purchase_confirmed" | "quote_proposal_exported" | "quote_csv_exported";

const markerPrefix = "llmmargin_quote_funnel_v1";
const emitted = new Set<string>();

function entryKey(quoteId: string) {
  return `${markerPrefix}:entry:${quoteId}`;
}

export function rememberQuoteEntry(quoteId: string, entry: QuoteEntry) {
  try { sessionStorage.setItem(entryKey(quoteId), entry); } catch { /* Storage is optional. */ }
}

export function savedQuoteEntry(quoteId: string): QuoteEntry {
  try {
    const stored = sessionStorage.getItem(entryKey(quoteId));
    if (entryPoints.some(entry => entry === stored)) return stored as QuoteEntry;
  } catch { /* Storage is optional. */ }
  return "saved_quote";
}

export function trackQuote(event: QuoteEvent, entry: QuoteEntry, onceKey?: string) {
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  if (!gtag) return;
  if (onceKey) {
    const key = `${markerPrefix}:${event}:${onceKey}`;
    if (emitted.has(key)) return;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch { /* The in-memory marker still deduplicates this document. */ }
    emitted.add(key);
  }
  gtag("event", event, {
    product: "client_quote",
    entry_point: entry,
    page_location: new URL(quoteCalculatorPath, window.location.origin).href,
  });
}
