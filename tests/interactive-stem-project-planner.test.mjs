import test from "node:test";
import assert from "node:assert/strict";
import {
  compute,
  defaults,
  resultMarkup,
  resultText,
  calendarFile,
} from "../public/tools/stem-project-planner.mjs";
test("Hands-on STEM Project Mixer generates a printable default result", () => {
  const result = compute(defaults);
  assert.ok(result.headline);
  assert.ok(resultMarkup(result).includes("<h2>"));
  assert.ok(resultText(result).length > 40);
  assert.deepEqual(result, compute(defaults));
  if (result.events) {
    const ics = calendarFile(result.events);
    assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
    assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, result.events.length);
  }
});

test("Known examples and edge cases", () => {
  const result = compute(defaults);
  assert.equal(
    result.table.rows.reduce((n, row) => n + row[1], 0),
    30,
  );
  assert.equal(
    compute({ ...defaults, minutes: 17 }).table.rows.reduce((n, row) => n + row[1], 0),
    17,
  );
});
