'use strict';

// Append the same selection as the viewer to an existing 1080×1440 vector poster.
// Do not serialize the history, raw input, or the rest of the page into the image.
function longPoster(baseSvg, selection, view, version) {
  const { month, months, day } = selection;
  const { plan, flow } = view;
  const ink = '#173f36', pine = '#185548', soft = '#506a60', paper = '#fbfaf4';
  const parts = [];
  function text(x, y, value, size = 26, fill = ink, bold = false) {
    const safe = String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    parts.push(`<text x="${x}" y="${y}" font-size="${size}" font-weight="${bold ? 700 : 400}" fill="${fill}">${safe}</text>`);
  }
  function band(y, height, color) {
    parts.push(`<rect x="48" y="${y}" width="984" height="${height}" rx="12" fill="${color}"/>`);
  }
  text(56, 83, `${flow.year} ${flow.gz}年 · 十二节月`, 45, ink, true);
  text(758, 80, '立春起算 · UTC+8', 28, soft);
  const columns = [72, 191, 310, 634, 777];
  ['节令', '月柱', '交节时刻', '十神', '与本命日支'].forEach((name, i) => text(columns[i], 154, name, 25, soft));
  months.forEach((row, i) => {
    const top = 178 + 71 * i;
    const active = row === month;
    if (active || i % 2 === 0) band(top, 68, active ? pine : '#eef1e8');
    [row.term, row.gz, row.start, row.god, row.links].forEach((label, j) =>
      text(columns[j], top + 45, label, j === 1 ? 32 : 25, active ? paper : ink, j === 1));
  });
  text(56, 1070, `末月止于 ${months.at(-1).end} 前。交节即换月，非农历初一。`, 25, soft);
  band(1110, 195, '#e6eee4');
  text(76, 1169, `${month.term} · ${month.gz}月   /   ${day.gz}日 · ${day.god}`, 34, pine, true);
  text(76, 1220, `${day.start} 至 ${day.end} 前`, 27);
  text(76, 1270, `日干${day.gz[0]}对日主${plan.master[0]}为${day.god}，日支${day.gz[1]}与本命日支${plan.pillars[2].gz[1]}：${day.links}。`, 26);
  text(56, 1360, `岁序 v${version}  ·  流日按 UTC+8 ${plan.boundary} 换日，仅列本节月内的时段。`, 24, soft);
  text(56, 1405, '传统历法与干支对照，不代表事件预测。分享前请留意个人信息。', 23, soft);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="2880" viewBox="0 0 1080 2880" role="img" aria-label="${flow.year} 年岁运与节月长图"><rect width="1080" height="2880" fill="${paper}"/>${baseSvg}<g transform="translate(0 1440)" font-family="PingFang SC, Microsoft YaHei, sans-serif">${parts.join('')}</g></svg>`;
}
module.exports = { longPoster };
