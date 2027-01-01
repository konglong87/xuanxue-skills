'use strict';
// Offline: no HKO tables are fetched or redistributed by this script.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { solarToLunar, lunarToSolar } = require('../core/calendar/lunar');
const { DIFFERENCES } = require('../core/calendar/term-risk');
const { termsOfYear } = require('../core/calendar/jieqi');
const TABLES = require('./oracles/hko-digests.json');
const SENSITIVE = [2057, 2089, 2097];
const TERMS = ['moderate cold', 'severe cold', 'spring commences', 'spring showers', 'insects waken', 'vernal equinox',
  'bright & clear', 'corn rain', 'summer commences', 'corn forms', 'corn on ear', 'summer solstice', 'moderate heat',
  'great heat', 'autumn commences', 'end of heat', 'white dew', 'autumnal equinox', 'cold dew', 'frost',
  'winter commences', 'light snow', 'heavy snow', 'winter solstice'];
const ROW = /^(\d+)\/(\d+)\/(\d+)\s+(\d+)((?:st|nd|rd|th)\s+Lunar\s+month)?\s+\w+day\s*(.*)$/i;
const iso = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

// A month's first day has a label instead of a number. The repeated month is leap,
// including 2033-12 → 2034-01. Never ask the implementation under test for this bit.
function nextLunar(previous, number, isStart) {
  const { year, month, day, isLeap } = previous;
  if (!isStart) {
    assert(number === day + 1 && number <= 30, `农历日序异常: ${day} → ${number}`);
    return { ...previous, day: number };
  }
  assert([29, 30].includes(day), `农历月长异常: ${day}`);
  const leap = number === month;
  assert(leap ? !isLeap : number === month % 12 + 1, `农历月序异常: ${month} → ${number}`);
  return { year: year + Number(number === 1 && !leap), month: number, day: 1, isLeap: leap };
}

function parseTable(year, bytes, previous) {
  assert.equal(createHash('sha256').update(bytes).digest('hex'), TABLES[year], `${year}: 未识别的年表，请先复核来源与格式`);
  const rows = bytes.toString('latin1').split(/\r?\n/).map(line => line.trim()).filter(line => /^\d{4}\//.test(line));
  const terms = [], days = [];
  let lunar = previous;
  for (const [index, line] of rows.entries()) {
    const date = iso(year, 1, index + 1);
    const match = ROW.exec(line);
    assert(match, `${date} 无法解析`);
    const [, y, m, d, n, start, term] = match;
    assert.deepEqual([+y, +m, +d], date.split('-').map(Number), `${date} 日期不连续`);
    if (term) {
      assert.equal(term.toLowerCase(), TERMS[terms.length], `${date} 节气次序异常`);
      terms.push(date);
    }
    try { lunar = nextLunar(lunar, +n, Boolean(start)); }
    catch (error) { throw new Error(`${date} ${error.message}`); }
    days.push({ date, solar: { year, month: +m, day: +d }, lunar });
  }
  assert.equal(days.at(-1)?.date, `${year}-12-31`);
  assert.equal(terms.length, TERMS.length);
  return { year, days, terms };
}

function checkYear({ year, days, terms }) {
  const differences = [], reverse = [], missed = [], extra = [], invalid = [];
  for (const { date, solar, lunar } of days) {
    const actual = solarToLunar(solar);
    const differs = Object.keys(lunar).some(k => actual[k] !== lunar[k]);
    if (differs) differences.push(date);
    if (differs && !actual.lunarRisk) missed.push(date);
    if (!differs && actual.lunarRisk) extra.push(date);
    try {
      const back = lunarToSolar(lunar);
      if (Object.keys(solar).some(k => back[k] !== solar[k])) reverse.push(date);
    } catch (error) {
      if (!/^only 29 days in lunar year |^wrong lunar year /i.test(error.message)) throw error;
      invalid.push(date);
      reverse.push(date);
    }
  }
  const dates = termsOfYear(year);
  assert.equal(dates.length, terms.length);
  const termDifferences = dates.map(({ 名: term, solar }, i) => ({ term, hko: terms[i], local: solar.toYmd() }))
    .filter(row => row.hko !== row.local);
  return { year, days: days.length, differences, reverse, invalid, missed, extra, terms: terms.length, termDifferences };
}

function run(dir, full) {
  const years = full ? Array.from({ length: 200 }, (_, i) => 1901 + i) : SENSITIVE;
  // 1901-01-01 is lunar 1900-11-11. The original three single-year samples
  // each start in the regular eleventh month; only those may run independently.
  let previous = { year: 1900, month: 11, day: 10, isLeap: false };
  const results = [];
  for (const year of years) {
    const bytes = fs.readFileSync(path.join(dir, `T${year}e.txt`));
    if (!full) previous = { year: year - 1, month: 11, day: { 2057: 25, 2089: 19, 2097: 17 }[year], isLeap: false };
    if (!full || year % 10 === 1) console.error(`[HKO] ${year}: 逐日核验双向转换、分歧提示与节气日期`);
    const table = parseTable(year, bytes, previous);
    previous = table.days.at(-1).lunar;
    results.push(checkYear(table));
  }
  return results;
}

if (require.main === module) {
  const [, , dir, flag] = process.argv;
  assert(dir && (!flag || flag === '--full') && process.argv.length <= 4, '用法：node scripts/check-hko.js <年表目录> [--full]');
  const results = run(dir, Boolean(flag));
  console.log(JSON.stringify(results, null, 2));
  assert.deepEqual(results.flatMap(r => r.termDifferences), flag ? DIFFERENCES : [], '交节分歧已改变，请复核');
  if (results.some(r => r.missed.length || r.extra.length ||
    r.reverse.join() !== r.differences.join())) process.exitCode = 1;
}
module.exports = { nextLunar, parseTable, checkYear };
