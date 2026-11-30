import { Octokit } from "@octokit/rest";

export interface ChangedFile {
  filename: string;
  previousFilename?: string;
  status: string;
  patch: string;
}

export interface ForkCommit {
  sha: string;
  message: string;
  authorDate: string;
  files: ChangedFile[];
}

export function parseCompareCommits(
  commits: Array<{
    sha: string;
    commit: { message: string; author?: { date?: string } | null };
  }>,
  commitDetailsBySha: Record<
    string,
    Array<{
      filename: string;
      previous_filename?: string;
      status: string;
      patch?: string;
    }>
  >,
): ForkCommit[] {
  return commits.map((c) => {
    const rawFiles = commitDetailsBySha[c.sha] ?? [];
    const files: ChangedFile[] = rawFiles.map((f) => ({
      filename: f.filename,
      ...(f.previous_filename ? { previousFilename: f.previous_filename } : {}),
      status: f.status,
      patch: f.patch ?? "",
    }));

    return {
      sha: c.sha,
      message: c.commit.message,
      authorDate: c.commit.author?.date ?? "",
      files,
    };
  });
}

// GitHub REST API fetcher
export async function fetchForkCommits(params: {
  token: string;
  owner: string;
  repo: string;
  base: string; // e.g. "main"
  head: string; // e.g. "fork-main" or "forkOwner:main"
}): Promise<ForkCommit[]> {
  const octokit = new Octokit({ auth: params.token });
  const basehead = `${params.base}...${params.head}`;

  const compareRes = await octokit.rest.repos.compareCommitsWithBasehead({
    owner: params.owner,
    repo: params.repo,
    basehead,
  });

  console.log(
    `[Rate Limit] Remaining: ${compareRes.headers["x-ratelimit-remaining"]}`,
  );

  const commitDetailsBySha: Record<string, any[]> = {};
  for (const commit of compareRes.data.commits) {
    const detail = await octokit.rest.repos.getCommit({
      owner: params.owner,
      repo: params.repo,
      ref: commit.sha,
    });
    commitDetailsBySha[commit.sha] = detail.data.files ?? [];
  }

  return parseCompareCommits(compareRes.data.commits, commitDetailsBySha);
}
