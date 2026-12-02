// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Non-literal specifier: Node needs the explicit ".ts" extension, which tsc rejects on a static import.
const w = (await import(new URL("./workspace-tables.ts", import.meta.url).href)) as typeof import("./workspace-tables");

test("the Data & Backup page counts exactly the 24 workspace tables, each once, each labelled", () => {
  assert.equal(w.WORKSPACE_TABLES.length, 24);
  assert.equal(new Set(w.WORKSPACE_TABLES).size, 24);
  for (const t of w.WORKSPACE_TABLES) assert.ok(w.TABLE_LABEL[t], t);
  // Every one is a table in the typed schema (and the profile is not one of them).
  const schema = readFileSync(new URL("../types/database.ts", import.meta.url), "utf8");
  for (const t of w.WORKSPACE_TABLES) assert.match(schema, new RegExp(`\\n\\s+${t}: TableDef<`), t);
  assert.ok(!w.WORKSPACE_TABLES.includes("profiles" as never));
});

test("labels and sums", () => {
  assert.equal(w.tableLabel("crm_leads"), "CRM leads");
  assert.equal(w.tableLabel("some_new_table"), "Some new table");
  assert.equal(w.sumCounts({ tasks: 3, notes: 2 }), 5);
  assert.equal(w.sumCounts({ tasks: 3, notes: 2 }, ["notes", "goals"]), 2);
});
