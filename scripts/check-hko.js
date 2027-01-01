'use strict';
// Optional independent check. Inputs are local HKO English text tables, not shipped data.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { solarToLunar, lunarToSolar } = require('../core/calendar/lunar');
const { scanCalendar } = require('./compare-calendar');
const vendor = require('../vendor/lunar-javascript');

// The three near-midnight new moon years listed by HKO. None contains a leap month.
const TABLES = Object.freeze({
  2057: 'a8a6582d79f2214f68c5e1f7429cf267a50541f5546e494b1a88639fe28ce23d',
  2089: '032b86ae289624f927dd6fa64c99148ce7adffb9cea6481ca83617db132fdf69',
  2097: 'd174c54cffa8c1268adc408e21038e597f89e425572249dbc7f6dba315fb6919',
});

function checkYear(year, bytes) {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), TABLES[year], `${year}: 未识别的年表，请先复核来源与格式`);
  const rows = bytes.toString('utf8').trimEnd().split(/\r?\n/).slice(2);
  const scan = scanCalendar(vendor, year, year);
  assert.equal(rows.length, scan.solar.size);
  const expectedTerms = [], differences = [], reverse = [], missed = [], extra = [];
  // In these pinned tables January 1 falls in the 11th month, followed by month 12.
  let lunarYear = year - 1, month = 11, previous;
  rows.forEach((line, i) => {
    const [key, label, , term] = line.trim().split(/\s{2,}/);
    const date = new Date(Date.UTC(year, 0, i + 1));
    const iso = date.toISOString().slice(0, 10);
    const parts = { year, month: date.getUTCMonth() + 1, day: date.getUTCDate() };
    assert.equal(key, `${year}/${parts.month}/${parts.day}`);
    if (term) expectedTerms.push(iso);
    const start = /^(\d+)(?:st|nd|rd|th) Lunar Month$/.exec(label);
    if (start) {
      assert([29, 30].includes(previous));
      assert.equal(Number(start[1]), month % 12 + 1);
      month = Number(start[1]);
      if (month === 1) lunarYear++;
    }
    const day = start ? 1 : Number(label);
    if (i && !start) assert.equal(day, previous + 1);
    previous = day;
    const actual = solarToLunar(parts);
    const differs = actual.year !== lunarYear || actual.month !== month || actual.day !== day || actual.isLeap;
    if (differs) differences.push(iso);
    if (differs && !actual.lunarRisk) missed.push(iso);
    if (!differs && actual.lunarRisk) extra.push(iso);
    // Use the independent lunar input, not a round trip of the vendor's output.
    if (lunarYear === year && !scan.lunar.has(`${lunarYear}/${month}/${day}`)) {
      assert.throws(() => lunarToSolar({ year: lunarYear, month, day }));
      reverse.push(iso);
    } else {
      const back = lunarToSolar({ year: lunarYear, month, day });
      if (back.year !== year || back.month !== parts.month || back.day !== parts.day) reverse.push(iso);
    }
  });
  const terms = [...scan.terms.values()].map(text => text.slice(0, 10)).sort();
  assert.equal(expectedTerms.length, terms.length);
  const termDifferences = expectedTerms.filter((date, i) => terms[i] !== date);
  return { year, days: rows.length, differences, reverse, missed, extra, terms: terms.length, termDifferences };
}

if (require.main === module) {
  const dir = process.argv[2];
  assert(dir, '用法：node scripts/check-hko.js <年表目录>');
  const results = Object.keys(TABLES).map(year => {
    console.error(`[HKO] ${year}: 逐日核验双向转换、分歧提示与节气日期`);
    return checkYear(Number(year), fs.readFileSync(path.join(dir, `T${year}e.txt`)));
  });
  console.log(JSON.stringify(results, null, 2));
  if (results.some(r => r.missed.length || r.extra.length || r.termDifferences.length ||
    r.reverse.join() !== r.differences.join())) process.exitCode = 1;
}
