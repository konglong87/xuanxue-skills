# 八字、紫微与双人合盘 · 离线图表

## 先核对，再分享

- 只知道一个时间范围：[出生时段对照](BIRTH-WINDOW.md)会逐段标明不同字段，不擅自选取一个时刻。
- 打开八字 `report.html`，点结论旁的「查看依据」。主盘和对照盘分别列出换日点、字段值及来源。交互页切换不会改写报告。展开内容仅覆盖列出的计算事实，不代表整段文字已获得证明。
- 八字、事业、紫微和双人合盘的交互页可点「脱敏分享图」。浏览器在本地另绘 **1080 × 1440 PNG**，只包含主题插画、固定寄语和问题；同主题不随用户资料、选中年份或历史变化。不上传，失败不回退到个人原图。普通保存、长图、对照图、PDF 与报告仍需私密保管。

## 八字结构化引用复核

从 `node skills/bazi/scripts/calculate.js < birth.json` 的完整输出 `evidenceIndex` 选择引用。每批只选同一盘，不改写字段或类型；`--deliver` 的简短回执不含索引。将原计算请求（补齐本次实际的整数 `targetYear`）与选中引用组成如下对象：

```json
{
  "birth":{"birthDate":"1997-09-13","birthTime":"23:26","longitude":120,"utcOffsetMinutes":480,"gender":"male","targetYear":2027,"options":{"useTrueSolar":false,"dayBoundary":"00:00"}},
  "claims":[{"id":"main:00:00:calculation.四柱结果.日","source":"calculation.四柱结果","field":"日","value":"戊午"}]
}
```

运行 `node scripts/agent-install/cli.js check-claims < claims.json`，或从已安装的八字目录执行 `node scripts/check-claims.js < claims.json`。脚本本地重算、重建白名单，再检查每条的 `id/source/field/value`。空批次、重复、额外字段、混盘或值不一致均失败（退出码 1）。只有 `verified` 才表示这些字段与所给输入计算一致；不接受模型提供的索引作凭据，不验证输入真实性、任意自然语言或现实因果，也不自动拦截宿主的其他输出。

## 给使用者

直接对宿主说「算完八字，给我大运流年图片和交互页面」。有文件交付能力的 Agent 可在排盘时一并生成。要只读文本时说「不要保存文件」。可以在页面编辑[个人回溯标记](CROSS-SYSTEM.md)，更换出生资料仍需重新排盘。

- **先看大运**：深绿色表示选中的十年。每格列起止年份、干支、天干十神和虚岁。年龄按出生年为 1 岁。起运年内不按具体日期拆分，不宜用年份格推断某天是否已经交运。
- **再看流年**：点年份查看十神、干支五行、纳音及流年地支与日支的关系。「定位」回到本次排盘目标年，不取打开网页时的系统年份。童限、出生前和八步大运范围外不选中虚构的大运。
- **对照规则**：「排盘口径」可切换时辰与分钟起运折算；23 点与零点换日实际产生不同盘时可切换两套命盘。本命四柱相同时仍能切换流日分段，不复制命盘。出生时间靠近时辰边界时先核实原始资料。
- **保存与分享**：本地直接打开 `index.html`，按当前视图「保存图片」导出 2160 × 2880 PNG。浏览器不支持转换时退回 SVG。如果聊天预览屏蔽脚本，下载 HTML 在完整浏览器打开，或直接打开 `dayun.svg`。后者固定为初始目标年和第一种折算法。

八字、事业、紫微和双人合盘的 `report.html` 与 `report.md` 均在正文首节给出「白话摘要、怎么读、下一步核对」。只摘取主盘或第一组换日组合，保留分歧提示。个人记录可在交互页只读[比较两个版本](CROSS-SYSTEM.md)。

## 流月、流日与长图

