const lunar = require('../../vendor/lunar-javascript');

const { parseCivilDateTime } = require('./civil-time');

const JIE12 = ['立春', '惊蛰', '清明', '立夏', '芒种', '小暑', '立秋', '白露', '寒露', '立冬', '大雪', '小寒'];
const DAY_MS = 86_400_000;
const INTERNAL_NAMES = {
  DONG_ZHI: '冬至', XIAO_HAN: '小寒', DA_HAN: '大寒', LI_CHUN: '立春',
  YU_SHUI: '雨水', JING_ZHE: '惊蛰', CHUN_FEN: '春分', QING_MING: '清明',
  GU_YU: '谷雨', LI_XIA: '立夏', XIAO_MAN: '小满', MANG_ZHONG: '芒种',
  XIA_ZHI: '夏至', XIAO_SHU: '小暑', DA_SHU: '大暑', LI_QIU: '立秋',
  CHU_SHU: '处暑', BAI_LU: '白露', QIU_FEN: '秋分', HAN_LU: '寒露',
  SHUANG_JIANG: '霜降', LI_DONG: '立冬', XIAO_XUE: '小雪', DA_XUE: '大雪',
};

// 一次年中查询已含相邻冬至和次年初节气。先按历表原始年份筛选，避免
// 本机 Date 在夏令时跳时区间把不存在的当地墙钟自动推后一小时。
function termsOfYear(year) {
  if (!Number.isInteger(year)) throw new Error(`年份须为整数：${year}`);
  const table = lunar.Solar.fromYmd(year, 7, 1).getLunar().getJieQiTable();
  return Object.entries(table).filter(([, solar]) => solar.getYear() === year)
    .map(([key, solar]) => {
      const 名 = INTERNAL_NAMES[key] || key;
      return { 名, 是节: JIE12.includes(名), solar };
    }).sort((a, b) => a.solar.toYmdHms().localeCompare(b.solar.toYmdHms()));
}

// A birth chart repeatedly asks for adjacent years. Cache only the public term
// calendar, never a person's input. CivilDateTime is immutable; return fresh rows.
const MAX_CIVIL_YEARS = 8;
const civilYears = new Map();
function civilJieList(year) {
  let rows = civilYears.get(year);
  if (!rows) {
    rows = termsOfYear(year).filter(item => item.是节).map(({ 名, solar }) => {
      const [date, time] = solar.toYmdHms().split(' ');
      return { 名, 时刻: parseCivilDateTime({ date, time }) };
    });
    if (civilYears.size >= MAX_CIVIL_YEARS) civilYears.delete(civilYears.keys().next().value);
    civilYears.set(year, rows);
  }
  return rows.map(row => ({ ...row }));
}

// 兼容旧历表查询接口，仍以本地 Date 承载表上读数；排盘内部不使用该接口。
function jieqiTable(year) {
  return termsOfYear(year).map(({ 名, 是节, solar }) => ({
    名, 是节, 时刻: new Date(solar.getYear(), solar.getMonth() - 1, solar.getDay(),
      solar.getHour(), solar.getMinute(), solar.getSecond()),
  }));
}

function jieList(year) {
  return jieqiTable(year).filter(item => item.是节);
}

function surroundingJie(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error(`date 须为合法 Date：${date}`);
  }
  const year = date.getFullYear();
  return [...jieList(year - 1), ...jieList(year), ...jieList(year + 1)];
}

function prevJie(date) {
  const hit = surroundingJie(date).filter(item => item.时刻 <= date).at(-1);
  if (!hit) throw new Error(`找不到 ${date.toISOString()} 之前的节`);
  return { ...hit, 相差天数: +((date - hit.时刻) / DAY_MS).toFixed(4) };
}

function nextJie(date) {
  const hit = surroundingJie(date).find(item => item.时刻 > date);
  if (!hit) throw new Error(`找不到 ${date.toISOString()} 之后的节`);
  return { ...hit, 相差天数: +((hit.时刻 - date) / DAY_MS).toFixed(4) };
}

module.exports = { termsOfYear, civilJieList, jieqiTable, jieList, prevJie, nextJie, JIE12 };
