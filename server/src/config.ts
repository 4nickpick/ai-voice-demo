export interface Config {
  port: number;
  host: string;
  authToken: string;
  anthropicApiKey: string;
  model: string;
  maxTokens: number;
  /** Max request body size in bytes. Raised in milestone 2 when frames are uploaded. */
  maxBodyBytes: number;
  rateLimitPerMinute: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const authToken = env.AUTH_TOKEN ?? '';
  if (authToken.length < 16) {
    throw new Error('AUTH_TOKEN must be set to a random string of at least 16 characters');
  }
  return {
    port: Number(env.PORT ?? 8080),
    host: env.HOST ?? '0.0.0.0',
    authToken,
    anthropicApiKey: env.ANTHROPIC_API_KEY ?? '',
    model: env.MODEL ?? 'claude-sonnet-5-5',
    maxTokens: Number(env.MAX_TOKENS ?? 400),
    maxBodyBytes: Number(env.MAX_BODY_BYTES ?? 64 * 1024),
    rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE ?? 30),
  };
}
