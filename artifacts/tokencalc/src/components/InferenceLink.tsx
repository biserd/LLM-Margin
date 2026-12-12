import type { ModelPrice } from "@/lib/pricing";

export function InferenceLink({ source, model }: {
  source: "prices" | "compare" | "tools" | "margin";
  model?: ModelPrice | null;
}) {
  const params = new URLSearchParams({ from: source });
  if (model) {
    params.set("model", model.name);
    params.set("inputRate", String(Number(model.inputPricePerMillion.toPrecision(10))));
    params.set("outputRate", String(Number(model.outputPricePerMillion.toPrecision(10))));
  }
  return <a className="inline-block mt-3 text-sm font-medium text-primary underline underline-offset-4"
    aria-label={model ? "Compare " + model.name + " API rates with self-hosting" : undefined}
    href={"/#" + params.toString()}>
    {model ? "Compare with self-hosting →" : "Would self-hosting cost less? Check your GPU break-even →"}
  </a>;
}
