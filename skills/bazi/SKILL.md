---
name: bazi
description: Use when the user supplies or wants to supply a 出生日期 and 出生时间 for a general 生辰八字 reading, including 看八字、算命、大运流年图或流年排盘; not for 手相 photos, 风水, 占卜, or requests focused specifically on 婚恋, 事业, or 财运.
---

# 八字综合命理

## 核心原则

默认进入唯一的 `research` 研究流程。模型可以参与识别歧义、选择排盘口径、提出计算计划和比较流派，但确定性结果必须由仓库计算内核执行并校验。**必须调用** `scripts/calculate.js`，禁止心算或改写四柱、十神、大运、流年，也禁止用常识补造缺失的出生资料。模型提出的 `researchPlan` 只能使用脚本声明的白名单参数；报告中的四柱、真太阳时、十神、大运和流年只能逐字段引用脚本 JSON 的 `calculation` / `alternateCalculation`。脚本失败、返回非 `ready`、研究模式一致性校验失败或缺少所需字段时必须停止判读并报告错误。

若四柱或流月含 `termRisk`，先列明交节日期分歧，沿用内联结果，提醒复核月柱和起运。判读前逐条核对人物、领域、年份、日界；同口径证据冲突须并列。节月结束时刻不属于本段，缺少下一段时不能仅凭上段结束推断下月干支。

## 只知道出生时段时

不要擅选中点。确认起止时间、是否跨日及当时偏移。用 `birthTimeRange`（例如 `{"start":"22:40","end":"00:30","nextDay":true}`）替代 `birthTime`，只配合 `birthDate`、`longitude`、`gender`、偏移或标准经线、可选 `timeZone` 和 `options`（如 `useTrueSolar`、`dayBoundary`）。不传目标年、历史或研究计划。用本技能绝对路径调用 `scripts/calculate.js --birth-window`，从标准输入传 JSON；要图页再加 `--out 新目录`，返回的是文件回执。区间含起点、不含终点，最多 24 小时。分别说明八字与紫微稳定项、变化项及换日分歧；时段长度不是概率。未核实时不要合盘、断定唯一出生时间或推断精确起运。

## 结构化引用复核

生成八字结构化引用时，必须从完整计算结果 `evidenceIndex` 逐条选取 `{id,source,field,value}`，主盘与对照盘分批。向同目录 `scripts/check-claims.js` 的标准输入传 `{"birth":原始计算请求,"claims":[所选引用]}`；`birth` 要显式补齐本次计算的整数 `targetYear`，保留原口径。只收到 `--deliver` 回执时需先按原输入取完整计算，不能猜字段。若未返回 `verified`，停止使用该批引用并复核。这个步骤只校验所列字段，不证明自然语言结论、因果或现实预测。用户可在 `report.html` 展开「查看依据」。

交互页「脱敏分享图」只在本机生成固定插画和寄语，不含命盘。原图、长图、报告与对照图含个人信息，不能当作分享卡代发。

## 执行流程

1. 把用户资料整理为 JSON：`birthDate`、`birthTime`、`longitude`、`utcOffsetMinutes` 或 `standardMeridian`、`gender`。`targetYear`（目标年份）可选，未提供时脚本按调用时当前干支年（立春为界）注入并在结果中披露。出生时间必须保留出生地当时的民用墙钟语义。只传已声明字段；可选 `latitude`、`options`（只接受 `dayBoundary`、`useTrueSolar`）和 `timeZone`（IANA 名称，如 `Asia/Shanghai`）。时区名仅校验当日偏移或标准经线，不能替代它们；夏令时回拨时须明确实际偏移。交节与起运差统一按 UTC+8 比较，真太阳时只影响日、时。
2. 默认先形成简短结构化研究计划，再把计划和资料一起送入脚本。计划只允许选择 `dayBoundary` 和 `useTrueSolar`；换日对照、起运对照和一致性校验是研究内核固定开启的门禁，模型不能关闭。不要输出长篇内部推理，也不要自定义公式：

```json
{
  "mode": "research",
  "version": 1,
  "dayBoundary": "23:00",
  "useTrueSolar": true
}
```

3. 将 JSON 送入脚本。所有宿主都必须从已安装的 `bazi` 技能目录取得脚本的绝对路径；不得依赖当前工作目录或 shell 工作目录猜测仓库位置。Claude Code 可以使用 `${CLAUDE_PLUGIN_ROOT}`，其他宿主使用其提供的技能真实路径：

```bash
# 通用宿主：把占位符替换为当前 bazi 技能目录的绝对路径
printf '%s\n' '{"birthDate":"1955-02-24","birthTime":"19:15","longitude":-122.4194,"utcOffsetMinutes":-480,"gender":"male"}' | node "<absolute-bazi-skill-directory>/scripts/calculate.js"

# Claude Code 插件
printf '%s\n' '{"birthDate":"1955-02-24","birthTime":"19:15","longitude":-122.4194,"utcOffsetMinutes":-480,"gender":"male"}' | node "${CLAUDE_PLUGIN_ROOT}/skills/bazi/scripts/calculate.js"
```

4. 若返回 `needs_input`，按 `questions` 一次性追问全部缺失信息并停止判读。补齐时沿用返回的 `input.options`，不要丢失换日与真太阳时口径。信息不足时询问，不得猜测经度、历史时区或性别。
5. 若返回 `ready`，先检查 `research.一致性校验.status` 是否为 `passed`，再读取 [methodology.md](methodology.md)，严格使用 `calculation`、`alternateCalculation`、`research` 与 `analysisContext`；按 [templates/report.md](templates/report.md) 输出。输出前逐项核对报告四柱与 `calculation.四柱结果.{年,月,日,时}` 完全一致。
6. `alternateCalculation` 不为 `null` 时，说明日柱存在换日分歧；脚本已经用不同 `dayBoundary` 调用 core 复算另一派完整命盘。两派必须分别分析，禁止模型从主派心算或改写另一派十神、大运和流年。
7. 每个判断都写出“算出 -> 依据 -> 可供判读”，并引用 `research.证据包` 中对应的证据来源；没有证据时写“不足以判断”。换日、起运、旺衰、格局、喜用神的流派分歧全部呈现。

