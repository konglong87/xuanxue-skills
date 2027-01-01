'use strict';

const { flowCalendar, flowAt, fourPillars, parseCivilDateTime, JIE12 } = require('..');

function atStamp(stamp, dayBoundary) {
  const [date, time] = stamp.split(' ');
  return flowAt({ date, time, dayBoundary });
}

describe('固定 UTC+8 节月历表', () => {
  test('立春起、小寒止，跨公历年连续衔接次年立春', () => {
    const { year, months } = flowCalendar(2024);
    expect(year).toBe(2024);
    expect(months.map(m => m.term)).toEqual(JIE12);
    expect(months.map(m => m.gz)).toEqual([
      '丙寅', '丁卯', '戊辰', '己巳', '庚午', '辛未',
      '壬申', '癸酉', '甲戌', '乙亥', '丙子', '丁丑',
    ]);
    expect(months[0]).toMatchObject({ start: '2024-02-04 16:27:07', firstDay: '戊戌' });
    expect(months.at(-1).start).toMatch(/^2025-01-/);
    const next = flowCalendar(2025).months[0];
    months.forEach(({ start, end }, index) => {
      expect(start).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
      expect(start < end).toBe(true);
      expect(end).toBe((months[index + 1] || next).start);
    });
  });

  test.each([1800, 1900, 2000, 2024, 2100, 2300, 2380])('%i 年：各节月与四柱和零点日柱一致', year => {
    for (const { term, start, gz, firstDay } of flowCalendar(year).months) {
      const [date, time] = start.split(' ');
      const datetime = parseCivilDateTime({ date, time });
      const pillars = fourPillars({ datetime, options: { useTrueSolar: false, dayBoundary: '00:00' } });
      expect([gz, firstDay]).toEqual([pillars.月, pillars.日]);
      expect(atStamp(start)).toMatchObject({ year, term, monthGz: gz });
      expect(flowAt({ date, time: '00:00' }).dayGz).toBe(firstDay);
    }
  });

  test('晚子时交节：基准日不进位，23 点换日不提前换月', () => {
    const snow = flowCalendar(2024).months.find(m => m.term === '大雪');
    expect(snow.start).toMatch(/^2024-12-06 23:/);
    expect(snow.firstDay).toBe('甲辰');
    expect(flowAt({ date: '2024-12-06', time: '23:00' })).toMatchObject({ term: '立冬', dayGz: '乙巳' });
    expect(atStamp(snow.start)).toMatchObject({ term: '大雪', dayGz: '乙巳' });
    expect(atStamp(snow.start, '00:00')).toMatchObject({ term: '大雪', dayGz: snow.firstDay });
  });

  test.each([1583, 9998])('节年边界 %i 可查询至次年小寒', year => {
    const { months } = flowCalendar(year);
    expect(months).toHaveLength(12);
    expect(atStamp(months[0].start)).toMatchObject({ year, term: '立春' });
    expect(atStamp(months.at(-1).start)).toMatchObject({ year, term: '小寒' });
  });

  test.each([2024.5, '2024', NaN, 1582, 9999])('拒绝无效或不能完整表示的节年 %s', year => {
    expect(() => flowCalendar(year)).toThrow(/year/);
  });
});

describe('流日查询', () => {
  test('立春前一秒属上年小寒，交节当秒换年月不换日', () => {
    expect(atStamp('2024-02-04 16:27:06')).toEqual({
      year: 2023, yearGz: '癸卯', monthGz: '乙丑', dayGz: '戊戌', term: '小寒', dayBoundary: '23:00',
    });
    expect(atStamp('2024-02-04 16:27:07')).toEqual({
      year: 2024, yearGz: '甲辰', monthGz: '丙寅', dayGz: '戊戌', term: '立春', dayBoundary: '23:00',
    });
  });

  test('闰日夜跨六十甲子，午夜不重复进位', () => {
    expect(atStamp('2024-02-29 22:59:59').dayGz).toBe('癸亥');
    expect(atStamp('2024-02-29 23:00').dayGz).toBe('甲子');
    expect(atStamp('2024-02-29 23:59:59', '00:00').dayGz).toBe('癸亥');
    expect(atStamp('2024-03-01 00:00').dayGz).toBe('甲子');
  });

  test('拒绝非法公历日期、附带时区的时间和未知日界', () => {
    expect(() => atStamp('2100-02-29 12:00')).toThrow(/date/);
    expect(() => atStamp('2024-02-04 08:27:07Z')).toThrow(/time/);
    expect(() => atStamp('2024-02-04 23:30', '22:00')).toThrow(/dayBoundary/);
  });
});
