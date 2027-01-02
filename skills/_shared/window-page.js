'use strict';
const { reportHeader } = require('./report-format');
const { writeChartFiles } = require('./chart-files');
const { DISCLAIMER_BASE } = require('./safety');
const { version } = require('../../package.json');
const { FIELDS } = require('./birth-window');
const fs = require('node:fs');
const path = require('node:path');
const PILLARS = FIELDS.slice(0, 4), STARS = FIELDS.slice(4);
const css = fs.readFileSync(path.join(__dirname, 'window.css'), 'utf8').replace(/\r\n?/g, '\n');
const art = () => `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, '../bazi/lib/visuals/mountains.jpg'), 'base64')}`;
const interval = row => `${row.start} – ${row.end}`;
const index = i => String(i + 1).padStart(2, '0');
const list = keys => keys.join('、') || '无';
const policy = rules => `${rules.useTrueSolar ? '真太阳时' : '民用时间'} · ${rules.dayBoundary} 换日 · 八字立春换年 · 紫微${rules.yearBoundary === 'lichun' ? '立春' : '春节'}换年`;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function values(keys, row) {
  return keys.map(k => `<div${row.changed.includes(k) ? ' class="changed"' : ''}><dt>${k}</dt><dd>${esc(row.fields[k])}</dd></div>`).join('');
}
function candidate(row, i) {
  const alt = row.alternative;
  const delta = !i ? '起始时段' : row.changed.length ? `较上段变化：${list(row.changed)}` : '主盘相同，换日对照或历法提示有变化';
  const notes = warnings => warnings.map(text => `<p class="warning">${esc(text)}</p>`).join('');
  return `<section><header><span>${index(i)}</span><h2>${interval(row)}</h2><small>${delta}</small></header>
  <div class="data"><dl>${values(PILLARS, row)}</dl><dl>${values(STARS, row)}</dl></div>${notes(row.warnings)}
  ${alt ? `<details><summary>若按 ${alt.dayBoundary} 换日，哪些结果不同？</summary><dl>${values(alt.different, { ...alt, changed: [] })}</dl>${notes(alt.warnings)}</details>` : ''}</section>`;
}
// Static pages: the inputs are projected calendar facts, never an arbitrary birth request.
function windowPage(result, image) {
  const { candidates, policies, stable, varies, notes } = result;
  return `${reportHeader(css)}<title>出生时段对照 · 岁序</title><style>${css}</style></head><body>
  <nav><strong>岁序</strong>　出生时段对照<a href="window.svg" download>保存对照图 ↓</a></nav>
  <main><div class="hero"><img src="${image}" alt=""><div><small>八字与紫微 · 分别计算</small>
  <h1>${candidates.length === 1 ? '这个时段内结果一致' : `分成 ${candidates.length} 段，逐段核对`}</h1><p>${policy(policies)}</p></div></div>
  <aside><p><b>主盘有变化</b>${list(varies)}</p><p><b>各段都相同</b>${list(stable)}</p></aside>
  <p class="hint">${notes[0]} 红字标出与上一段不同的字段。</p>${candidates.map(candidate).join('')}
  <footer><strong>下一步怎么核对？</strong>${notes.slice(1).map(n => `<p>${n}</p>`).join('')}<p>岁序 v${version} · ${DISCLAIMER_BASE[0]} 此页及图片含命盘与时段，请私密保管。</p></footer></main></body></html>`;
}
function windowSvg(result, image) {
  const { candidates, policies } = result;
  const ink = '#16483e', rust = '#a2432d', h = 238, height = 432 + h * candidates.length;
  const text = (x, y, value, size, color = ink) => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}">${esc(value)}</text>`;
  const cards = candidates.map((row, i) => {
    const y = 252 + h * i;
    const line = (keys, pos, columns) => keys.map((k, j) => text(columns[j], y + pos,
      `${k} ${row.fields[k]}`, 24, row.changed.includes(k) ? rust : ink)).join('');
    const hint = [row.alternative && `另有 ${row.alternative.dayBoundary} 换日分盘`,
      (row.warnings.length || row.alternative?.warnings.length) && '历法存在分歧，请先复核'].filter(Boolean).join(' · ');
    return `<rect x="44" y="${y}" width="1052" height="220" rx="18" fill="#fffefa"/>` +
      text(78, y + 52, `${index(i)}　${interval(row)}`, 32) + line(PILLARS, 105, [78, 313, 548, 783]) +
      line(STARS, 150, [78, 270, 526, 688, 860]) + text(78, y + 193, hint || '两种换日口径的所列字段相同', 22, hint ? rust : '#50685d');
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1140" height="${height}" viewBox="0 0 1140 ${height}" font-family="PingFang SC, Microsoft YaHei, sans-serif">
  <rect width="1140" height="${height}" fill="#f2f3ec"/><image href="${image}" width="1140" height="207" preserveAspectRatio="xMidYMid slice"/>
  <defs><linearGradient id="veil"><stop stop-color="#fffdf3" stop-opacity=".65"/><stop offset=".58" stop-color="#fffdf3" stop-opacity=".55"/><stop offset=".8" stop-color="#fffdf3" stop-opacity="0"/></linearGradient></defs>
  <rect width="1140" height="207" fill="url(#veil)"/>
  ${text(60, 90, '出生时段对照', 54)}${text(62, 149, policy(policies), 25)}${cards}
  ${text(60, height - 122, '含起点、不含终点。红字为主盘较上段变化的字段；换日分盘请看完整页面。', 24)}
  ${text(60, height - 76, '时段长度不是概率，不能据此判定出生时刻。图中含个人命盘，请私密保管。', 24)}
  ${text(60, height - 32, '岁序 · 仅供传统文化研究与娱乐', 21)}</svg>`;
}
function writeWindow(result, dir) {
  const image = art();
  return writeChartFiles(dir, { 'index.html': windowPage(result, image), 'window.svg': windowSvg(result, image) });
}
module.exports = { writeWindow };
