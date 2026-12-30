'use strict';

const { civilFromMillis, dateTimeValueOf, isValidDateTime } = require('./civil-time');
const { checkTimeZone } = require('./timezone');
const { trueSolarTime, resolveStandardMeridian } = require('./truesolar');

// 历表的标度是固定 UTC+8，不是带有历史夏令时的 Asia/Shanghai。
const TERM_OFFSET_MINUTES = 8 * 60;
const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DEGREE = 4;

function termClockAt(instant) {
  if (!(instant instanceof Date) || !isValidDateTime(instant)) throw new Error('now 必须是有效时刻');
  return civilFromMillis(instant.getTime() + TERM_OFFSET_MINUTES * MS_PER_MINUTE);
}

// 旧 fourPillars(Date) 调用传入的是墙钟字段；与 AI 调用时刻的 Date 语义不同。
function wallMillis(civil) {
  if (!(civil instanceof Date)) return dateTimeValueOf(civil);
  const wall = new Date(0);
  wall.setUTCFullYear(civil.getFullYear(), civil.getMonth(), civil.getDate());
  return wall.setUTCHours(civil.getHours(), civil.getMinutes(), civil.getSeconds(), civil.getMilliseconds());
}

function birthTimeContext(civil, { longitude, utcOffsetMinutes, standardMeridian, timeZone }, useTrueSolar) {
  if (!isValidDateTime(civil)) throw new Error('datetime 必须是合法 Date 或民用时间值');
  const zone = { utcOffsetMinutes, standardMeridian };
  const meridian = resolveStandardMeridian(zone);
  // 显式偏移优先：UTC+14 与 UTC-10 可用相同经线，但日期不同。
  const offset = utcOffsetMinutes ?? meridian * MINUTES_PER_DEGREE;
  if (timeZone !== undefined && utcOffsetMinutes == null && standardMeridian === undefined) {
    throw new Error('timeZone 仅用于核对，请提供 UTC 偏移或标准经线');
  }
  const instant = new Date(wallMillis(civil) - Math.round(offset * MS_PER_MINUTE));
  checkTimeZone(timeZone, instant, civil);
  const termClock = termClockAt(instant);
  const solar = useTrueSolar ? trueSolarTime({ datetime: civil, longitude, ...zone }) : null;
  return { civil, termClock, solar, referenceTime: solar ? solar.真太阳时 : civil };
}

module.exports = { birthTimeContext, termClockAt };
