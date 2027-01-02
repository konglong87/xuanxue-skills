'use strict';
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { compareWindow } = require('../skills/_shared/birth-window');
const { checkReport } = require('../skills/_shared/report-format');
const { fourPillars, parseCivilDateTime } = require('../core/calendar');
const { birthChart } = require('../core/ziwei');
const base = { birthDate: '2024-02-09', longitude: 120, utcOffsetMinutes: 480, gender: 'male', options: { useTrueSolar: false } };
const windowOf = (start, end, nextDay = false) => ({ ...base, birthTimeRange: { start, end, nextDay } });
const run = (args, input, cli = require.resolve('../scripts/agent-install/cli')) => spawnSync(process.execPath, [cli, ...args],
  { input: JSON.stringify(input), encoding: 'utf8', timeout: 15000 });

test('cross-midnight spans stay separate for late Zi but do not fabricate different main charts', () => {
  const { candidates, varies, stable } = compareWindow(windowOf('22:40', '00:30', true));
  expect(candidates.map(c => c.start)).toEqual(['22:40:00', '23:00:00', '次日 00:00:00']);
  expect(candidates[0].fields).toMatchObject({ 日柱: '癸卯', 紫微年: '2023', 农历: '12 月 30 日' });
  expect(candidates[1].fields).toMatchObject({ 日柱: '甲辰', 紫微年: '2024', 农历: '1 月 1 日' });
  expect(candidates[1].alternative.fields).toMatchObject({ 日柱: '癸卯', 时柱: '壬子', 紫微年: '2023' });
  expect(candidates[2].fields).toEqual(candidates[1].fields);
  expect(candidates[2].alternative).toBeUndefined();
  expect(stable).toContain('命宫');
  expect(varies).toContain('身宫');
});

test('Jie uses the UTC+8 instant down to a second, even where the local time is UTC', () => {
  const v = compareWindow({ ...windowOf('08:27:06', '08:27:08'), birthDate: '2024-02-04',
    options: { useTrueSolar: false, yearBoundary: 'lichun' }, longitude: 0, utcOffsetMinutes: 0 });
  expect(v.candidates.map(c => c.fields.年柱)).toEqual(['癸卯', '甲辰']);
  expect(v.candidates[1].start).toBe('08:27:07');
  expect(v.candidates[1].fields.紫微年).toBe('2024');
  expect(v.candidates[1].changed).toContain('月柱');
});

test('true solar cut belongs to the new interval; check both sides with independent exact-time entry points', () => {
  const birth = { ...base, options: { useTrueSolar: true } };
  const { candidates } = compareWindow({ ...birth, birthTimeRange: { start: '22:40', end: '23:59' } });
  expect(candidates).toHaveLength(2);
  const cut = candidates[1].start;
  expect(cut > '23:00:00').toBe(true);
  const previous = new Date(Date.parse(`2000-01-01T${cut}Z`) - 1000).toISOString().slice(11, 19);
  for (const [i, time] of [previous, cut].entries()) {
    const pillars = fourPillars({ datetime: parseCivilDateTime({ date: birth.birthDate, time }), longitude: 120,
      options: { ...birth.options, utcOffsetMinutes: 480 } });
    const ziwei = birthChart({ ...birth, birthTime: time });
    expect(candidates[i].fields).toMatchObject({ 日柱: pillars.日, 时柱: pillars.时, 命宫: ziwei.calculation.命身.命宫 });
  }
});
test('keeps independent calendar warnings and does not include the exclusive end', () => {
  const range = compareWindow({ ...windowOf('22:59', '23:02'), birthDate: '2057-09-27' });
  expect(range.candidates[0].warnings).toEqual([]);
  expect(range.candidates[1].warnings.join('')).toContain('香港天文台');
  expect(range.candidates[1].alternative.warnings).toEqual([]);
  expect(compareWindow(windowOf('22:00', '23:00')).candidates).toHaveLength(1);
  expect(compareWindow(windowOf('00:00', '00:00', true)).candidates).toHaveLength(13);
});
test('fails closed for DST gaps, unknown offsets, ambiguous dates, extra fields and overlong intervals', () => {
  for (const value of [windowOf('10:00','09:00'), windowOf('09:00','10:00',true), windowOf('09:00','09:00'),
    windowOf('09:00','24:00'), { ...windowOf('10:00','12:00'), birthTime: '10:00' },
    { ...windowOf('10:00','12:00'), utcOffsetMinutes: undefined }, { ...windowOf('10:00','12:00'), note: 'private' },
    { ...windowOf('23:50','00:20',true), birthDate: '2100-12-31' },
    { ...windowOf('01:30','03:30'), birthDate: '2024-03-10', timeZone: 'America/New_York', utcOffsetMinutes: -300 },
  ]) expect(() => compareWindow(value)).toThrow();
});
test('packaged and linked CLI deliver a private offline page, no raw request or overwrite', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'window-test-'));
  const out = path.join(temp,'private');
  try {
    const input = windowOf('22:40','00:30',true);
    const args = ['birth-window','--out',out];
    const receipt = JSON.parse(run(args, input).stdout);
    expect(Object.keys(receipt)).toEqual(['status','count','visuals']);
    expect(checkReport(fs.readFileSync(receipt.visuals.page,'utf8'))).toBe(true);
    for (const name of Object.values(receipt.visuals)) {
      const text = fs.readFileSync(name,'utf8');
      expect(text).not.toMatch(/2024-02-09|longitude|male|<script|undefined/);
      expect(text).toContain('次日 00:30:00');
    }
    expect(run(args,input).status).toBe(1);
    for (const skill of ['bazi','ziwei']) {
      const result = run(['--birth-window'],input,require.resolve(`../skills/${skill}/scripts/calculate`));
      expect(JSON.parse(result.stdout)).toEqual(compareWindow(input));
    }
  } finally { fs.rmSync(temp,{ recursive:true, force:true }); }
});

test('midnight policy reverses the comparison without changing the intervals; consistent IANA offset is accepted', () => {
  const { candidates } = compareWindow({ ...windowOf('22:40', '00:30', true), timeZone: 'Asia/Shanghai',
    options: { useTrueSolar: false, dayBoundary: '00:00' } });
  expect(candidates.map(c => [c.start, c.fields.日柱, c.fields.紫微年])).toEqual([
    ['22:40:00', '癸卯', '2023'], ['23:00:00', '癸卯', '2023'], ['次日 00:00:00', '甲辰', '2024'],
  ]);
  expect(candidates[1].alternative).toMatchObject({ dayBoundary: '23:00', fields: { 日柱: '甲辰', 紫微年: '2024' } });
});
