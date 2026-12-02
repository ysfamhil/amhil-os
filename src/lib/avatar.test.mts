// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

// Non-literal specifier: Node needs the explicit ".ts" extension, which tsc rejects on a static import.
const a = (await import(new URL("./avatar.ts", import.meta.url).href)) as typeof import("./avatar");

test("an uploaded picture, an https link or nothing is accepted", () => {
  assert.equal(a.isAllowedAvatar(null), true);
  assert.equal(a.isAllowedAvatar(""), true);
  assert.equal(a.isAllowedAvatar("data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=="), true);
  assert.equal(a.isAllowedAvatar("data:image/webp;base64,UklGRg=="), true);
  assert.equal(a.isAllowedAvatar("https://framerusercontent.com/images/x.png?width=1184"), true);
});

test("other schemes, SVG, scripts and oversized pictures are refused", () => {
  for (const bad of [
    "http://example.com/a.png",
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    "data:text/html;base64,PGgxPmhpPC9oMT4=",
    "data:image/png;base64,abc def",
    "data:image/png,<svg>",
    "not a url",
    `data:image/jpeg;base64,${"A".repeat(a.AVATAR_MAX_CHARS)}`,
  ]) {
    assert.equal(a.isAllowedAvatar(bad), false, bad.slice(0, 40));
  }
});
