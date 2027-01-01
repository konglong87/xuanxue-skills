'use strict';
const { deepFreeze } = require('../_shared/objects');
const { JIE12 } = require('./jieqi');

// Only the two Jie can bound a Bazi solar month. Keep other discrepancies for the audit.
const DIFFERENCES = deepFreeze([
  ['小雪', '1912-11-23', '1912-11-22'], ['秋分', '1913-09-24', '1913-09-23'],
  ['大雪', '1917-12-07', '1917-12-08'], ['白露', '1927-09-08', '1927-09-09'],
  ['夏至', '1928-06-21', '1928-06-22'], ['大寒', '1979-01-21', '1979-01-20'],
].map(([term, hko, local]) => ({ term, hko, local })));
const MONTH_EDGES = DIFFERENCES.filter(row => JIE12.includes(row.term));
function monthRisk(date) {
  const row = MONTH_EDGES.find(r => date === r.hko || date === r.local);
  if (!row) return {};
  const message = `${row.term}交节日期存在分歧：香港天文台年表为 ${row.hko}，内联历法为 ${row.local}。` +
    '本盘仍按内联时刻换月。交节附近的月柱和起运请先核验。';
  return { termRisk: { ...row, message } };
}
module.exports = { DIFFERENCES, monthRisk };
