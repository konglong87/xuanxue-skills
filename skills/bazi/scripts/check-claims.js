'use strict';
const { runJsonCli } = require('../../_shared/json-cli');
const { isPlainObject } = require('../../_shared/lib/objects');
const { analyze, validateClaims } = require('../lib/analyze');
function checkClaims(payload) {
  if (!isPlainObject(payload) || !isPlainObject(payload.birth) || !Object.hasOwn(payload, 'claims') ||
    Object.keys(payload).length !== 2) throw new Error('只能提供 birth 和 claims，请勿传入报告或外部证据索引');
  if (!Number.isInteger(payload.birth.targetYear)) throw new Error('复核必须明确 birth.targetYear');
  const result = analyze(payload.birth);
  if (result.status !== 'ready') throw new Error('出生资料不完整，无法复核');
  const claims = validateClaims(result, payload.claims);
  return { status: 'verified', count: claims.length, scope: claims[0].id.split(':')[0],
    note: '只验证所选结构化字段与本次计算一致，不验证自由文本、因果推断或现实事件。' };
}
function run(args) {
  return runJsonCli(payload => {
    if (args.length) throw new Error('请从标准输入传入 birth 和 claims');
    return checkClaims(payload);
  });
}
if (require.main === module) run(process.argv.slice(2));
module.exports = { run, checkClaims };
