'use strict';
// Optional development check. Neither oracle is a runtime dependency.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { isDeepStrictEqual } = require('node:util');
const path = require('node:path');
const { fourPillars } = require('../core/calendar/pillars');
const { parseCivilDateTime } = require('../core/calendar/civil-time');
const { birthChart } = require('../core/ziwei');
const { expectedChart, projectChart } = require('./oracles/ziwei');
const IZTRO = '2.7.1';
const OPTIONS = Object.freeze({ useTrueSolar: false, dayBoundary: '00:00' });
const pad = n => String(n).padStart(2, '0');
function samples() {
  const rows = [];
  // Fixed mid-month points avoid Jie boundaries; hour and sex rotate across years.
  for (let year = 1901; year <= 2100; year++) {
    for (let month = 1; month <= 12; month++) {
      const slot = (year + month) % 12;
      rows.push({ date: `${year}-${pad(month)}-18`, time: `${pad(2 * slot)}:30`, slot,
        gender: (year + Math.floor(month / 2)) % 2 ? 'male' : 'female' });
    }
  }
  return rows;
}

function checkBazi(binary, rows) {
  const input = rows.map(r => `${r.date} ${r.time}`.split(/[-: ]/).map(Number).join(' ')).join('\n') + '\n';
  const lines = execFileSync(binary, [], { input, encoding: 'utf8', timeout: 60000 }).trim().split(/\r?\n/);
  assert.equal(lines.length, rows.length);
  const differences = [], combinedErrors = [];
  rows.forEach(({ date, time }, index) => {
    const [status, pillars] = lines[index].split('|');
    if (status !== 'ok') combinedErrors.push({ date, time, status });
    const expected = pillars.split(' ');
    assert.equal(expected.length, 4);
    const chart = fourPillars({ datetime: parseCivilDateTime({ date, time }), longitude: 120, options: OPTIONS });
    const actual = [chart.年, chart.月, chart.日, chart.时];
    if (!isDeepStrictEqual(actual, expected)) differences.push({ date, time, actual, expected });
  });
  return { cases: rows.length, differences, combinedErrors };
}

function checkZiwei(root, rows) {
  const pkg = require(path.join(root, 'package.json'));
  assert.equal(pkg.name, 'iztro');
  assert.equal(pkg.version, IZTRO);
  const { astro } = require(root);
  astro.config({ yearDivide: 'normal', dayDivide: 'current' });
  const differences = [];
  for (const { date, time, slot, gender } of rows) {
    const expected = expectedChart(astro, date, slot, gender);
    const { calculation } = birthChart({ birthDate: date, birthTime: time, longitude: 120, utcOffsetMinutes: 480,
      gender, options: { ...OPTIONS, yearBoundary: 'lunar-new-year', leapMonthPolicy: 'same-month' } });
    const actual = projectChart(calculation);
    const fields = Object.keys(expected).filter(key => !isDeepStrictEqual(expected[key], actual[key]));
    if (fields.length) differences.push({ date, time, gender, fields });
  }
  return { cases: rows.length, differences };
}

if (require.main === module) {
  const [, , binary, root] = process.argv;
  assert(binary && root && path.isAbsolute(binary) && path.isAbsolute(root), '需要 BaziGo 探针和 iztro 包的绝对路径');
  const rows = samples();
  console.error(`[oracle] BaziGo: ${rows.length}`);
  const bazi = checkBazi(binary, rows);
  console.error(`[oracle] iztro ${IZTRO}: ${rows.length}`);
  const ziwei = checkZiwei(root, rows);
  console.log(JSON.stringify({ bazi, ziwei }, null, 2));
  if (bazi.differences.length || ziwei.differences.length) process.exitCode = 1;
}
module.exports = { samples, checkZiwei, checkBazi };
