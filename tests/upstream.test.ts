import { describe, it, expect, vi } from "vitest";
import { initDb, upsertUpstreamPRs, upsertForkCommits } from "../src/db.js";
import { fetchMergedUpstreamPRsWithClient } from "../src/upstream.js";

describe("Milestone 3: GraphQL pagination, SQLite idempotency, rate limits", () => {
  it("paginates across multiple GraphQL cursor pages", async () => {
    const mockClient = vi
      .fn()
      .mockResolvedValueOnce({
        rateLimit: { remaining: 4999, cost: 1 },
        repository: {
          pullRequests: {
            pageInfo: { hasNextPage: true, endCursor: "cursor-page-1" },
            nodes: [
              {
                number: 2,
                title: "Fix timeout timer leak in fetchWithTimeout",
                body: "",
                url: "https://github.com/demo/repo/pull/2",
                mergedAt: "2026-11-30T16:11:00Z",
                files: { nodes: [{ path: "src/client.ts" }] },
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        rateLimit: { remaining: 4998, cost: 1 },
        repository: {
          pullRequests: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                number: 1,
                title: "Initial setup",
                body: "",
                url: "https://github.com/demo/repo/pull/1",
                mergedAt: "2026-11-30T15:00:00Z",
                files: { nodes: [{ path: "README.md" }] },
              },
            ],
          },
        },
      });

    const prs = await fetchMergedUpstreamPRsWithClient(mockClient, {
      owner: "demo",
      repo: "repo",
    });

    expect(mockClient).toHaveBeenCalledTimes(2);
    expect(prs).toHaveLength(2);
    expect(prs[0].files).toEqual(["src/client.ts"]);
  });

  it("upserts PRs and commits idempotently into SQLite without duplicates", () => {
    const db = initDb(":memory:");
    const samplePRs = [
      {
        number: 2,
        title: "Fix timeout timer leak",
        body: "",
        url: "https://github.com/demo/repo/pull/2",
        mergedAt: "2026-11-30T16:11:00Z",
        files: ["src/client.ts"],
      },
    ];
    const sampleCommits = [
      {
        sha: "f496ca69",
        message: "fix: clear timeout timer",
        authorDate: "2026-11-30T16:07:31Z",
        files: [
          {
            filename: "src/client.ts",
            status: "modified",
            patch: "@@ -1 +1 @@",
          },
        ],
      },
    ];

    upsertUpstreamPRs(db, samplePRs);
    upsertUpstreamPRs(db, samplePRs); // Re-run sync
    upsertForkCommits(db, sampleCommits);
    upsertForkCommits(db, sampleCommits); // Re-run sync

    const prCount = db
      .prepare("SELECT COUNT(*) as count FROM upstream_prs")
      .get() as { count: number };
    const commitCount = db
      .prepare("SELECT COUNT(*) as count FROM fork_commits")
      .get() as { count: number };

    expect(prCount.count).toBe(1);
    expect(commitCount.count).toBe(1);
    db.close();
  });

  it("surfaces a clear error when GitHub rate-limits the GraphQL request", async () => {
    const rateLimitedClient = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error("API rate limit exceeded"), { status: 403 }),
      );

    await expect(
      fetchMergedUpstreamPRsWithClient(rateLimitedClient, {
        owner: "demo",
        repo: "repo",
      }),
    ).rejects.toThrow("GitHub GraphQL rate limit hit (403)");
  });
});
