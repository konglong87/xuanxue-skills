'use strict';
const { isPlainObject } = require('../_shared/objects');

const DAY_BOUNDARIES = Object.freeze(['23:00', '00:00']);
const DEFAULT_OPTIONS = Object.freeze({ dayBoundary: DAY_BOUNDARIES[0], useTrueSolar: true });
const BAZI_FIELDS = Object.freeze([
  'birthDate', 'birthTime', 'longitude', 'latitude', 'utcOffsetMinutes', 'standardMeridian',
  'timeZone', 'gender', 'targetYear', 'options',
]);
const OPTION_FIELDS = Object.freeze(Object.keys(DEFAULT_OPTIONS));
const PILLAR_OPTIONS = Object.freeze([...OPTION_FIELDS, 'utcOffsetMinutes', 'standardMeridian', 'timeZone']);

function assertFields(input, fields, label) {
  if (!isPlainObject(input)) throw new TypeError(`${label} 必须是普通对象`);
  if (Object.keys(input).some(key => !fields.includes(key))) throw new Error(`${label} 含未声明字段`);
}

function validateOptions(options = {}, fields = OPTION_FIELDS) {
  assertFields(options, fields, 'options');
  if (Object.hasOwn(options, 'dayBoundary') && !DAY_BOUNDARIES.includes(options.dayBoundary)) {
    throw new Error(`options.dayBoundary 只能是 '23:00' 或 '00:00'`);
  }
  if (Object.hasOwn(options, 'useTrueSolar') && typeof options.useTrueSolar !== 'boolean') {
    throw new Error('options.useTrueSolar 必须是 boolean（布尔值）');
  }
}

function validateBaziInput(input) {
  assertFields(input, BAZI_FIELDS, 'input');
  validateOptions(input.options);
  for (const field of ['birthDate', 'birthTime', 'timeZone']) {
    if (input[field] !== undefined && input[field] !== null && typeof input[field] !== 'string') {
      throw new TypeError(`${field} 必须是字符串`);
    }
  }
}

module.exports = { DAY_BOUNDARIES, DEFAULT_OPTIONS, PILLAR_OPTIONS, validateOptions, validateBaziInput };
