'use strict';
// Shared with the blind A/B evaluator. No task identifiers or benchmark-specific hints.
const EVIDENCE_GUIDE = [
  '先按人物、领域、换日或年界、层级、时段逐项筛选证据。不同口径不得互相支持或反驳。',
  '只引用直接覆盖该字段的记录。区间含起点、不含终点，缺少下一段不能从上一段结束推出下一段的值。',
  '分别核对全部支持和反证；同条件下互斥值作反证，同时存在正反证据要保留冲突，不按票数裁决。',
  '标记只说明个人判断，命盘只说明计算结果。没有直接证据时保持未知，不补写现实事件。',
].join('');
module.exports = { EVIDENCE_GUIDE };
