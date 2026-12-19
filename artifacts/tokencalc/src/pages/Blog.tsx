import { guides } from "@/lib/guides";
import { Link } from "wouter";
import { SeoFooter } from "@/components/SeoFooter";

interface Post {
  slug: string;
  title: string;
  description: string;
  keywords: string;
  readMins: number;
  date: string;
  category: string;
}

const posts: Post[] = [
  ...guides.map(({slug, title, description, query, date, sections}) => ({
    slug: "/blog/" + slug, title, description, keywords: query, date, category: "Engineering",
    readMins: Math.max(1, Math.ceil(sections.flatMap(s => s.paragraphs).join(" ").split(/\s+/).length / 220)),
  })),
  {
    slug: "/blog/ai-automation-agency-pricing",
    title: "AI Automation Agency Pricing for Client Projects",
    description: "Price discovery, setup, support, and overages with an editable lead-routing quote.",
    keywords: "AI automation agency pricing, setup fee, monthly retainer",
    readMins: 4,
    date: "2026-11-30",
    category: "Client Pricing",
  },
  {
    slug: "/blog/ai-agent-development-cost",
    title: "AI Agent Development Cost to Build and Run",
    description: "Estimate engineering hours, integrations, testing, and monthly usage with a worked document intake quote.",
    keywords: "AI agent development cost, agent implementation, agent operating cost",
    readMins: 4,
    date: "2026-11-30",
    category: "Client Pricing",
  },
  {
    slug: "/blog/llm-budget-management",
    title: "LLM Budget Management for Small Teams",
    description:
      "Allocate API spend by workload, set thresholds, and work through a $1,500 budget with a shared reserve.",
    keywords: "LLM budget management, API spend alerts, spend caps",
    readMins: 3,
    date: "2026-11-30",
    category: "Budgeting",
  },
  {
    slug: "/blog/ai-automation-roi",
    title: "How to Calculate AI Automation ROI and Payback",
    description:
      "Use the interactive ROI calculator to test first-year return, payback, and the adoption a client project needs.",
    keywords: "AI automation ROI, payback period, client business case",
    readMins: 3,
    date: "2026-11-30",
    category: "Client Pricing",
  },
  {
    slug: "/blog/ai-agent-cost-per-task",
    title: "How to Calculate AI Agent Cost per Task",
    description:
      "Compare two agent configurations after retries, manual review, and failures, then calculate a per-task price floor.",
    keywords: "AI agent cost per task, cost per accepted task, agent pricing",
    readMins: 3,
    date: "2026-11-30",
    category: "Unit Economics",
  },
  {
    slug: "/blog/ai-automation-retainer-pricing",
    title: "How to Price an AI Automation Retainer",
    description:
      "Build a monthly fee from delivery costs and compare bundled usage with direct vendor billing when client volume doubles.",
    keywords: "AI automation retainer pricing, monthly contracts, usage fees",
    readMins: 4,
    date: "2026-11-27",
    category: "Client Pricing",
  },
  {
    slug: "/blog/ai-automation-proposal-template",
    title: "AI Automation Proposal Template for Client Projects",
    description:
      "Use a scope and pricing outline with a worked invoice-intake proposal, including acceptance tests and exclusions.",
    keywords: "AI automation proposal template, client scope, acceptance testing",
    readMins: 4,
    date: "2026-11-27",
    category: "Client Pricing",
  },
  {
    slug: "/blog/how-to-price-ai-credits",
    title: "How to Price AI Credits for a SaaS Product",
    description:
      "Calculate how many credits each action should cost and test whether a discounted pack meets your margin when fully used.",
    keywords: "AI credits pricing, usage credits, SaaS gross margin",
    readMins: 4,
    date: "2026-11-27",
    category: "Unit Economics",
  },
  {
    slug: "/blog/how-to-price-ai-support-chatbot",
    title: "How to Price an AI Support Chatbot for a Client",
    description:
      "Work through setup labor, model costs, the monthly retainer, and overages. See a sample client proposal and open the same example in the quote calculator.",
    keywords: "AI chatbot pricing, client quote, chatbot retainer",
    readMins: 5,
    date: "2026-11-27",
    category: "Client Pricing",
  },
  {
    slug: "/blog/how-to-calculate-llm-cost-per-user",
    title: "How to Calculate LLM Cost Per User (Formula, Examples, Benchmarks)",
    description:
      "The exact formula for LLM cost per user, worked examples for GPT-6.3 Astra, Claude Sonnet 5.5 and Gemini Carbon, and the four numbers most founders get wrong when modeling AI unit economics.",
    keywords:
      "LLM cost per user, AI cost per user, calculate ChatGPT API cost, OpenAI cost per user, Claude cost per user",
    readMins: 9,
    date: "2026-05-09",
    category: "Unit Economics",
  },
  {
    slug: "/blog/ai-api-budget-planning-for-startups",
    title: "AI API Budget Planning for Startups: A Practical 12-Month Framework",
    description:
      "How early-stage startups should size, allocate, and stress-test their OpenAI, Anthropic, and Gemini budgets — including the three scenarios every founder should model before raising.",
    keywords:
      "AI API budget, OpenAI budget for startups, AI cost forecast, LLM budget planning, startup AI spend",
    readMins: 11,
    date: "2026-05-09",
    category: "Budgeting",
  },
];

