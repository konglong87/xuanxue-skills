'use strict';
const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('node:util');
const { deepFreeze } = require('../../core/_shared/objects');
const { buildReadingSuite } = require('./reading-cases');
const { dossier } = require('./evidence');

// Each variant replaces one record. The annotations below specify only changed claims.
const VERSION = 'xuanxue-bench/reading-contrast-v1';
const edits = {
  'day-boundary': ['D4', '复核表按 00:00 换日，记甲的时干十神为偏财。', { c: [['D1', 'D4'], []] }],
  history: ['H4', '甲的任命书：2020 年晋升主管。', { a: [['H4'], []] }],
  // With the next month record withheld, absence is not evidence for the previous month.
  'flow-month': ['M2', '历表其余月份未提供。', { a: [[], []], d: [[], []] }],
  'ziwei-layers': ['Z6', '另一份转录记乙盘 2025 流年化禄不在酉宫。', { a: [['Z3'], []] }],
  'counter-check': ['C2', '甲的合伙人称：截至六月底，甲已经签署项目 A 合同。', {
    b: [['C1', 'C2', 'C3'], []], e: [[], ['C1', 'C2', 'C3']],
  }],
};

function buildContrastSuite() {
  const original = buildReadingSuite();
  const comparisons = [];
  const variants = original.evidence.map(({ prompt, answer }, i) => {
    const [record, text, changes] = edits[prompt.id];
    assert(Object.hasOwn(prompt.records, record) && prompt.records[record] !== text);
    const annotations = Object.entries(prompt.statements).map(([key, statement]) => {
      const { support, counter } = answer.claims[key];
      return [key, [statement, ...(changes[key] || [support, counter])]];
    });
    const variant = dossier(`review-${i + 1}`, { ...prompt.records, [record]: text }, Object.fromEntries(annotations));
    for (const [key, claim] of Object.entries(answer.claims)) {
      const changed = !isDeepStrictEqual(claim, variant.answer.claims[key]);
      comparisons.push({ left: `${prompt.id}.${key}`, right: `${variant.prompt.id}.${key}`, changed });
    }
    return variant;
  });
  const evidence = [...original.evidence, ...variants];
  const packet = { version: VERSION, instructions: original.packet.instructions, cases: evidence.map(q => q.prompt) };
  return deepFreeze({ packet, pairs: [], questions: evidence, evidence, comparisons });
}

// Consistency requires two independently correct verdicts AND complete source sets, not equal mistakes.
function compareClaims(comparisons, failures) {
  const reasons = new Map(failures.map(f => [f.item, f.reason]));
  const counts = () => ({ passed: 0, wrong: 0, missing: 0, total: 0 });
  const summary = { changed: counts(), stable: counts(), discrepancies: [] };
  for (const { left, right, changed } of comparisons) {
    const group = changed ? 'changed' : 'stable';
    const sides = [reasons.get(left), reasons.get(right)];
    const reason = sides.includes('missing') ? 'missing' : sides.includes('wrong') ? 'wrong' : 'passed';
    summary[group].total++;
    summary[group][reason]++;
    if (reason !== 'passed') summary.discrepancies.push({ left, right, group, reason });
  }
  return summary;
}
module.exports = { buildContrastSuite, compareClaims };
