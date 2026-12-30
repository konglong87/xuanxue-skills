# 紫微高级计算：按年投影

`core/ziwei/advanced.js` 是只读适配层。它接收已排好的主盘，复用原盘的地支顺序、宫干、星位、宫位关系、十二大限和 `traditional` 十干四化表，不再转换日期或安星。Node 18，无新增运行依赖。完整中文 DTO 见 [模块头部](../core/ziwei/advanced.js)。

```js
const { birthChart } = require('./core/ziwei/calendar');
const { advancedChart } = require('./core/ziwei/advanced');
const result = birthChart({
  birthDate: '2000-09-18', birthTime: '10:30', gender: 'female',
  longitude: 120, utcOffsetMinutes: 480,
  options: { useTrueSolar: false, dayBoundary: '00:00', yearBoundary: 'lunar-new-year' },
});
const dto = advancedChart(result.calculation, { birthYear: result.calendar.year, targetYear: 2026 });
```

本例虚岁 27，第三限戊寅（2023–2032），流年丙午。亥宫天同本命化忌、流年化禄；卯宫天机大限化忌、流年化权。三层同时保留，不相互覆盖。需要排查时用 `NODE_DEBUG=ziwei` 在标准错误输出校验状态、投影数量和限内标记。

## 图表接入

`advancedChart` 返回的整个对象可直接 JSON 序列化。技能层 `supplement.advanced` 仅在内存保留 `年运表`，CLI JSON 省略重复行；重新载入时可将主盘和 `出生年`、`目标年` 传回上述函数。顶层 `目标年 / 虚岁 / 当前大限 / 流年` 是调用时的快照，切换后请一起读取新行，不要只替换流年。浏览器不需要引入计算模块。

```js
function selectYear(dto, year) {
  const row = dto.年运表.find(x => x.年份 === Number(year));
  if (!row) return null; // 未投影的年份需重新请求，不能沿用上一年
  const 当前大限 = row.大限序号 === null ? null : dto.大限[row.大限序号 - 1];
  return { 目标年: row.年份, 虚岁: row.虚岁, 当前大限, 流年: row.流年 };
}
```

- `宫位[i]`、`宫位索引`、`三方四正`、各层 `宫名表[i]` 均用寅 0 至丑 11 的固定坐标。`宫名` 一律指本命宫名，动态层 `宫位索引` 指该层命宫落点。例：本例 2026 年 `流年.宫名` 为福德宫，`流年.宫名表[4]` 为命宫。`流年.天干` 是年干，不是该宫的本命宫干。
- `宫位[i].星曜` 的 `类别` 为主星、辅星或煞曜，`四化` 只标本命。`本命四化 / 当前大限?.四化 / 流年.四化` 各按禄、权、科、忌排列，按 `宫位索引` 和 `星曜` 对应 `名称`，不要只按宫聚合：同一宫可能有多颗化星。
- `年运表` 覆盖出生年至第十二限结束年（121–125 条）。超出末限时只追加指定目标年，不填充中间空档。优先从实际行生成选项。未起限和超限的 `大限序号`、`当前大限` 为 `null`，流年仍有值。大限序号自 1 起。

## 从盘面到判读

技能层不改排盘算法。[年运投影](../skills/ziwei/lib/annual.js) 的 `projectFrame` 默认只取请求快照，图页才传入完整年运表。`selectView` 先选年份所属的限，再把该年、该限的宫名和标记投到本命十二宫。离线页在**这一张盘内**按年支复用宫名表、按年干复用四化表，每年只带年份、虚岁、地支和干支，不携带分盘、原始出生输入或逐年判读文案。图页换宫、换限、换年、重置都从同一视图刷新盘面和判读，未投影年份不能沿用旧行。

[判读规则](../skills/ziwei/lib/insight.js) 的 `explain(view)` 同时用于 CLI、静态图文和交互页。星曜、位置、亮度和各层四化是计算结果；动作词、组合问题和核验方法是本项目的编辑性提示，不是计算事实、古籍断语或外部对照验证过的结论。

| 输出 | 回查方式 | 解释边界 |
| --- | --- | --- |
| 星曜组合 | 本宫 `星曜` 的名称、类别和亮度；双主星按星名配对，与排列先后无关 | 只有一颗主星或没有主星时，按原表顺序至多举一颗同宫辅星或煞曜，不代表排序或强弱。空宫不移入对宫星。 |
| 三方四正 | 由本宫索引回查两拱和对宫，列本命宫名、干支、主星及可对照的行动 | 两拱用于找条件，对宫换角度核对；不把四个宫的星合并成同宫组合。 |
| 四化联动 | 各层按宫位索引和星名匹配；禄问便利、权问决定权、科问成果如何确认、忌问反复费力之处 | 在四宫内每层至多举一例。优先保留同星标记层数最多的一组，同数按本宫、两拱、对宫和宫内原顺序；其余层取首个命中。无命中不从别宫补。例子不是权重。 |
| 核验与限制 | 对照平时、当限和当年的记录，找反例，区分一次性情况和重复做法 | 同星同化不加倍、异化不抵消、同宫不同星分读。无当限只读两层；没有标记不表示没有变化。资料不足或尚未发生时不作结论。 |

同星异化时，保留各层标记，再选一对提出核验问题。若有三种不同标记，按禄忌、权忌、科忌、禄权、禄科、权科的固定顺序取首个匹配，只为限制篇幅，不代表影响大小。

