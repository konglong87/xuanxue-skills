# 跨体系核验与历史回溯

## 设计边界

跨体系入口只编排两个已经独立完成的技能。八字和紫微各自保留自己的年界、换日、真太阳时和年度证据。相同的输入政策可以标为 `same`，不同政策标为 `different`，年度证据始终标为 `independent`。这个结果用于发现口径差异，不能合并成一个预测结论。

历史回溯只接受结构化的用户标记，不接收自由文本。输入示例为

```json
{
  "history": {
    "checks": [
      {"year": 2020, "domain": "career", "assessment": "support"},
      {"year": 2022, "domain": "relationship", "assessment": "mixed"}
    ]
  }
}
```

`domain` 可用 `career`、`relationship`、`study`、`resource`、`health`、`other`。`assessment` 可用 `support`、`counter`、`mixed`、`unknown`。系统只显示“用户自标记”，不会把它升级为现实事件已被验证，也不会计算预测准确率。输入不包含姓名、地点说明、故事文本或其他自由备注。

## 命令

```sh
node scripts/agent-install/cli.js cross-check < birth.json
```

输出为单个 JSON 对象，含 `audit.rows`、汇总数量和限制说明。安装后的 `xuanxue-skills cross-check` 使用相同入口。`NODE_DEBUG=xuanxue` 可查看流程日志，日志写入 stderr，标准输出保持纯 JSON。

如果要把回溯记录显示在八字或紫微图文报告中，把 `history` 放到对应出生输入的顶层。没有 `history` 时不会生成历史回溯章节，也不会写入任何持久化文件。

## 在结果页核对

八字、事业财运、紫微的交互页按年份合并展示同年不同领域。每个领域每年只能标记一次，年份范围 1900–2100，最多 24 条。没有记录时隐藏。年份可点时，八字跳到所选换日和起运口径的岁运依据，紫微跳到该年所选宫位的判读。没有年运表记录时显示未知，不套用目标年。出生前的八字不作个人对照。

回溯只保留年份、领域与用户判断。用户标记、命盘计算、解释与推断边界分开显示，不接受事件原文，不用模型补写。标记会出现在交互页及静态报告中；分享 SVG 或导出的 PNG 不包含标记，仍含命盘信息。

## 解读规则

- `same` 只表示两个技能记录的政策字段相同。
- `different` 只表示政策字段不同，需要分开阅读。
- `independent` 表示证据属于不同计算体系，不能用字符串相似替代交叉验证。
- `unknown` 保留缺失字段，不猜测。
- 用户标记为 `support` 时仍需寻找反例。标记为 `counter` 时仍需核对历史时区、换日和年界。
