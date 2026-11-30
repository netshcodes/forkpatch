import { fetchForkCommits } from "./compare.js";
import { fetchMergedUpstreamPRs } from "./upstream.js";
import { initDb, upsertForkCommits, upsertUpstreamPRs } from "./db.js";
import { scorePair } from "./matcher.js";
import { getInstallationOctokit, upsertReportIssue } from "./reporter.js";

export interface PipelineConfig {
  token: string;
  appId: string;
  installationId: number;
  privateKey: string;
  upstreamOwner: string;
  upstreamRepo: string;
  forkOwner: string;
  forkRepo: string;
  baseBranch: string;
  headBranch: string;
}

export async function runPipeline(cfg: PipelineConfig) {
  // Cross-repo forks use "forkOwner:branch"; same-repo branches use "branch"
  const compareHead =
    cfg.forkOwner === cfg.upstreamOwner
      ? cfg.headBranch
      : `${cfg.forkOwner}:${cfg.headBranch}`;

  // 1. Sync
  const commits = await fetchForkCommits({
    token: cfg.token,
    owner: cfg.upstreamOwner,
    repo: cfg.upstreamRepo,
    base: cfg.baseBranch,
    head: compareHead,
  });

  const prs = await fetchMergedUpstreamPRs({
    token: cfg.token,
    owner: cfg.upstreamOwner,
    repo: cfg.upstreamRepo,
  });

  const db = initDb();
  upsertForkCommits(db, commits);
  upsertUpstreamPRs(db, prs);
  db.close();

  // 2. Match
  const matches = commits
    .map(
      (c) =>
        prs.map((pr) => scorePair(c, pr)).sort((a, b) => b.score - a.score)[0],
    )
    .filter(Boolean);

  // 3. Report
  const octokit = await getInstallationOctokit({
    appId: cfg.appId,
    privateKey: cfg.privateKey,
    installationId: cfg.installationId,
  });

  return upsertReportIssue(octokit as any, {
    owner: cfg.forkOwner,
    repo: cfg.forkRepo,
    matches,
  });
}
