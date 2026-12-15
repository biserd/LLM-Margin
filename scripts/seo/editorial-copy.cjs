// Compare syntax, not changed line prefixes. Never load or execute the candidate page.
const ts = require("typescript");
const fs = require("node:fs");

function structure(source, slug) {
  const file = ts.createSourceFile("page.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (file.parseDiagnostics.length) throw Error("Invalid TSX");
  const ranges = [];
  const prop = (el, name) => el.openingElement.attributes.properties.find(
    a => ts.isJsxAttribute(a) && a.name.text === name && a.initializer && ts.isStringLiteral(a.initializer)
  )?.initializer;
  function visit(node, inside) {
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement.tagName.getText(file);
      if (slug && tag === "PricingArticle") inside = prop(node, "slug")?.text === slug;
      if (inside && ["form","button","label","a","Link","script","style","textarea"].includes(tag)) return;
      if (inside && ["PricingArticle","Section"].includes(tag)) {
        for (const name of tag === "Section" ? ["title"] : ["title","seoTitle","intro","description"]) {
          const value = prop(node, name);
          if (value) ranges.push([value.getStart(file), value.end]);
        }
      }
      if (inside && ["p","li","h1","h2","h3","title"].includes(tag)) {
        // Plain new paragraphs and subheads are allowed. All attributes and expressions stay fixed.
        if (["p","h2","h3"].includes(tag) && !node.openingElement.attributes.properties.length &&
            node.children.length === 1 && ts.isJsxText(node.children[0]) &&
            ts.isJsxElement(node.parent) && ["div","section","article","main","Section","PricingArticle"]
              .includes(node.parent.openingElement.tagName.getText(file))) {
          let start = node.getStart(file);
          while (start > 0 && /\s/.test(source[start - 1])) start--;
          ranges.push([start, node.end, ""]);
          return;
        }
        for (const child of node.children) {
          if (ts.isJsxText(child) && child.text.trim()) ranges.push([child.pos, child.end]);
        }
      }
    }
    if (inside && ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        ["title","seoTitle","TITLE_STR"].includes(node.name.text) &&
        node.initializer && ts.isStringLiteral(node.initializer) &&
        ts.isVariableStatement(node.parent.parent) && ts.isSourceFile(node.parent.parent.parent)) {
      ranges.push([node.initializer.getStart(file), node.initializer.end]);
    }
    ts.forEachChild(node, child => visit(child, inside));
  }
  visit(file, !slug);
  for (const [a,b,marker = "\u0000"] of ranges.sort((a,b) => b[0]-a[0])) {
    source = source.slice(0,a) + marker + source.slice(b);
  }
  return source;
}

function isCopy(before, after, slug) {
  return before !== after && !before.includes("\u0000") && !after.includes("\u0000") &&
    structure(before, slug) === structure(after, slug);
}
if (require.main === module) {
  const {before, after, slug} = JSON.parse(fs.readFileSync(0,"utf8"));
  if (!isCopy(before, after, slug)) throw Error("Changes outside editorial copy require manual review");
}
module.exports = {isCopy};
