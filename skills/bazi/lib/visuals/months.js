'use strict';
const debug = require('node:util').debuglog('xuanxue');
const { flowCalendar, JIE12 } = require('../../../../core/calendar');
const { supportsFlowYear } = require('../../../../core/calendar/flow-calendar');
const { JIAZI, shiShen, relation } = require('../../../../core/ganzhi');

// Store public term clocks once per year, shared across all charts and schools.
// UTC methods carry wall-clock fields only; never apply the browser's local zone.
function calendarIndex(plans) {
  const years = new Set(plans.flatMap(plan => Object.values(plan.years).filter(f => f.age).map(f => f.year)));
  const clock = stamp => Date.parse(stamp.replace(' ', 'T') + 'Z');
  const byYear = {};
  for (const year of [...years].sort((a, b) => a - b)) {
    if (!supportsFlowYear(year)) continue;
    byYear[year] = flowCalendar(year).months.map(({ start, end, gz, firstDay, termRisk }) =>
      ({ start: clock(start), end: clock(end), gz, firstDay, ...(termRisk && { notice: termRisk.message }) }));
  }
  debug('bazi: term calendars years=%d plans=%d', years.size, plans.length);
  return { terms: [...JIE12], cycle: [...JIAZI], byYear };
}

function flowFacts(day) {
  return Object.fromEntries(JIAZI.map(gz => [gz, {
    god: shiShen(day[0], gz[0]), links: relation(day[1], gz[1]).join('、') || '无列示关系',
  }]));
}

// Serialized into the offline viewer. Intersect each traditional day with the selected
// solar month so that the two fragments of a term day never cross a month boundary.
function monthView(calendar, view, monthIndex = 0, dayIndex = 0) {
  const { plan, flow } = view;
  const rows = calendar.byYear[flow.year];
  if (!flow.age || !rows) return null;
  const stamp = ms => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  const months = rows.map(({ start, end, gz }, i) => ({
    term: calendar.terms[i], gz, start: stamp(start), end: stamp(end), ...plan.flowFacts[gz],
  }));
  const month = months[monthIndex];
  const { start, end, firstDay } = rows[monthIndex];
  const oneDay = 86400000;
  const advance = plan.boundary === '23:00' ? 3600000 : 0;
  const base = Math.floor(start / oneDay) * oneDay;
  const anchor = calendar.cycle.indexOf(firstDay);
  const days = [];
  for (let i = 0; base + i * oneDay - advance < end; i++) {
    const from = base + i * oneDay - advance;
    if (from + oneDay <= start) continue;
    const gz = calendar.cycle[(anchor + i) % calendar.cycle.length];
    days.push({ gz, start: stamp(Math.max(start, from)), end: stamp(Math.min(end, from + oneDay)), ...plan.flowFacts[gz] });
  }
  // Changing schools preserves the inspected instant, not the ordinal of a partial day.
  const day = typeof dayIndex === 'string' ? days.find(d => d.start <= dayIndex && dayIndex < d.end) : days[dayIndex];
  const notice = rows[monthIndex].notice || rows[monthIndex + 1]?.notice;
  return { months, month, days, day: day || days[0], ...(notice && { notice }) };
}

function renderMonths(selection, view, el, node, onSelect) {
  el('monthSection').hidden = !selection;
  if (!selection) return;
  const { months, month, days, day } = selection;
  const { plan, flow } = view;
  el('monthYear').textContent = `${flow.year} ${flow.gz}年`;
  el('months').replaceChildren(...months.map((m, i) => {
    const btn = node('button');
    btn.setAttribute('aria-pressed', String(month === m));
    btn.setAttribute('aria-label', `${m.term} ${m.gz}月 ${m.start} 起`);
    btn.append(node('span', m.term), node('b', m.gz), node('small', `${i === months.length - 1 ? '次年 ' : ''}${m.start.slice(5, 10)}`));
    btn.onclick = () => onSelect(i, 0, 'months');
    return btn;
  }));
  function interval(id, row) {
    el(id).replaceChildren(node('span', `${row.start} 起`), node('span', `${row.end} 前`));
  }
  const explain = (row, unit) => `${unit}干${row.gz[0]}对日主${plan.master[0]}为${row.god}，${unit}支${row.gz[1]}与本命日支${plan.pillars[2].gz[1]}：${row.links}。`;
  el('monthName').textContent = `${month.term} · ${month.gz}月`;
  interval('monthSpan', month);
  el('monthFacts').textContent = [explain(month, '月'), selection.notice].filter(Boolean).join(' ');
  const picker = el('dayPick');
  picker.replaceChildren(...days.map((d, i) => new Option(`${d.start.slice(5)} 起 · ${d.gz}日`, i)));
  picker.value = String(days.indexOf(day));
  picker.onchange = () => onSelect(months.indexOf(month), Number(picker.value), 'dayPick');
  interval('daySpan', day);
  el('dayFacts').textContent = explain(day, '日');
  el('dayRule').textContent = `固定 UTC+8，${plan.boundary} 换日。首尾只列本节月内的时段，结束时刻归入下一段。`;
}
module.exports = { calendarIndex, flowFacts, monthView, renderMonths };
