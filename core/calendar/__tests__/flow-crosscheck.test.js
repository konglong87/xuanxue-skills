'use strict';

const { flowCalendar, flowAt } = require('..');
const golden = require('./fixtures/bazigo-golden.json');
const hko = require('./fixtures/hko-2024-terms');

// 仅适用于这批样本的节年标签和月支对照，不读生产代码的干支表、节序或历表。
const YEAR = {
  癸亥: 1983, 甲子: 1984, 庚午: 1990, 己卯: 1999, 庚辰: 2000,
  庚子: 2020, 壬寅: 2022, 癸卯: 2023, 甲辰: 2024,
};
const TERM = {
  寅: '立春', 卯: '惊蛰', 辰: '清明', 巳: '立夏', 午: '芒种', 未: '小暑',
  申: '立秋', 酉: '白露', 戌: '寒露', 亥: '立冬', 子: '大雪', 丑: '小寒',
};
// BaziGo 只给子夜日柱。晚子时按六十甲子手列后继，不用其时柱反推。
const NEXT_DAY = { 戊辰: '己巳', 辛亥: '壬子', 甲辰: '乙巳', 癸巳: '甲午', 癸亥: '甲子', 己巳: '庚午' };
const MONTH_ORDER = Object.keys(TERM);
const MINUTE_MS = 60_000;

const bazigo = golden.map(({ date, time, 年, 月, 日 }) => ({ stamp: `${date} ${time}:00`, 年, 月, 日 }));
const dateOf = row => row.stamp.slice(0, 10);
const firstByDate = new Map();
for (const row of bazigo) {
  const date = dateOf(row);
  if (!firstByDate.has(date) || row.stamp < firstByDate.get(date).stamp) firstByDate.set(date, row);
}
// 同日两侧月柱不同，才有独立的交节日期与零点日柱；不从被测 start 选样。
const changes = bazigo.filter(row => row.月 !== firstByDate.get(dateOf(row)).月);

// Z 只用来对墙钟字段做分钟加减，不把 UTC+8 读数转换到宿主时区。
const wallMs = stamp => Date.parse(stamp.replace(' ', 'T') + 'Z');
const hkoProbes = hko.flatMap(([stamp, before, after], index) => {
  const minute = wallMs(`2024-${stamp}:00`);
  return [-1, 1].map(delta => {
    const local = new Date(minute + delta * MINUTE_MS).toISOString().slice(0, 19).replace('T', ' ');
    const 年 = index === 0 || (index === 1 && delta < 0) ? '癸卯' : '甲辰';
    const 月 = delta < 0 ? before : after;
    const { 日 } = firstByDate.get(local.slice(0, 10));
    return { stamp: local, 年, 月, 日 };
  });
});

// 元旦仍在大雪月。日柱分别从黄金样本 1984/2024 小寒日倒推 6 天、2024 大雪日顺推 25 天。
const newYearProbes = [
  [1983, '癸亥', '甲子', '癸巳', '甲午'],
  [2023, '癸卯', '甲子', '癸亥', '甲子'],
  [2024, '甲辰', '丙子', '己巳', '庚午'],
].flatMap(([year, 年, 月, last, first]) => [
  ...['22:59:59', '23:00:00', '23:59:59'].map(time => ({ stamp: `${year}-12-31 ${time}`, 年, 月, 日: last })),
  { stamp: `${year + 1}-01-01 00:00:00`, 年, 月, 日: first },
]);

const byStamp = rows => new Map(rows.map(row => [row.stamp, row]));
const goldenByStamp = byStamp(bazigo);
const probes = [...byStamp([...bazigo, ...hkoProbes, ...newYearProbes]).values()];

test('固定样本口径：同一墙钟跨来源合并，重叠期望必须相同', () => {
  expect(golden).toHaveLength(59);
  expect(goldenByStamp.size).toBe(59);
  expect(golden.every(row => row.options.dayBoundary === '00:00' && row.options.useTrueSolar === false)).toBe(true);
  expect(hko).toHaveLength(12);
  expect(byStamp(hkoProbes).size).toBe(24);
  const shared = hkoProbes.filter(row => goldenByStamp.has(row.stamp));
  expect(shared).toHaveLength(18);
  for (const row of shared) expect(row).toEqual(goldenByStamp.get(row.stamp));
  expect(byStamp(newYearProbes).size).toBe(12);
  expect(byStamp([...bazigo, ...hkoProbes]).size).toBe(65);
  expect(probes).toHaveLength(77);
  expect(new Set(probes.map(dateOf)).size).toBe(36);
  expect(new Set(probes.map(row => YEAR[row.年])).size).toBe(9);
  expect(probes.filter(row => row.stamp.slice(11) >= '23:00')).toHaveLength(12);
  expect(changes).toHaveLength(26);
  expect(new Set(changes.map(dateOf)).size).toBe(26);
});

// 按外部期望定位节年和月序；不以 flowAt 查询结果选月，也不靠 flowCalendar 生成查询点。
const calendars = new Map();
function checkMonth(year, monthGz) {
  if (!calendars.has(year)) calendars.set(year, flowCalendar(year));
  const calendar = calendars.get(year);
  expect(calendar.year).toBe(year);
  const branch = monthGz[1];
  const month = calendar.months[MONTH_ORDER.indexOf(branch)];
  expect(month).toMatchObject({ term: TERM[branch], gz: monthGz });
  return month;
}

test.each(hko)('香港天文台 2024-%s：相邻月末、月首均舍入到参考分钟', (stamp, before, after) => {
  const year = stamp.startsWith('01-') ? 2023 : 2024;
  const prev = checkMonth(after.endsWith('寅') ? year - 1 : year, before);
  const next = checkMonth(year, after);
  const minute = wallMs(`2024-${stamp}:00`) / MINUTE_MS;
  for (const edge of [prev.end, next.start]) {
    expect(Math.round(wallMs(edge) / MINUTE_MS)).toBe(minute);
  }
});

test.each(changes)('$stamp：交节所在公历日与子夜日柱', ({ stamp, 年, 月, 日 }) => {
  const month = checkMonth(YEAR[年], 月);
  expect(month.start.slice(0, 10)).toBe(stamp.slice(0, 10));
  expect(month.firstDay).toBe(日);
});

test.each(probes)('$stamp：节月区间及两种换日的年月日', ({ stamp, 年, 月, 日 }) => {
  const year = YEAR[年];
  const month = checkMonth(year, 月);
  expect(month.start <= stamp && stamp < month.end).toBe(true);
  const [date, time] = stamp.split(' ');
  for (const dayBoundary of ['00:00', '23:00']) {
    const dayGz = dayBoundary === '23:00' && time >= '23:00' ? NEXT_DAY[日] : 日;
    expect(dayGz).toBeDefined();
    expect(flowAt({ date, time, dayBoundary })).toEqual({
      year, yearGz: 年, term: TERM[月[1]], monthGz: 月, dayGz, dayBoundary,
    });
  }
});
