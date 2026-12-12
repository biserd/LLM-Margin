import { useState, useMemo, useEffect } from "react";
import { Link } from "wouter";
import { fetchModels, type ModelPrice, getProviderColor } from "@/lib/pricing";
import { COMPARE_PAIRS } from "@/lib/comparePairs";
import { SeoFooter } from "@/components/SeoFooter";
import { InferenceLink } from "@/components/InferenceLink";

const HIGHLIGHTED_IDS = [
  "openai/gpt-4o-mini",
  "anthropic/claude-haiku-4.5",
  "google/gemini-2.5-flash",
  "deepseek/deepseek-v3.2",
  "meta-llama/llama-3.3-70b-instruct",
  "openai/gpt-4o",
];

const FAQS = [
  {
    q: "How much does GPT-4o mini cost?",
    a: "OpenAI lists GPT-4o mini at $0.15 per million input tokens and $0.60 per million output tokens for standard text requests. Check the table for the OpenRouter rates used in your estimate.",
  },
  {
    q: "How do I find the cheapest LLM API for my workload?",
    a: "Sort by input or output price to shortlist models. Multiply each rate by your expected token volume in millions and add the two costs. Include any tool charges, cache charges, and retries that apply. Test the shortlist on the same task before choosing a model.",
  },
  {
    q: "How does Claude Haiku 4.5 pricing compare to GPT-4o mini?",
    a: "GPT-4o mini has lower published standard input and output token rates than Claude Haiku 4.5. Compare the rates for your route and measure how many tokens, retries, and tool calls each model uses on the same task.",
  },
  {
    q: "Why do input and output token prices differ?",
    a: "Providers price input and output tokens separately. Many models list a higher rate for output, so long answers can account for a large share of the cost. Estimate each type of token using its own rate.",
  },
  {
    q: "What is a token in LLM pricing?",
    a: "A token is roughly 0.75 English words, or approximately 4 characters. A 1,000-word document contains around 1,333 tokens. All prices in this table are quoted per million tokens ($/1M) to allow direct comparison across models.",
  },
  {
    q: "What is prompt caching and how does it affect cost?",
    a: "Prompt caching can lower input charges when requests reuse context and hit the cache. Cache-read, write, and storage charges vary by model and provider. Use the Cache Read column to compare listed rates and check your provider's cache rules before estimating savings.",
  },
];

const CANONICAL = "https://llmmargin.com/llm-pricing";
const OG_IMAGE = "https://llmmargin.com/opengraph.jpg";
const TITLE_STR = "LLM API Pricing Comparison by Model";
const DESC = "Compare LLM input and output prices per million tokens, context windows, and cache rates. Uses OpenRouter pricing with a saved fallback.";

type SortCol = "name" | "input" | "output" | "ctx";

