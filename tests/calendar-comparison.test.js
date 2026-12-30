'use strict';

const vendor = require('../vendor/lunar-javascript');
const {
  scanCalendar, compareCalendars, checkSamples, loadCandidate, probeBoundaries,
} = require('../scripts/compare-calendar');

// 常规 Jest 完全离线；不把两份相同的 vendor 当独立真值。
test('公历按 UTC 枚举，世纪例外和跨农历年首尾均参与回转', () => {
  const first = scanCalendar(vendor, 1900, 1900);
  expect(first.solar.size).toBe(365);
  expect(first.solar.get('1900-01-01')).toBe('1899/12/1');
  expect(first.lunar.size).toBe(384);
  expect(first.lunar.get('1900/12/30')).toMatch(/^1901-/);
  expect(first.roundTripErrors).toEqual([]);
  const leap = scanCalendar(vendor, 2000, 2000);
  expect(leap.solar.size).toBe(366);
  expect(leap.solar.get('2000-02-29')).toBe('2000/1/25');
  expect(scanCalendar(vendor, 2100, 2100).solar.size).toBe(365);
});

test('闰月有独立键；当年冬至不是表首的上年冬至', () => {
  const scan = scanCalendar(vendor, 2033, 2033);
  expect(scan.lunar.get('2033/11/1')).toBe('2033-11-22');
  expect(scan.lunar.get('2033/-11/1')).toBe('2033-12-22');
  expect(scan.solar.get('2033-12-22')).toBe('2033/-11/1');
  expect(scan.terms.size).toBe(24);
  expect(scan.terms.get('2033/冬至')).toMatch(/^2033-12-/);
  expect(scan.roundTripErrors).toEqual([]);
});

test('缺少节气不能按较小交集给出零差异', () => {
  const table = vendor.Solar.fromYmd(2033, 7, 1).getLunar().getJieQiTable();
  delete table.DONG_ZHI;
  const Solar = { fromYmd: () => ({ getLunar: () => ({ getJieQiTable: () => table }) }) };
  expect(() => scanCalendar({ ...vendor, Solar }, 2033, 2033)).toThrow(/2033.*冬至/);
});

test('同源一致不抵消独立历表分歧，样本缺失也不能通过', () => {
  const scan = scanCalendar(vendor, 2057, 2057);
  const report = compareCalendars(scan, scan);
  expect(report.solar.count).toBe(0);
  expect(report.lunar.count).toBe(0);
  expect(report.terms.count).toBe(0);
  const sample = checkSamples(scan).solar;
  expect(sample.differences).toContainEqual({ key: '2057-09-28', expected: '2057/9/1', actual: '2057/8/30' });
  expect(sample.missing).toBeGreaterThan(0);
});

test('反向有效输入取并集，节气按名配对，秒差带方向且能识别跨日', () => {
  const before = {
    solar: new Map([['2033-12-22', '2033/-11/1']]),
    lunar: new Map([['2033/-11/1', '2033-12-22'], ['2033/11/1', '2033-11-22']]),
    terms: new Map([['2033/立春', '2033-02-03 23:59:59'], ['2033/冬至', '2033-12-21 12:00:02']]),
  };
  const after = {
    solar: new Map([['2033-12-22', '2033/11/1']]),
    lunar: new Map([['2033/11/1', '2033-12-22'], ['2033/-10/1', '2033-11-22']]),
    terms: new Map([['2033/冬至', '2033-12-21 12:00:00'], ['2033/立春', '2033-02-04 00:00:00']]),
  };
  const diff = compareCalendars(before, after);
  expect(diff.solar.count).toBe(1);
  expect(diff.lunar).toMatchObject({ compared: 3, count: 3, onlyBaseline: 1, onlyCandidate: 1 });
  expect(diff.terms).toMatchObject({ count: 2, maxAbsSeconds: 2, dateChanges: 1, minuteChanges: 1, jieChanges: 1 });
  expect(diff.terms.differences.map(item => item.seconds)).toEqual([1, -2]);
});

test('非固定包在解压和加载前被拒绝', () => {
  expect(() => loadCandidate(Buffer.from('not the locked release'))).toThrow(/SHA-512/);
});

test('全日范围外的版本差异探针单列，不混入合法输入统计', () => {
  expect(probeBoundaries(vendor)).toEqual({
    invalidLeapDay: { value: '1900-02-29 00:00:00' },
    monthEndCarry: { error: 'wrong day 32' },
  });
});

test('独立分钟读数保留有向偏移，不能截掉秒数或冒充秒级真值', () => {
  const { minuteOffsets } = checkSamples(scanCalendar(vendor, 2024, 2024));
  expect(minuteOffsets.map(item => item.seconds)).toEqual([7, 25, 0, -18, -25]);
});

test('反向漏日会被实际回转检查捕获，而不是用正向结果反建映射', () => {
  const Lunar = {
    fromYmd(year, month, day) {
      if (year === 2000 && month === 1 && day === 25) return vendor.Lunar.fromYmd(2000, 1, 24);
      return vendor.Lunar.fromYmd(year, month, day);
    },
  };
  expect(scanCalendar({ ...vendor, Lunar }, 2000, 2000).roundTripErrors).toEqual([
    { input: '2000-02-29', output: '2000/1/25', actual: '2000-02-28' },
    { input: '2000/1/25', output: '2000-02-28', actual: '2000/1/24' },
  ]);
});
