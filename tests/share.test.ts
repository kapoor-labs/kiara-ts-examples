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