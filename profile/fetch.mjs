import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const configPath = join(here, 'config.json');
const outputPath = join(root, 'profile', 'data', 'github.json');

const config = JSON.parse(await readFile(configPath, 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN missing; skipping fetch. Render will use sample data.');
  process.exit(0);
}

const query = `
query ProfileData($login: String!, $cursor: String) {
  user(login: $login) {
    login
    followers { totalCount }
    pullRequests(first: 1) { totalCount }
    issues(first: 1) { totalCount }
    ownedRepositories: repositories(first: 1, ownerAffiliations: [OWNER]) { totalCount }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays { date contributionCount }
        }
      }
    }
    repositories(first: 100, after: $cursor, ownerAffiliations: [OWNER]) {
      pageInfo { hasNextPage endCursor }
      nodes {
        stargazers { totalCount }
        languages(first: 100) {
          edges { size node { name color } }
        }
      }
    }
  }
}
`;

async function graphql(variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': `profile-cards/${config.github.username}`
    },
    body: JSON.stringify({ query, variables })
  });
  const body = await response.json();
  if (!response.ok || body.errors?.length) {
    const message = body.errors?.map((error) => error.message).join('; ') || `HTTP ${response.status}`;
    throw new Error(message);
  }
  return body.data.user;
}

try {
  const login = config.github.username;
  const repos = [];
  let cursor = null;
  let hasNextPage = true;
  let user;

  while (hasNextPage) {
    user = await graphql({ login, cursor });
    const page = user.repositories;
    repos.push(...page.nodes);
    hasNextPage = Boolean(page.pageInfo?.hasNextPage);
    cursor = page.pageInfo?.endCursor ?? null;
    if (hasNextPage && !cursor) break;
  }

  const collection = user.contributionsCollection;
  const weeks = collection.contributionCalendar.weeks;
  const contributions = weeks.flatMap((week) => week.contributionDays).map((day) => ({
    date: day.date,
    count: day.contributionCount
  }));

  const languageMap = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages.edges) {
      const name = edge.node?.name;
      if (!name) continue;
      const current = languageMap.get(name) ?? { name, size: 0, color: edge.node.color };
      current.size += edge.size;
      languageMap.set(name, current);
    }
  }

  const languages = [...languageMap.values()].sort((a, b) => b.size - a.size);
  const totals = {
    contributions: collection.contributionCalendar.totalContributions ?? contributions.reduce((sum, day) => sum + day.count, 0),
    commits: collection.totalCommitContributions ?? 0,
    pullRequests: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars: repos.reduce((sum, repo) => sum + (repo.stargazers?.totalCount ?? 0), 0),
    repos: user.ownedRepositories.totalCount,
    followers: user.followers.totalCount
  };

  const output = {
    source: 'github',
    fetchedAt: new Date().toISOString(),
    username: user.login,
    totals,
    contributions,
    languages
  };

  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(output, null, 2)}\n`);
  console.log(`Wrote ${outputPath} with ${contributions.length} contribution days and ${languages.length} languages.`);
} catch (error) {
  console.error(`GitHub fetch failed: ${error.message}`);
  console.log('Render will use sample data.');
  process.exit(0);
}
