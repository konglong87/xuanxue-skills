# 第三方排盘对照 · 2027-01-02

对同一批 **2,400 个虚构时刻** 分别运行两个第三方实现。1901–2100 年每月 18 日，时支序号 `(年 + 月) % 12`，对应 00:30、02:30 至 22:30；紫微按年份和月份轮换男女。固定东经 120°、UTC+8、民用时、零点换日。样本不覆盖晚子时和交节瞬间；其他边界见[黄金案例](GOLDEN-CASES.md)。

| 对照入口 | 可比 / 计划 | 可比项差异 | 限制 |
|---|---:|---:|---|
| BaziGo `NewSiZhu` | 2,400 / 2,400 | 0 | 对照年月日时四柱，不比较真太阳时及起运 |
| BaziGo `GetBaziE` | 2,389 / 2,400 | 0 | 2100 年 2–12 月共 11 个样本返回 `invalid solar date`，不计通过。直接四柱接口不需要附加的农历转换 |
| iztro 2.7.1 `astro.bySolar` | 2,400 / 2,400 | 0 | 春节年界、闰月按本月；比命身、五行局、十二宫干支及宫名、身宫标记、双方共同的 22 星及四化、大限虚岁范围 |

两个 BaziGo 入口不是两份独立证据。iztro 的安星实现是外部对照，其依赖 `lunar-lite` 0.2.9 → `lunar-typescript` 1.9.1 和项目的内联历法可能同源，不能替代[机构历表](CALENDAR-COMPARISON.md)。结果不衡量预测能力。

## 复跑

使用新建的仓库外目录，分别准备 [BaziGo 固定提交](https://github.com/warrially/BaziGo/tree/1d25a5a1a7b698c64e022e99787ffd1bd0fbec43) 和 [iztro](https://github.com/SylarLong/iztro)。以下脚本运行第三方代码，仅用已审核的本地副本；常规 CI 不下载或执行它们。Go 探针由 Go 1.26.11 编译，BaziGo 模块声明 Go 1.26.4。

```sh
# 在本项目根目录执行，先设置独立临时目录 QA 和解压后的 BAZIGO 绝对路径。
GOMAXPROCS=1 go build -C "$BAZIGO" -p 1 -o "$QA/bazi-probe" "$PWD/scripts/oracles/bazigo.go"
npm install --prefix "$QA/oracle" --ignore-scripts --no-audit --no-fund iztro@2.7.1 lunar-lite@0.2.9 lunar-typescript@1.9.1
TZ=Etc/GMT-8 GOMAXPROCS=1 node scripts/check-oracles.js "$QA/bazi-probe" "$QA/oracle/node_modules/iztro"
```

`differences` 记录可比较的字段差异，非空时退出码为 1；`combinedErrors` 单列 BaziGo 整盘接口无法返回的样本，不抹掉直接四柱接口的对照。原 52 例固定盘仍保留 iztro 2.6.1 的基线，不用新结果覆盖。
