import { initDb } from "./db.js";
import { scorePair } from "./matcher.js";
import type { ForkCommit } from "./compare.js";
import type { UpstreamPR } from "./db.js";

const db = initDb();
const commitRows = db.prepare("SELECT * FROM fork_commits").all() as any[];
const prRows = db.prepare("SELECT * FROM upstream_prs").all() as any[];

const commits: ForkCommit[] = commitRows.map((r) => ({
  sha: r.sha,
  message: r.message,
  authorDate: r.author_date,
  files: JSON.parse(r.files_json),
}));

const prs: UpstreamPR[] = prRows.map((r) => ({
  number: r.number,
  title: r.title,
  body: r.body,
  url: r.url,
  mergedAt: r.merged_at,
  files: JSON.parse(r.files_json),
}));

for (const commit of commits) {
  const best = prs
    .map((pr) => scorePair(commit, pr))
    .sort((a, b) => b.score - a.score)[0];

  console.log({
    sha: commit.sha.slice(0, 7),
    message: commit.message,
    superseded: best?.superseded ?? false,
    score: best?.score ?? 0,
    matchedPR: best?.superseded ? `#${best.prNumber} ${best.prTitle}` : "none",
    reasons: best?.reasons ?? [],
  });
}

db.close();