1. 八字或事业页选择一个年份，点「流月与流日」。第一格为立春，最后一格为次年小寒。选中一个节令，下方列出起止时刻、月干相对本命日干的十神、月支与本命日支的关系。无标记表示规则表未列出该关系，不表示吉凶。
2. 选择流日起点核对日柱。节月、流日都按固定 UTC+8 显示，包含开始时刻，不包含结束时刻。流日不随打开页面的时区变化，不应用出生地太阳时。跨交节的流日会截成两段；切换日界保留原选段的起始时刻所在的新段。换年默认定位到立春。出生年前不展示个人节月和长图。
3. 在月表点「保存长图」导出 **1620 × 4320 PNG**（失败时保留 SVG）。上半是当前大运流年、人生阶段或事业图，下半是十二节月与选中流日。`visuals.long` 指向初始 `long.svg`，不随页面操作改变。普通「保存图片」仍只保存当前视图。历史标记不进入导出图；分享 HTML、Markdown 和 PDF 前仍需注意标记隐私。
4. 「查看计算参数与依据」列出版本、换日、太阳时、顺逆排和折算方式。「岁运对照」的折叠区显示原始关系与成局条件。提供 [history.checks](CROSS-SYSTEM.md) 后，可以按年份跳转核对，不用模型补写事件。

### 可复核接口

`require('./core/calendar').flowCalendar(2024)` 返回 `{ year, months }`。每月含 `term`、`gz`、`start`、`end`、`firstDay`。`firstDay` 是交节所在公历日期**零点**的日柱，并非晚子时交节时按 23 点换日的日柱。八字完整 JSON 在 `flowCalendar` 返回目标年节月表，事业完整 JSON 在 `bazi.flowCalendar` 返回；`deliver` 只返回路径。

```js
const { flowAt } = require('./core/calendar');
flowAt({ date: '2024-12-06', time: '23:17:03', dayBoundary: '23:00' });
// { year: 2024, yearGz: '甲辰', monthGz: '丙子', dayGz: '乙巳', term: '大雪', dayBoundary: '23:00' }
```

同一时刻改 `00:00` 换日得到甲辰日，交节不变。精确到秒是内置历表的分辨率，不代表天文误差小于一秒。原有目标年范围仍为 1800–2300。离线页只携带每年十二个时段和甲子基准，不预生成数万个日盘。

## 一次生成整套文件

```sh
node scripts/agent-install/cli.js deliver --skill bazi --out ./chart-output/reading < birth.json
```

支持 `bazi`、`wealth-career`、`ziwei`、`love-marriage`（双人）。已安装技能对应 `node "<技能目录>/scripts/calculate.js" --deliver "<新的私有目录>"`，由 stdin 输入。成功返回 `status: ready` 和 `visuals` 路径；缺资料返回缺项和问题，不回显已填资料，不创建目录。`chart` / `--chart` 生成相同文件并保留完整分析 JSON，适合需要结构化字段的宿主。无参数调用技能脚本仍然不写文件。

- `visuals.report` 是无脚本的 `report.html`，图片内嵌，可以单独阅读、打印或用浏览器另存 PDF；`visuals.text` 是同一份文字的 `report.md`。
- `visuals.page` 是 `index.html`。报告与交互页相互链接，保留同一文件夹即可往返。报告对应最初请求，交互页切换时不会改写静态报告。
- `visuals.image` 是默认 SVG；八字另有 `visuals.natal`、`visuals.life`、`visuals.career`。事业专题以 `career.svg` 为主图，其余三张通过 `dayun`、`natal`、`life` 取用。移动端优先从报告或交互页阅读。不要公开含有命盘的文件夹。
- [岁运对照](BAZI-LAYERS.md)按换日分盘、折算方法、所选年分别取值。出生前不展示个人岁运对照，未起运或超范围不借用最近大运。

## 四个出图入口

