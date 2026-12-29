#!/usr/bin/env node
/**
 * Validates GitHub Actions workflow templates in docs/ and installs them
 * into .github/workflows/ automatically once the gh OAuth token has `workflow` scope.
 * Usage:
 *   node tools/enable-github-ci.mjs [--check] [--push]
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const checkOnly = process.argv.includes("--check");
const doAuth = process.argv.includes("--auth");
const doPush = process.argv.includes("--push");

const TEMPLATES = [
  {
    src: path.join(ROOT, "docs", "ci.workflow.yml"),
    dst: path.join(ROOT, ".github", "workflows", "ci.yml"),
    required: ["verify-and-build", "deploy-pages", 'node-version: "24"', "verify:balance"],
  },
  {
    src: path.join(ROOT, "docs", "desktop-release.workflow.yml"),
    dst: path.join(ROOT, ".github", "workflows", "desktop-release.yml"),
    required: ["build-tauri", "macos-latest", "ubuntu-22.04", "windows-latest", "build:desktop-kit"],
  },
];

for (const tpl of TEMPLATES) {
  if (!fs.existsSync(tpl.src)) {
    console.error(`[ci:enable] Missing template: ${tpl.src}`);
    process.exit(1);
  }
  const text = fs.readFileSync(tpl.src, "utf8");
  for (const key of tpl.required) {
    if (!text.includes(key)) {
      console.error(`[ci:enable] Template ${path.basename(tpl.src)} missing required key: ${key}`);
      process.exit(1);
    }
  }
}

const readWorkflowScope = () => {
  const auth = spawnSync("gh", ["auth", "status"], { encoding: "utf8" });
  const authText = `${auth.stdout || ""}\n${auth.stderr || ""}`;
  return /Token scopes:.*'workflow'/i.test(authText);
};

let hasWorkflowScope = readWorkflowScope();
if (!hasWorkflowScope && doAuth) {
  console.log("[ci:enable] Launching GitHub OAuth device flow for 'workflow' scope...");
  const refresh = spawnSync(
    "gh",
    ["auth", "refresh", "-h", "github.com", "-s", "workflow"],
    {
      stdio: "inherit",
      env: { ...process.env, GH_BROWSER: "echo", BROWSER: "echo" },
    },
  );
  if (refresh.status !== 0) process.exit(refresh.status ?? 1);
  hasWorkflowScope = readWorkflowScope();
}

if (!hasWorkflowScope) {
  console.log(
    "[ci:enable] Templates validated. Token currently lacks 'workflow' scope; run: npm run ci:enable -- --auth --push",
  );
  process.exit(0);
}

if (checkOnly) {
  console.log("[ci:enable] Templates validated and 'workflow' scope is available.");
  process.exit(0);
}

for (const tpl of TEMPLATES) {
  fs.mkdirSync(path.dirname(tpl.dst), { recursive: true });
  fs.copyFileSync(tpl.src, tpl.dst);
  console.log(`[ci:enable] Installed ${path.relative(ROOT, tpl.dst)}`);
}

if (doPush) {
  const add = spawnSync(
    "git",
    ["add", ".github/workflows/ci.yml", ".github/workflows/desktop-release.yml"],
    { stdio: "inherit" },
  );
  if (add.status !== 0) process.exit(add.status ?? 1);
  const diff = spawnSync("git", ["diff", "--cached", "--quiet"]);
  if (diff.status !== 0) {
    const commit = spawnSync(
      "git",
      [
        "-c",
        "user.name=PortSim Studio (X1 Lite)",
        "-c",
        "user.email=portsim-dev@x1-lite.local",
        "commit",
        "-m",
        "ci: enable GitHub Actions CI/Pages & Tauri desktop workflows",
      ],
      { stdio: "inherit" },
    );
    if (commit.status !== 0) process.exit(commit.status ?? 1);
  }
  const push = spawnSync("git", ["push", "origin", "main"], { stdio: "inherit" });
  if (push.status !== 0) process.exit(push.status ?? 1);
}
console.log("[ci:enable] GitHub Actions workflows installed successfully.");
