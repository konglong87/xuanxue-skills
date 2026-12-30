'use strict';
const bazi = require('../skills/bazi/lib/analyze');
const ziwei = require('../skills/ziwei/lib/analyze');
const love = require('../skills/love-marriage/lib/analyze');
const wealth = require('../skills/wealth-career/lib/analyze');

const EDGE = { birthDate: '2017-08-21', birthTime: '23:03:00', longitude: 120, utcOffsetMinutes: 480, gender: 'male' };

test('20 秒足以改变闰月末的时辰和排盘日期，不能只在内核提示', () => {
  const first = ziwei.analyze(EDGE);
  const second = ziwei.analyze({ ...EDGE, birthTime: '23:03:20' });
  expect(first.输入口径.calendar.lunar).toMatchObject({ month: 6, day: 30, isLeap: true });
  expect(second.输入口径.calendar.lunar).toMatchObject({ month: 7, day: 1, isLeap: false });
  expect(first.输入口径.calendar.timeBranch).toBe('亥');
  expect(second.输入口径.calendar.timeBranch).toBe('子');
  for (const result of [first, second]) expect(result.边界.join('')).toContain('23:00');
});

test.each([bazi, love, wealth])('八字及领域的标准报告须保留临界提示，民用时间不伪造太阳时警告', skill => {
  const report = input => skill.toStandardReport(skill.analyze({ ...EDGE, targetYear: 2026, ...input }));
  expect(report({}).边界.join('')).toContain('真太阳时距 23:00');
  expect(report({ options: { useTrueSolar: false } }).边界.join('')).not.toContain('真太阳时距');
});
