'use strict';

const assert = require('node:assert/strict');
const { deepFreeze } = require('../../core/_shared/objects');
const { chartPairs } = require('./charts');
const { VERDICT, evidenceCases } = require('./evidence');

const VERSION = 'xuanxue-bench/v1';
const instructions = {
  output: '每题只返回一个 JSON 对象，原样保留 id，不加解释或额外字段。',
  chart: [
    '返回 {id,school,facts}。school 只填输入中的 dayBoundary、useTrueSolar 和（仅紫微）yearBoundary，保留原类型。',
    'facts 按 fields 填全，值均为中文字符串。公历当地墙钟，东经为正；日、时按开关校正后应用换日点。',
    '八字年以立春、月以节的瞬间为界，按 UTC+8 历表比较；四柱各填两字干支，时干十神相对于日干。',
    '紫微 lunar-new-year 指春节，lichun 指立春；闰月按同月。生年填干支，命身各填单字地支，五行局填全称，首限顺逆填顺行或逆行。',
  ].join(''),
  evidence: [
    '返回 {id,claims}。claims 以 statements 的每个键为键，值为 {verdict,support,counter}。',
    '只据本题 records，逐条列出所有直接支持、直接反证的记录 ID 数组，空则 []，不得重复。不同来源等权，同一宫位只能有一个门，同一时干只有一个十神。',
    `仅支持 ${VERDICT.YES}，仅反证 ${VERDICT.NO}，双方都有 ${VERDICT.BOTH}（不按票数），均无 ${VERDICT.NONE}。未提及不等于反证。`,
  ].join(''),
};

function buildSuite(hard = false) {
  const { version, pairs, evidence } = hard ? require('./hard').hardCases()
    : { version: VERSION, pairs: chartPairs(), evidence: evidenceCases() };
  const questions = [...pairs.flatMap(p => p.questions), ...evidence];
  const cases = questions.map(q => q.prompt);
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length, '题号重复');
  return deepFreeze({ pairs, evidence, questions, packet: { version, instructions, cases } });
}

module.exports = { buildSuite };