| `chart --skill` | 交互方式 | 初始结果图 |
|---|---|---|
| `bazi`（默认） | 在大运流年、人生阶段、事业财运和四柱详盘间切换；换日会同步更新藏干、十神、五行、六对干支关系、结构依据和反证 | `dayun.svg`、`natal.svg`、`life.svg`、`career.svg` |
| `wealth-career` | 同一套八字图，默认打开事业财运；报告另列原局十神位置数量和复盘问题 | `career.svg` 为主图，另有其余三张 |
| `ziwei` | 点选十二宫，核对三方四正和亮度；切换大限与年，查看本命、限、年三层四化 | `ziwei.svg` |
| `love-marriage` | 双人模式下可独立选择换日口径、点击 4×4 柱位矩阵、查看互看十神、五行及婚恋信号 | `pair.svg` |

每组附独立 `index.html`。浏览器按当前所选盘导出 PNG，合盘导出该换日组合的双人总览，不截取当前标签页。未起限、超限时不硬套大限；紫微只画指定年界和日界的盘，若存在分歧，可按对照口径另生成一组。紫微不沿用八字的起运算法。图中不输出命定吉凶或婚恋匹配分。

### PDF 与白话说明

报告会自动附带“术语说明 · 用白话复核”，解释四柱、十神、三方四正、四化、合盘等词的阅读方式和边界。需要独立 PDF 时，先生成 `report.html`，再运行：

```sh
node scripts/agent-install/cli.js pdf \
  --input "$(pwd)/chart-output/demo/report.html" \
  --out "$(pwd)/chart-output/demo/report.pdf"
```

PDF 导出使用本机已有的 Chrome 或 Chromium，输出文件以 0600 权限写入。浏览器不可用时返回 `unsupported`，保留 HTML、Markdown 和 SVG 交付，不安装软件，也不把 HTML 内容上传到网络。

### 人生阶段与事业财运

- **十年趋势**：打开「人生阶段」，点击柱状图或下方年份格。当前年与同一步大运的上一年按柱位对照，列出新增、不再出现、关系变化、延续的项目。即使数量相同，关联的柱位也可能不同。每运首年不跨运比较；运外不画虚构趋势。`life.svg` 记录初始年份，页面「保存图片」导出当前选择。[查看实图](images/trend.jpg)

- **人生阶段**：按当前换日和折算口径展示 8 行 × 10 年。每年只取「年柱、月柱、日柱、时柱、大运」各自对流年的五组关系；有天干五合或任一表内地支关系就记这一对，同一对多标签也只记 1。不把原局对大运的四组常驻关系、三支成局或解释条数加进数字。点任意格，再点“看依据”核对下方含「流年」的柱对。0 不表示没有三支组合，5 也不表示更吉或更凶。
- **事业财运**：沿用同盘十神分组，按岁干对日主的十神给每年一组复盘主题、可尝试事项与代价。十年表按选中大运生成，未起运或超范围只列目标流年，出生前不作个人判读。页面和图片不含可选奇门盘，专题不作投资、薪酬或职位预测。用 `node scripts/agent-install/cli.js deliver --skill wealth-career --out ./chart-output/career < birth.json` 单独交付。
- 两张图均支持切换口径与导出；静态报告和 SVG 固定使用主盘、第一种折算及请求年份，切换页面不会覆盖原文件。缺出生时间等必要资料时只追问，不创建目录。

## 接口

```sh
# 从本地安装的技能入口读取同一个八字请求；用户文件放在私有目录中
node skills/bazi/scripts/calculate.js --chart ./chart-output/demo < birth.json

# 无需项目 checkout 的包入口，运行时无需联网；首次 npx 取包需要网络
npx --yes github:konglong87/xuanxue-skills chart --out ./chart-output/second < birth.json
```

示例 `birth.json`（虚构数据）：

```json
{"birthDate":"1991-02-18","birthTime":"09:30","longitude":120,"utcOffsetMinutes":480,"gender":"male","targetYear":2026}
```

同一份 `birth.json` 可用于紫微。双人示例 `pair.json`（虚构资料）：

