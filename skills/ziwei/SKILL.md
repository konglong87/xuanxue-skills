---
name: ziwei
description: Use when the user explicitly asks for 紫微斗数、紫微命盘、十二宫、命宫身宫、四化或大限，并提供出生日期、出生时间、出生地点和性别；不用于仅有卦象、奇门局盘、手相照片或住宅风水的问题。
---

# 紫微斗数命盘

可选 `timeZone`（IANA 名称，如 `Asia/Shanghai`）仅用于核对出生时刻的实际 UTC 偏移或标准经线，不能替代它们。历史夏令时跳时或偏移冲突时，先核实原始记录再排盘。

## 核心原则

必须调用 `scripts/calculate.js`。历法转换和安星由 `core/ziwei` 执行；模型不得心算、修改星曜或把符号当作现实事实。结构校验通过不代表术数具有科学预测能力。

## 只知道出生时段时

不要擅选中点。确认起止时间、是否跨日及当时偏移。用 `birthTimeRange`（例如 `{"start":"22:40","end":"00:30","nextDay":true}`）替代 `birthTime`，只配合 `birthDate`、`longitude`、`gender`、偏移或标准经线、可选 `timeZone` 和 `options`（如 `useTrueSolar`、`dayBoundary`）。不传目标年、历史或研究计划。用本技能绝对路径调用 `scripts/calculate.js --birth-window`，从标准输入传 JSON；要图页再加 `--out 新目录`，返回的是文件回执。区间含起点、不含终点，最多 24 小时。分别说明八字与紫微稳定项、变化项及换日分歧；时段长度不是概率。未核实时不要合盘、断定唯一出生时间或推断精确起运。

交互页「脱敏分享图」只在本机生成固定插画和寄语，不含命盘。原图、长图、报告与对照图含个人信息，不能当作分享卡代发。

## 执行流程

1. 一次性收集 `birthDate`（公历 YYYY-MM-DD，1900–2100）、`birthTime`（出生地民用 HH:mm[:ss]）、`longitude`、出生当日 `utcOffsetMinutes` 或 `standardMeridian`、`gender`（male/female）。不要猜历史时区、夏令时或缺失出生资料。
2. 取得已安装技能目录的**绝对路径**，不得依赖当前工作目录或 shell 工作目录。通用宿主从技能实际路径定位；Claude Code 可用 `${CLAUDE_PLUGIN_ROOT}/skills/ziwei/scripts/calculate.js`。

```bash
printf '%s\n' '{"birthDate":"2024-02-10","birthTime":"00:30","longitude":120,"utcOffsetMinutes":480,"gender":"male","options":{"useTrueSolar":false,"dayBoundary":"23:00","yearBoundary":"lunar-new-year","leapMonthPolicy":"same-month","transformationPolicy":"traditional"}}' | node "<absolute-ziwei-skill-directory>/scripts/calculate.js"
```

3. `needs_input`：按 `missing`/`questions` 一次问全并停止判读。脚本非零退出、`status:error`、缺字段或验证非 `passed` 时同样停止，不得补造命盘。
4. `ready`：先披露 `输入口径.calendar.trueSolar.warnings` 中的临界提示（关闭校正时为 null），核实出生时间精度，不能擅自跨日。同时检查 `supplement.verification.status`、`supplement.calculation.verification.status`，均为 `passed` 才解读。只引用 `supplement.calculation` 和 `supplement.advanced` 的宫位、星曜、四化、大限和流年；按 [templates/report.md](templates/report.md) 输出。
5. 读取 [methodology.md](methodology.md)。披露 `输入口径.policies` 和 `calendar`。三个 `supplement.alternatives` 是另外三种已支持年界/日界组合的完整盘；对 `differs:true` 的盘分别展示，不得跨盘拼接。

## 输出图页与报告

有私有附件能力且用户未要求纯文字时，默认一次计算同时交付图文报告 `visuals.report`、交互盘 `visuals.page`、结果图 `visuals.image` 和文字版 `visuals.text`，核验后优先展示报告链接和图片。不要把完整 JSON 当作用户报告。若只需交付附件，不需要模型再判读，可用本技能绝对路径 `scripts/calculate.js --deliver "<新目录>"` 从 stdin 读取同一 JSON；成功只返回状态与路径。需要核对结构化证据时用 `--chart`，不重复排盘。静态报告以原始请求为准，避免把切换后的视图当作报告原始口径。

