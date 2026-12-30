const { analyzeStructure } = require('../structure');
const { JIAZI, CANGGAN } = require('../constants');
const { shengke, wuxingOf } = require('../basic');

const SAMPLE = Object.freeze({ 年: '乙未', 月: '戊寅', 日: '丙辰', 时: '丁酉' });
const WEAK = Object.freeze({ 年: '庚申', 月: '辛酉', 日: '甲午', 时: '戊戌' });

describe('四柱结构：由月令、根气、明藏位置复核', () => {
  test.each([
    [null, /四柱/], [[], /四柱/], [{ 年: '乙未' }, /月柱/],
    [{ ...SAMPLE, 时: '甲丑' }, /时柱/], [{ ...SAMPLE, 日: ['丙辰'] }, /日柱/],
    [{ ...SAMPLE, 月: ' 戊寅' }, /月柱/], [{ ...SAMPLE, 性别: '男' }, /四柱/],
    [Object.create(SAMPLE), /年柱/],
  ])('拒绝非四柱或非法干支 %p', (input, message) => {
    expect(() => analyzeStructure(input)).toThrow(message);
  });

  test('同五行异干可见根，日主自身不作透干，不把印当根', () => {
    const result = analyzeStructure(SAMPLE);
    expect(result.日主).toEqual({ 天干: '丙', 五行: '火', 阴阳: '阳' });
    expect(result.月令).toMatchObject({ 月支: '寅', 本气: '甲', 十神: '偏印', 日主时令: '相' });
    expect(result.月令.藏干.map(item => [item.干, item.透出])).toEqual([
      ['甲', []], ['丙', []], ['戊', ['月']],
    ]);
    expect(result.通根.map(row => [row.柱, row.干, row.类型, row.同干])).toEqual([
      ['年', '丁', '中气', false], ['月', '丙', '中气', true],
    ]);
    expect(result.透干.map(row => row.干)).not.toContain('丙');
    expect(result.旺衰.倾向).toBe('偏强');
    expect(result.旺衰.反证).toContain('月干戊食神');
    expect(result.格局.候选.map(item => item.名称)).toEqual(['偏印格', '食神格']);
    expect(result.格局.候选[0].依据).toMatch(/本气甲偏印，未透/);
    expect(result.格局.候选[1].依据).toMatch(/余气戊食神，透月干/);
  });

  test('同干重复露藏均保留柱位，异干同五行不叫透', () => {
    const result = analyzeStructure({ 年: '甲寅', 月: '乙亥', 日: '甲寅', 时: '甲子' });
    expect(result.透干).toHaveLength(1);
    expect(result.透干[0]).toMatchObject({ 干: '甲', 透出: ['年', '时'] });
    expect(result.透干[0].来源.map(row => row.柱)).toEqual(['年', '月', '日']);
    expect(result.月令.藏干[1].透出).toEqual(['年', '时']);
    expect(result.格局.候选.map(row => row.名称)).not.toContain('比肩格');
  });

  test.each([
    ['甲子', '丙寅', '建禄'], ['戊申', '丁巳', '建禄'], ['己丑', '甲午', '建禄'],
    ['甲子', '丁卯', '阳刃'], ['戊申', '甲午', '阳刃'], ['乙丑', '丙寅', '月令比劫'],
  ])('%s 日 %s 月按禄刃支定位，不机械套本气十神', (日, 月, name) => {
    expect(analyzeStructure({ ...SAMPLE, 日, 月 }).格局.候选[0].名称).toBe(name);
  });

  test('《子平真诠·论用神变化》辛生寅月甲丙并透，保留财官两路', () => {
    const { 格局 } = analyzeStructure({ 年: '甲子', 月: '丙寅', 日: '辛卯', 时: '己亥' });
    expect(格局.候选.map(row => row.名称)).toEqual(['正财格', '正官格']);
    expect(格局.制化线索).toContain('财生官：年干甲与月干丙');
  });

  test('《子平真诠·论阳刃》甲寅、庚午、戊申、甲寅：戊午刃与食神制杀并存', () => {
    const { 格局 } = analyzeStructure({ 年: '甲寅', 月: '庚午', 日: '戊申', 时: '甲寅' });
    expect(格局.候选[0]).toMatchObject({ 名称: '阳刃', 依据: expect.stringContaining('戊日见午月') });
    expect(格局.制化线索).toContain('食神制杀：月干庚与年干甲、时干甲');
    expect(格局.限制.join()).toContain('不等于制化成立');
  });

  test('失令无根无明扶：弱向仍保留暗印反证与官杀并见线索', () => {
    const { 旺衰, 格局, 取用, 通根, 月令 } = analyzeStructure(WEAK);
    expect(月令.日主时令).toBe('死');
    expect(通根).toEqual([]);
    expect(旺衰.倾向).toBe('偏弱');
    expect(旺衰.证据).toContain('四支不见日主同五行根');
    expect(旺衰.反证).toContain('年申中气壬偏印');
    expect(格局.制化线索).toContain('官杀并见：月干辛与年干庚');
    expect(取用.扶抑.候选).toEqual(['木', '水']);
  });

  test('月冲保留原根，失令有根也不强判；合会只作待核线索', () => {
    const hit = analyzeStructure({ ...SAMPLE, 年: '壬申' });
    expect(hit.通根).toHaveLength(1);
    expect(hit.旺衰.限制.join()).toMatch(/年申冲月寅/);
    expect(hit.旺衰.倾向).toBe('待定');
    expect(hit.取用.扶抑.候选).toEqual([]);
    const mixed = analyzeStructure({ ...WEAK, 日: '甲辰' });
    expect(mixed.旺衰.倾向).toBe('待定');
    expect(mixed.旺衰.限制.join()).toMatch(/三会申酉戌金局/);
    expect(analyzeStructure({ ...SAMPLE, 时: '辛酉' }).格局.限制.join()).toMatch(/日丙合时辛/);
  });

  test('同一盘可有不同取用方向，缺中介只标未见，不直接定用', () => {
    const { 取用 } = analyzeStructure({ 年: '甲寅', 月: '甲子', 日: '甲寅', 时: '庚申' });
    expect(取用.调候.候选).toEqual(['火']);
    expect(取用.调候.依据.join()).toContain('年寅藏丙');
    expect(取用.通关.候选).toEqual(['水']);
    expect(取用.通关.依据.join()).toMatch(/金生水生木.*月子藏癸/);
    expect(取用.分歧).toContain('调候与通关：候选无交集');
    const dry = analyzeStructure({ 年: '丙午', 月: '庚午', 日: '庚午', 时: '丙午' });
    expect(dry.取用.调候.候选).toEqual(['水']);
    expect(dry.取用.调候.依据.join()).toContain('未见');
    expect(dry.取用.通关.依据.join()).toContain('火生土生金');
    const absent = analyzeStructure({ 年: '乙卯', 月: '辛酉', 日: '乙卯', 时: '辛酉' });
    expect(absent.取用.通关.依据.join()).toMatch(/金生水生木.*未见/);
  });

  test('不以空候选作共识，修改输出不会污染再次调用', () => {
    const input = { 年: '甲寅', 月: '甲寅', 日: '甲寅', 时: '甲寅' };
    const a = analyzeStructure(input);
    expect(a.取用.分歧[0]).toMatch(/不能比较/);
    expect(a.取用.通关.候选).toEqual([]);
    a.透干[0].透出.length = 0;
    a.取用.扶抑.候选.push('污染');
    expect(a.月令.藏干[0].透出).toHaveLength(3);
    const b = analyzeStructure(input);
    expect(b.透干[0].透出).toEqual(['年', '月', '时']);
    expect(b.取用.扶抑.候选).not.toContain('污染');
  });

  test('十日干 × 十二月支：本气、根位、候选与取用方向一致，无分值', () => {
    for (const 日 of JIAZI.slice(0, 10)) {
      for (const 月 of JIAZI.slice(0, 12)) {
        const input = { ...SAMPLE, 月, 日 };
        const result = analyzeStructure(input);
        const day = wuxingOf(日[0]);
        expect(result.月令.本气).toBe(CANGGAN[月[1]][0].gan);
        expect(result.通根.map(root => root.柱)).toEqual(Object.keys(input)
          .filter(key => CANGGAN[input[key][1]].some(item => wuxingOf(item.gan) === day)));
        expect(result.格局.候选.every(row => row.名称 && row.复核)).toBe(true);
        const { 倾向 } = result.旺衰;
        for (const el of result.取用.扶抑.候选) {
          expect(['同', '被生'].includes(shengke(day, el))).toBe(倾向 === '偏弱');
        }
        expect(JSON.stringify(result)).not.toMatch(/评分|分值|得分|undefined/);
      }
    }
  });
});
