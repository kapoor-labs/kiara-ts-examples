import { test } from "node:test";
import assert from "node:assert/strict";
import { toCsv, toCsvRows } from "../src/download.ts";

test("csv export unions columns in first-seen order and quotes safely", () => {
  const csv = toCsv([
    { title: "Avatar, Reissued", year: 2010, tags: ["Adventure", "Sci-Fi"] },
    { year: 1999, title: 'The "Matrix"' },
  ]);
  assert.equal(
    csv,
    [
      "title,year,tags",
      '"Avatar, Reissued",2010,Adventure|Sci-Fi',
      '"The ""Matrix""",1999,',
    ].join("\n") + "\n",
  );
});

test("csv export handles primitives, nulls, objects, and empty input", () => {
  assert.equal(toCsv([]), "");
  assert.equal(toCsv(toCsvRows(["inception", "jaws"])), "value\ninception\njaws\n");
  assert.equal(toCsv(toCsvRows([null, 42])), "value\n\n42\n");
  assert.equal(
    toCsv([{ meta: { nested: true }, when: new Date("2024-01-02T00:00:00.000Z") }]),
    'meta,when\n{"nested":true},2024-01-02T00:00:00.000Z\n',
  );
});