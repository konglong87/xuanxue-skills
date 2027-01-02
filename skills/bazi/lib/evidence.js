'use strict';

const debug = require('node:util').debuglog('xuanxue');
const { PILLARS, WUXING_OF_GAN } = require('../../../core/ganzhi/constants');
const { deepFreeze, isPlainObject } = require('../../_shared/lib/objects');
const { assertChartSnapshot } = require('../../_shared/research');
const { structureFor } = require('./structure');
const { targetLayers } = require('./layers');

const ELEMENTS = Object.freeze([...new Set(Object.values(WUXING_OF_GAN))]);
const CLAIM_KEYS = Object.freeze(['id', 'source', 'field', 'value']);
const MAIN = Object.freeze({ key: 'main', label: '主盘', chart: 'calculation', structure: 'structure', layers: 'layers' });
const ALTERNATE = Object.freeze({ key: 'alternate', label: '对照盘', chart: 'alternateCalculation', structure: 'alternateStructure', layers: 'alternateLayers' });

// Only these projections name fields. External names never drive a property/path lookup.
function project(scope, chart, structure, layers) {
  const { 四柱结果: pillars, 命盘详情: details, 目标流年: year } = chart;
  const boundary = pillars.采用规则.dayBoundary;
  if (structure.换日 !== boundary || structure.日主.天干 !== pillars.日[0] ||
      details.日主.天干 !== pillars.日[0] || structure.月令.月支 !== pillars.月[1]) {
    throw new Error(`${scope.label}结构与四柱不一致`);
  }
  const pick = (source, data, field, label) => {
    const value = data[field];
    const scalar = (typeof value === 'string' && value.length > 0) || Number.isSafeInteger(value) || typeof value === 'boolean';
    if (!Object.hasOwn(data, field) || !scalar) {
      throw new Error(`缺少标量证据：${source}.${field}`);
    }
    const id = `${scope.key}:${boundary}:${source}.${field}`;
    return { label, claim: { id, source, field, value } };
  };
  const raw = `${scope.chart}.四柱结果`;
  const detail = `${scope.chart}.命盘详情`;
  const annual = `${scope.chart}.目标流年`;
  const facts = {
    policy: [
      pick(`${raw}.采用规则`, pillars.采用规则, 'dayBoundary', '换日点'),
      pick(`${raw}.采用规则`, pillars.采用规则, 'useTrueSolar', '真太阳时'),
    ],
    pillars: PILLARS.map(k => pick(raw, pillars, k, `${k}柱`)),
    day: ['天干', '五行', '阴阳'].map(k => pick(`${detail}.日主`, details.日主, k, `日主${k}`)),
    gods: PILLARS.map(k => pick(`${detail}.四柱.${k}`, details.四柱[k], '天干十神', `${k}干十神`)),
    counts: ELEMENTS.map(k => pick(`${detail}.五行统计.明八字`, details.五行统计.明八字, k, `明八字·${k}`)),
    month: ['月支', '本气', '五行', '十神', '日主时令'].map(k => pick(`${scope.structure}.月令`, structure.月令, k, `月令·${k}`)),
    strength: [pick(`${scope.structure}.旺衰`, structure.旺衰, '倾向', '旺衰倾向')],
    annual: ['年份', '干支', '天干', '地支'].map(k => pick(annual, year, k, `流年${k}`)),
    cycles: [],
  };
  // Before birth the calendar year exists, but not a personal annual reading.
  if (layers[0].facts) {
    facts.annual.push(pick(annual, year, '天干十神', '岁干十神'));
    for (const i of [0, 1]) {
      const school = chart.起运大运.起运流派[i];
      const source = `${scope.chart}.起运大运.起运流派.${i}`;
      const method = `口径 ${i + 1}`;
      facts.cycles.push(
        pick(source, school, '折算法', `${method}·起运`),
        pick(`${scope.layers}.${i}.facts`, layers[i].facts, 'count', `${method}·核对柱位组数`),
        pick(`${scope.layers}.${i}.facts`, layers[i].facts, 'annualCount', `${method}·涉岁关系组数`),
      );
    }
  }
  return { label: scope.label, chart, structure, layers, facts };
}

// result must come from trusted analyze(), not the external claims payload. Never
// take a serialized evidenceIndex as authority, even when it accompanies result.
function evidenceCharts(result) {
  const plan = result?.research?.计算计划;
  if (result?.status !== 'ready' || result.research?.一致性校验?.status !== 'passed' || !plan) {
    throw new Error('缺少通过校验的完整八字命盘');
  }
  assertChartSnapshot(result.calculation, plan);
  const other = result.calculation.四柱结果.另一派;
  const alt = result.alternateCalculation;
  if (other.是否不同 !== Boolean(alt)) throw new Error('对照盘与换日复算结果不一致');
  if (alt) {
    assertChartSnapshot(alt, { ...plan, dayBoundary: other.dayBoundary }, ALTERNATE.chart);
    if (other.dayBoundary === plan.dayBoundary || alt.目标流年.年份 !== result.calculation.目标流年.年份 ||
        PILLARS.some(k => alt.四柱结果[k] !== other[k])) throw new Error('对照盘与主盘换日摘要不一致');
  }
  return (alt ? [MAIN, ALTERNATE] : [MAIN]).map(scope => {
    const chart = result[scope.chart];
    return project(scope, chart, result[scope.structure] ?? structureFor(chart), result[scope.layers] ?? targetLayers(chart));
  });
}

function buildEvidenceIndex(result) {
  const charts = evidenceCharts(result);
  const index = charts.flatMap(({ facts }) => Object.values(facts).flat().map(row => row.claim));
  debug('bazi: evidence charts=%d facts=%d', charts.length, index.length);
  return deepFreeze(index);
}

// Read own data properties only; a JS caller must meet the same contract as JSON.
function claimAt(claims, i) {
  const claim = Object.getOwnPropertyDescriptor(claims, i)?.value;
  const valid = isPlainObject(claim) && Reflect.ownKeys(claim).length === CLAIM_KEYS.length && CLAIM_KEYS.every(key => {
    const property = Object.getOwnPropertyDescriptor(claim, key);
    return property?.enumerable && Object.hasOwn(property, 'value');
  });
  if (!valid) throw new Error(`claims[${i}] 只允许且必须提供 id、source、field、value`);
  return claim;
}

// One batch concerns one chart. Check the ID even for fields whose values agree.
function validateClaims(result, claims) {
  const index = buildEvidenceIndex(result);
  if (!Array.isArray(claims) || !claims.length || claims.length > index.length ||
      Reflect.ownKeys(claims).length !== claims.length + 1) throw new Error('claims 必须是非空、无附加字段的证据数组');
  const available = new Map(index.map(row => [row.id, row]));
  const verified = [];
  let scope;
  for (let i = 0; i < claims.length; i++) {
    const claim = claimAt(claims, i);
    const fact = available.get(claim.id);
    if (!fact) throw new Error(`claims[${i}].id 未支持或重复引用`);
    for (const key of CLAIM_KEYS) {
      if (!Object.is(claim[key], fact[key])) throw new Error(`claims[${i}].${key} 与计算证据不一致`);
    }
    scope ??= fact.id.split(':')[0];
    if (!fact.id.startsWith(`${scope}:`)) throw new Error(`claims[${i}] 禁止跨盘引用，请分盘校验`);
    available.delete(fact.id);
    verified.push(fact);
  }
  debug('bazi: claims verified chart=%s count=%d', scope, verified.length);
  return Object.freeze(verified);
}

module.exports = { buildEvidenceIndex, validateClaims, evidenceCharts };