用文首样本，2026 年点**卯**，天机（旺）和巨门（庙）同宫，可问「哪一个追问改变了方案？」限忌与年权都在卯宫天机，可核对「如果改由能拍板的人直接处理，反复修改的次数变了吗？」同宫右弼大限化科不能记在天机上。点**亥**，天同本命忌与流年禄并列，可比较平日反复费力的环节和当年得到的便利。点**酉**，这里无主星，但仍有辅煞；卯宫双主星只能作对宫参照，不能算入酉宫组合。

### 报告与分盘隔离

- CLI 保留四个 `可供判读` 主题，逐条给出 `算出 / 依据 / 可供判读 / 核验 / 限制`。`report.html` 与 `report.md` 固定在原目标年，详读命宫四正，另举夫妻、官禄和财帛的组合；全盘叠化例子另标范围，不是当前四宫的补充落点。`index.html` 的判读随选择变化，静态报告和导出的原始 SVG 不回写。
- [报告入口](../skills/ziwei/lib/analyze.js) 只直接复用当前进程生成且深冻结的报告。重载 CLI JSON 时按保存的输入、口径和明确目标年复算，对比历法、主盘、三份对照盘、验证信息及 `advanced` 快照；如另带 `年运表` 也必须逐行一致。不一致就拒绝交付，不信任单个 `passed` 标记或导入的解释文字。该检查用于发现错配，不证明出生资料真实。
- 分盘只按各自 `calculation` 与 `calendar.year` 独立投影。目标年早于该分盘排盘年时不倒推。要看另一盘的逐宫解释，按它的口径重新生成整套文件。

## 固定口径与限制

1. `birthYear`、`targetYear` 必填，均为 1–9999 的整数，目标年不能早于出生年，末限也须落在范围内。年标签不等于公历 1 月 1 日换年。`birthYear` 用对应方案的 `calendar.year`，如 2024-02-09 白天按春节取 2023、按立春取 2024。`targetYear` 也由调用方按所选年界给定；不读取系统时钟。虚岁 = 目标年 − 出生年 + 1。校验主盘结构与生年干支，不能识别相差整六十年的同干支误传，也不独立复算输入盘。整数年投影不扩大出生历法支持范围。
2. [亮度](../core/ziwei/advanced-brightness.js) 按本命星所在支查中文默认值，保留庙、旺、得、利、平、不、陷原字，不计分。十四主星、昌曲、羊陀有表；左辅、右弼、禄存、天马及无表值返回 `null`，不是「平」。三方沿主盘定义仅列两拱宫（+4、+8），对宫 +6，四正按本、官、迁、财相对位置 `[0,4,6,8]` 循环，不代借对宫星。
3. 命宫起限，五行局数为起始虚岁，阳男阴女顺、阴男阳女逆，每限十年，首尾均含。以大限落宫的本命宫干取四化。流年按公元 4 年甲子循环取干支，年支定流年命宫，年干取四化。两层宫名表都从动态命宫按固定宫序排，不随逆行反转。只给本命星加对应层标记，不移动本命星。
4. 不排童限、小限、流月日时、另安流曜、宫干自化或其他流派，也不生成吉凶预测。对照只说明所选算法和字段一致，不代表各派一致或具有预测效力。

## 来源和复核

开发期隔离安装 [iztro 2.7.1](https://www.npmjs.com/package/iztro/v/2.7.1)（MIT，Copyright (c) 2023 All Contributors），`npm view iztro@2.7.1 gitHead` 对应 `1a7f2a9e37b0eef91d4928e37aa3c768102a6f39`。核查上游 [亮度数据](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/src/data/stars.ts)、[十干表](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/src/data/heavenlyStems.ts)、[三方四正](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/src/astro/analyzer.ts)、[宫序和大限](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/src/astro/palace.ts)、[运限](https://github.com/SylarLong/iztro/blob/1a7f2a9e37b0eef91d4928e37aa3c768102a6f39/src/astro/FunctionalAstrolabe.ts)。亮度按 `util.getBrightness(星名, 宫位索引)` 的中文输出整理；不分发计算器源码。

```sh
# 仓库内离线测试，无需安装 iztro
node node_modules/jest/bin/jest.js --runInBand --runTestsByPath core/ziwei/__tests__/advanced.test.js

# 可选：仓库根目录执行，隔离安装，仅测试期间需要。独立进程，避免 iztro 全局配置污染。
(
  set -eu
  ref=$(mktemp -d)
  trap 'rm -rf "$ref"' EXIT
  npm install --prefix "$ref" --ignore-scripts --no-audit --no-fund --no-save \
    iztro@2.7.1 lunar-lite@0.2.9 lunar-typescript@1.9.1 dayjs@1.11.23 i18next@26.7.2
  TZ=UTC node core/ziwei/__tests__/advanced-iztro.js "$ref/node_modules/iztro"
)
```

实测 Node 18.20.8、UTC。复用 [旧黄金样本](../core/ziwei/__tests__/fixtures/golden.json) 的 52 组输入和显式换日后的 `oracleDate`；在线包安装后由本地独立对照脚本重新计算，不以旧样本值作为动态运限真值。`bySolar` 使用简中、`fixLeap=false`、默认算法、`yearDivide/horoscopeDivide/ageDivide=normal`、`dayDivide=current`；每年选 7 月 1 日午时调用 `horoscope`，避开年界。比对 264 格亮度（22×12，含空值）、624 宫三方四正、1,144 个共享星位及其亮度和本命四化、624 组大限、6,407 个流年，其中 6,240 个在限年份还核对了当限。未起限仅核对虚岁和流年，不匹配上游的童限回退。未用该对照验证真太阳时、交节瞬间或立春虚岁流派差异。
