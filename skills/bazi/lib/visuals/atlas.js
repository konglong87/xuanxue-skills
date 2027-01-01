'use strict';
// Serialized with the offline viewer. The exact same function renders CLI and selected PNGs.
function atlas(view, landscape, mode) {
  const { plan, method, flow, period, overlay, heat, career, note } = view;
  const life = mode === 'life';
  const title = life ? '人生阶段' : '事业财运';
  const ink = '#163f36', muted = '#50695e', accent = '#ac442b', paper = '#fbfaf4';
  const serif = 'Songti SC, STSong, SimSun, Noto Serif CJK SC, serif';
  const sans = 'PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, sans-serif';
  const parts = [];
  const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  function text(x, y, value, size, color = ink, anchor = 'start', bold = false) {
    parts.push(`<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${bold ? serif : sans}" font-weight="${bold ? 700 : 400}" font-size="${size}" fill="${color}">${esc(value)}</text>`);
  }
  function rect(x, y, w, h, color, r = 0, outline = false) {
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" rx="${r}"${outline ? ` stroke="${accent}" stroke-width="5"` : ''}/>`);
  }
  function trend() {
    text(54, 270, '十年趋势 · 流年关系柱对数', 34, ink, 'start', true);
    text(1024, 269, `${period.gz}大运 · ${period.from}–${period.to}`, 26, muted, 'end');
    const baseline = 396, step = 970 / period.years.length;
    rect(54, baseline, 970, 2, '#bccdc0');
    period.years.forEach((year, i) => {
      const x = 54 + step * (i + 0.5), n = period.counts[i];
      const selected = year === flow.year, height = n * 15;
      if (selected) rect(x - 43, 285, 86, 153, '#f8ecdd', 9);
      rect(x - 23, baseline - height, 46, height, selected ? accent : '#467a6d', 4);
      text(x, baseline - height - 9, n, 26, selected ? accent : ink, 'middle', true);
      text(x, 426, year, 24, selected ? accent : ink, 'middle', selected);
    });

    // Keep both sets of partners visible even when the total is unchanged.
    function partners(y, annual, record) {
      const names = record.links.filter(([, right]) => right === `流年${annual.gz}`).map(([left]) => left);
      text(70, y, `${annual.year} ${annual.gz}年 · ${record.annualCount} 组`, 24, muted);
      text(350, y, names.join('、') || '未见流年柱对关系', 24);
    }
    rect(54, 450, 972, 122, '#eef3ea', 10);
    const index = period.years.indexOf(flow.year);
    let change = '本运首年，不跨运比较';
    if (index > 0) {
      const previous = plan.years[period.years[index - 1]];
      const delta = period.counts[index] - period.counts[index - 1];
      change = `较 ${previous.year} 年` + (delta === 0 ? '持平' : `${delta > 0 ? '增加' : '减少'} ${Math.abs(delta)} 组`);
      partners(524, previous, plan.overlays[`${period.gz}:${previous.gz}`]);
    }
    text(70, 486, `${flow.year} ${flow.gz}年 · ${overlay.annualCount} / 5 组 · ${change}`, 28, accent, 'start', true);
    partners(index > 0 ? 558 : 539, flow, overlay);
  }
  function map() {
    // Keep the 1440px export boundary used by longPoster, including all 80 cells.
    if (period) trend();
    const heading = period ? 619 : 298;
    const rowHeight = period ? 74 : 96;
    text(54, heading, '八步大运 · 流年关系分布', 34, ink, 'start', true);
    heat.forEach((fill, i) => {
      rect(710 + i * 53, heading - 34, 46, 43, fill, 7);
      text(733 + i * 53, heading - 4, i, 23, i >= 3 ? paper : ink, 'middle');
    });
    if (!period) text(54, 351, '每格一年，数字为流年与原局四柱、大运之间有关系的柱对数。', 25, muted);
    method.periods.forEach((p, i) => {
      const top = (period ? 642 : 388) + i * rowHeight;
      const center = top + (rowHeight - 8) / 2;
      text(54, center - 6, `${p.gz} · ${p.god}`, 25, p === period ? accent : ink, 'start', true);
      text(54, center + 23, `${p.age}–${p.endAge} 虚岁`, 22, muted);
      p.years.forEach((year, j) => {
        const x = 225 + 80 * j, n = p.counts[j], color = n >= 3 ? paper : ink;
        rect(x, top, 72, rowHeight - 8, heat[n], 9, year === flow.year);
        text(x + 36, center - 8, year, 22, color, 'middle');
        text(x + 36, center + 23, n, 29, color, 'middle', true);
      });
    });
    if (!period) text(55, 1213, `${flow.year} 年${note}，未列入图中`, 33, accent, 'start', true);
    text(55, 1275, '流年与原局四柱、大运逐对比较。每对只计一次，数量不表示吉凶或事件概率。', 24, muted);
  }
  function ledger() {
    text(54, 297, period ? `${period.from}–${period.to} · ${period.gz}大运` : `${flow.year} 年 · ${note}`, 36, ink, 'start', true);
    text(1024, 296, period ? `运干${period.gz[0]} · ${period.god}` : '不借用其他大运', 26, muted, 'end');
    const columns = [139, 346, 610, 884];
    ['流年', '岁干与主题', '可尝试', '留意代价'].forEach((name, i) => text(columns[i], 363, name, 24, muted, 'middle'));
    const rows = period ? view.years : overlay ? [flow] : [];
    rows.forEach((row, i) => {
      const y = 390 + 73 * i, selected = row.year === flow.year;
      const item = career[row.god];
      rect(49, y, 982, 66, selected ? ink : i % 2 ? '#f0f2e9' : '#f6f5ec', 9);
      const cells = [`${row.year} ${row.gz}`, `${row.god} · ${item.topic}`, item.opportunity, item.cost];
      cells.forEach((t, j) => text(columns[j], y + 43, t, 26, selected ? paper : j === 3 ? accent : ink, 'middle', j === 0));
    });
    const y = period ? 1190 : 600;
    text(55, y, overlay ? `${flow.year} 年复盘 · ${career[flow.god].topic}` : '出生前不作个人判读', 34, accent, 'start', true);
    if (overlay) text(55, y + 53, view.question, 26);
    if (!period) text(55, y + 121, '此处没有对应的十年区间，可在交互页选择其他大运。', 25, muted);
  }
  rect(0, 0, 1080, 1440, paper);
  parts.push(`<image width="1080" height="224" xlink:href="${landscape}" preserveAspectRatio="none"/>`);
  text(52, 108, title, 78, ink, 'start', true);
  text(55, 172, `日主 ${plan.master}　·　${method.direction}　·　${method.periods[0].age} 虚岁起运`, 29);
  if (life) map(); else ledger();
  rect(54, 1304, 972, 2, '#d9ddcf');
  text(55, 1352, `${method.label} · ${plan.solar ? '真太阳时' : '民用时间'} · ${plan.boundary} 换日 · 立春换年${view.hasAlternate ? ' · 另有分盘' : ''}`, 22, muted);
  text(55, 1400, life ? view.disclaimer : view.careerNotice, 21, muted);
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1440" viewBox="0 0 1080 1440" role="img" aria-label="${title}图"><title>${flow.year} · ${title}</title>${parts.join('')}</svg>`;
}
module.exports = { atlas };
