'use strict';
const { plainLanguageSections, GLOSSARY } = require('../plain-language');
const { readingFiles } = require('../reading-page');

const terms = {
  bazi: '月令',
  'wealth-career': '正财 / 偏财',
  ziwei: '三方四正',
  'love-marriage': '合盘',
};

test('四个技能使用真实标识注册术语', () => {
  expect(Object.keys(GLOSSARY).sort()).toEqual(Object.keys(terms).sort());
});

test.each(Object.entries(terms))('%s 只附本技能术语和通用核验提示', (skill, term) => {
  const [section] = plainLanguageSections(skill);
  expect(section.title).toBe('术语说明 · 用白话复核');
  expect(section.paragraphs.length).toBeGreaterThanOrEqual(6);
  const labels = section.paragraphs.map(line => line.split('：')[0]);
  expect(labels).toEqual(expect.arrayContaining([term, '最后做核验']));
  for (const other of Object.values(terms)) {
    if (other !== term) expect(labels).not.toContain(other);
  }
  expect(section.paragraphs.join('')).not.toMatch(/undefined|\[object Object\]/);
});

test.each(['双人合盘', '紫微斗数', 'love', 'career', 'toString', undefined])('拒绝将标题、别名或缺省值 %s 当作技能标识', skill => {
  expect(() => plainLanguageSections(skill)).toThrow(/skill/);
});

test('报告标题即使含有其他技能的关键词，也不改变 HTML 和 Markdown 的术语选择', () => {
  const files = readingFiles({ skill: 'love-marriage', title: '事业与紫微', year: 2026, sections: [], figures: [] });
  for (const name of ['report.html', 'report.md']) {
    expect(files[name]).toContain('合盘：');
    expect(files[name]).toContain('十神互看：');
    expect(files[name]).not.toMatch(/月令：|三方四正：|正财 \/ 偏财：/);
  }
});
