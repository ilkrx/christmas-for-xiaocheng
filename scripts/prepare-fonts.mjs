import fs from 'node:fs/promises';
import { DEDICATION } from '../src/config/dedication.js';

const text = `${DEDICATION.greeting}${DEDICATION.blessing.to}${DEDICATION.blessing.lines.join('')}${DEDICATION.blessing.fireworkText}`;
const points = [...text].map(character => character.codePointAt(0));
const source = await fs.readFile('node_modules/@fontsource/long-cang/400.css', 'utf8');
const blocks = source.match(/@font-face\s*\{[^}]+\}/g);
const selected = blocks.filter(block => {
  const ranges = block.match(/unicode-range:\s*([^;]+)/)?.[1]?.split(',') || [];
  return ranges.some(range => {
    const [start, end = start] = range.trim().replace('U+', '').split('-').map(value => parseInt(value, 16));
    return points.some(point => point >= start && point <= end);
  });
});
const css = selected.join('\n\n')
  .replace(/url\(\.\/files\//g, 'url(../node_modules/@fontsource/long-cang/files/')
  .replace(/, url\([^)]*\.woff\) format\('woff'\)/g, '');
await fs.writeFile('src/letter-fonts.css', `/* Local font subsets used by the fixed letter. */\n${css}\n`);
console.log(`Included ${selected.length} Chinese font subsets.`);
