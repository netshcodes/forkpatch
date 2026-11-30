import { graphql } from "@octokit/graphql";
import type { UpstreamPR } from "./db.js";

const MERGED_PRS_QUERY = `
  query MergedPRs($owner: String!, $repo: String!, $cursor: String) {
    rateLimit {
      remaining
      cost
    }
    repository(owner: $owner, name: $repo) {
      pullRequests(
        states: MERGED
        first: 50
        after: $cursor
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          number
          title
          body
          url
          mergedAt
          files(first: 100) {
            nodes {
              path
            }
          }
        }
      }
    }
  }
`;

export type GraphqlClient = (
  query: string,
  variables: Record<string, unknown>,
) => Promise<any>;

export async function fetchMergedUpstreamPRsWithClient(
  client: GraphqlClient,
  params: { owner: string; repo: string; sinceDate?: string },
): Promise<UpstreamPR[]> {
  const results: UpstreamPR[] = [];
  let cursor: string | null = null;
  let hasNextPage = true;

  while (hasNextPage) {
    let data: any;
    try {
      data = await client(MERGED_PRS_QUERY, {
        owner: params.owner,
        repo: params.repo,
        cursor,
      });
    } catch (err: any) {
      if (err?.status === 403 || err?.status === 429) {
        throw new Error(
          `GitHub GraphQL rate limit hit (${err.status}): ${err.message}`,
        );
      }
      throw err;
    }

    if (data.rateLimit) {
      console.log(
        `[GraphQL Rate Limit] Remaining: ${data.rateLimit.remaining} (cost: ${data.rateLimit.cost})`,
      );
    }

    const prConnection = data.repository.pullRequests;
    for (const node of prConnection.nodes) {
      if (params.sinceDate && node.mergedAt < params.sinceDate) {
        return results;
      }
      results.push({
        number: node.number,
        title: node.title,
        body: node.body ?? "",
        url: node.url,
        mergedAt: node.mergedAt,
        files: (node.files?.nodes ?? []).map((f: { path: string }) => f.path),
      });
    }

    hasNextPage = prConnection.pageInfo.hasNextPage;
    cursor = prConnection.pageInfo.endCursor;
  }

  return results;
}

export async function fetchMergedUpstreamPRs(params: {
  token: string;
  owner: string;
  repo: string;
  sinceDate?: string;
}): Promise<UpstreamPR[]> {
  const client = graphql.defaults({
    headers: { authorization: `token ${params.token}` },
  });
  return fetchMergedUpstreamPRsWithClient(client, params);
}
