'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { reviewMatrix } = require('./matrix-review');
const { METRIC } = require('./score');
const OUTCOMES = Object.freeze({ corrected:'纠正', regressed:'退步', bothWrong:'都错', missing:'缺答', bothCorrect:'都对' });
const METRICS = Object.freeze({ [METRIC.FACT]:'四柱字段', [METRIC.SCHOOL]:'口径与整盘', [METRIC.PAIR]:'单变量对照',
  [METRIC.VERDICT]:'证据判断', [METRIC.CITE]:'引用', [METRIC.COUNTER]:'反证', [METRIC.ABSTAIN]:'无依据拒断' });
const escape = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const ratio = ({passed,total}) => `${passed}/${total}`;
const table = (head, rows) => `<table><thead><tr>${head.map(s=>`<th scope="col">${s}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
const row = cells => `<tr>${cells.map((s,i)=>i ? `<td>${s}</td>` : `<th scope="row">${s}</th>`).join('')}</tr>`;
function summary(r, i) {
  const { comparable:c, final:{facts:f}, received, slots } = r;
  const paired = c.total ? `${c.blind}/${c.total} → ${c.assisted}/${c.total}` : '没有可比字段';
  return `<section><h2><a href="#m${i}">${escape(r.model)}</a></h2>
    <p>两组都答了的四柱字段 · 裸答 → 辅助</p><strong>${paired}</strong>
    <div class="bar">${Object.keys(OUTCOMES).map(k=>`<i class="${k}" style="flex:${f[k].length}"></i>`).join('')}</div>
    <p>${Object.entries(OUTCOMES).map(([k,text])=>`<span class="${k}">${text} ${f[k].length}</span>`).join(' ')}</p>
    <p>有效答卷 ${received}/${slots}　·　重试恢复 ${r.recovered} 份　·　共 ${r.calls} 次调用</p></section>`;
}
function scores({initial,final}) {
  const cells = Object.entries(METRICS).map(([k,label]) => row([label, ...[initial,final].flatMap(r =>
    [ratio(r.blind.metrics[k]), ratio(r.assisted.metrics[k])])]));
  return table(['固定分母','首轮裸答','首轮辅助','最终裸答','最终辅助'],cells);
}
function fieldTable(fields) {
  const answer = v => v === null ? '—' : escape(v);
  return table(['题号 / 字段','参考','裸答','辅助','对照'], fields.map(f=>row([
    `${f.id} · ${f.field}<small>${f.label}</small>`, escape(f.expected), answer(f.blind), answer(f.assisted),
    `<span class="${f.outcome}">${OUTCOMES[f.outcome]}</span>`])));
}
function detail(r, i) {
  const changed = r.fields.filter(f=>f.outcome !== 'bothCorrect');
  const ok = r.fields.filter(f=>f.outcome === 'bothCorrect');
  const failures = r.exceptions.map(e=>row([escape(e.id),e.arm === 'blind' ? '裸答':'辅助',e.outcomes.map(escape).join(' → ')]));
  return `<article id="m${i}"><h2>${escape(r.model)}</h2>${scores(r)}
    <h3>需复核的字段 · ${changed.length}</h3>${changed.length ? fieldTable(changed) : '<p>四柱字段全部一致且正确。</p>'}
    ${ok.length ? `<details><summary>展开其余 ${ok.length} 个两组都对的字段</summary>${fieldTable(ok)}</details>` : ''}
    <h3>缺答与重试</h3>${failures.length ? table(['题号','组别','按时间排列的结果'],failures) : '<p>首轮全部有效。</p>'}</article>`;
}
function render(matrix) {
  const reports = reviewMatrix(matrix);
  const css = fs.readFileSync(path.join(__dirname,'matrix-report.css'),'utf8');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>四柱字段对照 · hard-v1</title><style>${css}</style></head>
<body><header>岁序　 /　 XUANXUE BENCH　 ·　 HARD-V1</header><main><h1>排盘辅助改变了哪些答案？</h1>
<p>每个模型答同一组 14 题，裸答与辅助交替先后。12 道排盘题共 48 个字段；另 2 道证据题的两组提示完全相同，作为对照。</p>
<div class="grid">${reports.map(summary).join('')}</div>
<p>上方只比较双方均有有效答卷的字段。下表按固定分母计分，缺答不得分；“—”表示未收到有效答案，不能算作纠正或退步。各指标不相加。</p>
${reports.map(detail).join('')}<footer>只测虚构题的事实保真与证据引用，不是现实事件预测率。路由标签不等于已独立确认的底层模型身份。</footer></main></body></html>`;
}
if (require.main === module) {
  try {
    if (process.argv.length !== 3) throw new Error();
    console.log(render(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
  } catch {
    console.error('请提供可复核的完整 hard-v1 矩阵：node scripts/benchmark/matrix-report.js matrix.json');
    process.exitCode = 2;
  }
}
module.exports = { render };
