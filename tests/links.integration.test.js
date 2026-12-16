import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { createPool } from "../src/db.js";
import { runMigrations } from "../src/migrate.js";
import { startServer } from "./helpers.js";

describe("links API (PostgreSQL)", { skip: !process.env.DATABASE_URL }, () => {
  let pool;
  let srv;
  const quiet = { info() {} };
  const json = (body) => ({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  before(async () => {
    pool = createPool(process.env.DATABASE_URL);
    await runMigrations(pool, quiet);
    await pool.query("TRUNCATE links");
    srv = await startServer({ pool });
  });

  after(async () => {
    await srv.close();
    await pool.end();
  });

  it("GET /readyz is ready when the database is reachable", async () => {
    assert.equal((await fetch(`${srv.baseUrl}/readyz`)).status, 200);
  });

  it("creates a link, redirects and counts clicks", async () => {
    const created = await fetch(
      `${srv.baseUrl}/api/links`,
      json({ url: "https://example.com/a" }),
    );
    assert.equal(created.status, 201);
    const link = await created.json();
    assert.match(link.shortUrl, new RegExp(`/${link.code}$`));

    const redirect = await fetch(`${srv.baseUrl}/${link.code}`, {
      redirect: "manual",
    });
    assert.equal(redirect.status, 302);
    assert.equal(redirect.headers.get("location"), "https://example.com/a");

    const details = await (
      await fetch(`${srv.baseUrl}/api/links/${link.code}`)
    ).json();
    assert.equal(details.clicks, 1);
  });

  it("rejects duplicate custom codes with 409", async () => {
    const body = { url: "https://example.com/b", code: "custom1" };
    assert.equal(
      (await fetch(`${srv.baseUrl}/api/links`, json(body))).status,
      201,
    );
    assert.equal(
      (await fetch(`${srv.baseUrl}/api/links`, json(body))).status,
      409,
    );
  });

  it("lists links and deletes them", async () => {
    const list = await (await fetch(`${srv.baseUrl}/api/links`)).json();
    assert.ok(list.items.length >= 2);
    const del = await fetch(`${srv.baseUrl}/api/links/custom1`, {
      method: "DELETE",
    });
    assert.equal(del.status, 204);
    assert.equal((await fetch(`${srv.baseUrl}/api/links/custom1`)).status, 404);
  });

  it("returns 404 for unknown codes", async () => {
    const res = await fetch(`${srv.baseUrl}/doesnotexist`, {
      redirect: "manual",
    });
    assert.equal(res.status, 404);
  });
});
