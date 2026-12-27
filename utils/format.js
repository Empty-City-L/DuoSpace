const MOODS = ['🥰', '😊', '🥺', '😴', '😤', '🤒', '🎉', '🌧️'];
const AVATARS = ['🐰', '🐻', '🐱', '🐶', '🦊', '🐼', '🐨', '🦄', '🌷', '🍓', '🌙', '⭐'];
const DATE_EMOJIS = ['💗', '🎂', '🌸', '🎄', '🎉', '✈️', '🏠', '💍', '🎓', '🍰'];

const LETTER_STYLES = [
  { key: 'paper', name: '粉色情书', bg: 'linear-gradient(135deg,#ffd3e2,#fff1f6)' },
  { key: 'minimal', name: '奶油笺', bg: 'linear-gradient(135deg,#f6e7d3,#fffaf1)' },
  { key: 'night', name: '夜空烫金', bg: 'linear-gradient(135deg,#232a52,#4a3f70)' },
  { key: 'rose', name: '玫瑰', bg: 'linear-gradient(135deg,#e88b99,#b23a48)' },
  { key: 'cream2', name: '奶油陶土', bg: 'linear-gradient(135deg,#f2e2d4,#d8bea7)' },
  { key: 'starry', name: '星夜', bg: 'linear-gradient(135deg,#1c2549,#514684)' },
  { key: 'peach', name: '蜜桃', bg: 'linear-gradient(135deg,#ffd9c8,#ffb59b)' },
  { key: 'strawberry', name: '草莓', bg: 'linear-gradient(135deg,#ffd2dd,#ff9ab5)' },
  { key: 'bunny', name: '小兔', bg: 'linear-gradient(135deg,#fff0f4,#f6d7e3)' }
];

function fmtStorage(bytes) {
  const value = Number(bytes) || 0;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`;
  if (value < 1024 * 1024 * 1024) {
    return `${(value / 1024 / 1024).toFixed(value < 10 * 1024 * 1024 ? 1 : 0)} MB`;
  }
  return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`;
}

function styleInfo(key) {
  return LETTER_STYLES.find((item) => item.key === key) || LETTER_STYLES[0];
}

module.exports = {
  MOODS,
  AVATARS,
  DATE_EMOJIS,
  LETTER_STYLES,
  fmtStorage,
  styleInfo
};
