import { describe, it, expect } from "vitest";
import { scorePair, type UpstreamPRWithPatches } from "../src/matcher.js";
import type { ForkCommit } from "../src/compare.js";

interface BenchmarkCase {
  label: string;
  expected: boolean;
  commit: ForkCommit;
  pr: UpstreamPRWithPatches;
}

const BENCHMARK_CASES: BenchmarkCase[] = [
  {
    label: "TP1: demo timeout leak fix",
    expected: true,
    commit: {
      sha: "f496ca",
      message: "fix: clear timeout timer in fetchWithTimeout",
      authorDate: "2026-11-30",
      files: [
        {
          filename: "src/client.ts",
          status: "modified",
          patch:
            "@@ -1,8 +1,10 @@\n+  try {\n+    return await fetch(url);\n+  } finally {\n+    clearTimeout(timer);\n+  }",
        },
      ],
    },
    pr: {
      number: 2,
      title: "Fix timeout timer leak in fetchWithTimeout",
      body: "Clears abort timer in finally block",
      url: "https://github.com/demo/repo/pull/2",
      mergedAt: "2026-11-30",
      files: ["src/client.ts"],
    },
  },
  {
    label: "TP2: shared issue reference & same file",
    expected: true,
    commit: {
      sha: "tp2",
      message: "fix: guard null header in parseAuth (#412)",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "src/auth.ts",
          status: "modified",
          patch: "@@ -14,3 +14,4 @@\n+  if (!header) return null;",
        },
      ],
    },
    pr: {
      number: 415,
      title: "Handle missing authorization header (#412)",
      body: "Fixes #412 in parseAuth",
      url: "https://github.com/demo/repo/pull/415",
      mergedAt: "2026-11-10",
      files: ["src/auth.ts"],
      filePatches: {
        "src/auth.ts": "@@ -14,2 +14,4 @@\n+  if (!header) return null;",
      },
    },
  },
  {
    label: "TP3: overlapping line range & symbol",
    expected: true,
    commit: {
      sha: "tp3",
      message: "fix: prevent division by zero in normalizeScore",
      authorDate: "2026-11-02",
      files: [
        {
          filename: "src/math.ts",
          status: "modified",
          patch: "@@ -22,4 +22,5 @@\n+  if (total === 0) return 0;",
        },
      ],
    },
    pr: {
      number: 88,
      title: "Guard zero denominator in normalizeScore",
      body: "",
      url: "https://github.com/demo/repo/pull/88",
      mergedAt: "2026-11-12",
      files: ["src/math.ts"],
      filePatches: {
        "src/math.ts": "@@ -22,3 +22,4 @@\n+  if (total === 0) return 0;",
      },
    },
  },
  {
    label: "TP4: retry jitter fix",
    expected: true,
    commit: {
      sha: "tp4",
      message: "fix: cap exponential jitter in scheduleRetry",
      authorDate: "2026-11-03",
      files: [
        {
          filename: "src/retry.ts",
          status: "modified",
          patch:
            "@@ -5,4 +5,5 @@\n+  const jitter = Math.min(delay, maxDelay);",
        },
      ],
    },
    pr: {
      number: 91,
      title: "Cap jitter delay in scheduleRetry",
      body: "Bounds exponential backoff",
      url: "https://github.com/demo/repo/pull/91",
      mergedAt: "2026-11-15",
      files: ["src/retry.ts"],
    },
  },
  {
    label: "TN1: demo custom CLI banner",
    expected: false,
    commit: {
      sha: "146aff",
      message: "feat: customize CLI startup banner",
      authorDate: "2026-11-30",
      files: [
        {
          filename: "src/cli.ts",
          status: "modified",
          patch: "@@ -1,3 +1,3 @@\n+console.log('custom');",
        },
      ],
    },
    pr: {
      number: 2,
      title: "Fix timeout timer leak in fetchWithTimeout",
      body: "",
      url: "https://github.com/demo/repo/pull/2",
      mergedAt: "2026-11-30",
      files: ["src/client.ts"],
    },
  },
  {
    label: "TN2: custom Dockerfile",
    expected: false,
    commit: {
      sha: "tn2",
      message: "build: use alpine base image",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "Dockerfile",
          status: "modified",
          patch: "@@ -1 +1 @@\n+FROM node:22-alpine",
        },
      ],
    },
    pr: {
      number: 10,
      title: "Update README badges",
      body: "",
      url: "https://github.com/demo/repo/pull/10",
      mergedAt: "2026-11-05",
      files: ["README.md"],
    },
  },
  {
    label: "TN3: custom telemetry hook",
    expected: false,
    commit: {
      sha: "tn3",
      message: "feat: emit datadog metric on startup",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "src/metrics.ts",
          status: "added",
          patch: "@@ -0,0 +1,4 @@\n+emitMetric();",
        },
      ],
    },
    pr: {
      number: 11,
      title: "Fix parser crash on empty input",
      body: "",
      url: "https://github.com/demo/repo/pull/11",
      mergedAt: "2026-11-06",
      files: ["src/parser.ts"],
    },
  },
  {
    label: "TN4: custom tsconfig tweak",
    expected: false,
    commit: {
      sha: "tn4",
      message: "chore: enable sourceMap",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "tsconfig.json",
          status: "modified",
          patch: '@@ -3 +3 @@\n+  "sourceMap": true',
        },
      ],
    },
    pr: {
      number: 12,
      title: "Refactor cache eviction",
      body: "",
      url: "https://github.com/demo/repo/pull/12",
      mergedAt: "2026-11-07",
      files: ["src/cache.ts"],
    },
  },
  {
    label: "HN1: demo same file different function (computeBackoff)",
    expected: false,
    commit: {
      sha: "16784e",
      message: "perf: use 3x multiplier in computeBackoff",
      authorDate: "2026-11-30",
      files: [
        {
          filename: "src/client.ts",
          status: "modified",
          patch:
            "@@ -11,3 +11,3 @@\n-  return Math.min(1000 * 2 ** attempt, 30000);\n+  return Math.min(1000 * 3 ** attempt, 30000);",
        },
      ],
    },
    pr: {
      number: 2,
      title: "Fix timeout timer leak in fetchWithTimeout",
      body: "",
      url: "https://github.com/demo/repo/pull/2",
      mergedAt: "2026-11-30",
      files: ["src/client.ts"],
      filePatches: {
        "src/client.ts": "@@ -1,8 +1,8 @@\n+  clearTimeout(timer);",
      },
    },
  },
  {
    label: "HN2: lockfile-only overlap",
    expected: false,
    commit: {
      sha: "hn2",
      message: "feat: add internal-logger dependency",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "package-lock.json",
          status: "modified",
          patch: '@@ -100,4 +100,4 @@\n+"internal-logger": "1.0.0"',
        },
      ],
    },
    pr: {
      number: 20,
      title: "chore(deps): bump vitest",
      body: "",
      url: "https://github.com/demo/repo/pull/20",
      mergedAt: "2026-11-05",
      files: ["package-lock.json", "package.json"],
    },
  },
  {
    label: "HN3: same config file, unrelated key",
    expected: false,
    commit: {
      sha: "hn3",
      message: "feat: add customPoolSize option",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "src/config.ts",
          status: "modified",
          patch: "@@ -45,2 +45,3 @@\n+  customPoolSize: 32,",
        },
      ],
    },
    pr: {
      number: 21,
      title: "Set default tlsMinVersion",
      body: "",
      url: "https://github.com/demo/repo/pull/21",
      mergedAt: "2026-11-08",
      files: ["src/config.ts"],
      filePatches: {
        "src/config.ts": "@@ -5,2 +5,3 @@\n+  tlsMinVersion: 'TLSv1.2',",
      },
    },
  },
  {
    label: "HN4: same test file, different test block",
    expected: false,
    commit: {
      sha: "hn4",
      message: "test: add custom edge case for unicode",
      authorDate: "2026-11-01",
      files: [
        {
          filename: "tests/parser.test.ts",
          status: "modified",
          patch: "@@ -90,3 +90,5 @@\n+  it('handles emoji', () => {});",
        },
      ],
    },
    pr: {
      number: 22,
      title: "Fix test flake in timeout suite",
      body: "",
      url: "https://github.com/demo/repo/pull/22",
      mergedAt: "2026-11-09",
      files: ["tests/parser.test.ts"],
      filePatches: {
        "tests/parser.test.ts": "@@ -10,3 +10,3 @@\n+  vi.useFakeTimers();",
      },
    },
  },
];

describe("Milestone 4: Patch Matcher Precision & Recall Benchmark", () => {
  it("achieves precision >= 0.85 and recall >= 0.85 across 12 labeled pairs", () => {
    let tp = 0,
      fp = 0,
      tn = 0,
      fn = 0;

    for (const c of BENCHMARK_CASES) {
      const res = scorePair(c.commit, c.pr);
      if (res.superseded && c.expected) tp++;
      else if (res.superseded && !c.expected) fp++;
      else if (!res.superseded && !c.expected) tn++;
      else fn++;
    }

    const precision = tp / (tp + fp || 1);
    const recall = tp / (tp + fn || 1);

    console.log(
      `\n[Benchmark] TP=${tp} FP=${fp} TN=${tn} FN=${fn} | Precision=${precision.toFixed(2)} Recall=${recall.toFixed(2)}`,
    );

    expect(precision).toBeGreaterThanOrEqual(0.85);
    expect(recall).toBeGreaterThanOrEqual(0.85);
  });
});
