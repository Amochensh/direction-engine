import type { TaskConstraints } from "./task-store";
import {
  createMockRawSignals,
  type RawSignal,
  type RawSignalSource,
} from "./signal-store";
import { getSourceConfig, type SourceConfig } from "./source-config";

export type SourceFetchContext = {
  taskId: string;
  theme: string;
  constraints: TaskConstraints;
};

export type SourceFetchResult = {
  provider: string;
  attemptedSources: RawSignalSource[];
  partial: boolean;
  rawSignals: RawSignal[];
  notes: string[];
};

export interface SourceProviderAdapter {
  name: string;
  fetchSignals(input: SourceFetchContext): Promise<SourceFetchResult>;
}

class MockSourceProvider implements SourceProviderAdapter {
  name = "mock";

  async fetchSignals(input: SourceFetchContext): Promise<SourceFetchResult> {
    return {
      provider: this.name,
      attemptedSources: ["reddit", "x"],
      partial: false,
      rawSignals: createMockRawSignals(input),
      notes: ["Using mock Reddit/X signals for local development."],
    };
  }
}

function buildSearchTerms(theme: string) {
  return theme
    .split(/[,\s]+/)
    .map((term) => term.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function makeId(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

async function fetchRedditSignals(
  config: SourceConfig,
  input: SourceFetchContext,
): Promise<RawSignal[]> {
  const terms = buildSearchTerms(input.theme);
  const query = encodeURIComponent(terms.join(" "));
  const baseUrl = config.redditApiBaseUrl ?? "https://www.reddit.com";
  const url = `${baseUrl}/search.json?q=${query}&limit=5&sort=relevance&t=month&raw_json=1`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": config.redditUserAgent ?? "direction-engine/0.1",
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Reddit fetch failed with ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: {
      children?: Array<{
        data?: {
          id?: string;
          permalink?: string;
          author?: string;
          title?: string;
          selftext?: string;
          num_comments?: number;
          ups?: number;
        };
      }>;
    };
  };

  const children = payload.data?.children ?? [];

  return children.map((child) => {
    const data = child.data ?? {};
    const bodyText = data.selftext?.trim() || data.title?.trim() || input.theme;
    return {
      id: makeId("raw"),
      taskId: input.taskId,
      source: "reddit" as const,
      sourceItemId: data.id ?? makeId("reddit"),
      sourceUrl: data.permalink
        ? `https://www.reddit.com${data.permalink}`
        : `${baseUrl}/search`,
      authorHandle: data.author ?? "unknown",
      titleOrHeadline: data.title ?? input.theme,
      bodyText,
      commentExcerpt:
        data.selftext?.trim().slice(0, 220) ||
        "Reddit post matched the research query.",
      engagement: {
        likes: data.ups ?? 0,
        comments: data.num_comments ?? 0,
      },
      collectedAt: new Date().toISOString(),
    };
  });
}

async function fetchXSignals(
  config: SourceConfig,
  input: SourceFetchContext,
): Promise<RawSignal[]> {
  if (!config.xApiKey) {
    throw new Error("X bearer token missing");
  }

  const terms = buildSearchTerms(input.theme);
  const query = encodeURIComponent(`${terms.join(" ")} -is:retweet lang:en`);
  const baseUrl = config.xApiBaseUrl ?? "https://api.x.com/2";
  const url =
    `${baseUrl}/tweets/search/recent?query=${query}` +
    "&max_results=10&tweet.fields=created_at,public_metrics,author_id";

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${config.xApiKey}`,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`X fetch failed with ${response.status}`);
  }

  const payload = (await response.json()) as {
    data?: Array<{
      id?: string;
      text?: string;
      author_id?: string;
      created_at?: string;
      public_metrics?: {
        like_count?: number;
        reply_count?: number;
        repost_count?: number;
      };
    }>;
  };

  const posts = payload.data ?? [];

  return posts.map((post) => ({
    id: makeId("raw"),
    taskId: input.taskId,
    source: "x" as const,
    sourceItemId: post.id ?? makeId("tweet"),
    sourceUrl: post.id ? `https://x.com/i/web/status/${post.id}` : "https://x.com",
    authorHandle: post.author_id ?? "unknown",
    titleOrHeadline: input.theme,
    bodyText: post.text ?? input.theme,
    commentExcerpt: (post.text ?? input.theme).slice(0, 220),
    engagement: {
      likes: post.public_metrics?.like_count ?? 0,
      comments: post.public_metrics?.reply_count ?? 0,
      reposts: post.public_metrics?.repost_count ?? 0,
    },
    collectedAt: post.created_at ?? new Date().toISOString(),
  }));
}

class LiveSourceProvider implements SourceProviderAdapter {
  name = "live";

  constructor(private readonly config: SourceConfig) {}

  async fetchSignals(input: SourceFetchContext): Promise<SourceFetchResult> {
    const notes: string[] = [];
    const rawSignals: RawSignal[] = [];
    let partial = false;

    try {
      const redditSignals = await fetchRedditSignals(this.config, input);
      rawSignals.push(...redditSignals);
      notes.push(`Fetched ${redditSignals.length} Reddit signals.`);
    } catch (error) {
      partial = true;
      notes.push(
        `Reddit live fetch failed: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
    }

    try {
      const xSignals = await fetchXSignals(this.config, input);
      rawSignals.push(...xSignals);
      notes.push(`Fetched ${xSignals.length} X signals.`);
    } catch (error) {
      partial = true;
      notes.push(
        `X live fetch failed: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
      );
    }

    if (rawSignals.length === 0) {
      notes.push("No live signals succeeded. Falling back to mock signals.");
      return {
        provider: this.name,
        attemptedSources: ["reddit", "x"],
        partial: true,
        rawSignals: createMockRawSignals(input),
        notes,
      };
    }

    return {
      provider: this.name,
      attemptedSources: ["reddit", "x"],
      partial,
      rawSignals,
      notes,
    };
  }
}

export function getSourceProviderAdapter(): SourceProviderAdapter {
  const config = getSourceConfig();

  if (config.provider === "live") {
    return new LiveSourceProvider(config);
  }

  return new MockSourceProvider();
}
