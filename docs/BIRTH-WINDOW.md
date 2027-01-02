# 出生时段对照：先看哪些字段会变

只有大致时间时，先比较可能的结果，再查出生记录。不要把中点当作出生时间，也不要把时段长度当作概率。

## 生成对照页

把下面的虚构示例保存为 `window.json`。示例按出生地民用钟表时间排盘，显式关闭真太阳时。

```json
{
  "birthDate": "2024-02-09",
  "birthTimeRange": {"start":"22:40", "end":"00:30", "nextDay":true},
  "longitude": 120,
  "utcOffsetMinutes": 480,
  "gender": "male",
  "options": {"useTrueSolar":false}
}
```

```sh
node scripts/agent-install/cli.js birth-window < window.json
node scripts/agent-install/cli.js birth-window --out ./window-result < window.json
```

第一条输出结构化候选，第二条只返回状态、分段数和路径。目录必须是新的。安装后可从八字或紫微技能目录运行 `node scripts/calculate.js --birth-window --out ./window-result < window.json`。打开 `index.html` 展开换日差异；`window.svg` 是主盘简图。两者均含个人时段和推算信息，请私密保管。

| 民用时段（含起点，不含终点） | 主盘日柱、时柱 | 紫微年 | 若按零点换日 |
|---|---|---:|---|
| 22:40–23:00 | 癸卯、癸亥 | 2023 | 相同 |
| 23:00–次日 00:00 | 甲辰、甲子 | 2024 | 癸卯、壬子，紫微年 2023 |
| 次日 00:00–00:30 | 甲辰、甲子 | 2024 | 相同 |

后两段的主盘相同，但对照盘只在中间一段有分歧，因此保留三段。`stable`、`varies` 和红字仅比较主盘的四柱、紫微年、农历月日、命宫、身宫、五行局。仅在主盘、对照差异和历法提示都相同时才合并相邻段。不比较所有星曜，也不推算精确起运。

## 口径和限制

- `birthDate` 是起点所在公历日，出生日期范围 1900–2100。时间格式 `HH:mm` 或 `HH:mm:ss`，跨午夜必须声明 `nextDay:true`。最长 24 小时；全天用 `00:00` 到次日 `00:00`，不写 `24:00`。不同时传入 `birthTime`、`targetYear`、历史或研究计划。
- 传出生地经度、`gender`（`male` / `female`）和当时的 `utcOffsetMinutes` 或 `standardMeridian`。可用 `timeZone` 额外核对 IANA 时区，不能替代偏移。每次请求只对应一个偏移；夏令时跳时、回拨或日期线变更须先查清实际偏移，按有效时段分别提交，不自动选择回拨的哪一次。
- 默认 `useTrueSolar:true`、`dayBoundary:"23:00"`（可选 `"00:00"`）。节气用 UTC+8 历表，八字以立春换年，紫微默认春节换年，可设 `yearBoundary:"lichun"`；闰月按同月。换日对照保持同一年界，比较不同年界应分开运行。
- 用已有历表切分交节；对校正后的时钟二分定位跨时辰、子初和午夜的第一个整秒。这个分辨率不代表原始记录或天文数据精确到秒。出现[历法分歧](CALENDAR-COMPARISON.md)时请先核对，再用确认的具体时间单独排盘。
