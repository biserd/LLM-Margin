import { Link } from "wouter";
import { COMPARE_PAIRS, PAIRS_BY_CATEGORY } from "@/lib/comparePairs";
import { SeoFooter } from "@/components/SeoFooter";

const title = "LLM Model Matchups: Token & Monthly Costs";

export default function CompareIndex() {
  const categories = Object.keys(PAIRS_BY_CATEGORY);
  const totalPairs = COMPARE_PAIRS.length;
  const description = `Browse ${totalPairs} preset LLM matchups. Compare input and output token prices and estimate monthly costs for the same workload.`;

  return (
    <div className="min-h-screen bg-background">
      <title>{`${title} | LLM Margin`}</title>
      <meta
        name="description"
        content={description}
      />
      <meta
        name="keywords"
        content="LLM price comparison, GPT vs Claude, Claude vs Gemini, OpenAI pricing comparison, AI model cost comparison, LLM token cost comparison"
      />
      <link rel="canonical" href="https://llmmargin.com/compare" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content="https://llmmargin.com/compare" />
      <meta property="og:image" content="https://llmmargin.com/opengraph.jpg" />
      <meta property="og:site_name" content="LLM Margin" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content="https://llmmargin.com/opengraph.jpg" />

      <div className="bg-gradient-to-b from-primary/5 to-background border-b">
        <div className="container mx-auto px-4 py-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
            LLM Comparison Hub
          </p>
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            Compare LLM model matchups
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Open a preset matchup to compare input and output token prices. Enter
            the same usage for both models to estimate what each would cost per month.{" "}
            <a href="#review-cost" className="text-primary underline underline-offset-4">
              See when fewer manual corrections can justify a higher bill.
            </a>
          </p>
          <a className="inline-block mt-3 text-primary underline underline-offset-4" href="/#from=compare">Compare API costs with self-hosting →</a>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        <div className="max-w-4xl mx-auto space-y-10">
          {categories.map((cat) => (
            <section key={cat} data-testid={`section-${cat.replace(/\s+/g, "-").toLowerCase()}`}>
              <h2 className="text-xl font-bold mb-4">{cat}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {PAIRS_BY_CATEGORY[cat].map((pair) => (
                  <Link
                    key={pair.slug}
                    href={`/compare/${pair.slug}`}
                    className="block bg-card border rounded-lg p-4 hover:border-primary/40 hover:shadow-sm transition-all group"
                    data-testid={`link-pair-${pair.slug}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold">
                          <span className="truncate">{pair.a.shortName}</span>
                          <span className="text-muted-foreground text-xs">vs</span>
                          <span className="truncate">{pair.b.shortName}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {pair.a.provider} · {pair.b.provider}
                        </p>
                      </div>
                      <span className="text-primary opacity-0 group-hover:opacity-100 transition-opacity text-sm">
                        →
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}

          <section id="review-cost" className="max-w-3xl scroll-mt-24 space-y-3 leading-relaxed">
            <h2 className="text-xl font-bold">When is a model worth $40 more a month?</h2>
            <p>
              Suppose a team extracts invoice totals. With the default settings in a matchup,
              1,000 people each make 5 calls a day for 20 days. That gives you 100,000 calls
              a month. Say Model A costs $80 and Model B costs $120 for those calls.
            </p>
            <p>
              If a reviewer takes two minutes to correct a total and their time costs $30 an
              hour, each correction costs $1. Divide the $40 difference by $1 to find the
              break-even point. <strong>At 41 fewer corrections a month, Model B saves $1</strong>{" "}
              after you include review time.
            </p>
            <p>
              Try both models on the same invoices. Count the totals a person had to fix and
              time those fixes. Include any extra calls in each bill. If a person still checks
              every invoice, leave that shared review time out of the savings.
            </p>
            <p>
              These costs are illustrative. Our{" "}
              <Link href="/benchmarks" className="text-primary underline underline-offset-4">
                invoice extraction benchmark
              </Link>{" "}
              shows how to check exact matches on 24 synthetic invoices with two prompt versions.
            </p>
          </section>

          <SeoFooter
            paragraph="Matchup pages use OpenRouter pricing when available and fall back to saved prices. For a searchable view of model rates, open the LLM API pricing table."
            links={[
              { href: "/llm-pricing", anchor: "LLM API pricing table" },
              { href: "/cost-per-user", anchor: "Cost Per User Calculator" },
              { href: "/margin-calculator", anchor: "SaaS Margin Simulator" },
              { href: "/budget-planner", anchor: "AI Budget Planner" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
