import { describe, it, expect, vi } from "vitest";
import {
  upsertReportIssue,
  REPORT_TITLE,
  formatReportBody,
} from "../src/reporter.js";
import type { MatchResult } from "../src/matcher.js";

const SAMPLE_MATCHES: MatchResult[] = [
  {
    forkSha: "f496ca699a748a492ca32c0f240b64e8f37eb8da",
    forkMessage: "fix: clear timeout timer in fetchWithTimeout",
    prNumber: 1,
    prTitle: "Intentional Bug Fix: Clear timeout timer",
    prUrl: "https://github.com/netshcodes/forkpatch-upstream-demo/pull/1",
    score: 0.7,
    superseded: true,
    reasons: ["shared files: src/client.ts"],
  },
];

describe("Milestone 5: Idempotent Issue Reporter", () => {
  it("creates a new report issue when none exists", async () => {
    const mockOctokit = {
      rest: {
        issues: {
          listForRepo: vi.fn().mockResolvedValue({ data: [] }),
          create: vi.fn().mockResolvedValue({
            data: {
              number: 10,
              html_url: "https://github.com/demo/repo/issues/10",
            },
          }),
          update: vi.fn(),
        },
      },
    };

    const res = await upsertReportIssue(mockOctokit, {
      owner: "netshcodes",
      repo: "forkpatch-upstream-demo",
      matches: SAMPLE_MATCHES,
    });

    expect(res.action).toBe("created");
    expect(res.issueNumber).toBe(10);
    expect(mockOctokit.rest.issues.create).toHaveBeenCalledTimes(1);
    expect(mockOctokit.rest.issues.update).not.toHaveBeenCalled();
  });

  it("updates the existing open issue instead of creating a duplicate", async () => {
    const mockOctokit = {
      rest: {
        issues: {
          listForRepo: vi.fn().mockResolvedValue({
            data: [
              {
                number: 10,
                title: REPORT_TITLE,
                body: "<!-- forkpatch-report -->",
              },
            ],
          }),
          create: vi.fn(),
          update: vi.fn().mockResolvedValue({
            data: {
              number: 10,
              html_url: "https://github.com/demo/repo/issues/10",
            },
          }),
        },
      },
    };

    const res = await upsertReportIssue(mockOctokit, {
      owner: "netshcodes",
      repo: "forkpatch-upstream-demo",
      matches: SAMPLE_MATCHES,
    });

    expect(res.action).toBe("updated");
    expect(mockOctokit.rest.issues.update).toHaveBeenCalledTimes(1);
    expect(mockOctokit.rest.issues.create).not.toHaveBeenCalled();
  });

  it("formats a Markdown table with commit and PR links", () => {
    const md = formatReportBody(
      SAMPLE_MATCHES,
      "netshcodes/forkpatch-upstream-demo",
    );
    expect(md).toContain("| [`f496ca6`]");
    expect(md).toContain("[#1 Intentional Bug Fix: Clear timeout timer]");
    expect(md).toContain("| 0.70 |");
  });
});
