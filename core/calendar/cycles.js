const lunar = require('../../vendor/lunar-javascript');
const { TIANGAN, DIZHI, JIAZI } = require('../ganzhi/constants');
const { shiShen } = require('../ganzhi/shishen');
const { relation } = require('../ganzhi/relation');
const { isValidDateTime, wallClockKey } = require('./civil-time');
const { civilJieList } = require('./jieqi');
const { termClockAt } = require('./time-context');

const GENDER_CODES = { male: 1, female: 0 };
const SECTS = [
  { sect: 1, 折算法: '按时辰天数折算' },
  { sect: 2, 折算法: '按分钟折算' },
];
const DEFAULT_CYCLE_COUNT = 8;
const MAX_CYCLE_COUNT = 12;
const MIN_TARGET_YEAR = 1800;
const MAX_TARGET_YEAR = 2300;
const SECONDS_PER_DAY = 86_400;
const LICHUN = '立春';
const START_PRECISION = {
  sect1: '时辰级：沿用 lunar-javascript 按时辰天数折算',
  sect2: '分钟级：顺排取出生时刻至下一节、逆排取上一节至出生时刻的有向秒差，四舍五入到最近整分钟',
};

function solarFromDateTime(datetime) {
  return lunar.Solar.fromYmdHms(
    datetime.getFullYear(),
    datetime.getMonth() + 1,
    datetime.getDate(),
    datetime.getHours(),
    datetime.getMinutes(),
    datetime.getSeconds(),
  );
}

function exactSect2Start(solar, eightChar, genderCode) {
  const lunarValue = solar.getLunar();
  const rawYun = eightChar.getYun(genderCode, 2);
  const forward = rawYun.isForward();
  // Vendor uses current→nextJie or prevJie→current, but subtractMinute discards both seconds.
  const boundary = forward
    ? lunarValue.getNextJie().getSolar()
    : lunarValue.getPrevJie().getSolar();
  const exactSeconds = Math.round(
    Math.abs(boundary.getJulianDay() - solar.getJulianDay()) * SECONDS_PER_DAY,
  );
  let remaining = Math.round(exactSeconds / 60);
  const year = Math.floor(remaining / 4320);
  remaining -= year * 4320;
  const month = Math.floor(remaining / 360);
  remaining -= month * 360;
  const day = Math.floor(remaining / 12);
  remaining -= day * 12;
  return { year, month, day, hour: remaining * 2, forward };
}

function sect1Start(eightChar, genderCode) {
  const yun = eightChar.getYun(genderCode, 1);
  return {
    year: yun.getStartYear(), month: yun.getStartMonth(), day: yun.getStartDay(),
    hour: yun.getStartHour(), forward: yun.isForward(),
  };
}

function ganzhiOfYear(year) {
  const index = ((year - 4) % JIAZI.length + JIAZI.length) % JIAZI.length;
  return JIAZI[index];
}

function addStartOffset(solar, { year, month, day, hour }) {
  return solar.nextYear(year).nextMonth(month).next(day).nextHour(hour);
}

function buildCyclePeriods({ birthYear, startYear, monthPillar, forward, count }) {
  const monthIndex = JIAZI.indexOf(monthPillar);
  const 童限 = startYear > birthYear ? {
    起始年份: birthYear,
    结束年份: startYear - 1,
    起始虚岁: 1,
    结束虚岁: startYear - birthYear,
  } : null;
  const 大运 = Array.from({ length: count }, (_, index) => {
    const 起始年份 = startYear + index * 10;
    const 起始虚岁 = 起始年份 - birthYear + 1;
    const cycleIndex = (
      monthIndex + (forward ? index + 1 : -(index + 1)) + JIAZI.length
    ) % JIAZI.length;
    return {
      干支: JIAZI[cycleIndex],
      起始年份,
      结束年份: 起始年份 + 9,
      起始虚岁,
      结束虚岁: 起始虚岁 + 9,
      流年: Array.from({ length: 10 }, (_, flowIndex) => ({
        年份: 起始年份 + flowIndex,
        虚岁: 起始虚岁 + flowIndex,
        干支: ganzhiOfYear(起始年份 + flowIndex),
      })),
    };
  });
  return { 童限, 大运 };
}

