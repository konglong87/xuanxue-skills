'use strict';

// A single vector layout for the CLI image and the browser's high-resolution PNG export.
function poster(view, landscape, natal = false) {
  const title = natal ? '四柱详盘' : '大运流年';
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
  text(54, 107, title, 78, ink, true, 'start', serif);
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
  if (natal) drawNatal();
  else drawCycles();
  function drawCycles() {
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
  }
  function drawNatal() {
    rect(594, 255, 202, 490, '#e8efe6', 14);
    const labels = ['四柱', '十神', '天干', '地支', '藏干', '纳音'];
    const rows = [303, 364, 446, 531, 597, 723];
    labels.forEach((label, i) => text(60, rows[i], label, 26, soft, false, 'start'));
    [322, 554, 687, 754].forEach(y => rect(56, y, 968, 2, line));
    plan.pillars.forEach((p, i) => {
      const x = 275 + i * 210;
      text(x, rows[0], p.name, 32, ink, true, 'middle', serif);
      text(x, rows[1], p.god, 27, i === 2 ? accent : soft);
      p.elements.forEach((e, j) => {
        text(x - 30, rows[2 + j], p.gz[j], 65, colors[e], true, 'middle', serif);
        text(x + 38, rows[2 + j] - 9, p.polarity[j] + e, 23, colors[e]);
      });
      p.hidden.forEach((h, j) => text(x, rows[4] + j * 37, h.label, 26, colors[h.element]));
      text(x, rows[5], p.sound, 27);
    });
    heading(822, '五行分布', '');
    text(480, 820, '明八字 / 藏干', 23, soft, false, 'end');
    rect(519, 791, 2, 396, line);
    const max = Math.max(...plan.distribution.flatMap(d => [d.visible, d.hidden]));
    plan.distribution.forEach(({name, visible, hidden}, i) => {
      const y = 888 + i * 66;
      text(78, y, name, 32, colors[name], true, 'middle', serif);
      [visible, hidden].forEach((count, j) => {
        const top = y - 25 + j * 18;
        rect(122, top, 242, 12, '#e6e6de', 6);
        if (count) rect(122, top, 242 * count / max, 12, colors[name], 6);
      });
      text(433, y, `${visible} / ${hidden}`, 26);
    });
    rect(566, 791, 6, 32, accent, 3);
    text(594, 822, '干支关系', 37, ink, true, 'start', serif);
    plan.pairs.forEach(({left, right, label}, i) => {
      const y = 878 + i * 55;
      text(560, y, left, 24, ink, false, 'start');
      text(1024, y, right, 24, ink, false, 'end');
      rect(652, y - 10, 280, 2, line);
      if (label) {
        const size = Math.min(24, 265 / label.length);
        const width = size * label.length + 10;
        rect(792 - width / 2, y - 35, width, 44, paper);
        text(792, y, label, size, accent);
      }
    });
    text(56, 1227, '逐项计数，不加权，不等同于旺衰。', 23, soft, false, 'start');
    text(560, 1227, plan.groups.join(' · ') || '未列三合、半合或三会', 23, soft, false, 'start');
  }
  text(
    56,
    1295,
    `立春换年  ·  ${plan.solar ? '真太阳时' : '民用时间'}  ·  ${plan.boundary} 换日${hasAlternate ? '（另有换日分盘）' : ''}  ·  ${natal ? "干合不代表合化" : "按起运年份分段"}`,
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
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1440" viewBox="0 0 1080 1440" role="img" aria-label="${title}图"><title>${natal ? plan.master : `${flow.year} ${flow.gz}`} · ${title}</title>${parts.join('')}</svg>`;
}

module.exports = { poster };
