import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeThemePreference, resolveTheme, THEME_STORAGE_KEY } from "../src/theme.ts";

test("normalizeThemePreference keeps explicit choices and defaults to system", () => {
  assert.equal(normalizeThemePreference("light"), "light");
  assert.equal(normalizeThemePreference("dark"), "dark");
  assert.equal(normalizeThemePreference("system"), "system");
  assert.equal(normalizeThemePreference("blue"), "system");
  assert.equal(normalizeThemePreference(undefined), "system");
  assert.equal(normalizeThemePreference(null), "system");
});

test("resolveTheme follows the system only in system mode", () => {
  assert.equal(resolveTheme("system", true), "light");
  assert.equal(resolveTheme("system", false), "dark");
  assert.equal(resolveTheme("light", false), "light");
  assert.equal(resolveTheme("dark", true), "dark");
});

test("storage key is stable", () => {
  assert.equal(THEME_STORAGE_KEY, "kiara-theme-preference");
});