'use strict';

const { viewerStyles, chartActions } = require('../../../_shared/chart-page');
const { createHash } = require('node:crypto');
const { PILLARS } = require('../../../../core/ganzhi/compatibility');
const { escape: e, COLORS } = require('./model');
const { landscape } = require('./art');
const { bindChartExport } = require('../../../_shared/chart-export');
const { shareSource } = require('../../../_shared/chart-share');
const { mount } = require('./viewer');

const TABS = ['互动判读', '四柱交互', '十神互看', '五行对照', '婚恋信号'];
const sha = str => createHash('sha256').update(str).digest('base64');
const colorClass = color => `ink-${Object.values(COLORS).indexOf(color)}`;

function switches({ choices, views }) {
  if (views.length === 1) return '';
  return `<aside><b>换日对照</b>${choices.map((items, i) => {
    const label = views[0].sides[i].label;
    if (items.length < 2) return '';
    return `<label>${label}<select aria-label="${label}换日" data-side="${i}">${items.map((time, n) =>
      `<option value="${e(time)}">${e(time)} ${n ? '另一派' : '主派'}</option>`).join('')}</select></label>`;
  }).join('')}</aside>`;
}

function profile(side, index) {
  return `<section class="profile"><div class="person"><b>${side.label}</b><h2>${e(side.master)}日主</h2>
    <span>${side.solar} · ${e(side.boundary)} 换日</span></div>
    <div class="pillars">${side.pillars.map(({ name, gz, colors }) => `<div class="${name === '日' ? 'day' : ''}">
    ${name}柱<strong class="${colorClass(colors[0])}">${e(gz[0])}</strong><strong class="${colorClass(colors[1])}">${e(gz[1])}</strong></div>`).join('')}</div>
    <p>${index ? '乙看甲' : '甲看乙'} <b>${e(side.god)}</b>　夫妻宫 <b>${e(side.palace)}</b></p></section>`;
}

function matrix(view) {
  return `<div class="matrix"><span>甲 ╲ 乙</span>${PILLARS.map((key, i) => `<b>${key} ${e(view.sides[1].pillars[i].gz)}</b>`).join('')}
    ${view.pairs.map(({ a, b, left, right, links }) => {
    const title = `甲方${a}柱 ${left} × 乙方${b}柱 ${right}：${links.join('、') || '未见所列关系'}`;
    return `${b === '年' ? `<b>${e(a)} ${e(left)}</b>` : ''}<button aria-pressed="${a === '日' && b === '日'}" aria-label="${e(title)}">${links.map(link => `<span>${e(link)}</span>`).join('') || '—'}</button>`;
  }).join('')}</div><output aria-live="polite"></output>
  <p class="hint">点格子核对柱位。干合指天干五合；其余为地支关系。横线表示未见所列关系。</p>`;
}

