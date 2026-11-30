import "dotenv/config";
import fs from "node:fs";
import { runPipeline } from "./pipeline.js";

const token = process.env.GITHUB_TOKEN;
const appId = process.env.GITHUB_APP_ID;
const installationId = Number(process.env.GITHUB_INSTALLATION_ID);
const privateKey =
  process.env.GITHUB_PRIVATE_KEY ??
  (process.env.GITHUB_PRIVATE_KEY_PATH
    ? fs.readFileSync(process.env.GITHUB_PRIVATE_KEY_PATH, "utf8")
    : undefined);

if (!token || !appId || !installationId || !privateKey) {
  throw new Error("Missing required GitHub App or token environment variables");
}

const upstreamOwner = process.env.UPSTREAM_OWNER ?? "netshcodes";
const upstreamRepo = process.env.UPSTREAM_REPO ?? "forkpatch-upstream-demo";
const forkOwner = process.env.FORK_OWNER ?? upstreamOwner;
const forkRepo = process.env.FORK_REPO ?? upstreamRepo;

const result = await runPipeline({
  token,
  appId,
  installationId,
  privateKey,
  upstreamOwner,
  upstreamRepo,
  forkOwner,
  forkRepo,
  baseBranch: process.env.BASE_BRANCH ?? "main",
  headBranch: process.env.HEAD_BRANCH ?? "fork-main",
});

console.log("Pipeline complete:", result);
