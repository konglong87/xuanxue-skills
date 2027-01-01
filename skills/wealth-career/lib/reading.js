'use strict';
const { TEN_GOD_MEANINGS, CAREER } = require('../../_shared/career');
const { readingSummary, beforeBirthSummary } = require('../../_shared/reading-summary');
const { disclaimerFor } = require('../../_shared/safety');
const { QUESTIONS } = require('../../bazi/lib/layer-guide');

function summaryFor(god, { visibleOnly, allPositions }, nearBoundary) {
  const { topic, group } = CAREER[god];
  const source = visibleOnly.count ? '出生盘上也能直接看到同组标记' :
    allPositions.count ? '把地支里藏的部分也算上，才会看到同组标记' : '出生盘没有同组标记，也不代表缺少机会';
  return readingSummary({
    nearBoundary,
    takeaway: `这次可以从「${topic}」复盘工作。主题来自所选年份的「${god}」，不能用来预测收入或升职。`,
    how: `看下文的「${group}」组：${source}。出现次数不代表回报大小。`,
    check: '挑一个已完成的项目，对照原计划和实际记录。时间和费用相差多少？换来了什么具体成果？',
  });
}

function topic(chart, signals, label, includeSummary = false) {
  const { 目标流年: year, 四柱结果: pillars } = chart;
  const title = `${label} · ${pillars.采用规则.dayBoundary} 换日 · ${year.年份} 年`;
  const nearBoundary = Boolean(pillars.真太阳时信息?.临界提示?.length);
  if (year.年份 < chart.起运大运.起运流派[0].出生年份) {
    const paragraphs = includeSummary ? beforeBirthSummary(nearBoundary) : [];
    return { title, paragraphs: [...paragraphs, '出生前不作个人事业财运判读。'] };
  }
  const god = year.天干十神;
  const { group, topic, opportunity, cost } = CAREER[god];
  const positions = signals.十神分组[group];
  const { visibleOnly, allPositions } = positions;
  const meaning = TEN_GOD_MEANINGS[group];
  return { title, paragraphs: [
    ...(includeSummary ? summaryFor(god, positions, nearBoundary) : []),
    `${year.干支}年，岁干${year.天干}对日主${pillars.日[0]}为${god}，可从「${topic}」核对经历。`,
    `原局${group}组（${meaning.十神.join('、')}）：年、月、时干共${visibleOnly.count}处，计入四支藏干后共${allPositions.count}处。数量不代表强弱或收益。`,
    `可观察${meaning.收益面}，也要看到${meaning.代价面}。${meaning.边界}`,
    `可尝试：${opportunity}。留意：${cost}。${QUESTIONS[god]}请用项目、反馈或收支记录找一条反例。`,
  ] };
}
function sections(result) {
  const { bazi, wealthCareerSignals, alternateWealthCareerSignals } = result;
  const output = [topic(bazi.calculation, wealthCareerSignals, '主盘', true)];
  const risk = bazi.calculation.四柱结果.termRisk;
  if (risk) output[0].paragraphs.unshift(risk.message);
  if (bazi.alternateCalculation) output.push(topic(bazi.alternateCalculation, alternateWealthCareerSignals, '对照盘'));
  output.push({ title: '专题范围', paragraphs: [
    '专题图只使用八字，按岁干十神列出复盘主题，不含外部奇门盘；静态图固定主盘和第一种起运折算。',
    ...disclaimerFor('财经'),
  ] });
  return output;
}
module.exports = { sections };