function crossGods(view) {
  return `<div class="split">${view.sides.map((side, i) => `<section><h3>${i ? '乙方日干看甲方' : '甲方日干看乙方'}</h3>
    <p class="direction">${e(side.master)} 对 ${e(view.sides[1 - i].master)}：${e(side.movement)} · ${e(side.god)}</p>
    <table><thead><tr><th>对方四柱</th><th>显干</th><th>藏干</th></tr></thead><tbody>${side.gods.map(row =>
    `<tr>${row.map(cell => `<td>${e(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`).join('')}</div>`;
}

function elements({ sides }) {
  return `<div class="elements">${Object.entries(COLORS).map(([name, color], i) => `<div>
    <meter min="0" max="8" value="${e(sides[0].elements[i])}"></meter>${e(sides[0].elements[i])}
    <b class="${colorClass(color)}">${name}</b>${e(sides[1].elements[i])}<meter min="0" max="8" value="${e(sides[1].elements[i])}"></meter>
    </div>`).join('')}</div><p class="hint">左为甲方，右为乙方。每人共八字，分别计数。</p>`;
}

function stars(view) {
  return `<div class="split">${view.sides.map(s => `<section><h3>${s.label} · ${e(s.stars)}</h3><dl>${s.signals.map(([label, value]) =>
    `<dt>${e(label)}</dt><dd>${e(value)}</dd>`).join('')}</dl></section>`).join('')}</div>
    <p class="hint">传统配偶星按各自性别口径并列。桃花、红鸾、天喜先列所查地支，再列本盘命中柱位和流年提示。</p>`;
}

function themeList(items, title) {
  return `<section class="theme-column"><h4>${e(title)}</h4><ul>${items.map(item =>
    `<li>${e(item.text)}${item.direction ? `<small>${e(item.direction)}</small>` : ''}</li>`).join('')}</ul></section>`;
}

function themes(view) {
  return `<div class="themes">${view.themes.map(theme => `<section class="theme-card">
    <h3>${e(theme.title)}</h3><p>${e(theme.summary)}</p>
    <div class="theme-columns">${themeList(theme.support, '支持面')}${themeList(theme.conflict, '冲突面')}</div>
    <div class="theme-check"><b>核验问题</b><ul>${theme.questions.map(question => `<li>${e(question)}</li>`).join('')}</ul></div>
    <p class="theme-limit"><b>限制</b> ${e(theme.limitations.join(''))}</p>
    <details><summary>查看依据路径（${theme.evidence.length} 条）</summary><ul class="evidence-list">${theme.evidence.map(ref => `<li>${e(ref)}</li>`).join('')}</ul></details>
  </section>`).join('')}</div><p class="hint">主题、支持面、冲突面和核验问题均来自当前换日组合，依据路径用于回到原局或跨盘字段核对。</p>`;
}

function sheet(model, view, index, svg) {
  const [a, b] = view.sides;
  const warnings = view.sides.filter(s => s.warning).map(s => s.label);
  const rules = model.rules;
  const panels = [[themes, '互动主题来自当前变体，支持面和冲突面都需要用现实经历核验。'],
    [matrix, rules.夫妻宫关系], [crossGods, rules.互看十神], [elements, rules.五行对照],
    [stars, '神煞只作传统查表参考。']];
  return `<article data-a="${e(a.boundary)}" data-b="${e(b.boundary)}" ${index ? 'hidden' : ''}>
    ${view.sides.filter(s => s.termNotice).map(s => `<p class="warning">${e(s.label)}：${e(s.termNotice)}</p>`).join('')}
    ${warnings.length ? `<p class="warning">${warnings.join('、')}真太阳时接近边界，请核对时间、经度和时区。</p>` : ''}
    <div class="duo">${view.sides.map(profile).join('')}</div>
    <div class="summary"><div><small>日干 · ${e(a.master)}与${e(b.master)}</small><strong>${e(view.stems)}</strong></div>
    <div><small>夫妻宫 · ${e(a.palace)}与${e(b.palace)}</small><strong>${e(view.palace)}</strong></div></div>
    <nav aria-label="合盘维度">${TABS.map((name, i) => `<button aria-pressed="${i === 0}">${name}</button>`).join('')}</nav>
    ${panels.map(([render, rule], i) => `<section class="panel" ${i ? 'hidden' : ''}>${render(view)}<p class="hint">${e(rule)}</p></section>`).join('')}
    <section class="annual"><h2>${e(model.year)} ${e(view.annual)} <small>${model.injected ? '当前干支年' : '指定流年'} · 立春为界</small></h2>
    <div>${view.sides.map(s => `<p>${s.label}　<b>${e(s.flow)}</b></p>`).join('')}</div><p class="hint">先列流年天干对各自日主的十神，再列年支与各自日支的刑冲合害。</p></section>
    <template>${e(svg)}</template></article>`;
}

function page(model, posters) {
  const js = `(${mount.toString()})(${bindChartExport.toString()}, ${shareSource('love-marriage')});`.replace(/\r\n?/g, '\n');
  const colors = Object.values(COLORS).map(color => `.${colorClass(color)}{color:${color}}`).join('');
  const css = viewerStyles(__dirname) + colors;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob:; style-src 'sha256-${sha(css)}'; script-src 'sha256-${sha(js)}'; base-uri 'none'; form-action 'none'">
  <title>婚恋合盘 · 岁序</title><style>${css}</style></head><body><main>
  <header><div class="brand">岁序 <span>双人命盘</span></div><button id="save" title="保存原图，含个人命盘信息"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>保存 PNG</button></header>
${chartActions(model.year)}
  <div class="hero"><svg aria-hidden="true" viewBox="0 0 1024 256">${landscape()}</svg><h1>婚恋合盘<span>四柱</span></h1><p>甲乙对照　·　${e(model.year)} ${e(model.views[0].annual)}年</p></div>
  <noscript>请启用 JavaScript 切换视图和保存图片。</noscript>
  <div class="paper">${switches(model)}${model.views.map((v, i) => sheet(model, v, i, posters[i])).join('')}
  <details><summary>如何读这张合盘？</summary><p>${e(model.rules.日主关系)}</p>
  <p>日支是传统夫妻宫。合与冲可以同时出现在不同柱位，不互相抵消，也不代表关系好坏。换日有分歧时，可分别切换甲、乙两方的完整命盘。</p>
  <p>可一起回想最近一次计划变动：双方希望先听到解释，还是先一起商量替代方案？</p></details></div>
  <footer>${e(model.disclaimer)}</footer><div role="status" id="notice" hidden></div></main><script>${js}</script></body></html>`;
}
module.exports = { page };
