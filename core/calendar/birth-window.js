'use strict';
const { civilFromMillis, dateTimeValueOf, MS_PER_SECOND, MS_PER_MINUTE } = require('./civil-time');
const { civilJieList } = require('./jieqi');
const { birthTimeContext } = require('./time-context');
const { trueSolarTime } = require('./truesolar');
const HOUR = MS_PER_MINUTE * 60;
const DAY = HOUR * 24;

// All coordinates here are integer seconds on the local wall clock, not UTC instants.
// On a fixed-offset interval the corrected clock advances monotonically. Locate
// the first whole second on the new side without rounding solar correction minutes.
function firstAtOrAfter(lo, hi, clock, threshold) {
  while (lo < hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (clock(mid) < threshold) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function splitWindow(start, end, source, useTrueSolar) {
  const from = dateTimeValueOf(start) / MS_PER_SECOND;
  const to = dateTimeValueOf(end) / MS_PER_SECOND;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from >= to || (to - from) * MS_PER_SECOND > DAY) {
    throw new Error('结束须晚于开始且区间不超过 24 小时；跨午夜请显式指定 nextDay: true');
  }
  const civil = sec => civilFromMillis(sec * MS_PER_SECOND);
  const first = birthTimeContext(start, source, false).termClock;
  const last = birthTimeContext(civil(to - 1), source, false).termClock;
  const offset = dateTimeValueOf(first) - dateTimeValueOf(start);
  const cuts = new Set([from, to]);
  const add = s => { if (s > from && s < to) cuts.add(s); };
  // UTC+8 drives Jie and date-based risk flags, regardless of the chosen solar clock.
  for (let y = first.getFullYear(); y <= last.getFullYear(); y++) {
    for (const { 时刻 } of civilJieList(y)) add(Math.ceil((dateTimeValueOf(时刻) - offset) / MS_PER_SECOND));
  }
  const nextMidnight = (Math.floor(dateTimeValueOf(first) / DAY) + 1) * DAY;
  add(Math.ceil((nextMidnight - offset) / MS_PER_SECOND));
  add((Math.floor(dateTimeValueOf(start) / DAY) + 1) * DAY / MS_PER_SECOND);
  const reference = useTrueSolar
    ? s => dateTimeValueOf(trueSolarTime({ ...source, datetime: civil(s) }).真太阳时)
    : s => s * MS_PER_SECOND;
  const left = Math.floor(reference(from) / HOUR), right = Math.floor(reference(to - 1) / HOUR);
  for (let i = left + 1; i <= right; i++) {
    if (i % 2 !== 0 || i % 24 === 0) add(firstAtOrAfter(from, to, reference, i * HOUR));
  }
  return [...cuts].sort((a, b) => a - b).map(civil);
}
module.exports = { splitWindow };
