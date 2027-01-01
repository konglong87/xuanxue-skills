'use strict';

const { readingFiles } = require('../reading-page');
const { CAREER } = require('../career');
const { analyze: career } = require('../../wealth-career/lib/analyze');
const { sections: careerSections } = require('../../wealth-career/lib/reading');
const { reading: baziReading } = require('../../bazi/lib/reading');
const { QUESTIONS } = require('../../bazi/lib/layer-guide');
const { analyze: ziwei } = require('../../ziwei/lib/analyze');
const { reading: ziweiReading } = require('../../ziwei/lib/reading');
const { topics } = require('../../ziwei/lib/insight');
const { analyze: pair } = require('../../love-marriage/lib/analyze');
const { reading: pairReading } = require('../../love-marriage/lib/reading');
const { TEN_GOD_GUIDES } = require('../../love-marriage/lib/interaction');

const birth = { birthDate: '1997-09-13', birthTime: '23:26', longitude: 120.012345,
  gender: 'male', utcOffsetMinutes: 480, targetYear: 2026, options: { useTrueSolar: false, dayBoundary: '00:00' } };

function opening(skill, sections, year = birth.targetYear) {
  const { paragraphs } = sections[0];
  const start = paragraphs.findIndex(p => p.startsWith('白话摘要：'));
  expect(start).toBeGreaterThanOrEqual(0);
  expect(start).toBeLessThanOrEqual(2);
  const lines = paragraphs.slice(start, start + 3);
  expect(lines[1]).toMatch(/^怎么读：/);
  expect(lines[2]).toMatch(/^下一步核对：/);
  expect(paragraphs.slice(0, start + 3).join('')).not.toMatch(/1997-09-13|23:26|120\.012345|私密原文|male|评分|匹配分|概率|必然|undefined|null|NaN/);
  const files = readingFiles({ skill, title: '研读', year, sections, figures: [] });
  for (const text of Object.values(files)) {
    expect(text.match(/白话摘要：/g)).toHaveLength(1);
    for (const line of lines) expect(text).toContain(line);
    expect(text).toContain('传统术数');
  }
  return lines.join('');
}

test('换日分盘只提取主盘；事业附录不重复八字摘要', () => {
  const result = career(birth);
  const { bazi } = result;
  expect(bazi.alternateCalculation).toBeTruthy();
  const god = bazi.calculation.目标流年.天干十神;
  const natal = opening('bazi', baziReading(bazi));
  expect(natal).toContain(`「${bazi.structure.日主.五行}」`);
  expect(natal).toContain(QUESTIONS[god]);
  const work = opening('wealth-career', [...careerSections(result), ...baziReading(bazi, { includeSummary: false })]);
  expect(work).toContain(CAREER[god].topic);
  expect(work).toContain('实际记录');
  expect(work).not.toContain('奇门');
});

test('出生前只提醒核对年份，不套用个人年度问题', () => {
  const result = career({ ...birth, targetYear: 1995 });
  for (const [first] of [baziReading(result.bazi), careerSections(result)]) {
    const intro = first.paragraphs.join('');
    expect(intro).toContain('改选出生当年或之后');
    expect(intro).not.toContain(QUESTIONS[result.bazi.calculation.目标流年.天干十神]);
  }
});

test('紫微按主盘流年落宫取日常主题，不借用尚未开始的大限', () => {
  const result = ziwei({ birthDate: '2024-02-07', birthTime: '23:30', longitude: 120,
    utcOffsetMinutes: 480, gender: 'male', targetYear: 2023 });
  const { 流年, 目标年 } = result.supplement.advanced;
  const text = opening('ziwei', ziweiReading(result), 目标年);
  expect(text).toContain(topics[流年.宫名]);
  expect(text).toContain('只比较平时和当年');
});

test('双人按第一组的两个观察方向分别取题，只显示临界提醒', () => {
  const { targetYear, ...personA } = birth;
  const result = JSON.parse(JSON.stringify(pair({ personA, targetYear,
    personB: { ...personA, birthDate: '1997-04-21', gender: 'female' } })));
  const first = result.variants[0];
  first.personA.warnings = ['私密原文'];
  const sections = pairReading(result);
  expect(sections[0].paragraphs[0]).toContain('临界提示');
  const text = opening('love-marriage', sections);
  for (const direction of ['甲看乙', '乙看甲']) {
    expect(text).toContain(TEN_GOD_GUIDES[first.compatibility.日主关系[direction].十神].title);
  }
  expect(text).toContain('双方都愿意');
});
