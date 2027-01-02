'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { reportHeader } = require('./report-format');
const { version } = require('../../package.json');
const { DISCLAIMER_BASE } = require('./safety');
const { plainLanguageSections } = require('./plain-language');
const css = fs.readFileSync(path.join(__dirname, 'reading.css'), 'utf8').replace(/\r\n?/g, '\n');
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const count = n => String(n + 1).padStart(2, '0');
const disclaimer = [...DISCLAIMER_BASE, '图文仍包含推算信息，请妥善保管，分享前征得有关人员同意。'];

function evidenceDetails({ scope, conclusion, rows }) {
  const facts = rows.map(({ id, label, source, field, value }) => {
    const display = typeof value === 'boolean' ? (value ? '是' : '否') : value;
    return `<div data-evidence-id="${escape(id)}"><dt>${escape(label)}</dt><dd>${escape(display)}</dd><dd class="fact-path">${escape(source)}.${escape(field)}</dd></div>`;
  }).join('');
  return `<details class="reading-evidence"><summary>${escape(conclusion)} <span>查看依据</span></summary><small>${escape(scope)}</small><dl>${facts}</dl></details>`;
}

// Data contract: only precomputed text and locally rendered posters, never the analysis request.
function readingFiles({ skill, title, year, sections, figures, summary, policy }) {
  const outputSections = [...sections, ...plainLanguageSections(skill)];
  const pictures = figures.map(({ label, svg }) => {
    const data = Buffer.from(svg).toString('base64');
    return `<figure><figcaption>${escape(label)}</figcaption><img src="data:image/svg+xml;base64,${data}" alt="${escape(label)}"></figure>`;
  }).join('');
  const text = outputSections.map(({ title, paragraphs, evidence }, i) => {
    const details = skill === 'bazi' && evidence ? evidenceDetails(evidence) : '';
    return `<section id="s${i}"><h2><span>${count(i)}</span>${escape(title)}</h2>${details}${paragraphs.map(p => `<p>${escape(p)}</p>`).join('')}</section>`;
  }).join('');
  const edition = [`岁序 v${version}`, policy].filter(Boolean).join(' · ');
  const guide = summary ? `<section class="guide"><h2>这一年怎么看</h2><p>${escape(summary)}</p><small>${escape(edition)}</small></section>` : '';
  const html = `${reportHeader(css)}
<title>${escape(title)} · ${escape(year)} 年</title><style>${css}</style></head><body>
<header><b>岁序 <span>研读手册</span></b><a href="index.html">打开交互盘 ↗</a></header>
<main><div class="intro"><small>目标年　${escape(year)}　 /　 排盘解读</small><h1>${escape(title)}</h1>
<svg viewBox="0 0 360 150" aria-hidden="true"><circle cx="245" cy="54" r="32" fill="#c85837"/><path fill="#c8d3bb" d="M0 150L115 92l35 8 50-21 22 8 65-42 23 14 50-43v134Z"/><path fill="#81a697" d="M42 150l79-34 31 3 61-22 25 5 64-34 23 4 35-18v96Z"/><path fill="#316657" d="M105 150l91-29 23 6 68-23 17 4 56-23v65Z"/><path fill="#16483e" d="M198 150l83-19 33 2 46-18v35Z"/></svg></div>
${guide}<div class="layout"><article>${text}</article><aside>${pictures}</aside></div>
<section class="plain-language"><h2>读图提示</h2><p>本页先看算出内容，再看证据，最后用真实记录核验。术语解释只帮助阅读，不把传统符号变成确定事实。</p></section>
<details><summary>发现问题？查看反馈模板</summary><p>本页不会自动提交数据。请复制下方文字，补充后主动发给提供报告的人。不要附姓名、出生资料、文件路径或整张命盘。</p><pre>${escape(`版本：v${version} / ${title}\n所在章节：\n看到的内容（请脱敏）：\n预期内容及依据：`)}</pre></details>
<footer>${disclaimer.map(escape).join('<br>')}<p>本页固定为生成时的排盘口径。可用浏览器打印或另存为 PDF。</p></footer></main></body></html>`;
  const md = [`# ${title} · ${year} 年`, ...(summary ? ['## 这一年怎么看', summary, edition] : []), ...outputSections.flatMap(s => [`## ${s.title}`, ...s.paragraphs]), '---', ...disclaimer].join('\n\n');
  return { 'report.html': html, 'report.md': md + '\n' };
}
module.exports = { readingFiles };
