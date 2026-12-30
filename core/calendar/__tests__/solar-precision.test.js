const { equationOfTime, trueSolarTime, parseCivilDateTime, fourPillars } = require('../index');

// 地心视太阳，UTC 数值视作 UT1。参考值为秒，生成方法见 docs/SOLAR-PRECISION.md。
function solar(wall, zone = {}, longitude = 120) {
  const [date, time] = wall.split('T');
  return trueSolarTime({ datetime: parseCivilDateTime({ date, time }), longitude, ...zone });
}

describe('独立星历对照', () => {
  test.each([
    ['1900-03-01T00:00', -760.522955],
    ['1955-02-25T03:15', -798.598065],
    ['2000-02-29T00:00', -753.428590],
    ['2024-02-29T00:00', -749.364758],
    ['2024-02-29T23:59:59', -737.867448],
    ['2024-03-20T03:06', -445.139528], // 赤经归零附近
    ['2024-06-20T20:51', -107.116847],
    ['2024-11-03T05:30', 987.155635],
    ['2024-11-03T06:30', 987.139103],
    ['2024-12-31T23:59:59', -206.520594],
    ['2025-01-01T00:00', -206.520923],
  ])('JPL DE421：%s UT，均时差误差小于 0.1 秒', (ut, seconds) => {
    const result = solar(ut, { utcOffsetMinutes: 0 }, 0);
    expect(Math.abs(result.均时差 * 60 - seconds)).toBeLessThan(0.1);
  });

  test.each([
    ['1879-03-14T11:30', { utcOffsetMinutes: null, standardMeridian: 10 }, -565.493856, 0.1],
    ['2100-03-01T00:00', { utcOffsetMinutes: 0 }, -736.739264, 0.2],
    ['2300-12-31T23:59:59', { utcOffsetMinutes: 0 }, -140.440821, 1.5],
  ])('Swiss Ephemeris：%s，含地方平时及远期 ΔT 外推', (wall, zone, seconds, tolerance) => {
    expect(Math.abs(solar(wall, zone).均时差 * 60 - seconds)).toBeLessThan(tolerance);
  });

  test('2300 年控制实验：同一 ΔT 下，Moshier 视赤经 + ERFA 恒星时', () => {
    // 固定 ΔT = 697.215079 秒，不用 Swiss 默认的 298.736311 秒。只检验角位置和时角算法。
    const result = solar('2300-12-31T23:59:59', { utcOffsetMinutes: 0 }, 0);
    expect(Math.abs(result.均时差 * 60 + 141.829208)).toBeLessThan(0.1);
  });
});

