'use strict';
const { plainLanguageSections, GLOSSARY } = require('../plain-language');

test('plain-language explanations are stable, bounded and separated by skill', () => {
  expect(Object.keys(GLOSSARY)).toEqual(['bazi', 'career', 'ziwei', 'love']);
  for (const title of ['四柱与岁运', '事业与财运', '紫微斗数', '婚恋合盘']) {
    const [section] = plainLanguageSections(title);
    expect(section.title).toBe('术语说明 · 用白话复核');
    expect(section.paragraphs.length).toBeGreaterThanOrEqual(6);
    expect(section.paragraphs.join('')).not.toMatch(/undefined|\[object Object\]/);
  }
});
