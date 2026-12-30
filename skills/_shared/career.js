'use strict';
const { deepFreeze } = require('./lib/objects');

const TEN_GOD_MEANINGS = deepFreeze({
  财: {
    十神: ['正财', '偏财'],
    收益面: '资源掌控',
    代价面: '占有与维护资源会持续消耗注意力和成本',
    边界: '双向语义只作为待核验假设，不是对现实财富或结果的确定判断。',
  },
  官杀: {
    十神: ['正官', '七杀'],
    收益面: '规则、压力与塑形机会',
    代价面: '被约束的同时也会被环境重塑',
    边界: '双向语义只作为待核验假设，不是对现实职位或压力事件的确定判断。',
  },
  印: {
    十神: ['正印', '偏印'],
    收益面: '支持、名声与学术背景',
    代价面: '获取支持也会占用环境资源并形成依赖成本',
    边界: '双向语义只作为待核验假设，不是对贵人或学历事实的确定判断。',
  },
  食伤: {
    十神: ['食神', '伤官'],
    收益面: '产出、创意与表达',
    代价面: '持续产出与表达会消耗精力',
    边界: '双向语义只作为待核验假设，不是对才华或业绩的确定判断。',
  },
  比劫: {
    十神: ['比肩', '劫财'],
    收益面: '同侪合作',
    代价面: '同侪也可能形成资源竞争',
    边界: '双向语义只作为待核验假设，不是对同事行为的确定判断。',
  },
});

const TEN_GOD_GROUPS = deepFreeze(Object.fromEntries(
  Object.entries(TEN_GOD_MEANINGS).map(([group, meaning]) => [group, meaning.十神]),
));
// Reflection prompts, not forecasts. Each topic has a positive and a contrary observation.
const TOPICS = {
  正财: ['收支规划', '梳理固定收支', '忽略维护成本'], 偏财: ['资源调配', '试验新渠道', '分散时间预算'],
  正官: ['职责边界', '明确交付标准', '流程占用时间'], 七杀: ['压力管理', '拆分攻坚任务', '期限挤压休息'],
  正印: ['学习支持', '请教并做复盘', '依赖外部指导'], 偏印: ['方法探索', '验证另一种方法', '试验挤占交付'],
  食神: ['稳定产出', '积累可复用作品', '节奏难以维持'], 伤官: ['表达改进', '提出改进方案', '沟通成本上升'],
  比肩: ['团队分工', '协调同伴分工', '重复投入精力'], 劫财: ['资源共享', '共享工具与经验', '归属约定模糊'],
};
const CAREER = deepFreeze(Object.fromEntries(Object.entries(TEN_GOD_GROUPS).flatMap(([group, names]) =>
  names.map(god => {
    const [topic, opportunity, cost] = TOPICS[god];
    return [god, { group, topic, opportunity, cost }];
  }))));
module.exports = { TEN_GOD_GROUPS, TEN_GOD_MEANINGS, CAREER };
