#!/usr/bin/env node
/**
 * Local CI gate + GitHub main/tags sync + GitHub Pages deployment helper.
 * Usage:
 *   node tools/sync-github.mjs --dry-run
 *   node tools/sync-github.mjs --push
 */
import { spawnSync } from "node:child_process";

const doPush = process.argv.includes("--push");
const dryRun = process.argv.includes("--dry-run") || !doPush;

function run(cmd, args) {
  console.log(`\n==> ${cmd} ${args.join(" ")}`);
  const res = spawnSync(cmd, args, { stdio: "inherit" });
  if (res.status !== 0) {
    console.error(`[sync:github] Failed: ${cmd} ${args.join(" ")}`);
    process.exit(res.status ?? 1);
  }
}

run("npm", ["test"]);
run("npm", ["run", "verify:balance"]);
run("npm", ["run", "build"]);
run("npm", ["run", "build:web"]);
run("npm", ["run", "build:itch"]);
run("npm", ["run", "build:taptap"]);
run("npm", ["run", "build:desktop-kit"]);
run("node", ["tools/enable-github-ci.mjs", "--check"]);

if (dryRun) {
  console.log("\n[sync:github] Dry-run passed: all local CI & packaging gates succeeded.");
  process.exit(0);
}

const status = spawnSync("git", ["status", "--porcelain"], { encoding: "utf8" });
const dirtyLines = (status.stdout || "").trim().split("\n").filter(Boolean);
if (dirtyLines.length > 0) {
  console.error("[sync:github] Working tree is not clean. Commit or stash changes first:\n" + dirtyLines.join("\n"));
  process.exit(1);
}

run("git", ["push", "origin", "main", "--follow-tags"]);
run("npm", ["run", "deploy:pages"]);
console.log("\n[sync:github] Synced origin/main, tags, and origin/gh-pages.");
