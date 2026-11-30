import "dotenv/config";
import { fetchForkCommits } from "./compare.js";
import { fetchMergedUpstreamPRs } from "./upstream.js";
import { initDb, upsertForkCommits, upsertUpstreamPRs } from "./db.js";

const owner = "netshcodes";
const repo = "forkpatch-upstream-demo";
const token = process.env.GITHUB_TOKEN!;

const db = initDb();
const commits = await fetchForkCommits({
  token,
  owner,
  repo,
  base: "main",
  head: "fork-main",
});
if (!token) {
  throw new Error("Missing GITHUB_TOKEN in .env");
}
const prs = await fetchMergedUpstreamPRs({ token, owner, repo });

upsertForkCommits(db, commits);
upsertUpstreamPRs(db, prs);

console.log(
  `Synced ${commits.length} fork commits and ${prs.length} upstream PRs into forkpatch.db`,
);
db.close();