```json
{
  "personA": {"birthDate":"1991-02-18","birthTime":"09:30","longitude":120,"utcOffsetMinutes":480,"gender":"male"},
  "personB": {"birthDate":"1993-07-22","birthTime":"14:20","longitude":116.4,"utcOffsetMinutes":480,"gender":"female"},
  "targetYear": 2026
}
```

```sh
node skills/ziwei/scripts/calculate.js --chart ./chart-output/stars < birth.json
node skills/love-marriage/scripts/calculate.js --chart ./chart-output/pair < pair.json
```

`calculate.js` 不带参数仍然只返回 JSON，不写文件。传入 `--chart` 后 `ready` 结果增加 `visuals.page` 和 `visuals.image` 两条绝对路径，八字还有 `visuals.natal`。输出目录必须不存在；若已存在，改用新目录，不覆盖旧结果。资料不足返回 `needs_input`，出错时非零退出，均不返回虚构附件。

**隐私**：HTML 与 SVG 不含原始出生日期、出生地、经纬度或完整的请求 JSON；四柱和虚岁仍可能用于反推出生信息。不要把结果放入公开目录。标准输出仍是含输入的完整计算 JSON，避免转发或记录完整内容。八字页面和图片均内嵌本项目独立绘制的山水背景 `mountains.jpg`（程序生成的山脊、树木与舟鸟，无第三方图片），不请求远程资源。

## 实现与复核

- v0.4.0：内置浏览器检查桌面、320 和 390 像素布局，实测四柱视图、紫微迁移宫联动、进入下一大限并选 2041 辛酉、合盘同支点击和互看十神。核查四类实际下载 PNG。验收数据为上述虚构示例。`NODE_DEBUG=xuanxue,ziwei` 可选择开启 stderr 流程日志，勿记录含原始输入的 stdout。

- `skills/bazi/lib/visuals/model.js` 只投影通过研究校验的盘；五行、十神与地支关系复用 `core/ganzhi`。不由页面或模型重排四柱，不生成吉凶分数。
- 生成时和浏览器使用同一套选择和海报渲染函数。运行 `npm test -- --runInBand skills/bazi`，检查两种折算法下的全部 160 个年份位置、两派日主、超范围、未知输入与防覆盖。`npm run test:e2e` 从 CLI 验证四个出图入口与各类结果图。
- 版本 0.3.3 人工验收：1280、390、320 像素浏览器宽度，切换 2035–2044 大运 → 2041 辛酉 → 定位 2026 丙午；换日分盘从庚申切至己未；临界时间 2017-08-21 23:03 显示核实提示。实测 PNG 下载后复查图片尺寸、字符与四柱。此处测试的是命盘绘制，不是手相或奇门的真实图片识别。

## 安装后打印与反馈

```sh
node "<技能目录>/scripts/calculate.js" --deliver "<新目录>" --pdf < input.json
xuanxue-skills deliver --skill bazi --out ./result --pdf < input.json
# 已有可信的本项目离线报告，无需再次计算
xuanxue-skills pdf --input ./result/report.html --out ./another.pdf
```

`--pdf` 仅跟在 `--deliver` 或 `--chart` 的目录后。顶层 `status` 表示主交付状态。可选 PDF 单独看 `pdf.status`：`ready` 带 `path`、`bytes` 并填入 `visuals.pdf`；`unsupported` 表示无可用浏览器；`error` 表示打印失败。后两者仍可手动打印 HTML。单独 `pdf` 命令直接返回 PDF 回执，错误时非零退出。输出文件不得已存在。Chrome/Chromium 可设置 `XUANXUE_CHROME_PATH` 绝对路径；打印采用独立临时配置，不关闭沙箱。仅处理本项目生成的可信报告，格式检查不是对第三方 HTML 的安全认证。页码依赖浏览器的 CSS 分页支持。

首页摘要标注初始视图的年界、换日和时钟等口径，不代替其他分盘；报告末尾展开「发现问题」可自行复制反馈模板。没有自动提交、远程表单或跟踪脚本。分享前删去姓名、时间、地点和文件路径，不要附完整命盘。
