'use strict';

// Browser only consumes precomputed year/decade records for the active school.
function renderTimeline(view, mode, el, node, choose) {
  const { flow, period, method, plan, overlay, career, heat } = view;
  const life = mode === 'life';
  const pairLimit = 5; // Four natal pillars and the active decade.
  el('life').hidden = !life;
  el('career').hidden = mode !== 'career';
  el('decadeSection').hidden = life;
  el('yearSection').hidden = mode !== 'cycles';
  if (!life && mode !== 'career') return;
  function yearButton(year, label, focus) {
    const button = node('button');
    button.setAttribute('aria-label', `${year} 年 ${label}`);
    button.setAttribute('aria-pressed', String(flow.year === year));
    button.onclick = () => choose(year, focus);
    return button;
  }
  function pairButton(year, count, focus) {
    return yearButton(year, `${plan.years[year].gz}，${count} 组柱对`, focus);
  }
  // The right-hand pillar changes every year. Match annual links by the full
  // left-hand label so identical stems/branches in different positions stay distinct.
  function annualPairs(record, gz) {
    return new Map(record.links.filter(([, right]) => right === `流年${gz}`)
      .map(([left, , relation]) => [left, relation]));
  }
  function comparison() {
    const detail = node('div', null, 'trendDetail');
    detail.setAttribute('aria-live', 'polite');
    const index = period.years.indexOf(flow.year);
    const previous = index > 0 ? plan.years[period.years[index - 1]] : null;
    const current = annualPairs(overlay, flow.gz);
    const count = period.counts[index];
    const title = `${flow.year} ${flow.gz}年 · ${count} 组`;
    function line(label, items) {
      if (!items.length) return;
      const row = node('p');
      row.append(node('b', label), node('span', items.join('；')));
      detail.append(row);
    }
    const describe = ([left, relation]) => `${left}：${relation}`;
    if (!previous) {
      detail.append(node('strong', `${title} · 本运首年，不跨运比较`));
      line('本年', count ? [...current].map(describe) : ['未见流年柱对关系']);
      return detail;
    }
    const before = annualPairs(plan.overlays[`${period.gz}:${previous.gz}`], previous.gz);
    const delta = count - period.counts[index - 1];
    const change = delta === 0 ? '持平' : `${delta > 0 ? '增加' : '减少'} ${Math.abs(delta)} 组`;
    detail.append(node('strong', `${title}，较 ${previous.year} ${previous.gz}年${change}`));
    const added = [], changed = [], retained = [];
    for (const pair of current) {
      const [left, relation] = pair;
      if (!before.has(left)) added.push(describe(pair));
      else if (before.get(left) === relation) retained.push(describe(pair));
      else changed.push(`${left}：${before.get(left)} → ${relation}`);
    }
    line('新增', added);
    line('不再出现', [...before].filter(([left]) => !current.has(left)).map(describe));
    line('关系变化', changed);
    line('延续', retained);
    if (!before.size && !current.size) detail.append(node('p', '两年均未见流年柱对关系。'));
    return detail;
  }
  function trend() {
    const root = el('lifeTrend');
    if (!period) {
      root.replaceChildren(node('p', '请选择下方年份，查看对应大运的十年趋势。', 'hint'));
      return;
    }
    const head = node('div', null, 'trendHead');
    head.append(node('h3', `十年趋势 · ${period.gz}大运`),
      node('span', `${period.from}–${period.to} · 柱高表示组数，点选年份看变化`, 'hint'));
    const chart = node('div', null, 'trendBars');
    chart.setAttribute('role', 'group');
    chart.setAttribute('aria-label', '每年的流年关系柱对数，单位：组');
    period.years.forEach((year, i) => {
      const count = period.counts[i];
      const button = pairButton(year, count, 'lifeTrend');
      const bar = node('span', null, 'trendBar');
      bar.style.height = `${100 * count / pairLimit}%`;
      const plot = node('span', null, 'trendPlot');
      plot.append(node('b', count), bar);
      button.append(plot, node('span', year));
      chart.append(button);
    });
    root.replaceChildren(head, chart, comparison());
  }
  if (life) {
    trend();
    el('heatmap').replaceChildren(...method.periods.map(p => {
      const row = node('div');
      const title = node('div');
      title.append(node('b', `${p.gz} · ${p.god}`), node('span', `${p.age}–${p.endAge} 虚岁`));
      row.append(title);
      p.years.forEach((year, index) => {
        const n = p.counts[index];
        const button = pairButton(year, n, 'heatmap');
        button.style.background = heat[n];
        button.style.color = n >= 3 ? '#fff' : '#163d34';
        button.append(node('span', year), node('b', n));
        row.append(button);
      });
      return row;
    }));
    el('heatNote').textContent = period ? `${flow.year} 年 · ${flow.gz}　${overlay.annualCount} / ${pairLimit} 组柱对有关系。`
      : `${flow.year} 年${view.note}，不标入八步大运。可点选图中年份。`;
    return;
  }
  const active = period ? view.years : overlay ? [flow] : [];
  el('careerRange').textContent = period ? `${period.gz}大运 · ${period.from}–${period.to}` : view.note;
  el('ledger').replaceChildren(...active.map(y => {
    const { topic, opportunity, cost } = career[y.god];
    const button = yearButton(y.year, `${y.gz} ${y.god} ${topic}，${opportunity}，${cost}`, 'ledger');
    button.append(node('b', `${y.year} ${y.gz}`), node('span', `${y.god} · ${topic}`),
      node('span', opportunity), node('span', cost));
    return button;
  }));
  const current = career[flow.god];
  el('careerFocus').textContent = overlay ? `${flow.year} 年 · ${period ? `运干${period.gz[0]}为${period.god}，` : ''}岁干${flow.gz[0]}对日主${plan.master[0]}为${flow.god}（${current.group}）。${view.question}`
    : '目标年早于出生年，不作个人事业财运解读。请选择上方大运。';
  el('careerNotice').textContent = view.careerNotice;
}
module.exports = { renderTimeline };