export default function LlmPricingPage() {
  const [models, setModels] = useState<ModelPrice[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortCol>("input");
  const [sortDir, setSortDir] = useState<1 | -1>(1);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchModels().then((m) => {
      setModels(m);
      setLoaded(true);
    });
  }, []);

  const highlighted = useMemo(
    () =>
      HIGHLIGHTED_IDS.map((id) => models.find((m) => m.id === id)).filter(
        Boolean,
      ) as ModelPrice[],
    [models],
  );

  const providers = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of models) counts[m.provider] = (counts[m.provider] ?? 0) + 1;
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([p]) => p);
  }, [models]);

  const filtered = useMemo(() => {
    let list = models;
    if (providerFilter !== "all") list = list.filter((m) => m.provider === providerFilter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q),
      );
    }
    return [...list].sort((a, b) => {
      if (sortBy === "input") return (a.inputPricePerMillion - b.inputPricePerMillion) * sortDir;
      if (sortBy === "output")
        return (a.outputPricePerMillion - b.outputPricePerMillion) * sortDir;
      if (sortBy === "ctx") return (a.contextLength - b.contextLength) * sortDir;
      return a.name.localeCompare(b.name) * sortDir;
    });
  }, [models, providerFilter, search, sortBy, sortDir]);

  function toggleSort(col: SortCol) {
    if (sortBy === col) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortBy(col);
      setSortDir(1);
    }
  }

  function SortIcon({ col }: { col: SortCol }) {
    if (sortBy !== col) return <span className="opacity-25 ml-1">↕</span>;
    return <span className="ml-1">{sortDir === 1 ? "↑" : "↓"}</span>;
  }

  const TOP_PROVIDERS = providers.slice(0, 8);

  return (
    <div className="min-h-screen bg-background">
      <title>{`${TITLE_STR} | LLM Margin`}</title>
      <meta name="description" content={DESC} />
      <meta
        name="keywords"
        content="LLM pricing 2026, gpt-4o mini pricing, claude haiku 4.5 pricing, gemini 2.5 flash pricing, llama pricing, openai api cost, anthropic api cost, deepseek pricing, AI model pricing comparison"
      />
      <link rel="canonical" href={CANONICAL} />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={TITLE_STR} />
      <meta property="og:description" content={DESC} />
      <meta property="og:url" content={CANONICAL} />
      <meta property="og:image" content={OG_IMAGE} />
      <meta property="og:site_name" content="LLM Margin" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={TITLE_STR} />
      <meta name="twitter:description" content={DESC} />
      <meta name="twitter:image" content={OG_IMAGE} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              "@context": "https://schema.org",
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "LLM Margin", item: "https://llmmargin.com" },
                { "@type": "ListItem", position: 2, name: "LLM API Pricing", item: CANONICAL },
              ],
            },
            {
              "@context": "https://schema.org",
              "@type": "FAQPage",
              mainEntity: FAQS.map(({ q, a }) => ({
                "@type": "Question",
                name: q,
                acceptedAnswer: { "@type": "Answer", text: a },
              })),
            },
          ]),
        }}
      />

      <div className="bg-gradient-to-b from-primary/5 to-background border-b">
        <div className="container mx-auto px-4 py-10">
          <div className="max-w-5xl mx-auto">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
              LLM API Pricing
            </p>
            <h1 className="text-3xl md:text-4xl font-bold mt-1 mb-3 leading-tight">
              LLM API pricing comparison
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed max-w-3xl">
              Compare input and output costs per million tokens, context windows, and cache rates
              where available. The table uses OpenRouter pricing and falls back to a saved snapshot
              when live data is unavailable.
            </p>
            <InferenceLink source="prices" />
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto space-y-8">

          {highlighted.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                Most-searched models
              </h2>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                {highlighted.map((m) => {
                  const provColor = getProviderColor(m.provider);
                  const pair = COMPARE_PAIRS.find(
                    (p) => p.a.id === m.id || p.b.id === m.id,
                  );
                  return (
                    <div key={m.id} className="bg-card border rounded-xl p-4 shadow-sm">
                      <p
                        className="text-xs font-semibold uppercase tracking-wider mb-1"
                        style={{ color: provColor }}
                      >
                        {m.provider.replace("meta-llama", "Meta")}
                      </p>
                      <p className="font-semibold text-sm mb-2 leading-tight">{m.name}</p>
                      <dl className="text-xs space-y-0.5">
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Input</dt>
                          <dd className="font-mono">${m.inputPricePerMillion.toFixed(3)}/1M</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Output</dt>
                          <dd className="font-mono">${m.outputPricePerMillion.toFixed(3)}/1M</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt className="text-muted-foreground">Context</dt>
                          <dd className="font-mono">
                            {m.contextLength
                              ? `${(m.contextLength / 1000).toLocaleString()}K`
                              : "—"}
                          </dd>
                        </div>
                      </dl>
                      {pair && (
                        <Link
                          href={`/compare/${pair.slug}`}
                          className="mt-2.5 block text-xs text-primary hover:underline"
                        >
                          Compare {pair.a.shortName} vs {pair.b.shortName} →
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-3 items-center">
            <input
              type="text"
              placeholder="Search models…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border border-input rounded-lg px-3 py-2 bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary w-52"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setProviderFilter("all")}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                  providerFilter === "all"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-primary/40"
                }`}
              >
                All
              </button>
              {TOP_PROVIDERS.map((p) => (
                <button
                  key={p}
                  onClick={() => setProviderFilter(p)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                    providerFilter === p
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {p.replace("meta-llama", "Meta")}
                </button>
              ))}
            </div>
            {loaded && (
              <span className="text-xs text-muted-foreground ml-auto">
                {filtered.length} model{filtered.length !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          <div className="border rounded-xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    {(
                      [
                        { col: "name" as SortCol, label: "Model" },
                        { col: "input" as SortCol, label: "Input $/1M" },
                        { col: "output" as SortCol, label: "Output $/1M" },
                        { col: "ctx" as SortCol, label: "Context" },
                      ] as const
                    ).map(({ col, label }) => (
                      <th
                        key={col}
                        onClick={() => toggleSort(col)}
                        className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground cursor-pointer hover:text-foreground select-none whitespace-nowrap"
                      >
                        {label}
                        <SortIcon col={col} />
                      </th>
                    ))}
                    <th className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                      Cache Read
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {!loaded ? (
                    Array.from({ length: 10 }).map((_, i) => (
                      <tr key={i} className="border-b">
                        <td className="px-4 py-3">
                          <div className="h-4 bg-muted animate-pulse rounded w-40" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="h-4 bg-muted animate-pulse rounded w-16" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="h-4 bg-muted animate-pulse rounded w-16" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="h-4 bg-muted animate-pulse rounded w-12" />
                        </td>
                        <td className="px-4 py-3">
                          <div className="h-4 bg-muted animate-pulse rounded w-10" />
                        </td>
                      </tr>
                    ))
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-10 text-center text-muted-foreground text-sm"
                      >
                        No models match your search.
                      </td>
                    </tr>
                  ) : (
                    filtered.map((m) => {
                      const provColor = getProviderColor(m.provider);
                      return (
                        <tr key={m.id} className="border-b hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-medium leading-tight">{m.name}</p>
                            <p
                              className="text-xs mt-0.5"
                              style={{ color: provColor }}
                            >
                              {m.provider.replace("meta-llama", "Meta")}
                            </p>
                            <InferenceLink source="prices" model={m} />
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            ${m.inputPricePerMillion.toFixed(3)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            ${m.outputPricePerMillion.toFixed(3)}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-xs text-muted-foreground">
                            {m.contextLength
                              ? `${(m.contextLength / 1000).toLocaleString()}K`
                              : "—"}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-xs">
                            {m.cacheReadPricePerMillion != null ? (
                              `$${m.cacheReadPricePerMillion.toFixed(3)}`
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <section className="space-y-3" aria-labelledby="workload-example">
            <h2 id="workload-example" className="text-xl font-semibold">
              When does the cheaper input rate cost more?
            </h2>
            <p className="max-w-3xl leading-relaxed">
              Suppose you summarize 10,000 support tickets a month. Each request sends 1,000 tokens.
              Model A charges $0.50 for input and $4 for output per million tokens.
              Model B charges $1 for input and $1.50 for output. These are example rates.
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm tabular-nums">
                <caption className="sr-only">Monthly cost in US dollars for 10,000 summaries at three answer lengths</caption>
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th scope="col" className="p-3">Output per ticket</th>
                    <th scope="col" className="p-3 text-right">Model A</th>
                    <th scope="col" className="p-3 text-right">Model B</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["100 tokens", "$9.00", "$11.50"],
                    ["200 tokens", "$13.00", "$13.00"],
                    ["250 tokens", "$15.00", "$13.75"],
                  ].map(([length, a, b]) => (
                    <tr key={length} className="border-t">
                      <th scope="row" className="p-3 text-left font-normal">{length}</th>
                      <td className="p-3 text-right">{a}</td>
                      <td className="p-3 text-right">{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="max-w-3xl leading-relaxed">
              The two rates break even at 200 output tokens per ticket. With a 250-token answer,
              you pay for 10 million input and 2.5 million output tokens. Model B costs
              {" "}$10 + $3.75 = $13.75, saving $1.25 a month.
            </p>
            <p className="max-w-3xl leading-relaxed">
              That advantage disappears if Model B needs a full retry on 10% of tickets and
              Model A succeeds on the first try. The extra 1,000 requests bring B to about
              $15.13. Use your actual retry rate to{" "}
              <Link href="/blog/ai-agent-cost-per-task" className="text-primary underline underline-offset-4">
                compare costs per accepted result
              </Link>.
            </p>
          </section>

          <div className="bg-card border rounded-xl p-5">
            <h3 className="font-semibold mb-1">Turn these prices into a margin forecast</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Plug any model's price into the Margin Simulator to see gross margin, cost per user,
              and breakeven MAU for your product — or compare two models head-to-head.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/margin-calculator"
                className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2"
              >
                Margin Simulator →
              </Link>
              <Link href="/compare">
                <button className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                  Compare two models
                </button>
              </Link>
              <Link href="/cost-per-user">
                <button className="inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground h-9 px-4 py-2">
                  Cost Per User Calculator
                </button>
              </Link>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-5">LLM API pricing — frequently asked questions</h2>
            <div className="space-y-4">
              {FAQS.map(({ q, a }) => (
                <div key={q} className="bg-card border rounded-xl p-5">
                  <h3 className="font-semibold mb-2">{q}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{a}</p>
                </div>
              ))}
            </div>
          </div>

          <SeoFooter
            paragraph="The table loads pricing from OpenRouter when you open the page and uses a saved snapshot if the request fails. Check your provider's current rates before budgeting. Use the Margin Simulator to estimate how a model choice affects your gross margin."
            links={[
              { href: "/compare", anchor: "Compare two LLM models side-by-side" },
              { href: "/cost-per-user", anchor: "LLM cost per user calculator" },
              { href: "/blog/how-to-calculate-llm-cost-per-user", anchor: "How to calculate LLM cost per user" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
