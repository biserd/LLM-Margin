export default function CreditsExample() {
  return (
    <section className="mt-8 rounded-xl border bg-card p-5 space-y-3 leading-relaxed">
      <h3 className="font-bold text-lg">How many AI credits can a $29 plan include?</h3>
      <p>At a 70% target gross margin, $29 leaves $8.70 for monthly delivery. If one AI action costs $0.015 including tools, you can include 580 credits at full redemption. Each credit buys one action in this example.</p>
      <p>Expecting 15% of credits to go unused raises the allowance to 682 after rounding down. If a heavy user spends all 682, delivery costs $10.23 and gross margin falls to 64.7%. Set unused credits to zero above to check that risk before offering rollover.</p>
      <p>At the same cost and margin, a 100-credit top-up needs at least $5 before fees. Subtract any fixed delivery costs from the $8.70 budget first.</p>
      <p>Use the <a className="text-primary underline" href="/blog/how-to-price-ai-credits">discounted credit pack worksheet</a> for multi-credit actions, check the <a className="text-primary underline" href="/margin-calculator">margin across your whole plan</a>, or <a className="text-primary underline" href="/#audit">audit billed AI costs</a> before setting allowances.</p>
    </section>
  );
}
