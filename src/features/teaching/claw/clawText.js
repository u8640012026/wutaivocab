// A shared measuring and drawing font keeps the question picker and atlas in sync.
export const labelFont = size => '900 ' + size + 'px "Arial", "Microsoft JhengHei", sans-serif';
let gauge;
const widths = new Map();

function width(text) {
  if (!gauge) {
    gauge = document.createElement('canvas').getContext('2d');
    gauge.font = labelFont(100);
  }
  if (!widths.has(text)) widths.set(text, gauge.measureText(text).width / 100);
  return widths.get(text);
}

export function layoutLabel(text, measure = width) {
  const words = text.trim().split(/\s+/);
  let lines = [words.join(' ')];
  let longest = measure(lines[0]);
  if (longest > 4.1) {
    for (let i = 1; i < words.length; i++) {
      const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const score = Math.max(...pair.map(measure));
      if (score < longest) { longest = score; lines = pair; }
    }
  }
  const size = Math.min(lines.length > 1 ? 104 : 196, Math.floor(420 / Math.max(1, longest)));
  return size < 64 ? null : { lines, size };
}
