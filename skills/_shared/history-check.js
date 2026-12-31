'use strict';

const { deepFreeze, isPlainObject } = require('./lib/objects');

const DOMAINS = Object.freeze(['career', 'relationship', 'study', 'resource', 'health', 'other']);
const ASSESSMENTS = Object.freeze(['support', 'counter', 'mixed', 'unknown']);
const MAX_CHECKS = 24;
const YEAR_RANGE = Object.freeze([1900, 2100]);

function assertInteger(value, label, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`${label} 必须是 ${min}~${max} 的整数`);
}

function normalizeHistory(value) {
  if (value === undefined) return null;
  if (!isPlainObject(value) || !Array.isArray(value.checks) || value.checks.length > MAX_CHECKS) {
    throw new Error(`history 必须是包含最多 ${MAX_CHECKS} 条 checks 的普通对象`);
  }
  const checks = value.checks.map((check, index) => {
    if (!isPlainObject(check)) throw new Error(`history.checks[${index}] 必须是普通对象`);
    const keys = Object.keys(check);
    if (keys.some(key => !['year', 'domain', 'assessment'].includes(key))) {
      throw new Error(`history.checks[${index}] 含未声明字段`);
    }
    assertInteger(check.year, `history.checks[${index}].year`, ...YEAR_RANGE);
    if (!DOMAINS.includes(check.domain)) throw new Error(`history.checks[${index}].domain 无效`);
    if (!ASSESSMENTS.includes(check.assessment)) throw new Error(`history.checks[${index}].assessment 无效`);
    return { year: check.year, domain: check.domain, assessment: check.assessment };
  });
  const identities = new Set();
  for (const check of checks) {
    const identity = `${check.year}:${check.domain}`;
    if (identities.has(identity)) throw new Error(`history 不得重复 ${identity}`);
    identities.add(identity);
  }
  return deepFreeze({ version: 1, checks });
}

function assessmentText(assessment) {
  return {
    support: '用户标记为支持，仍需保留反例。',
    counter: '用户标记为反例，仍需核对当时口径和事件范围。',
    mixed: '用户标记为混合，不能压缩成单一结论。',
    unknown: '用户暂未判断，保持未知。',
  }[assessment];
}

function historySection(history, prompts = []) {
  if (!history) return null;
  const rows = history.checks.map(({ year, domain, assessment }) =>
    `${year} · ${domain} · ${assessment}：${assessmentText(assessment)}`);
  return {
    title: '历史经历回溯 · 用户自标记',
    paragraphs: [
      '以下记录只表达用户对历史经历的初步标记，不是系统对现实事件的验证，也不代表预测准确率。',
      ...(rows.length ? rows : ['暂无回溯记录。']),
      ...prompts,
      '请同时记录一条支持和一条相反经历，并核对出生时间、时区、年界、换日和目标年份口径。',
    ],
  };
}

module.exports = { ASSESSMENTS, DOMAINS, MAX_CHECKS, YEAR_RANGE, historySection, normalizeHistory };
