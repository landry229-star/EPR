import assert from "node:assert/strict";
import test from "node:test";
import {
  isUuid,
  localDateEndExclusiveUtc,
  localDateStartUtc,
  parseBeninLocalDateTime,
  parseDateOnly,
  toCsvCell,
} from "./presidency-utils.ts";

test("validates date-only filters and rejects impossible dates", () => {
  assert.equal(parseDateOnly("2026-11-28"), "2026-11-28");
  assert.equal(parseDateOnly("2026-02-30"), null);
  assert.equal(parseDateOnly("28/11/2026"), null);
});

test("converts Benin local dates to a half-open UTC range", () => {
  assert.equal(localDateStartUtc("2026-11-28"), "2026-11-27T23:00:00.000Z");
  assert.equal(localDateEndExclusiveUtc("2026-11-28"), "2026-11-28T23:00:00.000Z");
});

test("parses local datetime inputs and rejects malformed values", () => {
  assert.equal(parseBeninLocalDateTime("2026-11-28T10:30")?.toISOString(), "2026-11-28T09:30:00.000Z");
  assert.equal(parseBeninLocalDateTime("tomorrow"), null);
});

test("validates UUIDs and protects spreadsheet exports from formulas", () => {
  assert.equal(isUuid("d2719e58-f1aa-46ca-8f36-5d1a8883f414"), true);
  assert.equal(isUuid("not-a-uuid"), false);
  assert.equal(toCsvCell("=2+2"), "\"'=2+2\"");
  assert.equal(toCsvCell("A \"B\""), "\"A \"\"B\"\"\"");
});
