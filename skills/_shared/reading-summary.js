'use strict';

const debug = require('node:util').debuglog('xuanxue');

// 首节沿用报告的纯文本段落；不接收原始请求、校时提示原文或历史记录。
function readingSummary({ takeaway, how, check, nearBoundary = false }) {
  debug('reading: summary nearBoundary=%s', Boolean(nearBoundary));
  const paragraphs = [
    `白话摘要：${takeaway}`,
    `怎么读：${how}`,
    `下一步核对：${check}`,
  ];
  if (nearBoundary) paragraphs.unshift('时间校正有临界提示，请先核实出生记录的精度。');
  return paragraphs;
}

function beforeBirthSummary(nearBoundary) {
  return readingSummary({
    nearBoundary,
    takeaway: '所选年份早于出生年，不能用来解读个人经历。',
    how: '可以先看出生时的四柱，跳过这一年的提示。',
    check: '确认目标年份是否填错，改选出生当年或之后的年份再看。',
  });
}

module.exports = { readingSummary, beforeBirthSummary };
