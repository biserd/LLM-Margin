#!/usr/bin/env node
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
const local = name => fileURLToPath(new URL(name, import.meta.url));
const args = process.argv.slice(2);
if (args[0] === "--sample") args[0] = local("sample-bill.csv");
const result = spawnSync(process.execPath, [local("bill-audit.mjs"), ...args], { stdio:"inherit" });
process.exitCode = result.status ?? 1;
