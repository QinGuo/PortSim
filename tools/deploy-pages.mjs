#!/usr/bin/env node
/**
 * Deploy dist-web/ to origin/gh-pages using a temporary git worktree.
 * Keeps the main working tree untouched and uses repo-local Git identity.
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();
const DIST_WEB = path.join(ROOT, "dist-web");

if (
  !fs.existsSync(path.join(DIST_WEB, "index.html")) ||
  !fs.existsSync(path.join(DIST_WEB, ".nojekyll"))
) {
  console.log("dist-web/ incomplete — running npm run build:web...");
  execFileSync("npm", ["run", "build:web"], { stdio: "inherit", cwd: ROOT });
}

const git = (args, cwd = ROOT) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

const userName = git(["config", "--local", "user.name"]) || "PortSim Studio (X1 Lite)";
const userEmail = git(["config", "--local", "user.email"]) || "portsim-dev@x1-lite.local";
const shortSha = git(["rev-parse", "--short", "HEAD"]);
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));

const wtDir = path.join(os.tmpdir(), `portsim-gh-pages-${process.pid}`);
let hasRemoteGhPages = false;
try {
  git(["fetch", "origin", "gh-pages"]);
  hasRemoteGhPages = true;
} catch {
  hasRemoteGhPages = false;
}

try {
  if (hasRemoteGhPages) {
    git(["worktree", "add", "--detach", wtDir, "origin/gh-pages"]);
  } else {
    git(["worktree", "add", "--detach", wtDir]);
    git(["checkout", "--orphan", "gh-pages-tmp"], wtDir);
  }

  // Clear existing files except .git
  for (const entry of fs.readdirSync(wtDir)) {
    if (entry === ".git") continue;
    fs.rmSync(path.join(wtDir, entry), { recursive: true, force: true });
  }

  // Copy dist-web/* including hidden .nojekyll
  fs.cpSync(DIST_WEB, wtDir, { recursive: true, force: true });
  fs.writeFileSync(path.join(wtDir, ".nojekyll"), "");

  git(["config", "user.name", userName], wtDir);
  git(["config", "user.email", userEmail], wtDir);
  git(["add", "-A"], wtDir);

  const status = git(["status", "--porcelain"], wtDir);
  if (!status) {
    console.log("gh-pages is already up to date with dist-web/.");
  } else {
    git(
      ["commit", "-m", `chore(pages): deploy dist-web ${pkg.version} (${shortSha})`],
      wtDir,
    );
    git(["push", "origin", "HEAD:gh-pages"], wtDir);
    console.log(`Deployed dist-web/ to origin/gh-pages from ${shortSha}.`);
  }
  try {
    git(["fetch", "origin", "gh-pages"]);
    git(["branch", "-f", "gh-pages", "origin/gh-pages"]);
  } catch {
    // Non-fatal local ref sync
  }
} finally {
  try {
    git(["worktree", "remove", "--force", wtDir]);
  } catch {
    fs.rmSync(wtDir, { recursive: true, force: true });
  }
}