export default function Blog() {
  return (
    <div className="min-h-screen bg-background">
      <title>AI Service Pricing and LLM Cost Guides | LLM Margin</title>
      <meta
        name="description"
        content="Worked guides for pricing AI client projects, estimating LLM cost per user, and budgeting AI API spend."
      />
      <meta
        name="keywords"
        content="AI service pricing guides, LLM cost guides, AI unit economics, AI startup budget"
      />
      <link rel="canonical" href="https://llmmargin.com/blog" />
      <meta property="og:title" content="AI Service Pricing and LLM Cost Guides" />
      <meta
        property="og:description"
        content="Worked guides for pricing AI client projects, estimating LLM cost per user, and budgeting AI API spend."
      />

      <div className="bg-gradient-to-b from-primary/5 to-background border-b">
        <div className="container mx-auto px-4 py-12">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-3">
            LLM Margin Blog
          </p>
          <h1 className="text-3xl md:text-4xl font-bold mb-3">
            AI service pricing and LLM cost guides
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl">
            Price an AI project for a client, estimate what each user costs, or
            plan your next API budget. Use the worked examples and calculators
            to plug in your own numbers.
          </p>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10">
        <div className="grid gap-6 max-w-3xl mx-auto">
          {posts.map((post) => (
            <Link
              key={post.slug}
              href={post.slug}
              className="block bg-card border rounded-xl p-6 shadow-sm hover:border-primary/40 hover:shadow-md transition-all"
              data-testid={`card-post-${post.slug.split("/").pop()}`}
            >
              <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary font-semibold">
                  {post.category}
                </span>
                <span>{post.readMins} min read</span>
                <span>·</span>
                <time dateTime={post.date}>
                  {new Date(post.date).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
              </div>
              <h2 className="text-xl md:text-2xl font-bold mb-2 leading-tight">
                {post.title}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {post.description}
              </p>
              <p className="text-sm text-primary font-medium mt-4">
                Read the guide →
              </p>
            </Link>
          ))}
        </div>

        <div className="max-w-3xl mx-auto mt-12">
          <SeoFooter
            paragraph="Start with the calculator that matches the numbers you need."
            links={[
              { href: "/ai-service-pricing-calculator", anchor: "AI Service Pricing Calculator" },
              { href: "/margin-calculator", anchor: "SaaS Margin Simulator" },
              { href: "/cost-per-user", anchor: "Cost Per User Calculator" },
              { href: "/budget-planner", anchor: "AI Budget Planner" },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
