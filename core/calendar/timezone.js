'use strict';

// 已知出生地钟表读数和偏移能唯一确定瞬间。反向核验 IANA 读数，不猜测
// 夏令时回拨时用户指的是哪次 01:30，也不把春季跳过的时刻自动挪后一小时。
function checkTimeZone(timeZone, instant, wall) {
  if (timeZone === undefined) return;
  if (typeof timeZone !== 'string' || !/^[a-z][a-z0-9_+./-]*$/i.test(timeZone)) {
    throw new TypeError('timeZone 须为 IANA 时区名称');
  }
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch {
    throw new Error('timeZone 无效或运行环境不支持此时区');
  }
  const fields = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
  if (fields.year !== wall.getFullYear() || fields.month !== wall.getMonth() + 1 || fields.day !== wall.getDate()
    || fields.hour !== wall.getHours() || fields.minute !== wall.getMinutes() || fields.second !== wall.getSeconds()) {
    throw new Error('timeZone 与出生时间、UTC 偏移或标准经线不一致，请核对历史时区、夏令时及跳时');
  }
}

module.exports = { checkTimeZone };
