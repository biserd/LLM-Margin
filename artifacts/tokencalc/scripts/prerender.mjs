import http from "node:http";
import path from "node:path";
import fs from "node:fs/promises";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import handler from "serve-handler";
import puppeteer from "puppeteer";
import ts from "typescript";
import { ALL_ROUTES } from "./seo-routes.mjs";

function resolveChromium() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  if (process.platform === "win32") {
    const candidates = [
      path.join(
        process.env.ProgramFiles || "C:\\Program Files",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
      path.join(
        process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
      path.join(
        process.env.LOCALAPPDATA || "",
        "Google",
        "Chrome",
        "Application",
        "chrome.exe",
      ),
    ];
    return candidates.find((candidate) => candidate && existsSync(candidate));
  }
  try {
    const found = execSync(
      "command -v chromium || command -v chromium-browser || command -v google-chrome",
      {
        encoding: "utf8",
        shell: "/bin/bash",
      },
    ).trim();
    if (found) return found;
  } catch {}
  return undefined;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const review = process.argv.includes("--review");
const distDir = path.resolve(__dirname, "..", "dist", review ? "review" : "public");

const ROUTES = review
  ? ALL_ROUTES.filter(route => !route.startsWith("/compare/") && !route.startsWith("/tools/") ||
      route === process.argv.at(-1))
  : ALL_ROUTES;

const rawBase = process.env.BASE_PATH || "/";
const basePath = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;

function makeServer(shell) {
  return http.createServer((req, res) => {
    let url = req.url || "/";
    if (basePath && url.startsWith(basePath)) {
      url = url.slice(basePath.length) || "/";
    }
    req.url = url;
    // Never bootstrap later routes from an already-prerendered homepage.
    // It would carry homepage metadata, preload links and page content with it.
    if (ROUTES.includes(new URL(url, "http://localhost").pathname)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(shell);
      return;
    }
    return handler(req, res, {
      public: distDir,
      rewrites: [{ source: "**", destination: "/index.html" }],
    });
  });
}

function listen(server) {
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve(server.address().port);
    });
  });
}

