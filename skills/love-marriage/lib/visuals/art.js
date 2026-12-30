'use strict';

// The same paths are used by the responsive masthead and by the self-contained poster.
function carp(x, y, angle, ink, light) {
  return `<g transform="translate(${x} ${y}) rotate(${angle})" fill="${light}">
  <path d="M-4 15Q-54 14 -42 42Q-18 39 -4 31M4 11Q36 6 27 37L6 31M-9 68Q-55 89 -52 137Q-36 118 -14 109Q1 141 27 133Q8 119 5 91Z"/>
  <path fill="${ink}" d="M-18 3C-14 -33 28 -30 21 11S-7 55 0 93Q-13 79 -15 61C-19 45 -21 21 -18 3Z"/>
  <g fill="none" stroke="${light}" stroke-width="1.6"><path d="M-15 3Q1 19 19 5M-17 16Q-3 30 15 17M-17 28Q-5 41 11 29M-16 40Q-5 50 5 41M-13 52Q-5 58 0 53"/>
  <path d="M-4 -20Q-18 -39 -26 -22M10 -19Q30 -32 31 -12"/></g>
  <circle cx="-10" cy="-8" r="2.4" fill="#fef3d4"/><circle cx="15" cy="-6" r="2.4" fill="#fef3d4"/></g>`;
}

function landscape() {
  return `<g fill="none" stroke="#c99e59" stroke-width="1.2">
  <circle cx="785" cy="123" r="105"/><circle cx="785" cy="123" r="98" opacity=".45"/>
  <path d="M0 210Q108 186 236 208T455 202T686 191T1024 174V256H0" fill="#dce3d5" stroke="none"/>
  <path d="M0 221Q128 187 301 228T604 208T835 213T1024 186V256H0" fill="#b3cfc1" stroke="none"/>
  <path d="M0 247Q157 208 330 242T602 228T777 235T1024 204V256H0" fill="#7caa9c" stroke="none"/>
  ${[0, 8, 16, 24].map(y => `<path transform="translate(0 ${y})" d="M0 213C243 160 325 290 550 216S805 269 1024 175" opacity=".68"/>`).join('')}
  ${[0, 7, 14].map(y => `<path transform="translate(0 ${y})" d="M535 127h50q10 -20 28 -10q18 -42 45 -8h45M893 73h22q14 -25 40 -9h77" opacity=".6"/>`).join('')}
  <circle cx="631" cy="59" r="5" fill="#cb9951"/><circle cx="935" cy="138" r="6"/><circle cx="908" cy="161" r="3"/>
  </g>${carp(795, 67, 55, '#b4432e', '#e38c62')}${carp(779, 168, 235, '#17594f', '#76a99a')}`;
}
module.exports = { landscape };
