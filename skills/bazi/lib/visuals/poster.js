'use strict';

// A single vector layout for the CLI image and the browser's high-resolution PNG export.
function poster(view, landscape) {
  const { plan, method, period, note, flow, years, colors, disclaimer, hasAlternate } = view;
  const ink = '#173f36',
    accent = '#b44429',
    soft = '#526760',
    line = '#d9ddcf',
    paper = '#fbfaf4';
  const serif = 'Songti SC, STSong, SimSun, Noto Serif CJK SC, serif';
  const sans = 'PingFang SC, Hiragino Sans GB, Microsoft YaHei, Noto Sans CJK SC, sans-serif';
  const escape = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const parts = [];
  const text = (x, y, value, size, fill = ink, bold = false, anchor = 'middle', family = sans) => {
    parts.push(
      `<text x="${x}" y="${y}" font-size="${size}" font-family="${family}" font-weight="${bold ? 700 : 400}" fill="${fill}" text-anchor="${anchor}">${escape(value)}</text>`,
    );
  };
  const rect = (x, y, w, h, fill, r = 0) =>
    parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`);
  function heading(y, title, right) {
    rect(56, y - 31, 6, 32, accent, 3);
    text(84, y, title, 37, ink, true, 'start', serif);
    text(1024, y - 2, right, 25, soft, false, 'end');
  }
  function pair(x, y, row, selected) {
    [...row.gz].forEach((char, i) =>
      text(
        x + (i ? 23 : -23),
        y,
        char,
        43,
        selected ? '#fffdf2' : colors[row.elements[i]],
        true,
        'middle',
        serif,
      ),
    );
  }
  rect(0, 0, 1080, 1440, paper);
  parts.push(`<image width="1080" height="234" xlink:href="${landscape}" preserveAspectRatio="none"/>`);
  text(54, 107, '大运流年', 78, ink, true, 'start', serif);
  rect(394, 50, 39, 65, accent, 5);
  text(414, 78, '八', 25, paper, true, 'middle', serif);
  text(414, 105, '字', 25, paper, true, 'middle', serif);
  text(
    60,
    172,
    `日主 ${plan.master}   ·   ${method.direction}   ·   ${method.periods[0].age} 虚岁起运`,
    26,
    ink,
    false,
    'start',
  );
  plan.pillars.forEach(({ name, gz }, i) => {
    const x = 60 + i * 250;
    if (i) rect(x - 38, 269, 2, 38, line);
    text(x, 296, name, 26, soft, false, 'start');
    text(x + 81, 301, gz, 40, ink, true, 'start', serif);
  });
  rect(56, 338, 968, 2, line);
  heading(405, '大运排布', `${method.label}  ·  年龄为虚岁`);
  method.periods.forEach((p, i) => {
    const x = 56 + (i % 4) * 245,
      y = 438 + Math.floor(i / 4) * 158,
      active = period === p;
    rect(x, y, 232, 145, active ? ink : '#edf0e7', 14);
    text(x + 116, y + 36, `${p.from}–${p.to}`, 25, active ? paper : soft);
    pair(x + 116, y + 87, p, active);
    text(x + 116, y + 125, `${p.age}–${p.endAge}岁 · ${p.god}`, 22, active ? paper : soft);
  });
  heading(815, '十年流年', period ? `${period.gz}大运   ${period.from}–${period.to}` : note);
  if (!period) text(540, 994, `${flow.year} 年${note}，未匹配到已排大运`, 30, soft);
  years.forEach((row, i) => {
    const x = 56 + (i % 5) * 196,
      y = 848 + Math.floor(i / 5) * 144,
      active = row === flow;
    rect(x, y, 183, 132, active ? accent : '#f2eee3', 13);
    text(x + 92, y + 32, row.year, 26, active ? paper : soft, true);
    pair(x + 92, y + 81, row, active);
    text(x + 92, y + 114, `${row.age}岁 · ${row.god}`, 22, active ? paper : soft);
  });
  rect(56, 1162, 968, 2, line);
  text(56, 1233, `${flow.year}  ${flow.gz}`, 52, ink, true, 'start', serif);
  text(
    1024,
    1227,
    `天干十神 ${flow.god}　纳音 ${flow.sound}　与日支 ${flow.links.join('、') || '无列示关系'}`,
    24,
    ink,
    false,
    'end',
  );
  text(
    56,
    1295,
    `立春换年  ·  ${plan.solar ? '真太阳时' : '民用时间'}  ·  ${plan.boundary} 换日${hasAlternate ? '（另有换日分盘）' : ''}  ·  按起运年份分段`,
    23,
    soft,
    false,
    'start',
  );
  const notice = plan.warnings.length
    ? '接近时辰或换日边界，请核对出生时间。'
    : '颜色区分五行，不代表吉凶或强弱。';
  text(56, 1341, notice, 23, plan.warnings.length ? accent : soft, false, 'start');
  text(56, 1395, disclaimer, 21, soft, false, 'start');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1440" viewBox="0 0 1080 1440" role="img" aria-label="${flow.year} 年大运流年图"><title>${flow.year} ${flow.gz} · 大运流年</title>${parts.join('')}</svg>`;
}

module.exports = { poster };
