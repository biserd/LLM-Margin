import { asOf, rates, tokenCost, type Rate } from "@/lib/article-rates";

const link = "text-primary font-medium underline underline-offset-4";
const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 4 });

export function ModelCosts({ calls, input, output, models = Object.values(rates) }: {
  calls: number; input: number; output: number; models?: Rate[];
}) {
  const count = (n: number) => n.toLocaleString("en-US");
  return (
    <div className="my-5 rounded-xl border bg-card p-4 text-sm">
      <table className="w-full text-right tabular-nums">
        <caption className="pb-3 text-left leading-relaxed font-medium">
          {count(calls)} calls with {count(input)} input and {count(output)} billable output tokens each
        </caption>
        <thead className="text-muted-foreground">
          <tr><th scope="col" className="text-left">Model</th><th scope="col">In / 1M</th><th scope="col">Out / 1M</th><th scope="col">Total</th></tr>
        </thead>
        <tbody>{models.map(model => <tr className="border-t" key={model.name}>
          <th scope="row" className="py-2 pr-2 text-left font-medium"><a href={model.source} className={link}>{model.name}</a></th>
          <td>{usd(model.input)}</td><td>{usd(model.output)}</td><td className="font-semibold">{usd(tokenCost(model,input,output,calls))}</td>
        </tr>)}</tbody>
      </table>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Provider list prices checked <time dateTime={asOf}>December 19, 2026</time>. Each model links to its source.
        Standard short prompts, uncached text, USD. Count billed reasoning tokens in output where applicable.
        Excludes tools, storage, regional fees, discounts and retries. Equal token counts are an assumption. Test quality and token usage on your own workload.
      </p>
    </div>
  );
}

export function ArticleTools({ omit = [] }: { omit?: string[] }) {
  const tools = [
    ["/#audit", "Check failed requests and duplicate IDs in a free AI bill audit"],
    ["/margin-calculator", "Calculate gross margin after AI usage"],
    ["/tools/ai-credits-pricing-calculator", "Set a monthly AI credit allowance and top-up price"],
  ].filter(([path]) => !omit.includes(path) && !(path === "/#audit" && omit.includes("/")));
  if (!tools.length) return null;
  return <aside aria-label="Check your costs" className="my-6 border-l-4 border-primary pl-4">
    <h2 className="font-semibold text-lg">Check your own numbers</h2>
    <ul className="mt-2 space-y-2">{tools.map(([path,label]) =>
      <li key={path}><a className={link} href={path}>{label}</a></li>)}</ul>
  </aside>;
}
