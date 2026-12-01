import { useId, useState, type ReactNode } from "react";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdCents = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const decimals = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const money = (value: number) => usd.format(value);
const cents = (value: number) => usdCents.format(value);
const count = (value: number) => decimals.format(value);
const percent = (value: number) => `${count(value)}%`;

interface RangeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

function Range({ label, value, min, max, step = 1, format = count, onChange }: RangeProps) {
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-2 text-sm">
        <label htmlFor={id} className="font-medium">{label}</label>
        <span className="shrink-0 tabular-nums text-muted-foreground">{format(value)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        className="my-1 h-8 w-full cursor-pointer accent-primary focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      />
    </div>
  );
}

function Scenario({ onReset, children }: { onReset: () => void; children: ReactNode }) {
  return (
    <div data-markdown-exclude className="space-y-5 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Illustrative inputs in USD. Adjust them to test your own scenario.</p>
        <button type="button" onClick={onReset} className="min-h-10 rounded-md border px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Reset example</button>
      </div>
      {children}
    </div>
  );
}

function Results({ items }: { items: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-lg border bg-background p-3">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

interface Bar {
  label: string;
  value: number | null;
  highlight?: boolean;
}

function BarChart({ label, rows, format = money }: { label: string; rows: Bar[]; format?: (value: number) => string }) {
  const id = useId();
  const values = rows.map(({ value }) => value ?? 0);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const span = high - low || 1;
  return (
    <figure aria-labelledby={id} className="min-w-0 space-y-2 rounded-lg border bg-background p-3">
      <figcaption id={id} className="font-semibold">{label}</figcaption>
      <ul className="space-y-2 text-sm">
        {rows.map(({ label, value, highlight }) => (
          <li key={label}>
            <div className="flex justify-between gap-2">
              <span>{label}</span>
              <span className="shrink-0 font-medium tabular-nums">{value === null ? "Unavailable" : format(value)}</span>
            </div>
            <div aria-hidden="true" className="relative mt-1 h-2 overflow-hidden rounded-full bg-muted">
              {low < 0 && <span className="absolute inset-y-0 border-l border-muted-foreground" style={{ left: `${-low / span * 100}%` }} />}
              {value !== null && <span
                className={`absolute inset-y-0 rounded-full ${value < 0 ? "bg-orange-600 dark:bg-orange-400" : highlight ? "bg-primary" : "bg-muted-foreground"}`}
                style={{ left: `${(Math.min(0, value) - low) / span * 100}%`, width: `${Math.abs(value) / span * 100}%` }}
              />}
            </div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

const grid = "grid gap-x-5 gap-y-3 sm:grid-cols-2";
const budgetExample = { budget: 1500, allocation: 750, other: 600, spent: 420, elapsed: 8, month: 30, alert: 80 };

export function BlogBudgetScenario() {
  const [values, setValues] = useState(budgetExample);
  const { budget, allocation, other, spent, elapsed, month, alert } = values;
  const edit = (key: keyof typeof budgetExample) => (value: number) =>
    setValues(current => key === "month"
      ? { ...current, month: value, elapsed: Math.min(current.elapsed, value) }
      : { ...current, [key]: value });
  const forecast = spent / elapsed * month;
  const reserve = budget - allocation - other;
  const threshold = allocation * alert / 100;
  const gap = budget - forecast - other;

  return (
    <Scenario onReset={() => setValues(budgetExample)}>
      <Results items={[
        ["Projected support spend", money(forecast)],
        [reserve < 0 ? "Overallocated before reserve" : "Unassigned reserve", money(Math.abs(reserve))],
        [gap < 0 ? "Projected budget shortfall" : "Projected budget headroom", money(Math.abs(gap))],
        ["Support alert threshold", money(threshold)],
      ]} />
      <div className={grid}>
        <Range label="Total monthly API budget" value={budget} min={0} max={10000} step={50} format={money} onChange={edit("budget")} />
        <Range label="Support allocation" value={allocation} min={0} max={10000} step={10} format={money} onChange={edit("allocation")} />
        <Range label="Other planned workloads" value={other} min={0} max={10000} step={10} format={money} onChange={edit("other")} />
        <Range label="Support spend to date" value={spent} min={0} max={10000} step={10} format={money} onChange={edit("spent")} />
        <Range label="Days elapsed" value={elapsed} min={1} max={month} onChange={edit("elapsed")} />
        <Range label="Days in month" value={month} min={28} max={31} onChange={edit("month")} />
        <Range label="Alert at share of support allocation" value={alert} min={0} max={100} step={5} format={percent} onChange={edit("alert")} />
      </div>
      <div className={grid}>
        <BarChart label="Support spend and thresholds" rows={[
          { label: "Spent to date", value: spent },
          { label: "Alert threshold", value: threshold },
          { label: "Support allocation", value: allocation },
          { label: "Projected support spend", value: forecast, highlight: true },
        ]} />
        <BarChart label="Total month-end budget" rows={[
          { label: "Monthly budget", value: budget },
          { label: "Other planned workloads", value: other },
          { label: "Projected total spend", value: forecast + other, highlight: true },
        ]} />
      </div>
    </Scenario>
  );
}

const roiExample = { volume: 1200, eligible: 75, adoption: 80, minutes: 7, rate: 36, setup: 6000, recurring: 900 };

export function BlogRoiScenario() {
  const [values, setValues] = useState(roiExample);
  const { volume, eligible, adoption, minutes, rate, setup, recurring } = values;
  const edit = (key: keyof typeof roiExample) => (value: number) => setValues(current => ({ ...current, [key]: value }));
  const eligibleVolume = volume * eligible / 100;
  const handled = eligibleVolume * adoption / 100;
  const hours = handled * minutes / 60;
  const monthlyValue = hours * rate;
  const net = monthlyValue - recurring;
  const firstYearCost = setup + recurring * 12;
  const firstYearRoi = firstYearCost > 0 ? (monthlyValue * 12 - firstYearCost) / firstYearCost * 100 : null;
  const valueAtFullAdoption = eligibleVolume * minutes / 60 * rate;
  const sixMonthAdoption = valueAtFullAdoption > 0 ? (recurring + setup / 6) / valueAtFullAdoption * 100 : null;
  const sixMonthLabel = firstYearCost === 0 ? "No cost to recover"
    : sixMonthAdoption === null || sixMonthAdoption > 100 ? "Unreachable" : percent(sixMonthAdoption);

  return (
    <Scenario onReset={() => setValues(roiExample)}>
      <Results items={[
        ["Hours released per month", count(hours)],
        ["Monthly net capacity value", money(net)],
        ["Simple payback", setup === 0 ? "No setup fee" : net > 0 ? `${count(setup / net)} months` : "No payback"],
        ["First-year ROI", firstYearRoi === null ? "Unavailable at zero cost" : percent(firstYearRoi)],
        ["Adoption needed for six-month payback", sixMonthLabel],
      ]} />
      <div className={grid}>
        <Range label="Incoming requests per month" value={volume} min={0} max={5000} step={50} onChange={edit("volume")} />
        <Range label="Eligible requests" value={eligible} min={0} max={100} step={5} format={percent} onChange={edit("eligible")} />
        <Range label="Adoption among eligible requests" value={adoption} min={0} max={100} step={5} format={percent} onChange={edit("adoption")} />
        <Range label="Net minutes saved per handled request" value={minutes} min={0} max={45} onChange={edit("minutes")} />
        <Range label="Loaded hourly rate" value={rate} min={0} max={200} format={money} onChange={edit("rate")} />
        <Range label="One-time setup fee" value={setup} min={0} max={25000} step={100} format={money} onChange={edit("setup")} />
        <Range label="Monthly running cost" value={recurring} min={0} max={5000} step={25} format={money} onChange={edit("recurring")} />
      </div>
      <div className={grid}>
        <BarChart label="Monthly value and cost" rows={[
          { label: "Value of released time", value: monthlyValue, highlight: true },
          { label: "Operating cost", value: recurring },
        ]} />
        <BarChart label="Cumulative value after all costs" rows={[0, 3, 6, 9, 12].map(month => ({
          label: `Month ${month}`, value: month * net - setup, highlight: month === 12,
        }))} />
      </div>
    </Scenario>
  );
}

const agentExample = { tasks: 1000, margin: 55, overhead: 50 };
const exampleA = { acceptance: 85, model: 60, review: 120, recovery: 100 };
const exampleB = { acceptance: 95, model: 100, review: 75, recovery: 50 };

function Configuration({ label, values, onChange }: {
  label: string;
  values: typeof exampleA;
  onChange: (values: typeof exampleA) => void;
}) {
  return (
    <fieldset className="min-w-0 space-y-2 rounded-lg border px-3 pb-2 pt-1">
      <legend className="px-1 font-semibold">{label}</legend>
      <Range label="Acceptance rate" value={values.acceptance} min={0} max={100} format={percent} onChange={acceptance => onChange({ ...values, acceptance })} />
      <Range label="Model calls and retries" value={values.model} min={0} max={2000} step={5} format={money} onChange={model => onChange({ ...values, model })} />
      <Range label="Routine review" value={values.review} min={0} max={2000} step={5} format={money} onChange={review => onChange({ ...values, review })} />
      <Range label="Manual recovery" value={values.recovery} min={0} max={2000} step={5} format={money} onChange={recovery => onChange({ ...values, recovery })} />
    </fieldset>
  );
}

function agentResult(values: typeof exampleA, overhead: number, tasks: number, margin: number) {
  const total = values.model + values.review + values.recovery + overhead;
  const accepted = Math.round(tasks * values.acceptance / 100);
  const unitCost = accepted > 0 ? total / accepted : null;
  const priceFloor = accepted > 0 ? Math.ceil(total * 10000 / (accepted * (100 - margin))) / 100 : null;
  return { total, accepted, unitCost, priceFloor };
}

export function BlogAgentScenario() {
  const [settings, setSettings] = useState(agentExample);
  const [configA, setConfigA] = useState(exampleA);
  const [configB, setConfigB] = useState(exampleB);
  const { tasks, margin, overhead } = settings;
  const a = agentResult(configA, overhead, tasks, margin);
  const b = agentResult(configB, overhead, tasks, margin);

  return (
    <Scenario onReset={() => { setSettings(agentExample); setConfigA(exampleA); setConfigB(exampleB); }}>
      <Results items={[
        ["A accepted tasks", count(a.accepted)],
        ["B accepted tasks", count(b.accepted)],
        ["A price floor per accepted task", a.priceFloor === null ? "No accepted tasks" : cents(a.priceFloor)],
        ["B price floor per accepted task", b.priceFloor === null ? "No accepted tasks" : cents(b.priceFloor)],
      ]} />
      <div className={grid}>
        <Range label="Incoming tasks in each sample" value={tasks} min={0} max={5000} step={50} onChange={value => setSettings({ ...settings, tasks: value })} />
        <Range label="Tools and hosting per configuration" value={overhead} min={0} max={2000} step={5} format={money} onChange={value => setSettings({ ...settings, overhead: value })} />
        <Range label="Target gross margin" value={margin} min={0} max={95} step={5} format={percent} onChange={value => setSettings({ ...settings, margin: value })} />
      </div>
      <div className={grid}>
        <Configuration label="Configuration A" values={configA} onChange={setConfigA} />
        <Configuration label="Configuration B" values={configB} onChange={setConfigB} />
      </div>
      <div className={grid}>
        <BarChart label="Total delivery cost" rows={[
          { label: "Configuration A", value: a.total },
          { label: "Configuration B", value: b.total, highlight: true },
        ]} />
        <BarChart label="Cost per accepted task" format={cents} rows={[
          { label: "Configuration A", value: a.unitCost },
          { label: "Configuration B", value: b.unitCost, highlight: true },
        ]} />
      </div>
    </Scenario>
  );
}
