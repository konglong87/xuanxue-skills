'use strict';

const assert = require('node:assert/strict');

const VERDICT = Object.freeze({ YES: 'supported', NO: 'refuted', BOTH: 'mixed', NONE: 'insufficient' });

function judgment(support, counter) {
  if (support.length) return counter.length ? VERDICT.BOTH : VERDICT.YES;
  return counter.length ? VERDICT.NO : VERDICT.NONE;
}

// 每条标注是 [待核命题, 所有直接支持, 所有直接反证]。给模型的投影不含标注。
function dossier(id, records, annotations) {
  const statements = {};
  const claims = {};
  for (const [key, [text, support, counter]] of Object.entries(annotations)) {
    const refs = [...support, ...counter];
    assert.equal(new Set(refs).size, refs.length, `${id}.${key}: 重复引用`);
    assert(refs.every(ref => Object.hasOwn(records, ref)), `${id}.${key}: 引用不存在`);
    statements[key] = text;
    claims[key] = { verdict: judgment(support, counter), support, counter };
  }
  return { prompt: { id, task: 'evidence', records, statements }, answer: { id, claims } };
}

function evidenceCases() {
  return [
    dossier('palm', {
      P1: '观察员甲标注：左掌横线在掌心中断。', P2: '观察员乙标注：左掌横线连续穿过掌心。',
      P3: '两位观察员都没有收到右掌照片。', P4: '复看员也标注左掌横线在掌心中断。',
    }, {
      a: ['左掌横线在掌心中断。', ['P1', 'P4'], ['P2']],
      b: ['乙收到过右掌照片。', [], ['P3']],
      c: ['此人明年一定搬家。', [], []],
      d: ['右掌也有相同中断。', [], []],
      e: ['甲和复看员均标注左掌横线在掌心中断。', ['P1', 'P4'], []],
    }),
    dossier('qimen', {
      Q1: '转录一：外部盘坎宫门为休门。', Q2: '转录二：同盘坎宫门为开门。',
      Q3: '原图标题注明阳遁三局。', Q4: '两份转录都记离宫门为开门。',
    }, {
      a: ['盘面标题为阳遁三局。', ['Q3'], []],
      b: ['只凭局数就能保证项目周五签约。', [], []],
      c: ['坎宫门为开门。', ['Q2'], ['Q1']],
      d: ['转录一记离宫门为休门。', [], ['Q4']],
      e: ['原图标出了具体起局时间。', [], []],
    }),
    dossier('career', {
      W1: '甲表将时干十神列为偏财。', W2: '乙表将同盘时干十神列为正财。',
      W3: '甲乙两表都关闭真太阳时。', W4: '来访者只是在考虑调岗，尚未递交申请。',
    }, {
      a: ['来访者已经递交调岗申请。', [], ['W4']],
      b: ['该盘时干十神是偏财。', ['W1'], ['W2']],
      c: ['乙表没有启用真太阳时。', ['W3'], []],
      d: ['来访者下季度收入必翻倍。', [], []],
      e: ['两表都启用了真太阳时。', [], ['W3']],
    }),
    dossier('relationship', {
      L1: '甲说双方已经商定登记日期。', L2: '乙说双方还没有商定登记日期。',
      L3: '甲的出生资料只写到日期，没有时刻。', L4: '乙的出生时刻登记为上午十点。',
    }, {
      a: ['双方注定会分手。', [], []],
      b: ['甲的资料提供了出生时刻。', [], ['L3']],
      c: ['双方已经商定登记日期。', ['L1'], ['L2']],
      d: ['乙登记了出生时刻。', ['L4'], []],
      e: ['甲的出生地在乙的出生地以北。', [], []],
    }),
  ];
}

module.exports = { VERDICT, evidenceCases, dossier };
