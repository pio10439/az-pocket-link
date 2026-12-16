import pino from "pino";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createPool } from "../src/db.js";

export async function startServer({ pool, env = {} } = {}) {
  const config = loadConfig({ APP_VERSION: "test", GIT_SHA: "abc123", ...env });
  const usedPool =
    pool ?? createPool("postgres://nobody:nobody@127.0.0.1:1/none");
  const app = createApp({
    pool: usedPool,
    logger: pino({ level: "silent" }),
    config,
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: async () => {
      await new Promise((resolve) => server.close(resolve));
      if (!pool) await usedPool.end();
    },
  };
}
