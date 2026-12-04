import 'dotenv/config';
import { loadConfig } from './config.js';
import { createAnthropicStreamer } from './llm.js';
import { buildServer } from './server.js';

const config = loadConfig();
if (!config.anthropicApiKey) throw new Error('ANTHROPIC_API_KEY is not set');

const app = await buildServer(config, createAnthropicStreamer(config));
await app.listen({ port: config.port, host: config.host });
