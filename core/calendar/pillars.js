const lunar = require('../../vendor/lunar-javascript');
const { TIANGAN, DIZHI } = require('../ganzhi/constants');
const { addDateTimeDays, wallClockKey } = require('./civil-time');
const { monthRisk } = require('./term-risk');
const { civilJieList } = require('./jieqi');
const { birthTimeContext } = require('./time-context');
const { DAY_BOUNDARIES, PILLAR_OPTIONS, validateOptions } = require('./bazi-input');

const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
// 十二「节」各自开启的月支。「气」不参与月柱分界。
const JIE_MONTH_BRANCH = {
  立春: '寅', 惊蛰: '卯', 清明: '辰', 立夏: '巳', 芒种: '午', 小暑: '未',
  立秋: '申', 白露: '酉', 寒露: '戌', 立冬: '亥', 大雪: '子', 小寒: '丑',
};

function shichenIndex(hour) {
  return Math.floor(((hour + 1) % 24) / 2);
}

function ziHourStemIndex(dayStem) {
  return (TIANGAN.indexOf(dayStem) % 5) * 2;
}

function jieBefore(referenceTime) {
  const key = wallClockKey(referenceTime);
  const year = referenceTime.getFullYear();
  // 只向前查节及立春，不需要次年历表（尤其是四位年份的上界）。
  const candidates = [year - 1, year]
    .flatMap(civilJieList)
    .map(item => ({ 名: item.名, key: wallClockKey(item.时刻), 年: item.时刻.getFullYear() }))
    .sort((left, right) => left.key - right.key);
  const hit = candidates.filter(item => item.key <= key).at(-1);
  if (!hit) throw new Error(`找不到 ${referenceTime.toString()} 之前的节`);
  return { hit, candidates };
}

// 年柱以立春的精确时刻为界，月柱以「节」的精确时刻为界。
// 不能用历法库的 getYearInGanZhiByLiChun / getMonthInGanZhi —— 它们在节气所在日的
// 零点就切换，节气当天、精确时刻之前出生的人会拿到下一个月柱（立春当天还会错年柱）。
function yearMonthPillars(referenceTime) {
  const { hit, candidates } = jieBefore(referenceTime);
  const lichun = candidates.filter(item => item.名 === '立春' && item.key <= hit.key).at(-1);
  if (!lichun) throw new Error(`找不到 ${referenceTime.toString()} 之前的立春`);

  return { year: lichun.年, term: hit.名, ...pillarsForTerm(lichun.年, hit.名) };
}

function pillarsForTerm(year, term) {
  const yearIndex = ((year - 4) % 60 + 60) % 60;
  const yearStemIndex = yearIndex % TIANGAN.length;
  const 年 = TIANGAN[yearStemIndex] + DIZHI[yearIndex % DIZHI.length];

  const monthBranchIndex = DIZHI.indexOf(JIE_MONTH_BRANCH[term]);
  // 五虎遁：甲己之年丙作首，自寅月起顺推。
  const offsetFromYin = (monthBranchIndex - DIZHI.indexOf('寅') + DIZHI.length) % DIZHI.length;
  const monthStemIndex = (yearStemIndex * 2 + 2 + offsetFromYin) % TIANGAN.length;
  return { 年, 月: TIANGAN[monthStemIndex] + DIZHI[monthBranchIndex] };
}

// getDayInGanZhi 按公历日期取值，不含晚子时进位；只在这里按所选日界进位一次。
function dayPillar(referenceTime, dayBoundary = '00:00') {
  const date = dayBoundary === '23:00' && referenceTime.getHours() >= 23
    ? addDateTimeDays(referenceTime, 1) : referenceTime;
  return lunar.Solar.fromYmdHms(
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
  ).getLunar().getDayInGanZhi();
}

function calculateSchool({ referenceTime, dayBoundary, yearMonth }) {
  const hour = referenceTime.getHours();
  const { 年, 月 } = yearMonth;
  const 日 = dayPillar(referenceTime, dayBoundary);
  const branchIndex = shichenIndex(hour);
  const 时 = TIANGAN[(ziHourStemIndex(日[0]) + branchIndex) % TIANGAN.length] + SHICHEN[branchIndex];
  return { 年, 月, 日, 时 };
}

function fourPillars({ datetime, longitude, options = {} } = {}) {
  validateOptions(options, PILLAR_OPTIONS);
  const time = birthTimeContext(datetime, { ...options, longitude }, options.useTrueSolar !== false);
  return pillarsForTime(time, options.dayBoundary);
}

function pillarsForTime({ termClock, referenceTime, solar }, dayBoundary = DAY_BOUNDARIES[0]) {
  if (!DAY_BOUNDARIES.includes(dayBoundary)) {
    throw new Error(`dayBoundary 只能是 '23:00' 或 '00:00'，收到：${dayBoundary}`);
  }
  const yearMonth = yearMonthPillars(termClock);
  const selected = calculateSchool({ referenceTime, dayBoundary, yearMonth });
  const otherBoundary = dayBoundary === '23:00' ? '00:00' : '23:00';
  // Both conventions reference the same civil day until the late Zi hour.
  const other = referenceTime.getHours() < 23 ? selected
    : calculateSchool({ referenceTime, dayBoundary: otherBoundary, yearMonth });

  return {
    ...selected,
    真太阳时信息: solar,
    ...monthRisk(termClock.toString().slice(0, 10)),
    采用规则: {
      dayBoundary,
      useTrueSolar: solar !== null,
      节气参考时间: termClock.toString(),
      节气时区: 'UTC+08:00',
      说明: dayBoundary === '23:00'
        ? '子时换日：23:00 起算为次日，依十二时辰制以子时为日首（多数派）'
        : '子夜换日：00:00 起算为次日，依现代计时以午夜为日首',
    },
    另一派: {
      dayBoundary: otherBoundary,
      ...other,
      是否不同: other.日 !== selected.日,
    },
  };
}

module.exports = { fourPillars, pillarsForTime, yearMonthPillars, pillarsForTerm, dayPillar };
