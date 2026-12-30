'use strict';

const { civilFromMillis, wallToUtcMillis, isValidDateTime, MS_PER_MINUTE, MINUTES_PER_DEGREE } = require('./civil-time');
const { checkTimeZone } = require('./timezone');
const { trueSolarTime, resolveStandardMeridian } = require('./truesolar');

// 历表的标度是固定 UTC+8，不是带有历史夏令时的 Asia/Shanghai。
const TERM_OFFSET_MINUTES = 8 * 60;

function termClockAt(instant) {
  if (!(instant instanceof Date) || !isValidDateTime(instant)) throw new Error('now 必须是有效时刻');
  return civilFromMillis(instant.getTime() + TERM_OFFSET_MINUTES * MS_PER_MINUTE);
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
  const instant = new Date(wallToUtcMillis(civil, offset));
  checkTimeZone(timeZone, instant, civil);
  const termClock = termClockAt(instant);
  const solar = useTrueSolar ? trueSolarTime({ datetime: civil, longitude, ...zone }) : null;
  return { civil, termClock, solar, referenceTime: solar ? solar.真太阳时 : civil };
}

module.exports = { birthTimeContext, termClockAt };
