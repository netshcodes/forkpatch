import Database from "better-sqlite3";
import type { ForkCommit } from "./compare.js";

export interface UpstreamPR {
  number: number;
  title: string;
  body: string;
  url: string;
  mergedAt: string;
  files: string[];
}

export function initDb(dbPath = "forkpatch.db"): Database.Database {
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS fork_commits (
      sha TEXT PRIMARY KEY,
      message TEXT NOT NULL,
      author_date TEXT NOT NULL,
      files_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS upstream_prs (
      number INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      url TEXT NOT NULL,
      merged_at TEXT NOT NULL,
      files_json TEXT NOT NULL
    );
  `);
  return db;
}

export function upsertForkCommits(
  db: Database.Database,
  commits: ForkCommit[],
): void {
  const stmt = db.prepare(`
    INSERT INTO fork_commits (sha, message, author_date, files_json)
    VALUES (@sha, @message, @authorDate, @filesJson)
    ON CONFLICT(sha) DO UPDATE SET
      message = excluded.message,
      author_date = excluded.author_date,
      files_json = excluded.files_json
  `);

  const insertMany = db.transaction((rows: ForkCommit[]) => {
    for (const c of rows) {
      stmt.run({
        sha: c.sha,
        message: c.message,
        authorDate: c.authorDate,
        filesJson: JSON.stringify(c.files),
      });
    }
  });

  insertMany(commits);
}

export function upsertUpstreamPRs(
  db: Database.Database,
  prs: UpstreamPR[],
): void {
  const stmt = db.prepare(`
    INSERT INTO upstream_prs (number, title, body, url, merged_at, files_json)
    VALUES (@number, @title, @body, @url, @mergedAt, @filesJson)
    ON CONFLICT(number) DO UPDATE SET
      title = excluded.title,
      body = excluded.body,
      url = excluded.url,
      merged_at = excluded.merged_at,
      files_json = excluded.files_json
  `);

  const insertMany = db.transaction((rows: UpstreamPR[]) => {
    for (const pr of rows) {
      stmt.run({
        number: pr.number,
        title: pr.title,
        body: pr.body,
        url: pr.url,
        mergedAt: pr.mergedAt,
        filesJson: JSON.stringify(pr.files),
      });
    }
  });

  insertMany(prs);
}
