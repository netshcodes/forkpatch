import "dotenv/config";
import fs from "node:fs";
import { initDb } from "./db.js";
import { scorePair } from "./matcher.js";
import { getInstallationOctokit, upsertReportIssue } from "./reporter.js";
import type { ForkCommit } from "./compare.js";
import type { UpstreamPR } from "./db.js";

const appId = process.env.GITHUB_APP_ID;
const installationId = Number(process.env.GITHUB_INSTALLATION_ID);
const keyPath = process.env.GITHUB_PRIVATE_KEY_PATH;

if (!appId || !installationId || !keyPath) {
  throw new Error(
    "Missing GITHUB_APP_ID, GITHUB_INSTALLATION_ID, or GITHUB_PRIVATE_KEY_PATH in .env",
  );
}

const privateKey = fs.readFileSync(keyPath, "utf8");
const octokit = await getInstallationOctokit({
  appId,
  privateKey,
  installationId,
});

const db = initDb();
const commits: ForkCommit[] = (
  db.prepare("SELECT * FROM fork_commits").all() as any[]
).map((r) => ({
  sha: r.sha,
  message: r.message,
  authorDate: r.author_date,
  files: JSON.parse(r.files_json),
}));
const prs: UpstreamPR[] = (
  db.prepare("SELECT * FROM upstream_prs").all() as any[]
).map((r) => ({
  number: r.number,
  title: r.title,
  body: r.body,
  url: r.url,
  mergedAt: r.merged_at,
  files: JSON.parse(r.files_json),
}));
db.close();

const matches = commits
  .map(
    (c) =>
      prs.map((pr) => scorePair(c, pr)).sort((a, b) => b.score - a.score)[0],
  )
  .filter(Boolean);

const result = await upsertReportIssue(octokit as any, {
  owner: "netshcodes",
  repo: "forkpatch-upstream-demo",
  matches,
});

console.log("Issue report result:", result);
