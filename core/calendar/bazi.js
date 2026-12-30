const { chartDetails } = require('../ganzhi/chart');
const { parseCivilDateTime } = require('./civil-time');
const { pillarsForTime } = require('./pillars');
const { birthTimeContext } = require('./time-context');
const { luckCycles, annualCycle } = require('./cycles');
const { validateBaziInput, DEFAULT_OPTIONS } = require('./bazi-input');

function validateCoordinate(value, name, chineseName, min, max, required) {
  if (value === undefined && !required) return;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${chineseName}（${name}）须在 ${min}~${max} 之间，收到：${value}`);
  }
}

function baziChart(input = {}) {
  validateBaziInput(input);
  const { birthDate, birthTime, longitude, latitude, utcOffsetMinutes, standardMeridian,
    timeZone, gender, targetYear, options } = input;
  validateCoordinate(longitude, 'longitude', '经度', -180, 180, true);
  validateCoordinate(latitude, 'latitude', '纬度', -90, 90, false);
  if (gender !== 'male' && gender !== 'female') {
    throw new Error(`性别（gender）必填且只能是 male 或 female，收到：${gender}`);
  }
  const datetime = parseCivilDateTime({ date: birthDate, time: birthTime });
  const effectiveOptions = { ...DEFAULT_OPTIONS, ...options };
  const time = birthTimeContext(datetime, input, effectiveOptions.useTrueSolar);
  const 四柱结果 = pillarsForTime(time, effectiveOptions.dayBoundary);
  const pillars = {
    年: 四柱结果.年,
    月: 四柱结果.月,
    日: 四柱结果.日,
    时: 四柱结果.时,
  };
  const 目标流年 = annualCycle(targetYear, pillars.日[0], pillars.日[1]);

  return {
    input: {
      birthDate,
      birthTime,
      longitude,
      latitude,
      utcOffsetMinutes,
      standardMeridian,
      ...(timeZone === undefined ? {} : { timeZone }),
      gender,
      targetYear,
      options: effectiveOptions,
    },
    四柱结果,
    命盘详情: chartDetails(pillars),
    起运大运: luckCycles({ datetime: time.termClock, civilBirth: datetime, gender }),
    目标流年,
  };
}

module.exports = { baziChart };
