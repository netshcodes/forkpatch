import { describe, it, expect } from "vitest";
import { parseCompareCommits } from "../src/compare.js";

describe("parseCompareCommits", () => {
  it("extracts exact commit count, file paths, and diff patches", () => {
    const commits = [
      {
        sha: "aaa111",
        commit: {
          message: "fix: clear timeout timer",
          author: { date: "2026-11-30T10:00:00Z" },
        },
      },
      {
        sha: "bbb222",
        commit: {
          message: "feat: custom banner",
          author: { date: "2026-11-30T10:01:00Z" },
        },
      },
      {
        sha: "ccc333",
        commit: {
          message: "perf: 3x backoff",
          author: { date: "2026-11-30T10:02:00Z" },
        },
      },
    ];

    const details = {
      aaa111: [
        {
          filename: "src/client.ts",
          status: "modified",
          patch: "@@ -1,5 +1,9 @@\n+  try {",
        },
      ],
      bbb222: [
        {
          filename: "src/cli.ts",
          status: "modified",
          patch: "@@ -1,3 +1,3 @@\n-old\n+new",
        },
      ],
      ccc333: [
        {
          filename: "src/client.ts",
          status: "modified",
          patch: "@@ -8,3 +8,3 @@\n-2 ** attempt\n+3 ** attempt",
        },
      ],
    };

    const result = parseCompareCommits(commits, details);
    expect(result).toHaveLength(3);
    expect(result[0].files[0].filename).toBe("src/client.ts");
    expect(result[0].files[0].patch).toContain("try {");
  });

  it("handles empty diffs and renamed files cleanly", () => {
    const commits = [
      {
        sha: "ddd444",
        commit: { message: "chore: rename and add binary", author: null },
      },
    ];

    const details = {
      ddd444: [
        {
          filename: "src/new-name.ts",
          previous_filename: "src/old-name.ts",
          status: "renamed",
        },
        {
          filename: "assets/logo.png",
          status: "added",
          // Binary files have no `patch` field from GitHub API
        },
      ],
    };

    const result = parseCompareCommits(commits, details);
    expect(result[0].authorDate).toBe("");
    expect(result[0].files[0].previousFilename).toBe("src/old-name.ts");
    expect(result[0].files[0].patch).toBe("");
    expect(result[0].files[1].patch).toBe("");
  });
});
