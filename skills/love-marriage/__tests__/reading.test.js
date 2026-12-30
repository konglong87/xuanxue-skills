'use strict';

const { analyze } = require('../lib/analyze');
const { reading } = require('../lib/reading');

const personA = {
  birthDate: '2000-01-01', birthTime: '23:30', longitude: 120.012345,
  utcOffsetMinutes: 480, gender: 'male', options: { dayBoundary: '23:00', useTrueSolar: false },
};
const personB = {
  ...personA, birthDate: '1997-04-21', birthTime: '23:36', gender: 'female',
  options: { dayBoundary: '00:00', useTrueSolar: false },
};
const pair = { personA, personB, targetYear: 2026 };
const noon = person => ({ ...person, birthTime: '12:17' });
const groups = sections => sections.filter(s => s.title.includes('组换日'));

test.each([
  [1, noon(personA), noon(personB)], [2, personA, noon(personB)],
  [2, noon(personA), personB], [4, personA, personB],
])('%i 组换日按主派顺序独立呈现原局、流年、双方视角和跨柱坐标', (count, a, b) => {
  const result = analyze({ ...pair, personA: a, personB: b });
  const sections = groups(reading(result));
  expect(sections).toHaveLength(count);
  result.variants.forEach((v, i) => {
    const { title, paragraphs } = sections[i];
    const c = v.compatibility;
    expect(title).toContain(`甲方${v.personA.dayBoundary}，乙方${v.personB.dayBoundary}`);
    for (const [person, name, key] of [[v.personA, '甲方', '甲看乙'], [v.personB, '乙方', '乙看甲']]) {
      const own = paragraphs.find(p => p.startsWith(name));
      expect(own).toContain(`日柱${person.pillars.日}`);
      expect(own).toContain(`年干对这位日主为${person.annual.天干十神}`);
      for (const god of person.marriageSignals.配偶星.十神) expect(own).toContain(god);
      const direction = paragraphs.find(p => p.startsWith(key));
      const month = c.互看十神[key].find(p => p.柱 === '月');
      expect(direction).toContain(`十神为${c.日主关系[key].十神}`);
      expect(direction).toContain(`月干${month.天干}为${month.十神}`);
      expect(direction).toContain(`${name}可以问自己`);
    }
    const house = paragraphs.find(p => p.includes('两方夫妻宫'));
    expect(house).toContain(`${c.夫妻宫关系.甲方}和${c.夫妻宫关系.乙方}`);
    for (const relation of c.夫妻宫关系.关系) expect(house).toContain(relation);
    const cell = paragraphs.find(p => p.includes('交互矩阵'));
    expect(c.跨盘四柱.some(p => (p.甲柱 !== '日' || p.乙柱 !== '日') &&
      cell.includes(`甲方${p.甲柱}柱${p.甲干支}与乙方${p.乙柱}柱${p.乙干支}`))).toBe(true);
  });
});

test('同支与相刑并存，不按五行计数裁决相处质量', () => {
  const same = noon({ ...personA, birthDate: '1997-04-22' });
  const result = analyze({ personA: same, personB: same, targetYear: 2026 });
  const text = groups(reading(result))[0].paragraphs.join('');
  expect(text).toContain('同支、相刑');
  expect(text).toContain('明五行计数逐项相同');
});

test('完整自然段不输出个人输入、提示原文、分数或预测，保留临界提醒和反例', () => {
  const result = JSON.parse(JSON.stringify(analyze(pair)));
  result.input = { personA, personB, note: '私密标记' };
  result.variants[0].personA.warnings = ['私密标记'];
  const sections = reading(result);
  for (const section of sections) {
    expect(Object.keys(section).sort()).toEqual(['paragraphs', 'title']);
    expect(section.title).toMatch(/\S/);
    expect(section.paragraphs.length).toBeGreaterThan(0);
    for (const p of section.paragraphs) expect(p).toMatch(/^[^\n]+[。？]$/u);
  }
  const text = sections.flatMap(s => [s.title, ...s.paragraphs]).join('');
  expect(text).toContain('临界提示');
  expect(text).toContain('反例');
  expect(text).not.toMatch(/私密标记|2000-01-01|1997-04-21|23:30|23:36|120\.012345|male|匹配分|必婚|必离|概率|undefined|null|NaN|\[object Object\]|[#*`]/);
});

test('拒绝单人、补录、任一侧校验失败和缺失或重复的换日组合', () => {
  const result = analyze(pair);
  for (const invalid of [analyze(personA), analyze({ personA }),
    { ...result, variants: result.variants.slice(1) },
    { ...result, variants: result.variants.map(() => result.variants[0]) },
  ]) expect(() => reading(invalid)).toThrow(/双人合盘|组合不完整/);
  for (const key of ['personA', 'personB']) {
    const bad = JSON.parse(JSON.stringify(result));
    bad.analysisContext.一致性校验[key] = 'failed';
    expect(() => reading(bad)).toThrow(/双人合盘/);
  }
});
