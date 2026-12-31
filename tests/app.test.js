import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./helpers.js";

describe("HTTP API (no database)", () => {
  let srv;
  before(async () => {
    srv = await startServer();
  });
  after(async () => {
    await srv.close();
  });

  const post = (body) =>
    fetch(`${srv.baseUrl}/api/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

  it("GET /healthz returns ok without touching the database", async () => {
    const res = await fetch(`${srv.baseUrl}/healthz`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: "ok" });
  });

  it("GET /readyz returns 503 when the database is unreachable", async () => {
    const res = await fetch(`${srv.baseUrl}/readyz`);
    assert.equal(res.status, 503);
  });

  it("GET /version exposes version and commit", async () => {
    const res = await fetch(`${srv.baseUrl}/version`);
    assert.deepEqual(await res.json(), { version: "test", commit: "abc123" });
  });

  it("GET /error returns 500 and is visible in metrics", async () => {
    const res = await fetch(`${srv.baseUrl}/error`);
    assert.equal(res.status, 500);
    const metrics = await (await fetch(`${srv.baseUrl}/metrics`)).text();
    assert.match(
      metrics,
      /http_requests_total\{method="GET",route="\/error",status="500"\} 1/,
    );
    assert.match(metrics, /http_request_duration_seconds_bucket/);
  });

  it("POST /api/links validates input before hitting the database", async () => {
    assert.equal((await post({ url: "nope" })).status, 400);
    assert.equal(
      (await post({ url: "https://example.com", code: "metrics" })).status,
      400,
    );
  });

  it("malformed JSON returns 400", async () => {
    const res = await fetch(`${srv.baseUrl}/api/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{broken",
    });
    assert.equal(res.status, 400);
  });
});
