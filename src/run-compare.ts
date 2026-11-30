import "dotenv/config";
import { fetchForkCommits } from "./compare.js";

const commits = await fetchForkCommits({
  token: process.env.GITHUB_TOKEN!,
  owner: "netshcodes",
  repo: "forkpatch-upstream-demo",
  base: "main",
  head: "fork-main",
});

console.log(JSON.stringify(commits, null, 2));
