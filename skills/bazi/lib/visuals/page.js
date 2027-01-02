'use strict';
const { viewerStyles, chartActions } = require('../../../_shared/chart-page');
const { createHash } = require('crypto');
const { selectView } = require('./model');
const { poster } = require('./poster');
const { renderNatal } = require('./natal');
const { bindChartExport } = require('../../../_shared/chart-export');
const { shareSource } = require('../../../_shared/chart-share');
const { renderTimeline } = require('./timeline');
const { atlas } = require('./atlas');
const { monthView, renderMonths } = require('./months');
const { editorHTML, editorSource } = require('../../../_shared/history-editor');
const { baziHistory } = require('./history');
const { longPoster } = require('./long-poster');
const { mount } = require('./viewer');

const ICONS = {
  save: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  target: 'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-7 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
  prev: 'M14 5l-7 7 7 7',
  next: 'M10 5l7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
};
function icon(name) {
  return `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`;
}

function page(model, landscape, initial = 'cycles') {
  const data = JSON.stringify(model).replaceAll('<', '\\u003c');
  const helpers = { bindChartExport, selectView, poster, renderNatal, renderTimeline, atlas, monthView, renderMonths, baziHistory, longPoster };
  const bundle = Object.entries(helpers).map(([name, fn]) => `${name}:${fn.toString()}`).join(',\n');
  const code = `(${mount.toString()})({${bundle},shareCard:${shareSource('bazi')},bindHistory:${editorSource()}}, ${data}, ${JSON.stringify(initial)});`.replace(
    /\r\n?/g,
    '\n',
  );
  const digest = createHash('sha256').update(code).digest('base64');
  const css = viewerStyles(__dirname, { history: true, extra: ['trend.css'] });
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'sha256-${digest}'; base-uri 'none'; form-action 'none'">
<title>${initial === 'career' ? '事业财运' : '大运流年'} · 岁序</title><style>${css}</style></head>
<body><main>
<header><div class="brand"><svg viewBox="0 0 40 40" width="37" height="37" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#174d43"/><circle cx="25" cy="12" r="3.4" fill="#efc586"/><path d="M4 25 15 12l10 14M16 26l10-8 10 9M10 29h20" stroke="#faf5dc" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round"/></svg>岁序<span>八字命盘</span></div>
<div class="tools"><button id="settings">${icon('settings')}排盘口径</button><button id="save" title="保存原图，含个人命盘信息" class="primary">${icon('save')}保存图片</button></div></header>
${chartActions(model.target)}
<section class="landscape"><img id="art" alt="" src="${landscape}"><div class="mast"><h1><span id="title">大运流年</span><span class="seal">四柱</span></h1><div id="pillars"></div><div id="profile"></div></div></section>
<noscript>请启用 JavaScript 查看交互命盘，或直接打开同目录的 SVG 图片。</noscript>
<p id="alert" hidden></p>
<nav aria-label="命盘视图"><button id="cyclesTab" aria-pressed="true" aria-controls="cycles">大运流年</button><button id="lifeTab" aria-pressed="false" aria-controls="life">人生阶段</button><button id="careerTab" aria-pressed="false" aria-controls="career">事业财运</button><button id="natalTab" aria-pressed="false" aria-controls="natal">四柱详盘</button></nav>
<div class="sheet" id="natal" hidden>
<section><table aria-label="四柱详盘"><tbody id="columns"></tbody></table></section>
<div class="compare">
<section><div class="heading"><h2>五行分布</h2><span class="hint">明八字 / 藏干</span></div><div id="elements"></div><p class="hint">逐项计数，不加权，不等同于旺衰。</p></section>
<section><div class="heading"><h2>干支关系</h2><span class="hint">干合不代表合化</span></div><div id="pairs"></div><p class="hint" id="groups"></p></section>
</div>
<section id="read"><div class="heading"><h2>结构判读</h2><span class="hint">传统规则 · 非现实预测</span></div><div id="reasoning"></div></section>
</div>
<div class="sheet" id="cycles">
<section id="decadeSection"><div class="heading"><h2>大运</h2><span class="hint">每十年一运 · 虚岁</span><button id="target">${icon('target')}定位 ${model.target}</button></div>
<div id="decades" class="grid" role="group" aria-label="选择大运"></div></section>
<section id="yearSection"><div class="heading"><h2>流年</h2><span id="range" class="hint"></span>
<div class="pager"><button id="prev" aria-label="上一步大运">${icon('prev')}</button><button id="next" aria-label="下一步大运">${icon('next')}</button></div></div>
<div id="years" class="grid" role="group" aria-label="选择流年"></div></section>
<section id="life" hidden><div class="heading"><h2>八步大运</h2><span class="hint">从浅到深 · 0–5 组</span><button id="lifeTarget">定位 ${model.target}</button></div>
<p class="hint">每格一年，数字是流年与原局四柱、大运之间有关系的柱对数。同一对只计一次，深浅不表示吉凶。</p>
<div class="heatSelection"><span id="heatNote" aria-live="polite"></span><a href="#layers">看依据 ↓</a></div><div id="lifeTrend"></div><div id="heatmap" role="group" aria-label="八十年流年关系分布"></div></section>
<section id="career" hidden><div class="heading"><h2>事业财运</h2><span id="careerRange" class="hint"></span></div>
<p id="careerFocus" aria-live="polite"></p><div class="ledgerHead"><b>流年</b><b>岁干与主题</b><b>可尝试</b><b>留意代价</b></div>
<div id="ledger" role="group" aria-label="选择事业财运年份"></div><p id="careerNotice" class="hint"></p></section>
<div id="focus" aria-live="polite"></div>
<div class="quick"><a id="jumpMonths" href="#monthSection">流月与流日 ↓</a><a href="#historyEditor">历史回溯 ↓</a><a href="#layers">岁运对照 ↓</a></div>
<section id="monthSection" hidden>
<div class="heading"><h2>流月</h2><span class="hint" id="monthYear"></span><button id="saveLong">${icon('save')}保存长图</button></div>
<div id="months" role="group" aria-label="按交节选择流月"></div>
<div class="flowDetail">
<div aria-live="polite"><b id="monthName"></b><p id="monthSpan"></p><p id="monthFacts"></p></div>
<div><label for="dayPick">流日</label><select id="dayPick"></select><div aria-live="polite"><p id="daySpan"></p><p id="dayFacts"></p></div></div>
</div>
<p class="hint" id="dayRule"></p>
<details><summary>查看计算参数与依据</summary><p id="parameters"></p><p>以立春换年，十二个节依次换月，不以农历初一为界。流日按交节所在公历日的日柱顺推，不对流日另作出生地真太阳时校正。十神按所选盘日干计算，地支关系来自规则表。</p><p>长图包含当前视图、十二节月与选中流日，不含回溯标记。</p></details>
</section>
${editorHTML()}
<section id="layers"><div class="heading"><h2>岁运对照</h2><span class="hint" id="layerYear"></span></div>
<div id="interpret" aria-live="polite"></div>
<details id="evidence"><summary>柱位依据与成局条件</summary><div id="layerLinks"></div><div id="formations"></div><p id="layerNote" class="hint"></p></details></section>
</div>
<div class="notes"><div id="legend"></div><span>流年以立春为界，大运按起运年份分段。</span></div>
<details><summary>怎么看这张图？</summary><p id="guide"></p>
<p>四柱详盘从左至右为年、月、日、时。藏干按本气、中气、余气排列。五行条形上方是明八字，下方是藏干。干支关系中，干合指天干五合，其余为地支关系；空线表示本口径未列关系。</p>
<p>大运把时间按十年分组，流年是其中的单个年份。点大运换十年，点年份看下方详情。虚岁从出生年算 1 岁。</p>
<p>十神根据天干与日主的生克、阴阳关系取名；纳音是干支组合的传统名称。与日支关系只比较流年地支和日柱地支，不表示事情一定发生。</p></details>
<footer>岁序 v${model.version} · ${model.disclaimer} 图中含四柱和年龄${model.history.length ? '，页面还含回溯标记' : ''}，分享前请留意隐私。</footer>
<dialog id="options" aria-labelledby="settingsTitle"><div class="heading"><h2 id="settingsTitle">排盘口径</h2><button id="dismiss" aria-label="关闭">${icon('close')}</button></div>
<label for="method">起运折算</label><select id="method"></select>
<label for="plan">换日时间</label><select id="plan"></select><p id="policy"></p>
<p>按固定 UTC+8 比较节气时刻。年龄为虚岁，起运年份内未按交运的具体月日拆分。五行配色和人生阶段图的深浅都不代表吉凶。</p>
<button class="primary" id="apply">应用口径</button></dialog>
<div id="feedback" role="status" hidden></div>
</main><script>${code}</script></body></html>`;
}
module.exports = { page };
