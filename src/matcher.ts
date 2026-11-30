import type { ForkCommit } from "./compare.js";
import type { UpstreamPR } from "./db.js";

export interface HunkRange {
  start: number;
  end: number;
  context: string;
}

export interface MatchResult {
  forkSha: string;
  forkMessage: string;
  prNumber: number;
  prTitle: string;
  prUrl: string;
  score: number;
  superseded: boolean;
  reasons: string[];
}

export type UpstreamPRWithPatches = UpstreamPR & {
  filePatches?: Record<string, string>;
};

const IGNORED_FILES = new Set([
  "package-lock.json",
  "yarn.lock",
  "pnpm-lock.yaml",
  "poetry.lock",
  "Cargo.lock",
  "go.sum",
]);

const STOP_WORDS = new Set([
  "fix",
  "feat",
  "chore",
  "perf",
  "refactor",
  "docs",
  "test",
  "the",
  "and",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "const",
  "return",
  "function",
  "export",
  "async",
  "await",
  "import",
  "void",
  "number",
  "string",
  "boolean",
]);

export function isIgnoredFile(filename: string): boolean {
  const base = filename.split("/").pop() ?? filename;
  return IGNORED_FILES.has(base) || filename.endsWith(".min.js");
}

export function parseHunkHeaders(patch: string): HunkRange[] {
  const ranges: HunkRange[] = [];
  const regex = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@(.*)$/gm;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(patch)) !== null) {
    const start = Number(match[1]);
    const count = match[2] ? Number(match[2]) : 1;
    ranges.push({
      start,
      end: start + Math.max(count - 1, 0),
      context: match[3]?.trim() ?? "",
    });
  }
  return ranges;
}

export function rangesOverlap(
  a: HunkRange[],
  b: HunkRange[],
  padding = 2,
): boolean {
  return a.some((ra) =>
    b.some(
      (rb) => ra.start <= rb.end + padding && rb.start <= ra.end + padding,
    ),
  );
}

function extractTokens(text: string): Set<string> {
  const matches = text.match(/[A-Za-z_][A-Za-z0-9_]{2,}|#\d+/g) ?? [];
  const tokens = new Set<string>();
  for (const m of matches) {
    const lower = m.toLowerCase();
    if (!STOP_WORDS.has(lower)) {
      tokens.add(lower);
    }
  }
  return tokens;
}

function extractChangedLineTokens(patch: string): Set<string> {
  const changedLines = patch
    .split("\n")
    .filter(
      (line) =>
        (line.startsWith("+") || line.startsWith("-")) &&
        !line.startsWith("+++") &&
        !line.startsWith("---"),
    )
    .join(" ");
  return extractTokens(changedLines);
}

export function scorePair(
  commit: ForkCommit,
  pr: UpstreamPRWithPatches,
  threshold = 0.55,
): MatchResult {
  const commitFiles = commit.files.filter((f) => !isIgnoredFile(f.filename));
  const prFilesSet = new Set(pr.files.filter((f) => !isIgnoredFile(f)));
  const sharedFiles = commitFiles.filter((f) => prFilesSet.has(f.filename));

  if (sharedFiles.length === 0) {
    return {
      forkSha: commit.sha,
      forkMessage: commit.message,
      prNumber: pr.number,
      prTitle: pr.title,
      prUrl: pr.url,
      score: 0,
      superseded: false,
      reasons: [],
    };
  }

  let score = 0.25;
  const reasons: string[] = [
    `shared files: ${sharedFiles.map((f) => f.filename).join(", ")}`,
  ];

  // 1. when PR patches are available
  if (pr.filePatches) {
    const hasLineOverlap = sharedFiles.some((f) => {
      const prPatch = pr.filePatches?.[f.filename];
      if (!prPatch || !f.patch) return false;
      return rangesOverlap(
        parseHunkHeaders(f.patch),
        parseHunkHeaders(prPatch),
      );
    });
    if (hasLineOverlap) {
      score += 0.35;
      reasons.push("overlapping diff line ranges");
    }
  }

  // 2. Changed-line identifier overlap vs PR title/body/diff
  const diffTokens = new Set<string>();
  for (const f of sharedFiles) {
    for (const t of extractChangedLineTokens(f.patch)) diffTokens.add(t);
  }
  const prDiffText = pr.filePatches
    ? sharedFiles.map((f) => pr.filePatches?.[f.filename] ?? "").join(" ")
    : "";
  const prTokens = extractTokens(`${pr.title} ${pr.body} ${prDiffText}`);

  const sharedDiffTokens = [...diffTokens].filter((t) => prTokens.has(t));
  if (sharedDiffTokens.length >= 2) {
    score += 0.25;
    reasons.push(`shared symbols: ${sharedDiffTokens.slice(0, 4).join(", ")}`);
  } else if (sharedDiffTokens.length === 1) {
    score += 0.12;
    reasons.push(`shared symbol: ${sharedDiffTokens[0]}`);
  }

  // 3. Commit message vs PR title/body overlap (including #issue numbers)
  const msgTokens = extractTokens(commit.message);
  const sharedMsgTokens = [...msgTokens].filter((t) => prTokens.has(t));
  if (sharedMsgTokens.length >= 2) {
    score += 0.2;
    reasons.push(`shared keywords: ${sharedMsgTokens.slice(0, 4).join(", ")}`);
  } else if (sharedMsgTokens.length === 1) {
    score += 0.1;
    reasons.push(`shared keyword: ${sharedMsgTokens[0]}`);
  }

  const finalScore = Math.min(Number(score.toFixed(2)), 1.0);
  return {
    forkSha: commit.sha,
    forkMessage: commit.message,
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.url,
    score: finalScore,
    superseded: finalScore >= threshold,
    reasons,
  };
}