function schoolDetails({ civilSolar, eightChar, start, school, count }) {
  // 交节差在同一 UTC+8 表上算；起运公历和虚岁按出生地原始墙钟做日历加法。
  const startSolar = addStartOffset(civilSolar, start);
  const birthYear = civilSolar.getYear();
  const periods = buildCyclePeriods({
    birthYear,
    startYear: startSolar.getYear(),
    monthPillar: eightChar.getMonth(),
    forward: start.forward,
    count,
  });
  return {
    sect: school.sect,
    折算法: school.折算法,
    起运年: start.year,
    起运月: start.month,
    起运日: start.day,
    起运时: start.hour,
    顺排: start.forward,
    起运公历: startSolar.toYmdHms(),
    出生年份: birthYear,
    ...periods,
  };
}

// 单独调用时 datetime 表示 UTC+8 节气钟，默认也作为出生地民用时间。
function luckCycles({ datetime, civilBirth = datetime, gender, count = DEFAULT_CYCLE_COUNT } = {}) {
  if (!isValidDateTime(datetime) || !isValidDateTime(civilBirth)) {
    throw new Error(`datetime 须为合法 Date 或民用时间值对象，收到：${datetime}`);
  }
  if (!Object.hasOwn(GENDER_CODES, gender)) {
    throw new Error(`gender 只能是 male 或 female，收到：${gender}`);
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_CYCLE_COUNT) {
    throw new Error(`count 须为 1~${MAX_CYCLE_COUNT} 的整数，收到：${count}`);
  }

  const solar = solarFromDateTime(datetime);
  const eightChar = solar.getLunar().getEightChar();
  const civilSolar = solarFromDateTime(civilBirth);
  const genderCode = GENDER_CODES[gender];
  return {
    性别: gender,
    起运精度: { ...START_PRECISION },
    起运流派: SECTS.map(school => schoolDetails({
      civilSolar, eightChar, school, count,
      start: school.sect === 2 ? exactSect2Start(solar, eightChar, genderCode) : sect1Start(eightChar, genderCode),
    })),
  };
}

// 干支年以立春交节为界，不以公历 1 月 1 日为界。每年 1 月 1 日至立春之间，
// 公历年已经进位而干支年尚未进位 —— 直接拿公历年当流年会整体错一位。
function ganzhiYearOf(datetime) {
  if (!isValidDateTime(datetime)) {
    throw new Error(`datetime 须为合法 Date 或民用时间值对象，收到：${datetime}`);
  }
  const clock = datetime instanceof Date ? termClockAt(datetime) : datetime;
  const civilYear = clock.getFullYear();
  const lichun = civilJieList(civilYear).find(item => item.名 === LICHUN);
  if (!lichun) throw new Error(`找不到 ${civilYear} 年的立春`);
  return wallClockKey(clock) < wallClockKey(lichun.时刻) ? civilYear - 1 : civilYear;
}

function annualCycle(targetYear, dayStem, dayBranch) {
  if (!Number.isInteger(targetYear)) throw new Error(`targetYear 须为整数，收到：${targetYear}`);
  if (targetYear < MIN_TARGET_YEAR || targetYear > MAX_TARGET_YEAR) {
    throw new Error(`targetYear 须在 ${MIN_TARGET_YEAR}~${MAX_TARGET_YEAR} 之间，收到：${targetYear}`);
  }
  if (!TIANGAN.includes(dayStem)) throw new Error(`日干必须是天干，收到：${dayStem}`);
  if (!DIZHI.includes(dayBranch)) throw new Error(`日支必须是地支，收到：${dayBranch}`);

  const 干支 = ganzhiOfYear(targetYear);
  const [天干, 地支] = 干支;
  return {
    年份: targetYear,
    干支,
    天干,
    地支,
    天干十神: shiShen(dayStem, 天干),
    与日支关系: relation(dayBranch, 地支),
    边界说明: '流年以立春为界，不以公历 1 月 1 日为界',
  };
}

module.exports = { luckCycles, annualCycle, ganzhiYearOf };
