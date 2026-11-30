import { App } from "@octokit/app";
import { Octokit } from "@octokit/rest";
import type { MatchResult } from "./matcher.js";

export const REPORT_TITLE = "ForkPatch: Droppable Patch Report";

export function formatReportBody(
  matches: MatchResult[],
  repoFullName: string,
): string {
  const superseded = matches.filter((m) => m.superseded);
  if (superseded.length === 0) {
    return [
      "<!-- forkpatch-report -->",
      "No custom fork patches appear to be superseded upstream right now.",
      "",
      `_Last checked: ${new Date().toISOString()}_`,
    ].join("\n");
  }

  const rows = superseded.map((m) => {
    const shortSha = m.forkSha.slice(0, 7);
    const commitLink = `[\`${shortSha}\`](https://github.com/${repoFullName}/commit/${m.forkSha})`;
    const prLink = `[#${m.prNumber} ${m.prTitle}](${m.prUrl})`;
    return `| ${commitLink} | ${m.forkMessage} | ${prLink} | ${m.score.toFixed(2)} |`;
  });

  return [
    "<!-- forkpatch-report -->",
    "The following custom commits on your fork appear to be superseded by merged upstream PRs:",
    "",
    "| Fork Commit | Message | Superseding Upstream PR | Confidence |",
    "| :--- | :--- | :--- | :--- |",
    ...rows,
    "",
    `_Last updated: ${new Date().toISOString()}_`,
  ].join("\n");
}

export async function upsertReportIssue(
  octokit: {
    rest: {
      issues: {
        listForRepo: (args: any) => Promise<{
          data: Array<{ number: number; title: string; body?: string | null }>;
        }>;
        create: (
          args: any,
        ) => Promise<{ data: { number: number; html_url: string } }>;
        update: (
          args: any,
        ) => Promise<{ data: { number: number; html_url: string } }>;
      };
    };
  },
  params: { owner: string; repo: string; matches: MatchResult[] },
): Promise<{
  action: "created" | "updated" | "skipped";
  issueNumber?: number;
  url?: string;
}> {
  const { data: openIssues } = await octokit.rest.issues.listForRepo({
    owner: params.owner,
    repo: params.repo,
    state: "open",
    per_page: 50,
  });

  const existing = openIssues.find(
    (issue) =>
      issue.title === REPORT_TITLE ||
      (issue.body ?? "").includes("<!-- forkpatch-report -->"),
  );

  const supersededCount = params.matches.filter((m) => m.superseded).length;
  if (!existing && supersededCount === 0) {
    return { action: "skipped" };
  }

  const body = formatReportBody(
    params.matches,
    `${params.owner}/${params.repo}`,
  );

  if (existing) {
    const res = await octokit.rest.issues.update({
      owner: params.owner,
      repo: params.repo,
      issue_number: existing.number,
      title: REPORT_TITLE,
      body,
    });
    return {
      action: "updated",
      issueNumber: res.data.number,
      url: res.data.html_url,
    };
  }

  const res = await octokit.rest.issues.create({
    owner: params.owner,
    repo: params.repo,
    title: REPORT_TITLE,
    body,
  });
  return {
    action: "created",
    issueNumber: res.data.number,
    url: res.data.html_url,
  };
}

export async function getInstallationOctokit(params: {
  appId: string;
  privateKey: string;
  installationId: number;
}) {
  const app = new App({
    appId: params.appId,
    privateKey: params.privateKey,
    Octokit,
  });
  return app.getInstallationOctokit(params.installationId);
}
