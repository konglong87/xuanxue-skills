'use strict';

// This function is embedded in the CSP-hashed script. Keep browser code independent of Node APIs.
function mount(bindChartExport, shareCard, model, selectView, poster, explain, bindHistory, historyFor) {
  const el = id => document.getElementById(id);
  const board = el('board');
  const picker = el('period');
  const state = {};
  let view;
  const refreshHistory = bindHistory(model.history, year => {
    const index = model.periods.findIndex(p => p.years.some(y => y.year === year));
    choosePeriod(index, year);
    el('insight').focus();
  });

  function node(tag, label, className) {
    const item = document.createElement(tag);
    if (label != null) item.textContent = label;
    if (className) item.className = className;
    return item;
  }

  function related(p, relation) {
    const button = node('button', null, 'related');
    button.append(node('span', relation), node('strong', p.name), node('small', p.gz));
    const stars = node('div', p.stars.length ? '' : '无主星', 'stars');
    for (const s of p.stars) {
      const star = node('span', s.name, s.type === '主星' ? 'main' : '');
      star.title = s.type;
      if (s.light) star.append(node('small', s.light));
      s.marks.forEach((mark, level) => {
        if (mark) star.append(node('b', '本限年'[level] + mark, `change ${mark}`));
      });
      stars.append(star);
    }
    button.append(stars);
    if (p === view.focus) {
      button.append(
        node(
          'div',
          [p.decadeName && `大限 · ${p.decadeName}`, `流年 · ${p.annualName}`].filter(Boolean).join('　'),
          'dynamic',
        ),
      );
    }
    button.onclick = () => choosePalace(p.branch, true);
    return button;
  }

  function drawInsight() {
    const { combo, relations, layers, check, limit } = explain(view);
    el('insight-title').textContent = `本命${view.focus.name} · ${view.focus.gz} · ${view.flow.year} 年`;
    const block = (label, ...lines) => {
      const part = node('div');
      part.append(node('strong', label), ...lines.map(line => node('p', line)));
      return part;
    };
    el('notes').replaceChildren(
      block('星曜组合', combo), block('三方四正', relations),
      block('四化联动', layers), block('如何核验', check, limit),
    );
  }

  function draw() {
    view = selectView(model, state);
    const { focus, allies, opposite } = view;
    board.innerHTML = poster(view, true);
    el('links').replaceChildren(
      related(focus, '本宫'),
      ...allies.map(p => related(p, '三方')),
      related(opposite, '对宫'),
    );
    drawInsight();
  }

  function choosePalace(branch, keyboard) {
    state.branch = branch;
    draw();
    if (keyboard) board.querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
  }

  function activate(event) {
    const cell = event.target.closest('[data-branch]');
    if (!cell) return;
    const keyboard = event.type === 'keydown';
    if (keyboard && event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    choosePalace(cell.dataset.branch, keyboard);
  }
  board.addEventListener('click', activate);
  board.addEventListener('keydown', activate);
  el('home').onclick = () => choosePalace(model.life);

  function chooseYear(year) {
    state.year = year;
    draw();
    const { flow, decadePalace, annualPalace } = view;
    for (const button of el('years').children) {
      button.setAttribute('aria-pressed', String(Number(button.value) === flow?.year));
    }
    const summary = el('summary');
    summary.replaceChildren();
    const summaryLink = (label, palace) => {
      const button = node('button', `${label} · ${palace.name} ${palace.gz} ›`);
      button.onclick = () => choosePalace(palace.branch);
      return button;
    };
    summary.append(node('strong', `${flow.year} ${flow.gz}　${flow.age} 虚岁`));
    if (decadePalace) summary.append(summaryLink('限', decadePalace));
    summary.append(summaryLink('年', annualPalace));
    refreshHistory(historyFor(model, flow.year));
  }

  function choosePeriod(index, year) {
    state.period = index;
    picker.value = String(index);
    el('prev').disabled = index <= 0;
    el('next').disabled = index >= model.periods.length - 1;
    const years = model.periods[index].years;
    el('years').replaceChildren(
      ...years.map(y => {
        const button = node('button', y.year);
        button.value = y.year;
        button.append(node('small', y.gz));
        button.onclick = () => chooseYear(y.year);
        return button;
      }),
    );
    chooseYear(year ?? years[0].year);
  }
  model.periods.forEach((p, i) => picker.add(new Option(p.label, i)));
  picker.onchange = () => choosePeriod(Number(picker.value));
  el('prev').onclick = () => choosePeriod(state.period - 1);
  el('next').onclick = () => choosePeriod(state.period + 1);
  el('reset').onclick = () =>
    choosePeriod(
      model.periods.findIndex(p => p.years.some(y => y.year === model.target)),
      model.target,
    );

  bindChartExport(el('share'), el('notice'), shareCard, { share: true });
  bindChartExport(el('save'), el('notice'), () => ({
    name: `紫微斗数-${view.focus.name}-${view.flow.year}`,
    svg: poster(view),
  }));
  el('reset').onclick();
}
// Never reuse a Bazi year boundary or derive new Ziwei markings in the viewer.
function ziweiHistory(model, year) {
  function lookup(selected) {
    const period = model.periods.find(p => p.years.some(y => y.year === selected));
    if (!period) return null;
    const row = period.years.find(y => y.year === selected);
    const palace = branch => model.palaces.find(p => p.branch === branch).name;
    const decade = period.decade ? `大限命宫在本命${palace(period.decade.branch)}` : period.label;
    const facts = `${row.gz}流年 · 流年命宫在本命${palace(row.branch)} · ${decade}`;
    return { canJump: true, facts };
  }
  return { year, lookup, source: `证据来源：本盘年运表与十二宫。${model.policy}。` };
}
module.exports = { mount, ziweiHistory };
