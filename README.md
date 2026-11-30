# ForkPatch

ForkPatch is a GitHub App that finds custom commits on your fork that merged upstream pull requests already fix.

GitHub's **Sync fork** button counts how many commits your fork trails upstream, not which local patches are now obsolete. ForkPatch compares your fork's unique commits against merged upstream pull requests and updates one issue on your repository with the matches.

## How ForkPatch matches patches

ForkPatch runs four steps to find superseded patches.

1. Isolate fork commits with `src/compare.ts`. The module calls the GitHub REST Compare API to list commits unique to your fork and their diff patches.
2. Cache upstream pull requests with `src/upstream.ts` and `src/db.ts`. The sync script paginates merged upstream pull requests from the GitHub GraphQL API and stores them in SQLite.
3. Score each commit against each pull request with `src/matcher.ts`. The matcher ignores lockfiles and scores file overlap, diff hunk line ranges, shared symbols, and commit keywords.
4. Post the report with `src/reporter.ts`. The reporter creates or updates one issue titled `ForkPatch: Droppable Patch Report` through your GitHub App installation token.

## Prerequisites

Install and configure these items before you clone the repository.

- Node.js 20 or later.
- A fine-grained personal access token with read access to **Contents** and **Pull requests**.
- A GitHub App installed on your target repository with read access to **Contents**, read access to **Pull requests**, and read and write access to **Issues**.

## Install and configure

Clone the repository and install dependencies.

```bash
git clone [https://github.com/netshcodes/forkpatch.git](https://github.com/netshcodes/forkpatch.git)
cd forkpatch
npm install
```

Create a .env file in the repository root with your credentials.

```bash
GITHUB_TOKEN=your_personal_access_token
GITHUB_APP_ID=your_app_id
GITHUB_INSTALLATION_ID=your_installation_id
GITHUB_PRIVATE_KEY_PATH=./your-app-key.pem
```

### Run ForkPatch

Run these scripts from the repository root in order.

Sync fork commits and merged upstream pull requests into `forkpatch.db`.

```bash
npx tsx src/run-sync.ts
```

Print match scores for your cached commits to the terminal.

```bash
npx tsx src/run-match.ts
```

Create or update the ForkPatch: Droppable Patch Report issue on GitHub.

```bash
npx tsx src/run-report.ts
```

### Run the test suite

Run the Vitest suite to verify the Compare parser, GraphQL pagination, SQLite upserts, issue reporter, and 12-pair matching benchmark.

```bash
npx vitest run
```

### Permissions and privacy

ForkPatch requests these GitHub App permissions.

- **Contents** (read-only) to read fork commit diffs.

- **Pull requests** (read-only) to read merged upstream pull request metadata and changed file paths.

- **Issues** (read and write) to create and update the ForkPatch: Droppable Patch Report issue.

- **Metadata** (read-only), which GitHub requires for all GitHub Apps.

ForkPatch reads commit SHAs, file paths, and diff hunks to compute match scores. It does not redistribute repository data.

### Support

Open an issue in this repository or send email to <netshcodes@gmail.com>.
