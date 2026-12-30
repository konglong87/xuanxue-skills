'use strict';

const { ShouXingUtil } = require('../../vendor/lunar-javascript');

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;
const JULIAN_CENTURY = 36_525;
const DEG = Math.PI / 180;
const ARCSEC = DEG / 3600;
const TURN = 2 * Math.PI;
const MINUTES_PER_TURN = 24 * 60;
const ALL_TERMS = -1;

// IAU 2006 平黄赤交角（角秒）加黄赤交角章动的四个主项。
function obliquity(t) {
  const mean = 84381.406 - 46.836769 * t - 0.0001831 * t ** 2 + 0.0020034 * t ** 3;
  const node = (125.04452 - 1934.136261 * t + 0.0020708 * t ** 2) * DEG;
  const sun = (280.4665 + 36000.7698 * t) * DEG;
  const moon = (218.3165 + 481267.8813 * t) * DEG;
  const nutation = 9.2 * Math.cos(node) + 0.57 * Math.cos(2 * sun)
    + 0.1 * Math.cos(2 * moon) - 0.09 * Math.cos(2 * node);
  return (mean + nutation) * ARCSEC;
}

// IERS Conventions (2010) 第 5 章：先从地球自转角扣除每天一整圈（J2000 起点为正午），
// 再加赤经岁差与春分点差主项。结果即 GAST − 平太阳时角，单位弧度。
function siderealExcess(days, t, tilt) {
  const rotation = TURN * (0.7790572732640 + 0.00273781191135448 * days);
  const precession = 0.014506 + 4612.156534 * t + 1.3915817 * t ** 2
    - 0.00000044 * t ** 3 - 0.000029956 * t ** 4 - 0.0000000368 * t ** 5;
  return rotation + precession * ARCSEC + ShouXingUtil.nutationLon2(t) * Math.cos(tilt);
}

// 视太阳时减平太阳时，单位分钟。无逐日地球定向数据，以 UTC 近似 UT1。
function equationAtUtc(utcMillis) {
  const days = (utcMillis - J2000_MS) / DAY_MS;
  const t = (days + ShouXingUtil.dtT(days)) / JULIAN_CENTURY; // TT
  const tilt = obliquity(t);
  const lon = ShouXingUtil.saLon(t, ALL_TERMS);
  // 忽略地心太阳黄纬；按当日真赤道和真春分点求视赤经。
  const ra = Math.atan2(Math.sin(lon) * Math.cos(tilt), Math.cos(lon));
  const angle = siderealExcess(days, t, tilt) - ra;
  return Math.atan2(Math.sin(angle), Math.cos(angle)) * (MINUTES_PER_TURN / TURN);
}

module.exports = { equationAtUtc };
