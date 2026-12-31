import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { generateCode, isValidCode, isValidUrl } from "../src/validate.js";

describe("Validation helpers", () => {
  it("isValidUrl accepts http(s) only", () => {
    assert.equal(isValidUrl("https://example.com/path?q=1"), true);
    assert.equal(isValidUrl("http://example.com"), true);
    assert.equal(isValidUrl("ftp://example.com"), false);
    assert.equal(isValidUrl("javascript:alert(1)"), false);
    assert.equal(isValidUrl("not a url"), false);
    assert.equal(isValidUrl(42), false);
    assert.equal(isValidUrl(`https://example.com/${"a".repeat(2100)}`), false);
  });

  it("isValidCode enforces format and reserved words", () => {
    assert.equal(isValidCode("my-link_1"), true);
    assert.equal(isValidCode("ab"), false);
    assert.equal(isValidCode("has space"), false);
    assert.equal(isValidCode("a".repeat(17)), false);
    assert.equal(isValidCode("metrics"), false);
    assert.equal(isValidCode("API"), false);
  });

  it("generateCode returns url-safe codes of requested length", () => {
    const code = generateCode();
    assert.equal(code.length, 7);
    assert.match(code, /^[A-Za-z0-9_-]+$/);
    assert.notEqual(generateCode(), generateCode());
  });
});
