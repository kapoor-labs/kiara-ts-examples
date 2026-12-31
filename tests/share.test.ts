import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeShareState, encodeShareState, readShareState } from "../src/share.ts";

test("share state round-trips through the URL-safe encoding", () => {
  const state = {
    datasetId: "movie-basic",
    script: 'return {\n  operation: "search",\n  conditions: [{ field: "title", operator: "EQUAL", values: ["Avatar"] }],\n  limit: 5,\n};',
  };
  const encoded = encodeShareState(state);
  assert.ok(!/[+/=]/.test(encoded), "encoding must be URL-safe");
  assert.deepEqual(readShareState(`#${encoded}`), state);
});

test("unicode script content survives the round trip", () => {
  const state = { datasetId: "airports", script: 'return { input: ["Zürich", "café", "🛫"] };' };
  assert.deepEqual(readShareState(`#${encodeShareState(state)}`), state);
});

test("malformed share fragments decode to null instead of throwing", () => {
  assert.equal(readShareState(""), null);
  assert.equal(readShareState("#!!!not-base64!!!"), null);
  assert.equal(decodeShareState(btoa(JSON.stringify({ d: 123, s: "x" }))), null);
  assert.equal(decodeShareState(btoa(JSON.stringify({ d: "movies" }))), null);
});

test("guided example id round-trips when present", () => {
  const state = {
    datasetId: "movie-basic",
    script: 'return { operation: "projection", fields: ["title"], limit: 5 };',
    exampleId: "projection-basics",
  };
  const encoded = encodeShareState(state);
  assert.ok(!/[+/=]/.test(encoded), "encoding must stay URL-safe");
  assert.deepEqual(readShareState(`#${encoded}`), state);
});

test("legacy share payloads without an example id still decode", () => {
  const legacy = { d: "movie-basic", s: "return { operation: \"queryAll\", limit: 5 };" };
  assert.deepEqual(decodeShareState(btoa(JSON.stringify(legacy))), {
    datasetId: "movie-basic",
    script: legacy.s,
  });
  const encoded = encodeShareState({ datasetId: "movie-basic", script: "return 1;" });
  assert.ok(!decodedHasExampleKey(encoded), "absent exampleId must not emit an e property");
});

test("a non-string example id is ignored rather than rejecting the payload", () => {
  const decoded = decodeShareState(btoa(JSON.stringify({ d: "movies", s: "return 1;", e: 42 })));
  assert.ok(decoded);
  assert.equal(decoded?.exampleId, undefined);
});

function decodedHasExampleKey(encoded: string): boolean {
  const json = atob(encoded.replaceAll("-", "+").replaceAll("_", "/"));
  return "e" in JSON.parse(json) as Record<string, unknown>;
}