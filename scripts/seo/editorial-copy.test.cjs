const {test} = require("node:test");
const assert = require("node:assert/strict");
const {isCopy} = require("./editorial-copy.cjs");

const page = 'const title = "Example"; const price = 29; const p = <main><h1>Original</h1><p className="body">Intro</p><button>Pay</button></main>';
test("accepts editorial text and new prose without executable changes", () => {
  assert.ok(isCopy(page, page.replace("Intro", "New example")));
  assert.ok(isCopy(page, page.replace("Original", "New title").replace("Example", "New title")));
  assert.ok(isCopy(page, page.replace("</main>", "\n  <h2>How it works</h2>\n  <p>Example</p></main>")));
});
test("blocks price, behavior, control, links, style and script changes", () => {
  for (const altered of [
    page.replace("29","39"), page.replace("Pay","Start trial"), page.replace("body","hidden"),
    page.replace("Intro","{price + 1}"), page.replace("Intro",'<a href="/other">Other</a>'),
    page.replace("<p ", "<p onClick={buy} "), page + "\nalert(1)",
    page.replace("</main>", "<p>{buy()}</p></main>"),
  ]) assert.equal(isCopy(page, altered), false);
});
test("limits shared article files to the selected slug", () => {
  const blog = '<><PricingArticle slug="one" title="Title"><p>First</p></PricingArticle><PricingArticle slug="two"><p>Second</p></PricingArticle></>';
  assert.ok(isCopy(blog, blog.replace("First","Edited").replace("Title","Updated"), "one"));
  assert.equal(isCopy(blog, blog.replace("Second","Edited"), "one"), false);
  assert.equal(isCopy(blog, blog.replace('slug="one"', 'slug="three"'), "one"), false);
});
