export type SourceProvider = "mock" | "live";

export type SourceConfig = {
  provider: SourceProvider;
  redditApiBaseUrl: string | null;
  redditApiKey: string | null;
  redditUserAgent: string | null;
  xApiBaseUrl: string | null;
  xApiKey: string | null;
};

export function getSourceConfig(): SourceConfig {
  return {
    provider:
      (process.env.SOURCE_PROVIDER as SourceProvider | undefined) ?? "mock",
    redditApiBaseUrl: process.env.REDDIT_API_BASE_URL ?? "https://www.reddit.com",
    redditApiKey: process.env.REDDIT_API_KEY ?? null,
    redditUserAgent: process.env.REDDIT_USER_AGENT ?? "direction-engine/0.1",
    xApiBaseUrl: process.env.X_API_BASE_URL ?? "https://api.x.com/2",
    xApiKey: process.env.X_API_KEY ?? null,
  };
}
