'use strict';
const STARS = ['紫微','天机','太阳','武曲','天同','廉贞','天府','太阴','贪狼','巨门','天相','天梁','七杀','破军','文昌','文曲','左辅','右弼','禄存','擎羊','陀罗','天马'];

function expectedChart(astro, expectedDate, hour, gender) {
  const chart = astro.bySolar(expectedDate, hour, gender === 'male' ? '男' : '女', false, 'zh-CN');
  return {
    life: chart.earthlyBranchOfSoulPalace, body: chart.earthlyBranchOfBodyPalace, bureau: chart.fiveElementsClass,
    palaces: chart.palaces.map(p => ({ branch: p.earthlyBranch, stem: p.heavenlyStem,
      name: p.name === '命宫' ? p.name : `${p.name}宫`, body: p.isBodyPalace,
      stars: [...p.majorStars, ...p.minorStars].filter(s => STARS.includes(s.name))
        .map(s => s.name + (s.mutagen || '')).sort(), decade: p.decadal.range })),
  };
}

function projectChart(chart) {
  return { life: chart.命身.命宫, body: chart.命身.身宫, bureau: chart.五行局.name,
      palaces: chart.宫位.map(p => { const d = chart.大限.find(d => d.宫位索引 === p.索引); return {
        branch: p.地支, stem: p.天干, name: p.宫名, body: p.身宫,
        stars: p.星曜.map(s => s.name + (s.四化 || '')).sort(), decade: [d.起始虚岁, d.结束虚岁],
      }; }) };
}
module.exports = { expectedChart, projectChart };
