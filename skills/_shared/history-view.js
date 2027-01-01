'use strict';
const { ASSESSMENTS, DOMAINS, MAX_CHECKS, YEAR_RANGE } = require('./history-check');

// The offline page gets neither the original checks nor any future fields added to them.
function projectHistory(result) {
  const checks = result?.history?.checks;
  if (!Array.isArray(checks)) return [];
  const [min, max] = YEAR_RANGE;
  return checks.slice(0, MAX_CHECKS).filter(row =>
    Number.isInteger(row?.year) && row.year >= min && row.year <= max &&
    DOMAINS.includes(row.domain) && ASSESSMENTS.includes(row.assessment)
  ).map(({ year, domain, assessment }) => ({ year, domain, assessment }));
}

// Embedded via toString(): all display rules are local, all calculations come from the active plan.
function renderHistory(root, rows, view, onYear) {
  root.hidden = !rows?.length;
  if (root.hidden) {
    root.replaceChildren();
    return;
  }
  const domains = { career: '事业', relationship: '关系', study: '学习', resource: '资源', health: '健康', other: '其他' };
  const marks = { support: '支持', counter: '反例', mixed: '混合', unknown: '未知' };
  const doc = root.ownerDocument;
  function node(tag, text, className) {
    const item = doc.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  const grouped = new Map();
  for (const { year, domain, assessment } of rows) {
    if (!grouped.has(year)) grouped.set(year, []);
    grouped.get(year).push(`${domains[domain]} · ${marks[assessment]}`);
  }
  const list = node('ol');
  let selected;
  for (const [year, labels] of [...grouped].sort(([a], [b]) => a - b)) {
    // Never fall back to the selected year for an unavailable historical record.
    const entry = view.lookup(year);
    const canJump = entry?.canJump;
    const date = node(canJump ? 'button' : 'span', `${year} 年`, 'historyYear');
    if (canJump) {
      date.type = 'button';
      date.setAttribute('aria-label', `查看 ${year} 年岁运`);
      date.setAttribute('aria-pressed', String(view.year === year));
      date.onclick = () => onYear(year);
      if (view.year === year) selected = date;
    }
    const item = node('li');
    const user = node('div', null, 'historyMarks');
    user.append(node('small', '用户标记'), ...labels.map(label => node('b', label)));
    const facts = node('div', null, 'historyFacts');
    facts.append(node('small', '命盘计算'), node('span', entry?.facts || '本盘未列该年流年，计算依据未知。'));
    item.append(date, user, facts);
    list.append(item);
  }
  const limit = '推断边界：领域和标记由用户提供。命盘关系不能证明现实事件。标记为支持时，也请核对反例。';
  const restoreFocus = root.contains(doc.activeElement);
  root.replaceChildren(node('h2', '历史回溯'), node('p', view.source), list, node('p', limit));
  if (restoreFocus) selected?.focus({ preventScroll: true });
}

module.exports = { projectHistory, renderHistory };