用户需要 PDF 时，在上述出图命令末尾加 `--pdf`。仅当 `pdf.status` 为 `ready` 才交付 `visuals.pdf`；否则说明未生成 PDF，仍交付已生成的离线报告和图片。不要上传命盘到第三方转换服务。

支持私有附件且用户未要求纯文字时，第 2 步用 `node "<absolute-ziwei-skill-directory>/scripts/calculate.js" --chart "<新的私有目录>"`。输入可加整数 `targetYear`，不能早于所选排盘年。未指定时默认以 UTC+8 按对应的春节或立春取当前年，不早于排盘年。仅当两层校验通过且文件存在，交付 `visuals.image`（十二宫 SVG）和 `visuals.page`（离线 HTML，可点击宫位、切换大限流年、导出 PNG）。页面标记仅暂存，刷新前请导出 `history.json`；导入会替换全部标记，不改写静态报告。可选 `history.checks` 仅展示用户自标记，按本盘年运表跳转核对，不引用八字日界和大运。标记保留在页面与报告中，不写入星盘图片。不把出生资料放入公开路径；不支持附件时只交付可核验文字。

图页只画所选口径。点击宫位、切换大限或年份后，图下判读以标题中的本命宫、干支和年份为准；静态报告仍是生成时的目标年。另有分盘时必须说明差异。如需另一盘的图页或深入判读，以对应 `options` 独立重排，不把主盘的 `advanced` 套给分盘。

## 深度判读：一次说清一个主题

从 `可供判读` 中选与问题相关的主题（命、夫妻、官禄、财帛），先报可查的落点，再讲观察角度，最后给核验和限制。其他宫位可在同盘交互页点选。不要把十二宫或全年运表逐条复述。

1. **星曜组合**：按 `supplement.advanced.宫位[i].星曜` 分主星、辅星、煞曜。双主星并看，单主星可举同宫辅煞作对照。无主星不等于无星，不借对宫星；亮度 `null` 是未收录。组合问题是复盘提示，不是已验证的性格或格局。
2. **三方四正**：按该宫 `三方四正.三方` 和 `对宫` 索引分别回查两拱与对宫的本命宫名、干支和星曜。说明哪两项现实条件值得一起看、从对宫能怎样反查，不把会照说成同宫。
3. **四化联动**：固定本命坐标，用 `宫位索引 + 星曜` 对照 `本命四化`、`当前大限?.四化`、`流年.四化`；动态宫名只查各层 `宫名表[i]`。依次问平时、该十年和当年的具体做法。同星同化不加倍，异化不抵消，同宫不同星不合并。四宫内无对应标记就明说，另举全盘例子须标明范围。`当前大限:null` 不借前后限。
4. **核验与限制**：用 `核验` 和 `限制` 要求一条可查经历和一个反例，允许不符合。若目标年未到，只列以后可记录的问题，不虚构已发生的事。资料临界、盘面不一致或现实证据不足时，明确暂不判断。

## 口径与能力

- 默认真太阳时、23:00换日、农历新年分年。可选 `useTrueSolar:false`、`dayBoundary:"00:00"`、`yearBoundary:"lichun"`。
- 晚子换日先移动完整日期，再转农历；立春以实际瞬间判定，按出生UTC偏移换算至节气表时区，不套用当地墙钟。
- 闰月仅支持 `same-month`；四化仅支持 `traditional`。未实现的选项报错，不宣称覆盖全部流派。
- 命宫、身宫、十二宫、五行局、十四主星、昌曲辅弼、禄存羊陀天马、生年四化、三方四正和大限、流年动态宫名及三层四化。
- 当前不覆盖全部辅星亮度、流月流日、小限、飞星及图片识盘。

## 路由与安全

只给出生资料且未点名体系的综合问题转 `bazi`；明确点名紫微时使用本技能。深入婚恋、事业财运可转 `love-marriage` / `wealth-career`，但当前领域技能没有自动消费紫微盘的接口，不伪称已融合。

住宅风水和占卜技能仍是 future / 未交付，不得调用不存在的技能；奇门和手掌照片不在本技能范围。显式点名只覆盖自动路由，仍须遵守输入和安全边界。

报告原样使用运行时 `边界` 以及共享 `EVIDENCE_RULES`，不另改免责声明。不得断言必婚必离、出轨、疾病、寿命、灾祸、确定收益或他人隐私事实。

若 `supplement.lunarNotice` 存在，应先说明受影响的是主盘、对照盘还是两者，提示核验农历换算日及换日口径。沿用计算结果，不自行调整日期或把历表分歧当成已证实的排盘错误。
