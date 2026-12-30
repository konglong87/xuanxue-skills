'use strict';

const {
  dateTimeValueOf,
  dateFromTimeValue,
  isValidDateTime,
  standardMeridianOf,
  wallToUtcMillis, MINUTES_PER_DEGREE, MS_PER_MINUTE, MS_PER_SECOND,
} = require('./civil-time');
const { equationAtUtc } = require('./solar-equation');

const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const WARNING_WINDOW_MS = MS_PER_MINUTE;

function equationOfTime(date, utcOffsetMinutes) {
  if (!isValidDateTime(date)) {
    throw new Error(`date 须为合法 Date，收到：${date}`);
  }
  const meridian = standardMeridianOf({ utcOffsetMinutes });
  return equationAtUtc(wallToUtcMillis(date, meridian * MINUTES_PER_DEGREE));
}

function boundaryWarnings(solar) {
  const withinHour = solar.getMinutes() * MS_PER_MINUTE
    + solar.getSeconds() * MS_PER_SECOND + solar.getMilliseconds();
  const distance = Math.min(withinHour, MS_PER_HOUR - withinHour);
  if (distance > WARNING_WINDOW_MS) return [];

  const hour = (solar.getHours() + Math.round(withinHour / MS_PER_HOUR)) % 24;
  if (hour !== 0 && hour % 2 === 0) return [];
  let boundary = '时辰';
  if (hour === 23) boundary = '时辰及子初换日';
  if (hour === 0) boundary = '子夜换日';
  const clock = `${String(hour).padStart(2, '0')}:00`;
  const gap = distance < MS_PER_SECOND ? '不足 1 秒' : `约 ${Math.round(distance / MS_PER_SECOND)} 秒`;
  const affected = hour === 0 || hour === 23 ? '日柱或时柱' : '时柱';
  return [`真太阳时距 ${clock} ${boundary}边界${gap}，请核对出生时间、经度和时区偏移，误差可能改变${affected}。`];
}

function longitudeDifference(longitude, standardMeridian) {
  const difference = longitude - standardMeridian;
  return ((difference + 180) % 360 + 360) % 360 - 180;
}

function resolveStandardMeridian({ utcOffsetMinutes, standardMeridian }) {
  const hasStandardMeridian = standardMeridian !== undefined;
  if (hasStandardMeridian && (typeof standardMeridian !== 'number' || !Number.isFinite(standardMeridian))) {
    throw new Error(`standardMeridian 须为有限数字，收到：${standardMeridian}`);
  }

  if (hasStandardMeridian && (standardMeridian < -180 || standardMeridian > 210)) {
    throw new Error('standardMeridian 须为 -180~210 之间的有限数字');
  }
  if (utcOffsetMinutes === null && hasStandardMeridian) return standardMeridian;
  const derived = standardMeridianOf({ utcOffsetMinutes });
  if (!hasStandardMeridian) return derived;
  if (utcOffsetMinutes !== undefined && longitudeDifference(standardMeridian, derived) !== 0) {
    throw new Error(
      `standardMeridian (${standardMeridian}) 与 utcOffsetMinutes (${utcOffsetMinutes}) 不一致`,
    );
  }
  return standardMeridian;
}

function trueSolarTime({ datetime, longitude, utcOffsetMinutes, standardMeridian } = {}) {
  if (!isValidDateTime(datetime)) {
    throw new Error(`datetime 须为合法 Date，收到：${datetime}`);
  }
  if (typeof longitude !== 'number' || Number.isNaN(longitude)) {
    throw new Error(`必须提供经度（longitude），收到：${longitude}`);
  }
  if (longitude < -180 || longitude > 180) {
    throw new Error(`经度须在 -180~180 之间，收到：${longitude}`);
  }

  const 标准经线 = resolveStandardMeridian({ utcOffsetMinutes, standardMeridian });
  const 经度时差 = longitudeDifference(longitude, 标准经线) * MINUTES_PER_DEGREE;
  // 同一经线可对应不同日期（UTC+14 与 UTC−10），显式偏移优先。
  const offset = utcOffsetMinutes ?? 标准经线 * MINUTES_PER_DEGREE;
  const 均时差 = equationAtUtc(wallToUtcMillis(datetime, offset));
  const 总偏移分钟 = 经度时差 + 均时差;
  const 真太阳时 = dateFromTimeValue(datetime, dateTimeValueOf(datetime) + 总偏移分钟 * MS_PER_MINUTE);
  return {
    真太阳时,
    临界提示: boundaryWarnings(真太阳时),
    标准经线,
    经度时差: +经度时差.toFixed(4),
    均时差: +均时差.toFixed(4),
    总偏移分钟: +总偏移分钟.toFixed(4),
  };
}

module.exports = { trueSolarTime, equationOfTime, resolveStandardMeridian };
