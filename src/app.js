import express from "express";
import pinoHttp from "pino-http";
import { createMetrics } from "./metrics.js";
import { generateCode, isValidCode, isValidUrl } from "./validate.js";

const QUIET_PATHS = new Set(["/healthz", "/readyz", "/metrics"]);
const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export function createApp({ pool, logger, config }) {
  const app = express();
  const metrics = createMetrics();

  app.disable("x-powered-by");
  app.use(
    pinoHttp({
      logger,
      autoLogging: { ignore: (req) => QUIET_PATHS.has(req.url) },
    }),
  );
  app.use(metrics.middleware);
  app.use(express.json({ limit: "10kb" }));

  const baseUrl = (req) =>
    config.baseUrl || `${req.protocol}://${req.get("host")}`;
  const toDto = (row, req) => ({
    code: row.code,
    url: row.url,
    shortUrl: `${baseUrl(req)}/${row.code}`,
    clicks: Number(row.clicks),
    createdAt: row.created_at,
  });

  app.get("/healthz", (req, res) => res.json({ status: "ok" }));

  app.get(
    "/readyz",
    asyncHandler(async (req, res) => {
      if (config.breakReadiness) {
        return res.status(503).json({
          status: "unavailable",
          reason: "BREAK_READINESS is enabled",
        });
      }
      try {
        await pool.query("SELECT 1");
        return res.json({ status: "ready" });
      } catch (err) {
        req.log.warn({ err }, "readiness check failed");
        return res
          .status(503)
          .json({ status: "unavailable", reason: "database" });
      }
    }),
  );

  app.get("/version", (req, res) =>
    res.json({ version: config.version, commit: config.commit }),
  );

  app.get(
    "/metrics",
    asyncHandler(async (req, res) => {
      res.set("Content-Type", metrics.register.contentType);
      res.send(await metrics.register.metrics());
    }),
  );

  if (config.enableErrorEndpoint) {
    app.get("/error", () => {
      throw new Error("Intentional error for testing alerts");
    });
  }

  app.post(
    "/api/links",
    asyncHandler(async (req, res) => {
      const { url, code } = req.body ?? {};
      if (!isValidUrl(url)) {
        return res.status(400).json({
          error: "invalid_url",
          message: "url must be a valid http(s) URL (max 2048 chars)",
        });
      }
      if (code !== undefined && !isValidCode(code)) {
        return res.status(400).json({
          error: "invalid_code",
          message: "code must match [A-Za-z0-9_-]{3,16} and not be reserved",
        });
      }

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate = code ?? generateCode();
        if (!isValidCode(candidate)) continue;
        try {
          const { rows } = await pool.query(
            "INSERT INTO links (code, url) VALUES ($1, $2) RETURNING code, url, clicks, created_at",
            [candidate, url],
          );
          metrics.linksCreated.inc();
          return res.status(201).json(toDto(rows[0], req));
        } catch (err) {
          if (err.code !== "23505") throw err;
          if (code) return res.status(409).json({ error: "code_taken" });
        }
      }
      throw new Error("could not generate a unique code");
    }),
  );

  app.get(
    "/api/links",
    asyncHandler(async (req, res) => {
      const { rows } = await pool.query(
        "SELECT code, url, clicks, created_at FROM links ORDER BY created_at DESC LIMIT 50",
      );
      res.json({ items: rows.map((r) => toDto(r, req)) });
    }),
  );

  app.get(
    "/api/links/:code",
    asyncHandler(async (req, res) => {
      const { rows } = await pool.query(
        "SELECT code, url, clicks, created_at FROM links WHERE code = $1",
        [req.params.code],
      );
      if (rows.length === 0)
        return res.status(404).json({ error: "not_found" });
      return res.json(toDto(rows[0], req));
    }),
  );

  app.delete(
    "/api/links/:code",
    asyncHandler(async (req, res) => {
      const { rowCount } = await pool.query(
        "DELETE FROM links WHERE code = $1",
        [req.params.code],
      );
      if (rowCount === 0) return res.status(404).json({ error: "not_found" });
      return res.status(204).end();
    }),
  );

  app.get(
    "/:code",
    asyncHandler(async (req, res) => {
      const { rows } = await pool.query(
        "UPDATE links SET clicks = clicks + 1 WHERE code = $1 RETURNING url",
        [req.params.code],
      );
      if (rows.length === 0)
        return res.status(404).json({ error: "not_found" });
      metrics.redirects.inc();
      return res.redirect(302, rows[0].url);
    }),
  );

  app.use((req, res) => res.status(404).json({ error: "not_found" }));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "invalid_json" });
    if (err.type === "entity.too.large")
      return res.status(413).json({ error: "payload_too_large" });
    req.log.error({ err }, "unhandled error");
    return res.status(500).json({ error: "internal_error" });
  });

  return app;
}