describe('出生地墙钟到 UTC 瞬间', () => {
  test('闰日同一瞬间跨日期、非整小时偏移及旧式 Date 输入一致', () => {
    const expected = solar('2024-02-29T12:00', { utcOffsetMinutes: 0 }).均时差;
    expect(Math.abs(expected * 60 + 743.678242)).toBeLessThan(0.1);
    expect(solar('2024-02-29T17:45', { utcOffsetMinutes: 345 }).均时差).toBe(expected);
    expect(solar('2024-03-01T02:00', { standardMeridian: 210 }).均时差).toBe(expected);
    expect(solar('2024-02-29T20:00').均时差).toBe(expected);
    const legacy = new Date(2024, 1, 29, 20);
    expect(equationOfTime(legacy)).toBeCloseTo(expected, 4);
    expect(trueSolarTime({ datetime: legacy, longitude: 120 }).均时差).toBe(expected);
  });

  test('独立均时差接口可指定墙钟偏移并校验入参', () => {
    const wall = parseCivilDateTime({ date: '2017-08-21', time: '15:03' });
    expect(Math.abs(equationOfTime(wall, 0) * 60 + 183.036382)).toBeLessThan(0.1);
    expect(() => equationOfTime(wall, 841)).toThrow(/utcOffsetMinutes/);
    expect(() => equationOfTime(new Date(NaN))).toThrow(/date/);
  });

  test('夏令时回拨的两个 01:30 对应不同瞬间，不从墙钟猜偏移', () => {
    const datetime = parseCivilDateTime({ date: '2024-11-03', time: '01:30' });
    const at = utcOffsetMinutes => fourPillars({
      datetime, longitude: -74, options: { utcOffsetMinutes, timeZone: 'America/New_York' },
    }).真太阳时信息.均时差;
    const early = at(-240);
    const late = at(-300);
    expect(early).toBe(solar('2024-11-03T05:30', { utcOffsetMinutes: 0 }).均时差);
    expect(late).toBe(solar('2024-11-03T06:30', { utcOffsetMinutes: 0 }).均时差);
    expect(early).toBeGreaterThan(late);
  });

  test('经线等价不代表偏移相等：UTC+14 与 UTC−10 相差一天', () => {
    const wall = '2024-12-31T05:03';
    const east = solar(wall, { utcOffsetMinutes: 840, standardMeridian: -150 }, -150);
    const west = solar(wall, { utcOffsetMinutes: -600, standardMeridian: 210 }, -150);
    expect(east.经度时差).toBe(0);
    expect(west.经度时差).toBe(0);
    expect(Math.abs(east.均时差 * 60 + 167.232436)).toBeLessThan(0.1);
    expect(Math.abs(west.均时差 * 60 + 195.905551)).toBeLessThan(0.1);
  });
});

describe('以校正后时间判断临界，不强行换日', () => {
  test.each([
    ['2017-08-21', -183.036382, '22:59:56', '庚辰'],
    ['2024-12-31', -195.905551, '22:59:44', '己巳'],
  ])('%s 23:03 东经 120°、UTC+8 仍属亥时', (date, seconds, clock, day) => {
    const datetime = parseCivilDateTime({ date, time: '23:03' });
    const chart = fourPillars({ datetime, longitude: 120, options: { utcOffsetMinutes: 480 } });
    const info = chart.真太阳时信息;
    expect(Math.abs(info.均时差 * 60 - seconds)).toBeLessThan(0.1);
    expect(info.真太阳时.toString()).toBe(`${date}T${clock}`);
    expect(chart.日).toBe(day);
    expect(chart.时[1]).toBe('亥');
    expect(chart.另一派.是否不同).toBe(false);
    expect(info.临界提示).toEqual([expect.stringMatching(/23:00.*时辰.*换日/)]);
  });

  test.each([
    ['00:02', /00:00.*换日/], // 前一日 23:59
    ['00:03', /00:00.*换日/],
    ['01:02', /01:00.*时辰/],
    ['01:03', /01:00.*时辰/],
    ['23:04', /23:00.*换日/],
  ])('午夜及奇数整点两侧：%s', (time, message) => {
    expect(solar(`2024-12-31T${time}`).临界提示).toEqual([expect.stringMatching(message)]);
  });

  test('距时辰分界恰好 60 秒仍提示；多出 1 毫秒不提示', () => {
    const datetime = new Date(2024, 11, 31, 1, 0);
    // 固定同一瞬间，反求经度以精确控制校正后钟面相对 01:00 的偏移。
    const at = ms => trueSolarTime({
      datetime, longitude: 120 + (ms / 60_000 - equationOfTime(datetime)) / 4,
    }).临界提示;
    for (const direction of [-1, 1]) {
      expect(at(direction * 60_000)).toEqual([expect.stringMatching(/01:00.*60 秒/)]);
      expect(at(direction * 60_001)).toEqual([]);
    }
    expect(at(0)).toEqual([expect.stringMatching(/01:00.*不足 1 秒/)]);
  });

  test.each(['01:01', '01:04', '12:03', '23:00'])('校正后距边界超过 60 秒：%s', time => {
    expect(solar(`2024-12-31T${time}`).临界提示).toEqual([]);
  });
});
