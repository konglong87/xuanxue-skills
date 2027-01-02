'use strict';
const { viewerStyles, chartActions } = require('../../../_shared/chart-page');
const { createHash } = require('crypto');
const { selectView } = require('./model');
const { createInterpreter } = require('../insight');
const { poster } = require('./poster');
const { bindChartExport } = require('../../../_shared/chart-export');
const { shareSource } = require('../../../_shared/chart-share');
const { mount, ziweiHistory } = require('./viewer');
const { editorHTML, editorSource } = require('../../../_shared/history-editor');
const { version } = require('../../../../package.json');

function digest(content) {
  return `'sha256-${createHash('sha256').update(content).digest('base64')}'`;
}

function page(model) {
  const data = JSON.stringify(model).replaceAll('<', '\\u003c');
  const code = `(${mount.toString()})(${bindChartExport.toString()}, ${shareSource('ziwei')}, ${data}, ${selectView.toString()}, ${poster.toString()}, (${createInterpreter.toString()})().explain, ${editorSource()}, ${ziweiHistory.toString()});`.replace(
    /\r\n?/g,
    '\n',
  );
  const css = viewerStyles(__dirname, { history: true });
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src blob:; style-src ${digest(css)}; script-src ${digest(code)}; base-uri 'none'; form-action 'none'">
<title>紫微斗数 · 十二宫星盘</title><style>${css}</style></head>
<body><main>
<header><h1><svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#164940"/><g fill="#ffe6a7" stroke="#ffe6a7"><path d="m7 16 6-5 6 7 6-1 6 2-2 8-6-2 2-8" fill="none"/><circle cx="7" cy="16" r="1.5"/><circle cx="13" cy="11" r="1.4"/><circle cx="19" cy="18" r="1.5"/><circle cx="25" cy="17" r="1"/><circle cx="31" cy="19" r="1"/><circle cx="29" cy="27" r="1"/><circle cx="23" cy="25" r="1"/></g></svg>紫微斗数<span>十二宫星盘</span></h1>
<button id="save" title="保存原图，含个人命盘信息"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/></svg>保存高清 PNG</button></header>
${chartActions(model.target)}
${model.lunarNotice ? `<p class="calendarAlert">${model.lunarNotice}</p>` : ''}
<noscript>请开启 JavaScript，或直接打开同目录的 ziwei.svg 查看静态命盘。</noscript>
<div class="layout">
<div id="board"></div>
<section class="relations"><div class="heading"><h2>三方四正</h2><button id="home">回到命宫</button></div>
<p>点选宫位，查看本宫、三方与对宫。<a href="#insight">查看判读 ↓</a></p>
<div id="links" aria-live="polite"></div></section>
<section class="time"><div class="heading"><h2>大限流年</h2><button id="reset">重置运限</button></div>
<div class="period"><button id="prev" aria-label="上一个大限">‹</button><select id="period" aria-label="大限"></select><button id="next" aria-label="下一个大限">›</button></div>
<div id="years" role="group" aria-label="流年"></div>
<div id="summary" aria-live="polite"></div>
<a href="#historyEditor">历史回溯 ↓</a>
</section></div>
<section id="insight" aria-labelledby="insight-title" tabindex="-1">
<h2 id="insight-title" aria-live="polite">本宫判读</h2>
<div id="notes"></div>
</section>
${editorHTML()}
<details><summary>怎么看三层四化？</summary><p>先看选中宫的本命星曜，再对照大限和流年。比如「本禄」「年忌」表示同一颗星在本命化禄、流年化忌，一层不会抵消另一层。换年时本命不动，年运标记会更新。</p><p>三方和对宫提供其他观察角度。结合一件具体经历，分别找一条支持和一条相反的证据。单个记号不能证明某件事一定发生。</p></details>
<footer>岁序 v${version} · ${model.policy}。宫内年龄为虚岁，身、限、年分别标记身宫、大限和流年。四化前缀「本」指本命。星下小字为亮度，未列者无数据。${model.disclaimer} 分享前请留意隐私。</footer>
<div id="notice" role="status" hidden></div>
</main><script>${code}</script></body></html>`;
}
module.exports = { page };
