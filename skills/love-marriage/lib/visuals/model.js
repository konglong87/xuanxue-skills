'use strict';

const { PILLARS } = require('../../../../core/ganzhi/compatibility');
const { wuxingOf } = require('../../../../core/ganzhi/basic');
const { DISCLAIMER_BASE } = require('../../../_shared/safety');
const { MODE } = require('../pair');
const { buildInteractionReading } = require('../interaction');

const COLORS = Object.freeze({ 木: '#29745e', 火: '#b44933', 土: '#91602d', 金: '#8b681d', 水: '#32618b' });
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = value => String(value).replace(/[&<>"']/g, char => ESCAPES[char]);
const list = items => items.join('、') || '未见';
const branches = (same, links) => [...(same ? ['同支'] : []), ...links];

function signals({ 配偶星, 夫妻宫关系, 桃花, 红鸾天喜: joy }) {
  const positions = hits => list(hits.map(p => p.柱 + '支'));
  const star = (name, branch, hits, annual) => [name, `${branch} · ${positions(hits)}${annual ? ' · 流年见' : ''}`];
  return [
    ...配偶星.位置.map(item => [item.十神, list(item.位置.map(p =>
      `${p.柱}${p.层 === '藏干' ? '藏' : '干'}${p.干}`))]),
    ['日支与原局', list(夫妻宫关系.原局.map(p => `${p.柱}支${p.地支} ${p.关系.join('、')}`))],
    ...桃花.map(p => star(`桃花 · ${p.起法}`, p.桃花支, p.原局命中, p.目标流年命中)),
    ...['红鸾', '天喜'].map(name => star(name, joy[`${name}支`], joy.原局命中[name], joy.目标流年命中[name])),
  ];
}

function side(person, label, master, direction, cross, elements) {
  const { pillars, marriageSignals, dayBoundary, useTrueSolar } = person;
  const annual = marriageSignals.夫妻宫关系.目标流年;
  return {
    label, boundary: dayBoundary, solar: useTrueSolar ? '真太阳时' : '民用时',
    ...(person.termRisk && { termNotice: person.termRisk.message }),
    warning: person.warnings.length > 0,
    pillars: PILLARS.map(name => ({ name, gz: pillars[name], colors: [...pillars[name]].map(s => COLORS[wuxingOf(s)]) })),
    master: `${master.天干}${master.五行}`, palace: pillars.日[1], god: direction.十神,
    movement: direction.生克, elements: Object.keys(COLORS).map(name => elements[name]),
    flow: `${person.annual.天干十神} · ${list(annual.关系)}`,
    stars: marriageSignals.配偶星.十神.join('、'), signals: signals(marriageSignals),
    gods: cross.map(p => [`${p.柱}柱 ${p.天干}${p.地支}`, `${p.天干} ${p.十神}`,
      p.藏干.map(h => `${h.干}${h.十神}（${h.类型}）`).join('、')]),
  };
}

function evidenceValue(value) {
  if (Array.isArray(value)) return list(value);
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (value && typeof value === 'object') {
    return list(Object.entries(value).map(([key, count]) => `${key}：${count}`));
  }
  return String(value);
}

function projectThemes(variant) {
  const interaction = variant.interaction || buildInteractionReading(variant);
  return interaction.interactionThemes.map(theme => ({
    id: theme.id,
    title: theme.title,
    summary: theme.summary,
    support: theme.支持面.map(item => ({ text: item.text, direction: item.direction })),
    conflict: theme.冲突面.map(item => ({ text: item.text, direction: item.direction })),
    questions: [...theme.核验问题],
    limitations: [...theme.限制],
    evidence: theme.依据.map(ref => `${ref.path} · ${ref.role} · ${evidenceValue(ref.value)}`),
  }));
}

function project(variant) {
  const { personA, personB, compatibility: c } = variant;
  const { 日主关系: day, 夫妻宫关系: house, 互看十神: gods, 五行对照: elements } = c;
  const links = branches(house.同支, house.关系);
  return {
    sides: [side(personA, '甲方', day.甲方, day.甲看乙, gods.甲看乙, elements.甲方),
      side(personB, '乙方', day.乙方, day.乙看甲, gods.乙看甲, elements.乙方)],
    stems: day.天干五合.成立 ? '天干五合' : '未见五合',
    palace: links.length ? list(links) : '未见所列关系',
    annual: personA.annual.干支,
    pairs: c.跨盘四柱.map(p => ({
      a: p.甲柱, b: p.乙柱, left: p.甲干支, right: p.乙干支,
      links: [...(p.天干五合.成立 ? ['干合'] : []), ...branches(p.同支, p.地支关系)],
    })),
    themes: projectThemes(variant),
  };
}

function chartModel(result) {
  const checks = result?.analysisContext?.一致性校验;
  if (result?.status !== 'ready' || result.mode !== MODE || checks?.personA !== 'passed' ||
      checks.personB !== 'passed' || !result.variants?.length) {
    throw new Error('仅为通过双方校验的双人合盘生成图表');
  }
  const views = result.variants.map(project);
  const choices = [0, 1].map(i => [...new Set(views.map(view => view.sides[i].boundary))]);
  if (result.analysisContext.换日组合数 !== views.length || choices[0].length * choices[1].length !== views.length ||
      new Set(views.map(v => v.sides.map(s => s.boundary).join('/'))).size !== views.length) {
    throw new Error('换日组合不完整');
  }
  return {
    views, choices, year: result.targetYear, injected: result.targetYearSource === 'skill-current-year',
    rules: result.variants[0].compatibility.依据, disclaimer: DISCLAIMER_BASE[0],
  };
}

module.exports = { chartModel, escape, COLORS };
