// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const c = (await import(new URL("./crm-insights.ts", import.meta.url).href)) as typeof import("./crm-insights");

type L = import("./crm-insights").LeadLite;
let n = 0;
const lead = (status: L["status"], date: string, changed = date, extra: Partial<L> = {}): L => ({ id: `l${n++}`, status, date, status_changed_at: changed, follow_up_count: 0, last_followed_up: null, ...extra });

const TODAY = "2026-12-03"; // a Thursday

test("stages and days", () => {
  assert.equal(c.nextStage("New"), "Contacted");
  assert.equal(c.nextStage("Mockup sent"), "Won");
  assert.equal(c.nextStage("Won"), null);
  assert.equal(c.nextStage("Lost"), null);
  assert.equal(c.weekStart(TODAY), "2026-11-30");
  assert.equal(c.daysInStage(lead("Contacted", "2026-11-20", "2026-11-26"), TODAY), 7);
  assert.equal(c.isStale(lead("Contacted", "2026-11-20", "2026-11-26"), TODAY), true);
  assert.equal(c.isStale(lead("Won", "2026-11-01", "2026-11-02"), TODAY), false);
  assert.equal(c.isStale(lead("New", "2026-12-01"), TODAY), false);
});

test("done today counts each lead once", () => {
  const leads = [
    lead("Contacted", "2026-12-01", TODAY),
    lead("Mockup sent", "2026-11-01", TODAY, { last_followed_up: TODAY }),
    lead("Contacted", "2026-11-01", "2026-11-20", { last_followed_up: TODAY }),
    lead("New", TODAY),
    lead("Replied", "2026-11-01", "2026-12-02"),
  ];
  assert.equal(c.doneToday(leads, TODAY), 3);
  assert.equal(c.movedSince(leads, "2026-11-30"), 3);
});

test("funnel and reply rate", () => {
  const leads = [lead("New", TODAY), lead("Contacted", TODAY), lead("Contacted", TODAY), lead("Replied", TODAY), lead("Mockup sent", TODAY), lead("Won", TODAY), lead("Lost", TODAY)];
  const f = c.funnel(leads);
  assert.deepEqual(f.map((s) => s.count), [7, 6, 3, 2, 1]);
  assert.equal(f[0].rate, null);
  assert.equal(f[2].rate, 0.5);
  assert.equal(c.replyRate(leads), 3 / 6);
  assert.equal(c.replyRate([lead("New", TODAY)]), null);
});

test("weekly and monthly series", () => {
  const leads = [lead("New", TODAY), lead("New", "2026-11-30"), lead("New", "2026-11-29"), lead("New", "2026-10-01")];
  assert.deepEqual(c.weekly(leads, TODAY, 3, (l) => l.date), [0, 1, 2]);
  const won = [lead("Won", "2026-10-01", "2026-10-05"), lead("Won", "2026-11-01", "2026-12-01"), lead("Won", "2026-11-01", "2026-12-02")];
  assert.deepEqual(c.monthlyWins(won, TODAY, 3), [1, 0, 2]);
});

test("next to contact and website helpers", () => {
  const leads = [lead("New", "2026-12-02"), lead("New", "2026-11-28"), lead("Contacted", "2026-11-01")];
  assert.deepEqual(c.toContact(leads).map((l) => l.date), ["2026-11-28", "2026-12-02"]);
  assert.equal(c.host("https://www.Shop.ma/about"), "shop.ma");
  assert.equal(c.siteHref("shop.ma"), "https://shop.ma");
  assert.equal(c.siteHref("http://shop.ma/x"), "http://shop.ma/x");
  assert.equal(c.siteHref("javascript:alert(1)"), null);
  assert.equal(c.siteHref("not a site"), null);
  assert.equal(c.siteHref(null), null);
});
