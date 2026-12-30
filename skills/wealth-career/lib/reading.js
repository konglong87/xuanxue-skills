'use strict';
const { TEN_GOD_MEANINGS, CAREER } = require('../../_shared/career');
const { disclaimerFor } = require('../../_shared/safety');
const { QUESTIONS } = require('../../bazi/lib/layer-guide');

function topic(chart, signals, label) {
  const { 目标流年: year, 四柱结果: pillars } = chart;
  const title = `${label} · ${pillars.采用规则.dayBoundary} 换日 · ${year.年份} 年`;
  if (year.年份 < chart.起运大运.起运流派[0].出生年份) return { title, paragraphs: ['出生前不作个人事业财运判读。'] };
  const god = year.天干十神;
  const { group, topic, opportunity, cost } = CAREER[god];
  const { visibleOnly, allPositions } = signals.十神分组[group];
  const meaning = TEN_GOD_MEANINGS[group];
  return { title, paragraphs: [
    `${year.干支}年，岁干${year.天干}对日主${pillars.日[0]}为${god}，可从「${topic}」核对经历。`,
    `原局${group}组（${meaning.十神.join('、')}）：年、月、时干共${visibleOnly.count}处，计入四支藏干后共${allPositions.count}处。数量不代表强弱或收益。`,
    `可观察${meaning.收益面}，也要看到${meaning.代价面}。${meaning.边界}`,
    `可尝试：${opportunity}。留意：${cost}。${QUESTIONS[god]}请用项目、反馈或收支记录找一条反例。`,
  ] };
}
function sections(result) {
  const { bazi, wealthCareerSignals, alternateWealthCareerSignals } = result;
  const output = [topic(bazi.calculation, wealthCareerSignals, '主盘')];
  if (bazi.alternateCalculation) output.push(topic(bazi.alternateCalculation, alternateWealthCareerSignals, '对照盘'));
  output.push({ title: '专题范围', paragraphs: [
    '专题图只使用八字，按岁干十神列出复盘主题，不含外部奇门盘；静态图固定主盘和第一种起运折算。',
    ...disclaimerFor('财经'),
  ] });
  return output;
}
module.exports = { sections };
