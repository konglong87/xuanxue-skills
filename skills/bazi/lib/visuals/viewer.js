'use strict';
// This function is bundled as plain JS into each offline document. No birth data or network calls.
function mount(helpers, model, initial) {
  const { bindChartExport, shareCard, selectView, poster, renderNatal, renderTimeline, atlas,
    monthView, renderMonths, bindHistory, baziHistory, longPoster } = helpers;
  const el = (id) => document.getElementById(id);
  const state = { plan: 0, method: 0, year: model.target, mode: initial };
  const dialog = el('options');
  let view, selection;
  const refreshHistory = bindHistory(model.history, reviewYear);
  function showMonth(month = 0, day = 0, focus) {
    selection = monthView(model.calendar, view, month, day);
    el('jumpMonths').hidden = !selection;
    renderMonths(selection, view, el, node, showMonth);
    if (focus === 'months') el(focus).querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
    if (focus === 'dayPick') el(focus).focus({ preventScroll: true });
  }
  function reviewYear(year) {
    choose(year);
    el('evidence').open = true;
    el('layers').scrollIntoView({ block: 'start' });
    el('evidence').querySelector('summary').focus({ preventScroll: true });
  }
  function node(tag, label, className) {
    const n = document.createElement(tag);
    if (label != null) n.textContent = label;
    if (className) n.className = className;
    return n;
  }
  function coloredPair(row) {
    const pair = node('strong');
    [...row.gz].forEach((value, index) => {
      const char = node('span', value);
      char.style.setProperty('--element', model.colors[row.elements[index]]);
      pair.append(char);
    });
    return pair;
  }
  function cell(row, decade) {
    const selected = row === (decade ? view.period : view.flow);
    const button = node('button');
    button.setAttribute('aria-pressed', String(selected));
    const date = decade ? `${row.from}–${row.to}` : String(row.year);
    const age = decade ? `${row.age}–${row.endAge}岁` : `${row.age}岁`;
    button.setAttribute('aria-label', `${date} ${row.gz} ${age} ${row.god}`);
    button.append(
      node('span', date, 'date'),
      coloredPair(row),
      node('span', row.god, 'god'),
      node('span', age, 'age'),
    );
    button.onclick = () => {
      if (!selected) choose(decade ? focusYear(row) : row.year, decade ? 'decades' : 'years');
    };
    return button;
  }
  function focusYear(period) {
    return period.years.includes(model.target) ? model.target : period.from;
  }
  function summary() {
    const { flow, plan } = view;
    const year = node('div', null, 'chosen');
    year.append(
      node('b', `${flow.year} 年`),
      node('span', `${flow.gz}流年${flow.age ? ` · 虚岁 ${flow.age}` : ''}`),
    );
    const facts = [
      ['天干十神', flow.god],
      ['干支五行', [...flow.gz].map((c, i) => c + flow.elements[i]).join(' · ')],
      ['纳音', flow.sound],
      ['与日支关系', flow.links.join('、') || '无列示关系'],
    ].map(([key, value]) => {
      const item = node('div');
      item.append(node('span', key), node('b', value));
      return item;
    });
    el('focus').replaceChildren(year, ...facts);
    const interval = view.period
      ? `属于 ${view.period.from}–${view.period.to} 年的${view.period.gz}大运`
      : view.note;
    el('guide').textContent =
      `当前查看 ${flow.year} ${flow.gz}年，${interval}。${view.method.label}，${plan.boundary} 换日。`;
    el('alert').hidden = !plan.warnings.length && !view.hasAlternate;
    el('alert').textContent = [
      ...plan.warnings,
      view.hasAlternate ? `换日分歧：当前按 ${plan.boundary}，可在「排盘口径」切换对照盘。` : '',
    ].join(' ');
  }
  function showInterpretation({ overlay, flow }) {
    const panel = el('interpret');
    panel.replaceChildren();
    if (!overlay) return;
    const rows = node('div', null, 'reasons');
    for (const [id, witness] of overlay.signals) {
      const [meaning, limit] = model.guide[id];
      const card = node('article');
      card.append(node('b', id), node('p', witness), node('p', meaning), node('p', `复核：${limit}`, 'limit'));
      rows.append(card);
    }
    const question = node('div', null, 'question');
    question.append(node('b', `对照经历 · ${flow.god}`),
      node('span', `${model.questions[flow.god]}再找一个相反的例子。`));
    panel.append(rows, question);
  }
  function showLayers() {
    const { flow, overlay, period, note } = view;
    showInterpretation(view);
    el('evidence').hidden = !overlay;
    el('layerYear').textContent = `${period ? period.gz + '大运' : note} · ${flow.year} ${flow.gz}`;
    el('layerLinks').replaceChildren(...(overlay?.links || []).map(([a, b, label]) => {
      const row = node('div');
      row.append(node('span', a), node('b', label), node('span', b));
      return row;
    }));
    el('formations').replaceChildren(...(overlay?.groups || []).map(text => node('p', text)));
    el('layerNote').textContent = overlay
      ? `核对 ${overlay.count} 组柱位，仅列有标记的关系。${overlay.links.length ? '' : '未见所列合冲刑害等关系。'}三合、三会只列原局之外新凑齐的三支，不表示必然合化。`
      : '目标年早于出生年，不对照个人岁运。';
  }
  function choose(year, focus) {
    const sameYear = year === view?.flow.year;
    const month = sameYear && selection ? selection.months.indexOf(selection.month) : 0;
    const day = sameYear && selection ? selection.day.start : null;
    state.year = year;
    view = selectView(model, state);
    const { method, plan, period, years, note } = view;
    const index = method.periods.indexOf(period);
    el('pillars').replaceChildren(
      ...plan.pillars.map((p) => {
        const item = node('div');
        item.append(node('span', p.name), node('b', p.gz));
        return item;
      }),
    );
    el('profile').textContent =
      `日主 ${plan.master}　·　${method.direction}　·　${method.periods[0].age} 虚岁起运`;
    el('range').textContent = period ? `${period.gz}大运　${period.from}–${period.to}` : note;
    el('decades').replaceChildren(...method.periods.map((p) => cell(p, true)));
    el('years').replaceChildren(...years.map((y) => cell(y, false)));
    if (!period) el('years').append(node('p', `${year} 年${note}，请选择上方大运查看对应流年。`));
    el('prev').disabled = index === 0 || (!period && year < method.periods[0].from);
    el('next').disabled = index === method.periods.length - 1 || (!period && year > method.periods.at(-1).to);
    summary();
    showLayers();
    showMonth(month, day);
    el('parameters').textContent = `岁序 v${model.version} · 本命按${plan.solar ? '真太阳时' : '民用时间'}排日时 · ${plan.boundary} 换日 · ${method.direction} · ${method.label}。`;
    refreshHistory(baziHistory(view));
    if (state.mode === 'natal') renderNatal(view, el, node);
    else renderTimeline(view, state.mode, el, node, choose);
    if (focus) el(focus).querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }
  function step(direction) {
    const { period, method } = view;
    const index = method.periods.indexOf(period);
    const destination = period ? method.periods[index + direction] : method.periods.at(direction > 0 ? 0 : -1);
    if (destination) choose(focusYear(destination));
  }
  const modes = ['cycles', 'life', 'career', 'natal'];
  function switchView(mode) {
    state.mode = mode;
    el('cycles').hidden = mode === 'natal';
    el('natal').hidden = mode !== 'natal';
    el('legend').hidden = mode === 'life';
    for (const name of modes) el(name + 'Tab').setAttribute('aria-pressed', String(name === mode));
    el('title').textContent = el(mode + 'Tab').textContent;
    choose(state.year);
  }
  for (const mode of modes) el(mode + 'Tab').onclick = () => switchView(mode);
  el('lifeTarget').onclick = () => choose(model.target);
  el('prev').onclick = () => step(-1);
  el('next').onclick = () => step(1);
  el('target').onclick = () => choose(model.target);
  el('settings').onclick = () => {
    const { plan, hasAlternate } = view;
    el('method').replaceChildren(
      ...plan.methods.map((m, i) => new Option(`${m.label} · ${m.periods[0].from} 年起`, i)),
    );
    el('plan').replaceChildren(
      ...model.boundaries.map((boundary, i) => new Option(`${boundary} 换日 · 日柱 ${(model.plans[i] || plan).pillars[2].gz}`, boundary)),
    );
    el('method').value = String(state.method);
    el('plan').value = plan.boundary;
    el('policy').textContent =
      `${plan.solar ? '真太阳时' : '民用时间'}排日时。` +
      (hasAlternate ? '换日规则会改变此盘的日柱与十神。' : '本例两种换日口径的四柱相同，但流日分段不同。');
    dialog.showModal();
  };
  el('dismiss').onclick = () => dialog.close();
  el('apply').onclick = () => {
    state.boundary = el('plan').value;
    state.plan = view.hasAlternate ? model.boundaries.indexOf(state.boundary) : 0;
    state.method = Number(el('method').value);
    dialog.close();
    const keep = Object.hasOwn(model.plans[state.plan].years, state.year);
    choose(keep ? state.year : model.target);
  };
  const snapshot = () => ({
    name: `${el('title').textContent}-${state.mode === 'natal' ? view.plan.master : view.flow.year + '-' + view.flow.gz}`,
    svg: ['life', 'career'].includes(state.mode) ? atlas(view, el('art').src, state.mode)
      : poster(view, el('art').src, state.mode === 'natal'),
  });
  bindChartExport(el('share'), el('feedback'), () => shareCard(state.mode), { share: true });
  bindChartExport(el('save'), el('feedback'), snapshot);
  bindChartExport(el('saveLong'), el('feedback'), () => {
    const { name, svg } = snapshot();
    return { name: `${name}-${selection.month.term}-${selection.day.gz}日-长图`,
      svg: longPoster(svg, selection, view, model.version), scale: 1.5 };
  });
  el('legend').append(
    ...Object.entries(model.colors).map(([element, color]) => {
      const label = node('span', element);
      label.style.setProperty('--element', color);
      return label;
    }),
  );
  switchView(initial);
}
module.exports = { mount };
