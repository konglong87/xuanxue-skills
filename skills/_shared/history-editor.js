'use strict';
const { RULES, validateHistory } = require('./history-check');
const { isPlainObject } = require('./lib/objects');
const { renderHistory } = require('./history-view');

// One private, in-memory working copy per viewer. A failed operation never commits partial rows.
function createJournal(initial, rules, validate, plain) {
  const normalize = value => validate(value, rules, plain);
  let snapshot = normalize({ checks: initial });
  const key = row => `${row.year}:${row.domain}`;
  function update(row, remove = false) {
    const [valid] = normalize({ checks: [row] }).checks;
    const checks = snapshot.checks.filter(r => key(r) !== key(valid));
    if (!remove) checks.push(valid);
    snapshot = normalize({ checks });
  }
  function parse(text) {
    let value;
    try { value = JSON.parse(text); } catch { throw new Error('不是有效的回溯 JSON'); }
    return normalize(value);
  }
  function restore(text) {
    snapshot = parse(text);
  }
  function compare(text) {
    // Missing is distinct from an explicit “unknown” assessment.
    const pairs = new Map();
    function pairFor(row) {
      const id = key(row);
      if (!pairs.has(id)) pairs.set(id, { year: row.year, domain: row.domain, before: null, after: null });
      return pairs.get(id);
    }
    for (const row of parse(text).checks) pairFor(row).before = row.assessment;
    for (const row of snapshot.checks) pairFor(row).after = row.assessment;
    const groups = { added: [], changed: [], removed: [], unchanged: [] };
    const domains = Object.keys(rules.domains);
    const sorted = [...pairs.values()].sort((a, b) =>
      a.year - b.year || domains.indexOf(a.domain) - domains.indexOf(b.domain));
    for (const pair of sorted) {
      if (pair.before === null) groups.added.push(pair);
      else if (pair.after === null) groups.removed.push(pair);
      else if (pair.before === pair.after) groups.unchanged.push(pair);
      else groups.changed.push(pair);
    }
    return groups;
  }
  return { update, restore, compare, rows: () => snapshot.checks.map(r => ({ ...r })),
    serialize: () => JSON.stringify(snapshot, null, 2) };
}

function renderComparison(root, groups, { domains, marks }) {
  const labels = { added: '新增', changed: '变更', removed: '移除', unchanged: '不变' };
  function node(tag, text) {
    const item = root.ownerDocument.createElement(tag);
    item.textContent = text;
    return item;
  }
  const counts = node('div', '');
  const list = node('ul', '');
  for (const [kind, label] of Object.entries(labels)) {
    counts.append(node('span', `${label} ${groups[kind].length}`));
    for (const { year, domain, before, after } of groups[kind]) {
      const item = node('li', `${label} · ${year} 年 ${domains[domain]}`);
      item.append(node('span', `${marks[before] ?? '未标记'} → ${marks[after] ?? '未标记'}`));
      list.append(item);
    }
  }
  root.replaceChildren(counts, list.childElementCount ? list : node('p', '旧版和当前都没有标记。'));
}

function bindEditor(initial, onYear, rules, validate, plain, journalFor, render, showComparison) {
  const journal = journalFor(initial, rules, validate, plain);
  const get = name => document.getElementById('history' + name);
  const year = get('Year'), domain = get('Domain'), mark = get('Mark'), notice = get('Status');
  const input = get('Input'), comparison = get('Comparison');
  const [min, max] = rules.years;
  let current;
  function options(picker, fields) {
    for (const [id, label] of Object.entries(fields)) picker.add(new Option(label, id));
  }
  options(domain, rules.domains);
  options(mark, rules.marks);
  const row = () => ({ year: Number(year.value), domain: domain.value, assessment: mark.value });
  function selectRecord() {
    const selected = row();
    const saved = journal.rows().find(r => r.year === selected.year && r.domain === selected.domain);
    mark.value = saved?.assessment || '';
    get('Save').textContent = saved ? '更新标记' : '添加标记';
    get('Remove').disabled = !saved;
    get('Save').disabled = !mark.value;
    notice.textContent = '';
  }
  function refresh(view) {
    const changed = current?.year !== view.year;
    current = view;
    const rows = journal.rows();
    const counts = Object.entries(rules.marks).map(([k, label]) => `${label} ${rows.filter(r => r.assessment === k).length}`);
    get('Count').textContent = rows.length ? counts.join(' · ') : '暂无标记';
    get('Export').disabled = !rows.length;
    if (changed) year.value = view.year >= min && view.year <= max ? view.year : '';
    selectRecord();
    render(get('Review'), rows, view, onYear, rules);
  }
  function clearComparison() {
    comparison.replaceChildren();
    notice.textContent = '';
  }
  function commit(action, message) {
    clearComparison();
    try {
      action();
      refresh(current);
      notice.textContent = `${message}。仅本页有效，离开前请导出。`;
    } catch (error) { notice.textContent = error.message; }
  }
  year.oninput = domain.onchange = selectRecord;
  mark.onchange = () => { get('Save').disabled = !mark.value; };
  get('Save').onclick = () => commit(() => journal.update(row()), '标记已保存');
  get('Remove').onclick = () => commit(() => journal.update(row(), true), '标记已移除');
  get('Export').onclick = () => {
    const blob = new Blob([journal.serialize()], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'history.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    notice.textContent = '已生成 history.json，仅包含版本与回溯标记，请私密保管。';
  };
  input.oninput = clearComparison;
  get('Compare').onclick = () => {
    clearComparison();
    try { showComparison(comparison, journal.compare(input.value), rules); }
    catch (error) { notice.textContent = error.message; }
  };
  get('Import').onclick = () => commit(() => {
    journal.restore(input.value);
    input.value = '';
  }, '已替换本页标记');
  return refresh;
}

function editorSource() {
  return `(initial, onYear) => (${bindEditor})(initial, onYear, ${JSON.stringify(RULES)}, ${validateHistory}, ${isPlainObject}, ${createJournal}, ${renderHistory}, ${renderComparison})`;
}
function editorHTML() {
  const [min, max] = RULES.years;
  return `<section id="historyEditor"><div class="journalHead"><h2>回溯标记</h2><span id="historyCount"></span></div>
<p>记录你的判断，不代表事件已被验证。仅在当前页面暂存，刷新前请导出。</p>
<div class="journalFields"><label>年份<input id="historyYear" type="number" min="${min}" max="${max}" placeholder="${min}–${max}"></label>
<label>领域<select id="historyDomain"></select></label><label>个人判断<select id="historyMark"><option value="">请选择</option></select></label>
<button id="historySave" disabled>添加标记</button></div>
<div class="journalActions"><button id="historyRemove" disabled>移除标记</button><button id="historyExport" disabled>导出标记</button></div>
<details><summary>导入已有标记或对比版本</summary><p>粘贴旧版 history.json，最多 ${RULES.max} 条。对比不改动本页标记。确认替换会覆盖全部标记，不改写静态报告。</p>
<textarea id="historyInput" aria-label="回溯 JSON" maxlength="16384" spellcheck="false" autocomplete="off" placeholder='{"version":1,"checks":[]}'></textarea>
<div class="journalVersions"><button id="historyCompare" aria-controls="historyComparison">对比当前标记</button>
<button id="historyImport">确认替换全部标记</button></div>
<p>旧版 → 当前：按年份和领域对比个人标记，不代表预测准确率。</p>
<div id="historyComparison" aria-live="polite"></div></details><p role="status" id="historyStatus"></p></section>
<section id="historyReview" hidden></section>`;
}
module.exports = { createJournal, editorSource, editorHTML };
