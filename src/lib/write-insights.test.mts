// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const w = (await import(new URL("./write-insights.ts", import.meta.url).href)) as typeof import("./write-insights");

test("note text and words", () => {
  assert.equal(w.noteText("<div>Hello <b>there</b></div><div>a&amp;b&nbsp;c</div>"), "Hello there a&b c");
  assert.equal(w.noteText(null), "");
  assert.equal(w.words("one  two\nthree"), 3);
  assert.equal(w.words("   "), 0);
});

test("tags", () => {
  assert.deepEqual(w.parseTags("#Home, ideas  home,,#work"), ["home", "ideas", "work"]);
  assert.deepEqual(w.parseTags(""), []);
});

test("recency buckets", () => {
  const today = "2026-12-03";
  assert.equal(w.noteBucket("2026-12-03", today, false), "Today");
  assert.equal(w.noteBucket("2026-11-28", today, false), "This week");
  assert.equal(w.noteBucket("2026-11-10", today, false), "This month");
  assert.equal(w.noteBucket("2026-09-01", today, false), "Older");
  assert.equal(w.noteBucket("2026-09-01", today, true), "Pinned");
});

test("ago", () => {
  const now = Date.parse("2026-12-03T12:00:00Z");
  assert.equal(w.ago("2026-12-03T11:59:30Z", now), "just now");
  assert.equal(w.ago("2026-12-03T11:55:00Z", now), "5 min ago");
  assert.equal(w.ago("2026-12-03T09:00:00Z", now), "3 h ago");
  assert.equal(w.ago("2026-12-02T10:00:00Z", now), "yesterday");
  assert.equal(w.ago("2026-11-29T12:00:00Z", now), "4 days ago");
});