## 大运流年图片与交互页

有私有附件能力且用户未要求纯文字时，默认一次计算同时交付图文报告 `visuals.report`、交互盘 `visuals.page`、大运图 `visuals.image`、四柱图 `visuals.natal`、人生阶段图 `visuals.life`、事业财运图 `visuals.career` 和文字版 `visuals.text`，核验后优先展示报告链接和图片。不要把完整 JSON 当作用户报告。若只需交付附件，不需要模型再判读，可用本技能绝对路径 `scripts/calculate.js --deliver "<新目录>"` 从 stdin 读取同一 JSON；成功只返回状态与路径。需要核对结构化证据时用 `--chart`，不重复排盘。静态报告以原始请求为准，避免把切换后的视图当作报告原始口径。

用户需要 PDF 时，在上述出图命令末尾加 `--pdf`。仅当 `pdf.status` 为 `ready` 才交付 `visuals.pdf`；否则说明未生成 PDF，仍交付已生成的离线报告和图片。不要上传命盘到第三方转换服务。

宿主能交付文件时，完整八字排盘默认附一张大运流年图和离线页面。用户要求纯文字、明确不保存或没有合适的私有输出位置时，只运行原 JSON 入口。优先使用宿主的私有附件目录或用户指定的新目录，不写入技能安装目录、共享仓库或公共网盘。

- 把第 3 步同一条命令改为 `node "<absolute-bazi-skill-directory>/scripts/calculate.js" --chart "<新的结果目录>"`，仍从 stdin 传 JSON。**一次排盘同时出图**，无需另拼八字或将完整 JSON 交给外部服务。只请求八字大运、流年图片也使用此入口。
- 仅当 `ready`、一致性校验通过且实际存在 `visuals.image` 和 `visuals.page` 时，展示大运流年 SVG、四柱详盘 `visuals.natal`（确认文件存在），附 HTML 路径或链接。页面能切换四柱详盘、大运、年份和口径，点「保存图片」可导出高清 PNG。若宿主不能嵌入 SVG，只给文件链接，不能伪称已生成 PNG。出图失败说明原因，不得编造链接或覆盖旧报告。
- 说明默认高亮的是目标年份和按年份分段的大运，非精确交运日。若 `四柱结果.真太阳时信息.临界提示` 非空，先提醒核实时间精度。图中颜色只表示五行，不能据此生成吉凶分数。图仍含四柱和年龄，分享前请考虑隐私。

询问流月时引用 `flowCalendar.months`；交节即换月，`firstDay` 是交节当天零点的基准日柱，不得当作晚子交节时的实际日柱。查询流日请使用页面或 `core/calendar` 的 `flowAt`，固定 UTC+8，说明采用的换日点。若存在 `visuals.long`，可交付含初始岁运和十二节月的长图；用户可点「保存长图」导出所选流日。「人生阶段」十年趋势只统计流年关联柱对数，不代表吉凶或概率，每运首年不跨运比较。页面标记仅暂存，刷新前请导出 `history.json`；导入会替换全部标记，不改写静态报告。可选顶层 `history.checks` 只传用户主动提供的年份、领域与标记，不录入事件原文。标记不是已验证的事实，不进入图片。

人生阶段图逐年显示 `facts.annualCount`：仅流年与四柱、大运的柱对，命中多种标签仍只计一次，排除大运单独影响。不把颜色、数量当作吉凶、事件概率或收入评分。事业专题按所选盘岁干十神列出复盘问题，不作为职业与投资建议。

`layers` 和 `alternateLayers` 分别给出主盘和另一派的目标年岁运关系。按各自 `method` 和 `position` 读取 `facts`，区分未起运、超范围及出生前；未列出关系不作吉凶判断。`facts.signals` 每项是 `[规则名, 柱位依据]`。先分原局已有、大运或流年单独可补、两层缺一不可，再查同柱合与牵制、一干多合及根支受冲。对照 `links` 与 `groups` 保留反例，不按路径数加权，不把受冲直接当作失根。晚子时须连同日柱、时柱和时干十神核对，不得对已经换日的日柱再加一天。

## 结构与反证

`structure` 是与主盘绑定的规则证据；若有 `alternateStructure`，按各自 `换日`、日主分别判读。先列月令本气、通根位置和透干，再对照 `旺衰.证据`、`反证`、`限制`。时令的“死”只是五行季节术语，与生命或健康无关。逐个解释 `格局.候选` 的依据和复核条件，并列扶抑、调候、通关的候选与分歧，待定就保留待定。每个假设至少给一项可反驳的现实观察，不把缺一行当作需要补那一行。

## 路由边界

本技能用于综合命理，事业财运和婚恋只给概览。用户明确要求深入事业/财富时转 `wealth-career`，明确要求深入婚姻/恋爱时转 `love-marriage`。手掌照片转 `palm`。住宅风水与占卜能力均为 future / 未交付，当前不支持且不得调用不存在的技能。

## 禁止事项

- 不把五行数量直接等同旺衰，不把任一格局或喜用神方法包装成唯一真相。
- 不断言疾病、寿命、灾祸、必婚必离、确定收入或投资收益。
- 不省略文化娱乐、非医疗和非投资职业建议的免责声明。
