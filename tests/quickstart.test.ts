import { test } from "node:test";
import assert from "node:assert/strict";
import { INSTALL_COMMAND, KIARA_PACKAGE, QUICKSTART_SNIPPET } from "../src/quickstart.ts";

test("quickstart install command targets the published package", () => {
  assert.equal(INSTALL_COMMAND, `npm install ${KIARA_PACKAGE}`);
  assert.match(INSTALL_COMMAND, /^npm install @kapoorlabs\/kiara-ts$/);
});

test("quickstart snippet exercises the documented end-to-end flow", () => {
  for (const fragment of [
    `from "${KIARA_PACKAGE}"`,
    "type Product = { title: string; year: number };",
    "defineSchema<Product>(",
    "new Store(",
    "loadRows(",
    "prepare()",
    "search(",
    "createCondition(",
    "Operator.BETWEEN",
  ]) {
    assert.ok(QUICKSTART_SNIPPET.includes(fragment), `snippet should include ${fragment}`);
  }
});

test("quickstart snippet has balanced braces, brackets, and parentheses", () => {
  const count = (character: string) => [...QUICKSTART_SNIPPET].filter((entry) => entry === character).length;
  assert.equal(count("{"), count("}"));
  assert.equal(count("["), count("]"));
  assert.equal(count("("), count(")"));
});