async function main() {
  console.log(`[prerender] dist: ${distDir}`);
  console.log(`[prerender] basePath: "${basePath || "/"}"`);

  await fs.access(path.join(distDir, "index.html"));
  await fs.copyFile(new URL("../../../benchmarks/invoice-v1/agreement.csv", import.meta.url),
    path.join(distDir, "invoice-agreement.csv"));
  for (const file of ["results", "no-example", "agreement"]) {
    await fs.copyFile(new URL("../../../benchmarks/invoice-v1/" + file + ".json", import.meta.url),
      path.join(distDir, "invoice-" + file + ".json"));
  }
  // Ship the exact same model as a readable, dependency-free command line tool.
  const source = await fs.readFile(new URL("../src/lib/inference.ts", import.meta.url), "utf8");
  const cli = await fs.readFile(new URL("./inference-cli.txt", import.meta.url), "utf8");
  const model = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  await fs.writeFile(path.join(distDir, "inference-cost.mjs"), model.outputText + "\n" + cli);

  const shell = await fs.readFile(path.join(distDir, "index.html"), "utf8");
  const manifest = JSON.parse(
    await fs.readFile(path.join(distDir, ".vite/manifest.json"), "utf8"),
  );
  const homeEntry = manifest["src/home.ts"];
  if (!homeEntry?.file || !homeEntry.css?.length)
    throw new Error("Static homepage entry or styles are missing");
  const homeCss = (
    await Promise.all(
      homeEntry.css.map((file) =>
        fs.readFile(path.join(distDir, file), "utf8"),
      ),
    )
  ).join("\n");
  const server = makeServer(shell);
  const port = await listen(server);
  const origin = `http://127.0.0.1:${port}`;
  console.log(`[prerender] static server on ${origin}${basePath || ""}`);

  let executablePath = resolveChromium();
  const workersBuild = !executablePath && process.env.WORKERS_CI === "1" && process.platform === "linux";
  let browserArgs = ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"];
  // The Workers build image has no Chrome and the workspace disables Puppeteer's postinstall.
  // Unpack the pinned headless shell only at build time. It never enters the Worker bundle.
  if (workersBuild) {
    const { default: chromium } = await import("@sparticuz/chromium");
    executablePath = await chromium.executablePath();
    browserArgs = [...chromium.args, "--disable-dev-shm-usage"];
  }
  console.log(
    `[prerender] chromium: ${executablePath || "(puppeteer bundled)"}`,
  );
  const browser = await puppeteer.launch({
    headless: workersBuild ? "shell" : true,
    executablePath,
    args: browserArgs,
  });

  try {
    for (const route of ROUTES) {
      const url = `${origin}${basePath}${route}`;
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      await page.setRequestInterception(true);
      page.on("request", async (interceptedRequest) => {
        const requestUrl = new URL(interceptedRequest.url());
        if (requestUrl.origin === origin) {
          await interceptedRequest.continue();
        } else {
          await interceptedRequest.abort();
        }
      });

      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        // Wait for actual page content inside the lazy-loaded route, not just
        // the <main> shell (which renders before the Suspense fallback resolves).
        await page.waitForSelector("main h1", { timeout: 15000 });
        // Give React a tick to flush title/meta hoisting and any final renders.
        await new Promise((r) => setTimeout(r, 350));

        // React hoists route metadata into <head> but the Vite shell already
        // contains defaults. Keep the route's final value for each SEO field
        // so crawlers never see a stale homepage canonical or description.
        await page.evaluate(() => {
          const titles = [...document.head.querySelectorAll("title")];
          const canonicals = [
            ...document.head.querySelectorAll('link[rel="canonical"]'),
          ];
          const canonicalHref = canonicals.at(-1)?.getAttribute("href") ?? "";
          const isHomepage = canonicalHref === "https://llmmargin.com/";
          const defaultTitle =
            "Free AI Bill Audit & LLM Cost Calculator | LLM Margin";
          let preferredTitle = titles.find((node) => {
            const text = node.textContent?.trim();
            return text && (isHomepage || text !== defaultTitle);
          });
          if (!preferredTitle) {
            const routeOgTitle = [
              ...document.head.querySelectorAll('meta[property="og:title"]'),
            ]
              .at(-1)
              ?.getAttribute("content");
            preferredTitle =
              titles.find((node) => node.textContent?.trim()) ??
              document.createElement("title");
            if (routeOgTitle) preferredTitle.textContent = routeOgTitle;
            if (!preferredTitle.isConnected)
              document.head.append(preferredTitle);
          }
          titles.forEach((node) => {
            if (node !== preferredTitle) node.remove();
          });

          canonicals.slice(0, -1).forEach((node) => node.remove());

          const metadata = [
            ...document.head.querySelectorAll("meta[name], meta[property]"),
          ];
          const latest = new Map();
          for (const node of metadata) {
            const key =
              node.getAttribute("name") ?? node.getAttribute("property");
            if (key) latest.set(key, node);
          }
          for (const node of metadata) {
            const key =
              node.getAttribute("name") ?? node.getAttribute("property");
            if (key && latest.get(key) !== node) node.remove();
          }
        });

        // Don't serialize runtime-inserted analytics back into a blocking load.
        await page.evaluate(() =>
          document
            .querySelectorAll("script[data-analytics-loader]")
            .forEach((node) => node.remove()),
        );
        if (route === "/") {
          await page.evaluate(
            ({ scriptUrl, css }) => {
              document
                .querySelectorAll(
                  'script[type="module"],link[rel="modulepreload"],link[rel="stylesheet"]',
                )
                .forEach((node) => node.remove());
              const style = document.createElement("style");
              style.dataset.homeStyles = "true";
              style.textContent = css;
              document.head.append(style);
              const script = document.createElement("script");
              script.type = "module";
              script.src = scriptUrl;
              document.head.append(script);
              document.getElementById("root").dataset.staticPage = "home";
            },
            { scriptUrl: `${basePath}/${homeEntry.file}`, css: homeCss },
          );
        }
        const html = await page.content();

        const outDir =
          route === "/"
            ? distDir
            : path.join(distDir, route.replace(/^\//, ""));
        await fs.mkdir(outDir, { recursive: true });
        const outFile = path.join(outDir, "index.html");
        await fs.writeFile(outFile, html, "utf8");
        const markdown = await page.evaluate(() => {
          function render(node) {
            if (node.nodeType === Node.TEXT_NODE) return node.textContent || "";
            if (!(node instanceof Element)) return "";
            if (node.hasAttribute("data-markdown-exclude")) return "";
            const tag = node.tagName.toLowerCase();
            if (
              [
                "script",
                "style",
                "input",
                "select",
                "textarea",
                "svg",
              ].includes(tag) ||
              (tag === "button" && !node.closest("a[href]"))
            )
              return "";
            const text = [...node.childNodes].map(render).join("");
            if (/^h[1-6]$/.test(tag))
              return `\n\n${"#".repeat(Number(tag[1]))} ${text.trim()}\n\n`;
            if (tag === "a") {
              const href = node.getAttribute("href");
              if (href && !href.startsWith("#"))
                return `[${text.trim()}](${new URL(href, "https://llmmargin.com").href})`;
            }
            if (tag === "li") return `\n- ${text.trim()}`;
            if (
              [
                "p",
                "section",
                "article",
                "div",
                "fieldset",
                "pre",
                "dl",
                "tr",
              ].includes(tag)
            )
              return `\n\n${text.trim()}\n\n`;
            return text;
          }
          return (
            render(document.querySelector("main"))
              .replace(/\n{3,}/g, "\n\n")
              .trim() + "\n"
          );
        });
        await fs.writeFile(path.join(outDir, "index.md"), markdown, "utf8");
        console.log(
          `[prerender] ${route.padEnd(20)} → ${path.relative(distDir, outFile)}`,
        );
      } catch (err) {
        console.error(`[prerender] FAILED ${route}: ${err.message}`);
        throw err;
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`[prerender] done — ${ROUTES.length} routes`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
