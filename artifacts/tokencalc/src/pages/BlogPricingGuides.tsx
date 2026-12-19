import { ArticleTools, ModelCosts } from "@/components/ArticleCosts";
import { rates } from "@/lib/article-rates";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { agencyExampleSlug, agencyQuoteExample, agentExampleSlug, agentQuoteExample, quoteExampleUrl } from "@/lib/quote-examples";
import { calculateQuote, money, type QuoteInput } from "../../../api-server/src/worker/quote-model";
import { BlogAgentScenario, BlogBudgetScenario, BlogRoiScenario } from "./BlogPricingScenarios";

const site = "https://llmmargin.com";
const image = `${site}/opengraph.jpg`;

interface ArticleProps {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  intro: string;
  published?: string;
  children: ReactNode;
}

export function PricingArticle({ slug, title, seoTitle, description, intro, published = "2026-11-27", children }: ArticleProps) {
  const canonical = `${site}/blog/${slug}`;
  const refreshed = ["how-to-price-ai-credits", "ai-agent-cost-per-task"].includes(slug);
  const modified = refreshed ? "2026-12-19" : published;
  const dateLabel = new Date(modified).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  return (
    <article className="min-h-screen bg-background">
      <title>{seoTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta property="og:type" content="article" />
      <meta property="og:title" content={title} />
      <meta property="article:published_time" content={published} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: title,
            description,
            datePublished: published,
            dateModified: modified,
            image,
            author: { "@type": "Organization", name: "LLM Margin", url: `${site}/` },
            publisher: { "@type": "Organization", name: "LLM Margin" },
            mainEntityOfPage: canonical,
          }).replace(/</g, "\\u003c"),
        }}
      />
      <header className="border-b bg-gradient-to-b from-primary/5 to-background">
        <div className="mx-auto max-w-3xl px-4 py-10">
          <Link href="/blog" className="text-sm font-medium text-primary hover:underline">← Back to blog</Link>
          <h1 className="mt-3 text-3xl font-bold leading-tight md:text-4xl">{title}</h1>
          <p className="mt-4 leading-relaxed text-muted-foreground">{intro}</p>
          <time className="mt-4 block text-sm text-muted-foreground" dateTime={modified}>{refreshed && "Updated "}{dateLabel}</time>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-8 px-4 py-10 leading-relaxed">
        {children}
      </div>
    </article>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function GuideFaq({ questions }: { questions: [string, string][] }) {
  return (
    <Section title="Frequently asked questions">
      {questions.map(([question, answer]) => (
        <div key={question} className="space-y-1">
          <h3 className="text-lg font-semibold">{question}</h3>
          <p>{answer}</p>
        </div>
      ))}
    </Section>
  );
}

function PricingTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: string[][] }) {
  return (
    <div role="region" aria-label={caption} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead><tr className="border-b">{headers.map((header) => (
          <th key={header} scope="col" className="px-2 py-2 align-bottom">{header}</th>
        ))}</tr></thead>
        <tbody>{rows.map(([label, ...values]) => (
          <tr key={label} className="border-b">
            <th scope="row" className="px-2 py-2 align-top font-medium">{label}</th>
            {values.map((value, index) => <td key={headers[index + 1]} className="px-2 py-2 align-top tabular-nums">{value}</td>)}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

const quoteBuilder = "/ai-service-pricing-calculator";
const creditCalculator = "/tools/ai-credits-pricing-calculator";
const linkStyle = "font-medium text-primary underline underline-offset-4";

function WorkedQuote({ input, href }: { input: QuoteInput; href: string }) {
  const result = calculateQuote(input);
  return (
    <div className="space-y-4 rounded-xl border bg-card p-5 sm:p-6">
      <p className="font-semibold">{input.title}</p>
      <p>{input.scope}</p>
      <PricingTable caption="Illustrative client quote in USD" headers={["Quote line", "Amount"]} rows={[
        ["One-time setup", money(result.setupFee)],
        ["Monthly retainer", money(result.minimumRetainer)],
        ["Included requests per month", result.includedRequests.toLocaleString("en-US")],
        ["Model usage overage per 1,000 requests", money(result.overagePer1000)],
        ["First month before overages and taxes", money(result.firstMonthTotal)],
      ]} />
      <Button asChild><a href={href}>Open this editable quote</a></Button>
    </div>
  );
}

export function AiAutomationAgencyPricing() {
  const quote = calculateQuote(agencyQuoteExample);
  return (
    <PricingArticle
      slug="ai-automation-agency-pricing"
      title="AI Automation Agency Pricing for Client Projects"
      seoTitle="AI Automation Agency Pricing Guide | LLM Margin"
      description="Price AI automation work from discovery through setup and monthly support. Use a worked quote with a usage allowance, overages, and a margin target."
      intro="Price a client automation project in three parts. Scope discovery, quote a one-time setup fee for the build, and set a monthly retainer for support and included usage. Calculate the minimum price for each part before you commit to a figure."
      published="2026-11-30"
    >
      <Section title="What should an AI automation agency charge for?">
        <p>Use discovery to answer the questions that can change the quote. Identify the systems you need to connect, request sample records, and agree on the cases staff must review. If you sell discovery separately, list its deliverables and state how any credit applies to the build.</p>
        <p>For this example, quote one shared inbox and one CRM. The workflow classifies incoming leads, suggests an owner, and drafts a reply for staff approval. Acceptance covers routing and draft quality on a client-approved sample. Price a second inbox, new integrations, or automatic replies as separate work.</p>
      </Section>
      <Section title="Calculate setup, monthly support, and usage">
        <p>Build a cost estimate using your internal delivery rate. This example allows 24 setup hours at $75 an hour, including discovery within the setup scope. Monthly delivery includes four support hours, $55 for hosting and tools, and $20 in model usage for 4,000 requests at $0.005 each.</p>
        <p>Setup labor costs $1,800. With a 20% buffer, the cost is $2,160. Divide by 0.50 for a 50% target gross margin to get a setup fee of <strong>{money(quote.setupFee)}</strong>. The monthly cost is $375 before the buffer and $450 after it, which gives a <strong>{money(quote.minimumRetainer)} monthly retainer</strong> at the same margin.</p>
        <p>State how the client approves overages. An extra 1,000 requests adds $5 in model cost at these assumptions, or {money(quote.overagePer1000)} after the buffer and margin. If extra requests also increase support or hosting costs, quote those separately.</p>
      </Section>
      <Section title="Send a quote the client can approve">
        <p>Put the scope, fees, and included usage together. Clarify which credentials or samples the client supplies, who signs off, and how you handle changes. The sample below keeps internal hourly costs in the agency’s worksheet.</p>
        <WorkedQuote input={agencyQuoteExample} href={quoteExampleUrl(agencyExampleSlug)} />
        <p>Attach acceptance checks using the <Link href="/blog/ai-automation-proposal-template" className={linkStyle}>automation proposal template</Link>. Compare usage billing structures in the <Link href="/blog/ai-automation-retainer-pricing" className={linkStyle}>retainer pricing guide</Link>.</p>
      </Section>
      <GuideFaq questions={[
        ["Should I charge separately for discovery?", "Charge a separate discovery fee when the client needs a scoping deliverable or the build is too uncertain to price. Define the deliverable and say up front whether the fee applies as a credit."],
        ["What should the monthly retainer include?", "List the workflows to monitor, support hours, included usage, and the reporting or response commitments. Put major changes and extra integrations in a change order."],
        ["How can I show the client the value of the project?", "Use the client’s volume, net time saved after review, and expected adoption to calculate the value of released capacity. Subtract recurring fees before estimating payback."],
      ]} />
      <p>Check the business case with the <Link href="/blog/ai-automation-roi" className={linkStyle}>AI automation ROI calculator</Link>. For work with multiple model calls or added integrations, use the <Link href="/blog/ai-agent-development-cost" className={linkStyle}>AI agent development cost example</Link>.</p>
    </PricingArticle>
  );
}

export function AiAgentDevelopmentCost() {
  const quote = calculateQuote(agentQuoteExample);
  return (
    <PricingArticle
      slug="ai-agent-development-cost"
      title="AI Agent Development Cost to Build and Run"
      seoTitle="AI Agent Development Cost Guide | LLM Margin"
      description="Estimate AI agent development cost from engineering hours, integrations, testing, and monthly usage. Open a worked build-and-run quote."
      intro={`Estimate AI agent development cost by pricing implementation and ongoing operation separately. The document intake example costs the client ${money(quote.setupFee)} to build and ${money(quote.minimumRetainer)} per month to run. It includes an inventory integration and human review.`}
      published="2026-11-30"
    >
      <Section title="What drives the one-time build cost?">
        <p>Count every system the agent reads or writes to, the staff approval steps, and the cases that need testing. The example reads purchase orders from one inbox, checks them against one inventory list, and sends exceptions to staff. The client provides sample orders and the expected fields before build starts.</p>
        <PricingTable caption="Illustrative document intake agent build in hours" headers={["Build task", "Hours"]} rows={[
          ["Scope the workflow and define acceptance", "6"],
          ["Connect inbox and inventory access", "10"],
          ["Build extraction, validation, and exception routing", "14"],
          ["Test normal orders and failure cases", "8"],
          ["Deploy, train staff, and hand off", "4"],
          ["Total", "42"],
        ]} />
        <p>At $80 an hour, the build costs $3,360 in direct labor. Apply a 15% buffer to get $3,864. Divide by 0.50 for a 50% gross margin target and the modeled setup fee is <strong>{money(quote.setupFee)}</strong>.</p>
      </Section>
      <Section title="How much does the agent cost to run?">
        <p>At 2,500 documents per month, two model calls per document cost $45 at the illustrative token rates in the editable quote. Add $85 for hosting and tools and $400 for five hours of agency support. Monthly delivery costs $530 before the buffer and $609.50 after it, giving a <strong>{money(quote.minimumRetainer)} retainer</strong> at the same margin.</p>
        <p>Budget staff review separately if the customer handles it. If your team provides manual review, add its time to delivery cost. Test the estimate on a sample of short and long orders, then measure retries and acceptance before signing off on the monthly allowance.</p>
      </Section>
      <Section title="Open the worked build-and-run quote">
        <WorkedQuote input={agentQuoteExample} href={quoteExampleUrl(agentExampleSlug)} />
        <p>To compare production configurations, use the <Link href="/blog/ai-agent-cost-per-task" className={linkStyle}>cost per accepted task calculator</Link>. Use the <Link href="/blog/ai-automation-agency-pricing" className={linkStyle}>agency pricing guide</Link> to choose how to quote discovery and extra scope.</p>
      </Section>
      <GuideFaq questions={[
        ["How do I price a pilot?", "Pick one workflow, one integration, and an agreed set of test cases. Add implementation, review, and handoff hours before you set the fixed price."],
        ["What costs increase as agent usage grows?", "Model calls, paid tool calls, storage, and human review can all rise with volume. Recheck the cost at the rate you expect in a busy month."],
        ["When should I revise the estimate?", "Re-estimate when the client adds a system, changes acceptance criteria, or introduces substantially longer or more complex inputs."],
      ]} />
    </PricingArticle>
  );
}

export function AiAutomationRetainer() {
  return (
    <PricingArticle
      slug="ai-automation-retainer-pricing"
      title="How to Price an AI Automation Retainer"
      seoTitle="AI Automation Retainer Pricing Guide | LLM Margin"
      description="Set an AI automation retainer from support, hosting, and model costs. Compare bundled usage with pass-through billing and see what happens when usage doubles."
      intro="Price an AI automation retainer by budgeting the work needed to keep the automation running, adding the usage you cover, and dividing the buffered cost by one minus your target margin. Quote the included usage and the price of extra work before the client signs."
    >
      <Section title="Decide what the monthly fee covers">
        <p>List the workflows you monitor, what counts as an incident, and how quickly you will acknowledge an issue during your support hours. Set a limit on minor changes, such as four combined hours of monitoring, fixes, and small adjustments per month. Quote new integrations, additional workflows, or on-call coverage separately.</p>
        <p>Pick a unit the client can see in a report, such as a completed workflow run. Include the average cost of retries and failed attempts in your internal estimate. Define how you count duplicates and failed runs when you bill the client.</p>
      </Section>
      <Section title="Work out the monthly price floor">
        <p>Consider a lead-triage workflow that classifies an inquiry and prepares a draft for staff review. The example below assumes 3,000 completed runs per month and a 55% target gross margin. Costs are illustrative, and the client-facing prices are in whole US dollars.</p>
        <PricingTable
          caption="Illustrative monthly retainer cost calculation"
          headers={["Monthly item", "Cost"]}
          rows={[
            ["4 service hours × $55", "$220"],
            ["Hosting and tools", "$30"],
            ["3,000 runs × $0.03", "$90"],
            ["Cost before contingency", "$340"],
            ["20% contingency", "$68"],
            ["Buffered delivery cost", "$408"],
          ]}
        />
        <p>Divide $408 by 0.45 to get a $906.67 monthly price floor. A rounded <strong>$907 monthly retainer</strong> clears the target at the included volume. Price the initial build as a separate one-time line so changes in operating volume stay visible.</p>
      </Section>
      <Section title="Bundle usage or let the client pay the provider">
        <p>Bundling keeps the included service and usage on one invoice. With direct vendor billing, the client pays the provider and the agency prices the service and hosting it still supplies. With the same contingency and margin target, the agency’s direct-billing retainer works out to $667 before provider fees.</p>
        <PricingTable
          caption="Estimated client cost at normal and higher usage"
          headers={["Monthly runs", "Bundled with overages", "Client pays vendor directly"]}
          rows={[
            ["3,000", "$907 total", "$667 service + $90 vendor = $757"],
            ["6,000", "$907 + $240 overage = $1,147", "$667 service + $180 vendor = $847"],
          ]}
        />
        <p>The bundled overage is $80 per additional 1,000 runs. The calculation is $30 in model cost × 1.20 ÷ 0.45. At 6,000 runs, the buffered delivery cost rises to $516. Keeping the price at $907 would lower modeled margin to 43.1%. Billing the overage brings it back to about 55% if support and hosting stay constant.</p>
        <p>The direct-billing example assumes the vendor charges the same per-run rate and the client owns that bill. Before quoting it, agree who owns the vendor account, who watches its spending, and who can approve a limit increase.</p>
      </Section>
      <Section title="Put the usage rules on the quote">
        <p>State the included runs, overage charge, notification threshold, and who can approve extra volume. For this example, notify the client at 2,400 completed runs and get their consent before billing beyond the allowance. Review the rate if usage repeatedly exceeds the allowance or the workflow changes.</p>
        <p>Use the <Link href={quoteBuilder} className={linkStyle}>AI service pricing calculator</Link> to try your own costs. For the client-facing scope, use the <Link href="/blog/ai-automation-proposal-template" className={linkStyle}>AI automation proposal template</Link>.</p>
        <p>Use the quoted fee to <Link href="/blog/ai-automation-roi" className={linkStyle}>calculate the client’s payback period</Link> at two adoption levels.</p>
        <p>For discovery and one-time implementation, see the <Link href="/blog/ai-automation-agency-pricing" className={linkStyle}>complete agency pricing example</Link>.</p>
      </Section>
    </PricingArticle>
  );
}

export function AiAutomationProposal() {
  return (
    <PricingArticle
      slug="ai-automation-proposal-template"
      title="AI Automation Proposal Template for Client Projects"
      seoTitle="AI Automation Proposal Template | LLM Margin"
      description="Use a client-ready AI automation proposal template covering deliverables, acceptance tests, setup fees, recurring support, usage limits, and exclusions."
      intro="An AI automation proposal should say which workflow you will deliver, how the client will verify it, what they need to provide, and what they will pay. Use the template and invoice-intake example below to turn your estimate into a proposal the client can review."
    >
      <Section title="Copy this proposal outline">
        <dl className="space-y-3 rounded-xl border bg-card p-5">
          <div><dt className="font-semibold">Outcome</dt><dd>For [team], turn [input] into [result], with [person] approving [action].</dd></div>
          <div><dt className="font-semibold">Deliverables</dt><dd>Build [workflow count] for [named systems]. Include [test set, documentation, and training].</dd></div>
          <div><dt className="font-semibold">Acceptance</dt><dd>Approve the pilot when [measurable result] passes on [agreed samples]. Send exceptions to [owner].</dd></div>
          <div><dt className="font-semibold">Client responsibilities</dt><dd>Provide [access and sample data] by [date]. Assign [reviewer] to make decisions and approve launch.</dd></div>
          <div><dt className="font-semibold">Price and usage</dt><dd>Setup [fee], recurring service [fee], included [unit and allowance], and overage [price and approval rule]. State who pays vendor bills.</dd></div>
          <div><dt className="font-semibold">Timeline and changes</dt><dd>Allow [duration] after access is ready. Agree excluded work, how to price changes, and who receives the handoff.</dd></div>
        </dl>
      </Section>
      <Section title="Worked example for invoice intake">
        <p>Process PDF invoices from one approved mailbox. Extract vendor, invoice number, date, currency, and total into one review queue. A finance team member approves each record before it can be written to the accounting system.</p>
        <p>Test an agreed set of 30 representative, anonymized invoices. Require all five fields to match the verified values on at least 27 of the 30 documents. Route every unreadable or flagged duplicate in the test set to a reviewer. Verify that no record reaches the accounting system without approval. Record failures and rerun the agreed cases before launch.</p>
        <p>The client supplies the examples, the mailbox and accounting access, and a named reviewer. Allow two weeks after access is ready. Exclude handwritten invoices, additional inboxes, payments, and tax coding from this quote. Confirm the cost and timing of any added scope before work starts.</p>
        <PricingTable
          caption="Illustrative invoice-intake proposal in US dollars"
          headers={["Proposal line", "Example"]}
          rows={[
            ["One-time setup and pilot", "$2,400"],
            ["Monitoring and support", "$780 per month"],
            ["Included usage", "2,000 processed PDFs per month"],
            ["Approved additional usage", "$20 per extra 500 PDFs"],
            ["First month before overages and taxes", "$3,180"],
          ]}
        />
      </Section>
      <Section title="Keep the pricing assumptions behind the quote">
        <p>The example uses 16 setup hours at $60 per hour. Monthly costs are four service hours at $60, $40 for tools, and $32 to process 2,000 documents at $0.016 each. Applying a 20% buffer and dividing by 0.48 for a 52% margin target gives the $2,400 setup fee and $780 retainer. The same formula gives a $20 overage per 500 documents and assumes no extra labor or hosting.</p>
        <p>Send the scope, quote, and client responsibilities together. Keep internal rates in your cost worksheet. Use the <Link href={quoteBuilder} className={linkStyle}>AI service pricing calculator</Link> to price a project, or read how to <Link href="/blog/ai-automation-retainer-pricing" className={linkStyle}>set the recurring support fee</Link> before sending the quote.</p>
        <p>Attach an <Link href="/blog/ai-automation-roi" className={linkStyle}>automation payback estimate</Link> showing what happens if adoption comes in below plan.</p>
      </Section>
    </PricingArticle>
  );
}

export function AiCreditsPricing() {
  return (
    <PricingArticle
      slug="how-to-price-ai-credits"
      title="How to Price AI Credits for a SaaS Product"
      seoTitle="How to Price AI Credits for SaaS | LLM Margin"
      description="Price AI credits from the cost of each action. Work through credit weights, discounted packs, payment fees, and margin when every credit is redeemed."
      intro="Price AI credits by calculating what each customer action costs to deliver, then setting its credit charge from the lowest effective price in your packs. Check the margin when customers spend their entire balance on the most expensive available actions."
    >
      <Section title="Define what a customer spends credits on">
        <p>Choose actions customers recognize, such as a standard summary or a full document review. Measure the model calls, retries, storage, and other variable delivery costs that make up each action. Use the <Link href="/blog/how-to-calculate-llm-cost-per-user" className={linkStyle}>LLM cost calculation guide</Link> to turn model usage into dollars.</p>
        <p>In this example, a summary costs $0.025 and a review costs $0.085. These USD amounts are illustrative fully loaded variable costs. If large documents cost more, cap the document size or add a separate priced action before offering a fixed credit charge.</p>
      </Section>
      <Section title="How many AI credits should one summary cost?">
        <p>For a 2,000-token source and 500-token summary, compare the model portion of one action before adding your other costs.</p>
        <ModelCosts calls={1} input={2000} output={500} models={[rates.terra, rates.sonnet, rates.opus, rates.carbon]} />
        <p>Claude Sonnet 5.5 costs $0.009 in this example. Add $0.016 for retrieval and other delivery costs and the action costs $0.025. The discounted pack below allows $0.005952 per credit, so round $0.025 / $0.005952 up to five credits.</p>
      </Section>
      <ArticleTools omit={[creditCalculator]} />
      <Section title="Find the delivery budget per credit">
        <p>Multiply the pack price by one minus your target margin. Subtract the fees and fixed delivery costs allocated to the pack. Divide what remains by the number of credits sold. Use the smallest result across your available packs to set a credit schedule shared by all customers.</p>
        <PricingTable
          caption="Illustrative credit packs at a 60% modeled margin target"
          headers={["Pack calculation", "Starter", "Discounted"]}
          rows={[
            ["Price and credits", "$29 for 1,000", "$49 for 2,500"],
            ["Maximum delivery cost at 60% target margin", "$11.60", "$19.60"],
            ["Illustrative payment fee", "$1.15", "$1.72"],
            ["Fixed delivery cost allocation", "$3.00", "$3.00"],
            ["Left for variable usage", "$7.45", "$14.88"],
            ["Variable cost budget per credit", "$0.00745", "$0.005952"],
          ]}
        />
        <p>At $0.005952 of variable budget per credit, divide the action’s cost by $0.005952 and round up. The standard summary uses <strong>5 credits</strong> and the document review uses <strong>15 credits</strong>. A starter-only calculation would suggest 4 and 12 credits, which leaves less room on the discounted pack.</p>
      </Section>
      <Section title="Stress-test full redemption before adding a discount">
        <p>With a charge of 12 credits, a 2,500-credit pack funds 208 full reviews. Those reviews cost $17.68 to deliver. With the assumed fee and fixed cost, the modeled margin is about 54.3% even before the remaining four credits are used.</p>
        <p>With a charge of 15 credits, the same pack funds 166 reviews and leaves 10 credits for two standard summaries. Modeled variable cost is $14.16. After fees and fixed delivery costs, the example has about 61.5% margin. Test heavy users, slower model calls, fuller documents, and your deepest discount with the same method.</p>
      </Section>
      <Section title="Make usage predictable for customers">
        <p>Show the credit cost before the action runs. State how failed jobs, refunds, expiry, rollover, and top-ups work, and make the remaining balance easy to find. Model the delivery cost of free credits separately so trial usage has its own budget.</p>
        <p>Use the <Link href={creditCalculator} className={linkStyle}>AI credits pricing calculator</Link> to explore price and margin for a representative action. Use the pack worksheet above to check fees, discounts, and a mix of different credit charges.</p>
        <p>If an action can fail or require a retry, <Link href="/blog/ai-agent-cost-per-task" className={linkStyle}>measure cost per accepted task</Link> before assigning its credit charge.</p>
      </Section>
    </PricingArticle>
  );
}

export function LlmBudgetManagement() {
  return (
    <PricingArticle
      slug="llm-budget-management"
      title="LLM Budget Management for Small Teams"
      seoTitle="LLM Budget Management for Small Teams | LLM Margin"
      description="Allocate a monthly LLM API budget by workload, set alert and cap thresholds, and estimate month-end spend before approving extra usage."
      intro="Manage your LLM budget by giving each workload a monthly allocation, an owner, and a rule for what happens when spending rises. Review actual and projected spend weekly, and keep a reserve for changes someone explicitly approves."
      published="2026-11-30"
    >
      <Section title="What will your LLM spend be by month-end?">
        <p>Multiply spend to date by the number of days in the month, then divide by elapsed days. The forecast assumes the same daily pace. Compare it with your allocation and the budget left after funding other workloads.</p>
        <BlogBudgetScenario />
      </Section>
      <Section title="Give each workload an owner and an allocation">
        <p>Start with a dollar forecast for each feature. Use expected request volume, average input and output tokens, and measured retry usage to estimate model spend. Assign each request to one workload and environment in your usage records. Include spending that bypasses your gateway when reconciling to provider invoices. Use the same date range, time zone, and currency in both reports.</p>
        <p>A small SaaS team might allocate a $1,500 monthly model API budget this way. Hosting, staff time, and fixed subscriptions belong on separate lines if you also need the full operating budget.</p>
        <PricingTable
          caption="Illustrative monthly LLM API budget in US dollars"
          headers={["Workload", "Owner", "Allocation", "Response if spend rises"]}
          rows={[
            ["Support assistant", "Support lead", "$750", "Pause optional summaries before limiting support replies"],
            ["Document analysis", "Product lead", "$320", "Queue low-priority batch jobs"],
            ["Evaluation runs", "Engineering lead", "$150", "Defer nonessential evaluations"],
            ["Sandbox experiments", "Engineering lead", "$130", "Stop experiment traffic at its cap"],
            ["Unassigned reserve", "Budget owner", "$150", "Release only after approving a revised forecast"],
          ]}
        />
      </Section>
      <Section title="Set alerts and decide what a cap should stop">
        <p>Send the support lead an alert at $600, or 80% of the $750 allocation. An alert leaves traffic running. A hard limit can reject traffic, so decide how the application will handle the affected request. Give production support and sandbox traffic separate limits so test usage cannot consume the support allocation.</p>
        <p>OpenAI distinguishes notifications from hard limits and documents a short enforcement lag. Cloudflare AI Gateway supports spend rules scoped by metadata such as team or application for covered traffic with known model pricing. Check which requests your chosen control covers and test the behavior on a small nonproduction workload. <a href="https://developers.openai.com/api/docs/guides/spend-limits" className={linkStyle}>OpenAI spend limits</a> and <a href="https://developers.cloudflare.com/ai-gateway/features/spend-limits/" className={linkStyle}>Cloudflare AI Gateway spend limits</a>.</p>
      </Section>
      <Section title="Review the run rate before spending the reserve">
        <p>If support has spent $420 by the end of day 8 in a 30-day month, the straight-line projection is $420 ÷ 8 × 30 = <strong>$1,575</strong> for support alone. It is an early signal. Check scheduled batches, weekdays, and traffic mix before using it as the forecast.</p>
        <p>Suppose the cause is a one-off batch and the revised support forecast is $900. Moving $150 from the reserve covers the increase and leaves the other workloads funded. If the revised forecast is $1,000, the full reserve still leaves a $100 shortfall. Identify which workload to reduce or get an explicit increase to the overall budget.</p>
        <p>For your review, record spend to date, month-end forecast, the reason for any variance, who owns the next action, and the date you’ll check it again. Use the <Link href="/budget-planner" className={linkStyle}>AI Budget Planner</Link> to model demand, then apply the spending controls in your own provider or gateway. The <Link href="/blog/ai-api-budget-planning-for-startups" className={linkStyle}>startup AI budget guide</Link> covers longer-term forecasting.</p>
      </Section>
      <GuideFaq questions={[
        ["How do I set an LLM budget for a feature?", "Estimate monthly request volume and average input and output token charges. Include observed retries, assign the workload an owner, and choose an alert threshold and a response if spending exceeds the plan."],
        ["Can a budget alert stop API spending?", "An alert sends a notification and leaves traffic running. An enforced limit can block covered requests. Test the scope, enforcement delay, and fallback behavior before using a hard limit in production."],
        ["How much reserve should I leave in an LLM budget?", "Price the change you need to absorb, such as an extra batch or a higher-volume week. In the example above, $150 of reserve covers a $150 increase in the support forecast."],
      ]} />
      <Section title="Use your budget in the next estimate">
        <p>Check whether the project justifies its recurring spend with the <Link href="/blog/ai-automation-roi" className={linkStyle}>AI automation ROI and payback calculator</Link>. If retries or review are driving the forecast higher, use the <Link href="/blog/ai-agent-cost-per-task" className={linkStyle}>AI agent cost per task calculator</Link> to compare delivery costs.</p>
      </Section>
    </PricingArticle>
  );
}

export function AiAutomationRoi() {
  return (
    <PricingArticle
      slug="ai-automation-roi"
      title="How to Calculate AI Automation ROI and Payback"
      seoTitle="AI Automation ROI Calculator | LLM Margin"
      description="Use this AI automation ROI calculator to test adoption, time saved, running costs, and payback with a worked client quote."
      intro="Calculate AI automation ROI by subtracting setup and recurring costs from the value gained, then dividing by those costs for the same period. To estimate payback, divide the setup fee by monthly net benefit once usage is steady."
      published="2026-11-30"
    >
      <Section title="AI automation ROI calculator">
        <p>Subtract monthly running costs from monthly capacity value. Divide the setup fee by that net value when it is positive. Adjust adoption and net minutes saved to see how sensitive the quote is.</p>
        <p>For monthly running cost, use your proposed retainer plus any vendor or support expenses still paid by the client. <a href={`${quoteBuilder}?source=automation-roi`} className={linkStyle}>Estimate the retainer in the quote builder</a>.</p>
        <BlogRoiScenario />
      </Section>
      <Section title="Measure the work the automation actually removes">
        <p>Time the current process on representative cases. Estimate how many cases the automation can handle and how often people will use it on eligible work. Time the new process too, including review, exception handling, and rework. Estimate the value of released capacity using the relevant loaded hourly rate. Record any cash savings separately, such as a reduction in paid overtime that the client can verify.</p>
        <p>Suppose a team handles 1,200 requests a month. The automation can handle 75% of them, and staff use it on 80% of eligible requests. A handled request takes 10 minutes today and 3 minutes with the automation, including review and exception work averaged across handled requests. The team values released staff capacity at $36 an hour. For the worked example, the client’s quote is $6,000 to set up the workflow and $900 per month to run it, including support and usage at both modeled volumes.</p>
      </Section>
      <Section title="Compare the same quote at two adoption levels">
        <PricingTable
          caption="Illustrative client ROI and payback in US dollars"
          headers={["Measure", "80% adoption", "40% adoption"]}
          rows={[
            ["Handled requests per month", "720", "360"],
            ["Hours released at 7 minutes per request", "84", "42"],
            ["Monthly value at $36 per hour", "$3,024", "$1,512"],
            ["Monthly value after the $900 run cost", "$2,124", "$612"],
            ["Simple payback on the $6,000 setup", "2.8 months", "9.8 months"],
            ["First-year ROI at steady adoption", "116%", "8%"],
          ]}
        />
        <p>At 80% adoption, annual capacity value is $36,288 and first-year cost is $16,800. The $19,488 difference divided by $16,800 gives 116% ROI. This values the time released. If the team’s cash expenses stay the same, report the result as capacity and explain how the client expects to use it.</p>
        <p>For a phased rollout, model each month and find when cumulative benefit after monthly costs covers the setup fee. If monthly net benefit is zero or negative at steady usage, there is no payback under those assumptions.</p>
      </Section>
      <Section title="Find the minimum adoption the client needs">
        <p>In this example each handled request releases 7 minutes worth $4.20. Covering $900 of monthly run costs takes at least 215 handled requests, or about 24% of the 900 eligible requests. For six-month payback, monthly value must cover $900 plus $1,000 toward setup. That requires at least 453 handled requests a month, just over half of eligible volume. Both thresholds round up to a whole request.</p>
        <p>Write the adoption assumption and the payback threshold into the business case. After the pilot, check handled requests, review time, and recurring costs against the assumptions. For the cost side of the model, use the <Link href={quoteBuilder} className={linkStyle}>AI service pricing calculator</Link> and show the workings next to the <Link href="/blog/ai-automation-proposal-template" className={linkStyle}>client proposal</Link>.</p>
        <p>For a broader model of automation benefits, see <a href="https://res.cloudinary.com/zapier-media/image/upload/v1788440001/Enterprise%20Content/Estimating_the_Value_of_AI_Automation_-_Zapier_eg1upf.pdf" className={linkStyle}>Zapier’s automation value methodology</a>.</p>
      </Section>
      <GuideFaq questions={[
        ["What costs belong in an AI automation ROI estimate?", "Include one-time setup and training, plus recurring software, API usage, hosting, and support. If review time is already included in net minutes saved, count it there once."],
        ["Does time saved count as cash savings?", "Value released staff time as capacity. Count cash savings when a specific expense falls, such as overtime or a contractor invoice, and verify that reduction after launch."],
        ["How do I calculate payback during rollout?", "Record the setup fee at month zero. Add the benefit minus running cost for each month using that month’s adoption rate. Payback arrives when the cumulative total first reaches zero."],
      ]} />
      <Section title="Check the recurring cost behind the quote">
        <p>Build a spending plan with the <Link href="/blog/llm-budget-management" className={linkStyle}>LLM budget forecast calculator</Link>. Use the <Link href="/blog/ai-agent-cost-per-task" className={linkStyle}>agent cost per accepted task calculator</Link> when the estimate includes retries or manual recovery.</p>
      </Section>
    </PricingArticle>
  );
}

export function AiAgentCostPerTask() {
  return (
    <PricingArticle
      slug="ai-agent-cost-per-task"
      title="How to Calculate AI Agent Cost per Task"
      seoTitle="AI Agent Cost per Task Formula | LLM Margin"
      description="Measure AI agent cost per accepted task across model calls, retries, review, and failed work. Compare two configurations and set a usage price floor."
      intro="Calculate AI agent cost per task by dividing the full cost of processing a workload by the number of tasks that meet your acceptance criteria. Include the cost of retries, paid tools, human review, and failed tasks in the total."
      published="2026-11-30"
    >
      <Section title="Which agent costs less per accepted task?">
        <p>Compare configurations on the same inputs and acceptance criteria. Include every billed attempt and human recovery cost, then divide each total by its accepted tasks.</p>
        <p>Enter the total cost for each sample. If you change the number of incoming tasks, update the dollar amounts to match that volume.</p>
        <BlogAgentScenario />
      </Section>
      <Section title="How do retries change AI agent cost per successful task?">
        <p>Suppose 1,000 invoices need 200 repeat calls and 960 reach an accepted result. Compare the bill for all 1,200 calls, including the unsuccessful work.</p>
        <ModelCosts calls={1200} input={2000} output={500} models={[rates.haiku, rates.sol, rates.fable, rates.carbon]} />
        <p>GPT-6.2 Sol costs $10.80 for those calls. With 40 minutes of review at $30 per hour, the cost per accepted invoice becomes $30.80 / 960, or about $0.0321. The acceptance count is hypothetical. In our <a className={linkStyle} href="/benchmarks#agreement">paired invoice benchmark</a>, two local models agreed on the same wrong balance four times.</p>
      </Section>
      <ArticleTools />
      <Section title="Decide what counts as an accepted task">
        <p>For an invoice intake agent, count one accepted task when a reviewer confirms that the required fields match the source document and the record reaches the review queue without a duplicate. A retry belongs to the original task. A manual rescue that bypasses the agent belongs in the recovery cost. Count agent outputs accepted after routine review once each.</p>
        <p>Give each incoming document a task ID. For each attempt record model and tool charges, and track review and recovery minutes separately. Compare the same mix of documents at the same acceptance standard. If both variants use the same document set, compare the results per variant without combining their costs or success counts.</p>
      </Section>
      <Section title="Compare two configurations on the same 1,000 tasks">
        <p>These illustrative US dollar figures include billed model and tool usage from all attempts, plus allocated hosting. The labor rows use $36 per hour for routine review and $30 for manual recovery. Recovery time is excluded from routine review to avoid counting it twice.</p>
        <PricingTable
          caption="Illustrative cost to deliver accepted invoice records"
          headers={["Measure", "Configuration A", "Configuration B"]}
          rows={[
            ["Model calls including retries", "$60", "$100"],
            ["Paid tools and hosting", "$50", "$50"],
            ["Routine review", "$120", "$75"],
            ["Manual recovery", "$100", "$50"],
            ["Total cost", "$330", "$275"],
            ["Accepted tasks", "850 (85%)", "950 (95%)"],
            ["Cost per accepted task", "$0.39", "$0.29"],
          ]}
        />
        <p>Configuration B costs $40 more in model calls. It saves $95 in review and recovery and delivers 100 additional accepted outputs. If the service requires 90% acceptance to launch, B also meets that requirement in the example. Track acceptance alongside unit cost so a cost cut that harms outcomes is visible.</p>
      </Section>
      <Section title="Turn the observed cost into a price floor">
        <p>If you charge for accepted tasks and aim for 55% gross margin, divide the unrounded cost per accepted task by 0.45. For B, $275 ÷ 950 ÷ 0.45 is about $0.643. Round <strong>up to $0.65 per accepted task</strong> to meet that target in this scenario. Include any delivery costs missing from the sample before setting the price. Add a separate contingency only for risks the observed costs don’t already cover.</p>
        <p>Test a busier month and a batch with harder cases before committing to a flat allowance. Use the <Link href={quoteBuilder} className={linkStyle}>AI service pricing calculator</Link> to model a client retainer after estimating monthly labor and usage. Use the <Link href="/blog/how-to-price-ai-credits" className={linkStyle}>AI credits pricing guide</Link> if customers pay with credits.</p>
        <p>The <a href="https://www.finops.org/framework/capabilities/unit-economics/" className={linkStyle}>FinOps Foundation’s unit economics framework</a> describes moving from token-based measures toward measures tied to outcomes.</p>
      </Section>
      <GuideFaq questions={[
        ["Do retries count as new agent tasks?", "Assign retries to the original task and add their billed costs. Count one accepted task when an output meets your acceptance criteria, even if it took several attempts."],
        ["How do I report cost when an agent accepts zero tasks?", "Report total spend and zero accepted tasks. Cost per accepted task and the price floor are undefined until at least one task meets your acceptance criteria."],
        ["How do I apply a gross margin target to cost per task?", "Divide the unrounded delivery cost per accepted task by one minus the target margin. At a 55% margin target, divide by 0.45, then round the minimum price up to the next cent."],
      ]} />
      <Section title="Use task cost in the rest of the plan">
        <p>Plan monthly provider spend with the <Link href="/blog/llm-budget-management" className={linkStyle}>LLM budget forecast calculator</Link>. Then compare delivery cost with the value of released staff time in the <Link href="/blog/ai-automation-roi" className={linkStyle}>AI automation ROI and payback calculator</Link>.</p>
        <p>Estimate setup, integrations, and rollout with the <Link href="/blog/ai-agent-development-cost" className={linkStyle}>AI agent development cost guide</Link>.</p>
      </Section>
    </PricingArticle>
  );
}
