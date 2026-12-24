import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { errorHint, shortcutLabel } from "../src/hints.ts";

describe("errorHint", () => {
  it("maps unknown operators to enum-name advice", () => {
    const hint = errorHint(new Error('Unknown operator "EQ".'));
    assert.match(hint ?? "", /Operator\.EQUAL/);
  });

  it("maps non-string arrays to a field-name example", () => {
    const hint = errorHint(new Error("fields must be an array of strings."));
    assert.match(hint ?? "", /fields: \["year", "title"\]/);
  });

  it("maps dictionary input errors to an input example", () => {
    const hint = errorHint(new Error("Dictionary operations require a string input."));
    assert.match(hint ?? "", /input: "interst"/);
  });

  it("lists valid operations for unsupported operations", () => {
    const hint = errorHint(new Error("Unsupported operation: fuzzy"));
    assert.match(hint ?? "", /queryAll/);
    assert.match(hint ?? "", /oneEditAway/);
  });

  it("suggests a request object for invalid script returns", () => {
    const hint = errorHint(new Error("Script must return an object or an array of conditions."));
    assert.match(hint ?? "", /\{ conditions: \[\.\.\.\] \}/);
  });

  it("points dictionary field errors at keywordFields", () => {
    const hint = errorHint(new Error('Dictionary field "year" must be an indexed text or enum field.'));
    assert.match(hint ?? "", /keywordFields: \["title"\]/);
  });

  it("maps unknown fields to editor suggestions", () => {
    const hint = errorHint(new Error("Unknown field: yeer"));
    assert.match(hint ?? "", /suggestions/);
  });

  it("accepts plain strings as well as Error objects", () => {
    assert.match(errorHint("Unsupported operation: nope") ?? "", /Valid operations/);
  });

  it("returns null for unrecognized errors", () => {
    assert.equal(errorHint(new Error("Something else broke.")), null);
    assert.equal(errorHint(undefined), null);
  });
});

describe("shortcutLabel", () => {
  it("uses the command key on Apple platforms", () => {
    assert.equal(shortcutLabel(true), "⌘ Enter");
  });

  it("uses Ctrl elsewhere", () => {
    assert.equal(shortcutLabel(false), "Ctrl+Enter");
  });
});