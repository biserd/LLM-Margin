import { Link } from "wouter";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Button } from "@/components/ui/button";
import { SeoFooter } from "@/components/SeoFooter";

import { ModelCosts, ArticleTools } from "@/components/ArticleCosts";
import { rates, scalingData, writingModels } from "@/lib/article-rates";

const modelPriceData = [rates.astra, rates.sonnet, rates.carbon, rates.terra];

export default function BlogCostPerUser() {
  return (
    <div className="min-h-screen bg-background">
      <title>How to Calculate LLM Cost Per User (Formula + Examples) | LLM Margin</title>
      <meta
        name="description"
        content="The exact formula for LLM cost per user, worked examples for GPT-6.3 Astra, Claude 5.5 and Gemini Carbon, and the four numbers most founders get wrong when modeling AI unit economics."
      />
      <meta
        name="keywords"
        content="LLM cost per user, calculate AI cost per user, OpenAI cost per user, ChatGPT API cost per user, Claude cost per user, Gemini cost per user, AI unit economics"
      />
      <link rel="canonical" href="https://llmmargin.com/blog/how-to-calculate-llm-cost-per-user" />
      <meta property="og:type" content="article" />
      <meta property="og:title" content="How to Calculate LLM Cost Per User (Formula + Examples)" />
      <meta property="og:description" content="The exact formula for LLM cost per user, with worked examples for GPT-6.3 Astra, Claude 5.5 and Gemini Carbon at 1K, 10K, and 100K MAU." />
      <meta property="og:url" content="https://llmmargin.com/blog/how-to-calculate-llm-cost-per-user" />
      <meta property="og:image" content="https://llmmargin.com/opengraph.jpg" />
      <meta property="og:site_name" content="LLM Margin" />
      <meta property="article:published_time" content="2026-05-09" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content="How to Calculate LLM Cost Per User (Formula + Examples)" />
      <meta name="twitter:description" content="The exact formula for LLM cost per user, with worked examples for GPT-6.3 Astra, Claude 5.5 and Gemini Carbon at 1K, 10K, and 100K MAU." />
      <meta name="twitter:image" content="https://llmmargin.com/opengraph.jpg" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Article",
            headline:
              "How to Calculate LLM Cost Per User (Formula, Examples, Benchmarks)",
            description:
              "The exact formula for LLM cost per user, worked examples for GPT-6.3 Astra, Claude 5.5 and Gemini Carbon, and the four numbers most founders get wrong.",
            datePublished: "2026-05-09",
            dateModified: "2026-12-19",
            author: { "@type": "Organization", name: "LLM Margin" },
            publisher: {
              "@type": "Organization",
              name: "LLM Margin",
              logo: { "@type": "ImageObject", url: "https://llmmargin.com/favicon.svg" },
            },
            mainEntityOfPage: "https://llmmargin.com/blog/how-to-calculate-llm-cost-per-user",
          }),
        }}
      />

      <div className="bg-gradient-to-b from-primary/5 to-background border-b">
        <div className="container mx-auto px-4 py-10">
          <div className="max-w-3xl mx-auto">
            <Link
              href="/blog"
              className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
            >
              ← Back to blog
            </Link>
            <h1 className="text-3xl md:text-4xl font-bold mt-3 mb-3 leading-tight">
              How to calculate LLM cost per user (formula, examples, benchmarks)
            </h1>
            <p className="text-base text-muted-foreground leading-relaxed">
              Multiply the cost of a call by monthly calls per active user. With 500 input and 800 output tokens per call, 90 calls cost $0.81 on Claude Sonnet 5.5. Here’s how the same workload scales to 100,000 users.
            </p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-4">
              <span>9 min read</span>
              <span>·</span>
              <time dateTime="2026-12-19">Updated December 19, 2026</time>
            </div>
          </div>
        </div>
      </div>

      <article className="container mx-auto px-4 py-10">
        <div className="max-w-3xl mx-auto prose-content space-y-6 text-foreground">
          <section>
            <h2 className="text-2xl font-bold mt-2 mb-3">
              The formula nobody writes down
            </h2>
            <p className="leading-relaxed">
              Every credible LLM cost-per-user number reduces to the same
              equation. Memorise it once and you can sanity-check any AI
              feature on the back of a napkin:
            </p>
            <div className="bg-card border rounded-xl p-5 my-4 font-mono text-sm md:text-base text-foreground">
              cost_per_user_per_month = <br />
              &nbsp;&nbsp;((input_tokens × input_price_per_M) + (output_tokens
              × output_price_per_M)) / 1,000,000 <br />
              &nbsp;&nbsp;× calls_per_active_user_per_day <br />
              &nbsp;&nbsp;× active_days_per_month
            </div>
            <p className="leading-relaxed">
              Four inputs, one output. The trick is that three of those four
              inputs are wrong in most spreadsheets we see — and the answer is
              extremely sensitive to all of them.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">
              Step 1: Get the per-call cost right
            </h2>
            <p className="leading-relaxed">
              How much does one AI request cost? For each call, multiply the two token counts by the matching rates below and divide their sum by one million. In this sample, output tokens cost five times as much as input tokens. A shorter answer can save more than a shorter prompt.
            </p>
            <div
              className="bg-card border rounded-xl p-4 my-5"
              data-testid="chart-model-prices"
            >
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Price per 1M tokens — input vs. output
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={modelPriceData} margin={{ top: 10, right: 10, left: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-45} textAnchor="end" height={95} />
                  <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: number) => `$${v.toFixed(2)} / 1M tokens`} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="input" fill="#2563eb" name="Input" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="output" fill="#dc2626" name="Output" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <p className="text-xs text-muted-foreground mt-3 italic">
                For a different usage pattern, enter your token counts in the <Link href="/cost-per-user" className="text-primary underline">cost-per-user calculator</Link>. Its OpenRouter rates may differ from direct provider rates.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">
              Step 2: Multiply by realistic usage, not best-case
            </h2>
            <p className="leading-relaxed">
              Two numbers matter here: <strong>calls per active user per
              day</strong> and <strong>active days per month</strong>. The
              founder mistake is plugging in your power user's behaviour as
              the average. The fix is borrowing the analytics convention:
              your blended usage is closer to the median than the mean.
            </p>
            <ul className="list-disc pl-6 space-y-1 leading-relaxed">
              <li>
                <strong>AI chat assistants</strong> (Intercom Fin, Notion AI):
                3–8 calls/day per active user, 12–18 active days/month.
              </li>
              <li>
                <strong>Workflow automations</strong> (Zapier AI, Bardeen):
                15–40 calls/day, 8–14 active days/month.
              </li>
              <li>
                <strong>Coding copilots</strong> (Cursor, Copilot): 50–200
                calls/day, 18–22 active days/month.
              </li>
              <li>
                <strong>Agentic apps</strong> (Devin-style, browser agents):
                5–20 calls/run × 1–3 runs/day, but 5,000+ tokens per call.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">
              Step 3: A worked example you can copy
            </h2>
            <p className="leading-relaxed">
              Suppose you run an AI writing assistant. Average prompt is 500
              input tokens, response is 800 output tokens, the average user
              makes 6 calls on each of 15 active days. On Claude Sonnet 5.5 the monthly calculation works out as follows.
            </p>
            <div className="bg-card border rounded-xl p-5 my-4 text-sm leading-relaxed">
              <p>One call costs (500 × $2 + 800 × $10) / 1,000,000 = <strong>$0.009</strong>.</p>
              <p>Six calls cost $0.054 per active day. Over 15 days that is <strong>$0.81 per user per month</strong>.</p>
            </div>
            <ModelCosts calls={90} input={500} output={800} />
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">
              Step 4: Forecast the monthly bill at 100,000 users
            </h2>
            <p className="leading-relaxed">
              A single per-user number is useful for unit economics, but
              founders also need the total bill at scale. The chart below
              shows monthly AI spend across MAU, holding the writing-assistant
              usage profile fixed and varying only the model.
            </p>
            <div
              className="bg-card border rounded-xl p-4 my-5"
              data-testid="chart-scaling"
            >
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Total monthly bill by MAU
              </h3>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={scalingData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis
                    dataKey="mau"
                    tickFormatter={(v) => (v >= 1000 ? `${v / 1000}K` : v)}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      v >= 1000 ? `$${(v / 1000).toFixed(0)}K` : `$${v}`
                    }
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    formatter={(v: number) => `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
                    labelFormatter={(l) => `${Number(l).toLocaleString()} MAU`}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {writingModels.map((rate, i) => <Line key={rate.name} type="monotone" dataKey={rate.name} stroke={["#2563eb","#dc2626","#16a34a"][i]} strokeWidth={2.5} dot={false} />)}
                </LineChart>
              </ResponsiveContainer>
              <p className="text-xs text-muted-foreground mt-3 italic">
                At 100,000 active users this example costs $324,000 a month with GPT-6.3 Astra, $81,000 with Claude Sonnet 5.5 or $40,500 with GPT-6.1 Terra. Compare the cost of successful outputs before choosing.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">
              The four numbers most founders get wrong
            </h2>
            <ol className="list-decimal pl-6 space-y-2 leading-relaxed">
              <li>
                <strong>Output tokens.</strong> Engineers estimate based on
                "what feels short". Pull a week of real responses from your
                logs and average the actual completion lengths.
              </li>
              <li>
                <strong>System prompts and tool context.</strong> Your
                "500-token user prompt" is actually 500 + 1,800 tokens of
                system instructions, function schemas, and retrieved
                documents on every call.
              </li>
              <li>
                <strong>Retries and tool loops.</strong> Agent-style features
                that retry on validation errors or run multi-step tool chains
                routinely double the call count.
              </li>
              <li>
                <strong>Power-user concentration.</strong> The top 5% of users
                consume 40-60% of calls. A blended per-user number hides
                whether your top decile is unprofitable.
              </li>
            </ol>
          </section>

          <section className="bg-primary/5 border border-primary/20 rounded-xl p-6 my-8">
            <h3 className="text-lg font-bold mb-2">
              Plug your own numbers in
            </h3>
            <p className="text-sm leading-relaxed mb-4">
              Check whether actual billed requests match your forecast. Include any charges for tools and retries in your cost per user.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/cost-per-user">
                <Button size="default" data-testid="cta-cost-per-user">
                  Open the Cost Per User Calculator →
                </Button>
              </Link>
              <Button asChild size="default" variant="outline" data-testid="cta-margin-simulator">
                <Link href="/margin-calculator">Run the Margin Simulator</Link>
              </Button>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold mt-6 mb-3">Where to go next</h2>
            <p className="leading-relaxed">
              Once you know per-user cost, the next question is how to size
              your monthly AI spend across features and forecast it through a
              fundraising milestone. We cover that in our companion guide:{" "}
              <Link
                href="/blog/ai-api-budget-planning-for-startups"
                className="text-primary hover:underline font-medium"
              >
                AI API budget planning for startups
              </Link>
              . If you only have ten minutes today, run your numbers through
              the{" "}
              <Link href="/margin-calculator" className="text-primary hover:underline font-medium">
                SaaS margin simulator
              </Link>{" "}
              and see whether your AI feature actually clears 60% gross
              margin.
            </p>
            <p className="mt-3 leading-relaxed">
              If you’re estimating usage for a client project, see how to turn that cost
              into a setup fee, retainer, and usage allowance in our{" "}
              <Link
                href="/blog/how-to-price-ai-support-chatbot"
                className="font-medium text-primary hover:underline"
              >
                AI support chatbot pricing guide
              </Link>.
            </p>
          </section>

          <p className="my-6 text-sm text-muted-foreground">
            Once you know the cost of your AI actions, use those numbers to{" "}
            <Link href="/blog/how-to-price-ai-credits" className="font-medium text-primary underline">price AI credits and test pack discounts</Link>.
          </p>
          <p className="my-6 text-sm text-muted-foreground">
            If a workflow can retry or require a human review, track <Link href="/blog/ai-agent-cost-per-task" className="font-medium text-primary underline">AI agent cost per accepted task</Link> before forecasting cost per user.
          </p>
          <ArticleTools omit={["/margin-calculator"]} />
          <SeoFooter
            paragraph="LLM cost per user is the single most important number in AI SaaS unit economics — and almost no published guide gives you the full formula plus a calculator. This guide is the founder's version: short on theory, long on the numbers you actually need to defend to your board."
            links={[
              { href: "/cost-per-user", anchor: "Cost Per User Calculator" },
              { href: "/budget-planner", anchor: "AI Budget Planner" },
              { href: "/margin-calculator", anchor: "SaaS Margin Simulator" },
            ]}
          />
        </div>
      </article>
    </div>
  );
}
