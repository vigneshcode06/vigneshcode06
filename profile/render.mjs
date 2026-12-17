import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const iconAliases = {
  siCss: ['siCss', 'siCss3'],
  siHtml5: ['siHtml5'],
  siJavascript: ['siJavascript'],
  siGnubash: ['siGnubash', 'siBash'],
  siGithub: ['siGithub'],
  siGitlab: ['siGitlab'],
  siMysql: ['siMysql'],
  siKubernetes: ['siKubernetes'],
  siDocker: ['siDocker'],
  siLinux: ['siLinux'],
  siPhp: ['siPhp'],
  siPython: ['siPython'],
  siInstagram: ['siInstagram'],
  siLinkedin: ['siLinkedin'],
  siAws: ['siAmazonwebservices', 'siAmazonaws', 'siAws']
};

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cardsDir = join(root, 'profile', 'cards');
const dataPath = join(root, 'profile', 'data', 'github.json');
const fontPath = join(root, 'node_modules', '@fontsource', 'jetbrains-mono', 'files', 'jetbrains-mono-latin-400-normal.woff2');

const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const fontBuffer = await readFile(fontPath);
const fontCache = new Map();
const photoCache = new Map();
let activeTheme = config.colors.light;

const escapeMap = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;'
};

const esc = (value) => String(value).replace(/[&<>"']/g, (char) => escapeMap[char]);
const fmt = (value) => Number(Number(value).toFixed(3));

const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111']
};

function setTheme(themeName) {
  activeTheme = config.colors[themeName];
}

function createCanvas(width, height, title, description) {
  return {
    width,
    height,
    title,
    description,
    chars: new Set(`${title}${description}`),
    parts: [],
    defs: []
  };
}

function raw(canvas, markup) {
  canvas.parts.push(markup);
}

function def(canvas, markup) {
  canvas.defs.push(markup);
}

function text(canvas, x, y, value, options = {}) {
  const content = String(value);
  for (const char of content) canvas.chars.add(char);
  const classes = options.animate === false ? '' : `fade${options.className ? ` ${options.className}` : ''}`;
  const attrs = [
    `x="${x}"`,
    `y="${y}"`,
    `font-size="${options.size ?? 16}"`,
    `fill="${options.fill ?? activeTheme.text}"`
  ];
  if (classes) attrs.push(`class="${classes}"`);
  if (options.animate !== false) attrs.push(`style="--i:${fmt(options.i ?? 0)}"`);
  if (options.anchor) attrs.push(`text-anchor="${options.anchor}"`);
  if (options.opacity !== undefined) attrs.push(`opacity="${options.opacity}"`);
  if (options.spacing) attrs.push(`letter-spacing="${options.spacing}"`);
  if (options.transform) attrs.push(`transform="${options.transform}"`);
  raw(canvas, `<text ${attrs.join(' ')}>${esc(content)}</text>`);
}

function square(canvas, x, y, size, fill, options = {}) {
  const classes = options.animate === false ? '' : `p${options.className ? ` ${options.className}` : ''}`;
  const attrs = [
    `x="${fmt(x)}"`,
    `y="${fmt(y)}"`,
    `width="${fmt(size)}"`,
    `height="${fmt(size)}"`,
    `rx="${fmt(options.rx ?? size * 0.22)}"`,
    `fill="${fill}"`
  ];
  if (classes) attrs.push(`class="${classes}"`);
  if (options.animate !== false) attrs.push(`style="--i:${fmt(options.i ?? 0)}"`);
  if (options.opacity !== undefined) attrs.push(`opacity="${options.opacity}"`);
  if (options.stroke) attrs.push(`stroke="${options.stroke}"`);
  if (options.strokeWidth) attrs.push(`stroke-width="${options.strokeWidth}"`);
  raw(canvas, `<rect ${attrs.join(' ')}/>`);
}

function circle(canvas, cx, cy, radius, fill, options = {}) {
  const classes = options.animate === false ? '' : `p${options.className ? ` ${options.className}` : ''}`;
  const attrs = [`cx="${fmt(cx)}"`, `cy="${fmt(cy)}"`, `r="${fmt(radius)}"`, `fill="${fill}"`];
  if (classes) attrs.push(`class="${classes}"`);
  if (options.animate !== false) attrs.push(`style="--i:${fmt(options.i ?? 0)}"`);
  if (options.opacity !== undefined) attrs.push(`opacity="${options.opacity}"`);
  raw(canvas, `<circle ${attrs.join(' ')}/>`);
}

function path(canvas, d, options = {}) {
  const classes = options.className ?? '';
  const attrs = [`d="${d}"`, `fill="${options.fill ?? 'none'}"`];
  if (classes) attrs.push(`class="${classes}"`);
  if (options.stroke) attrs.push(`stroke="${options.stroke}"`);
  if (options.strokeWidth) attrs.push(`stroke-width="${options.strokeWidth}"`);
  if (options.strokeLinecap) attrs.push(`stroke-linecap="${options.strokeLinecap}"`);
  if (options.pathLength) attrs.push(`pathLength="${options.pathLength}"`);
  if (options.opacity !== undefined) attrs.push(`opacity="${options.opacity}"`);
  if (options.animate !== false) attrs.push(`style="--i:${fmt(options.i ?? 0)}"`);
  raw(canvas, `<path ${attrs.join(' ')}/>`);
}

function background(canvas) {
  raw(canvas, `<rect x="1" y="1" width="${canvas.width - 2}" height="${canvas.height - 2}" rx="18" fill="${activeTheme.card}" stroke="${activeTheme.border}" stroke-width="2"/>`);
}

function title(canvas, value, options = {}) {
  text(canvas, options.x ?? 28, options.y ?? 44, value, {
    size: options.size ?? 20,
    fill: activeTheme.secondary,
    spacing: options.spacing ?? 1.5,
    i: options.i ?? 0
  });
}

function sampleBadge(canvas) {
  const width = 106;
  const x = canvas.width - width - 24;
  square(canvas, x, 18, 26, activeTheme.squares[1], { rx: 13, i: 0 });
  text(canvas, x + width / 2, 36, 'Sample data', {
    size: 12,
    fill: activeTheme.text,
    anchor: 'middle',
    i: 1
  });
  raw(canvas, `<rect x="${x}" y="18" width="${width}" height="26" rx="13" fill="none" stroke="${activeTheme.border}" stroke-width="1.5"/>`);
}

function fallbackIcon(key) {
  if (key === 'fallback-envelope') {
    return '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  if (key === 'fallback-cloud' || key === 'fallback-aws') {
    return '<path d="M6 12.2c0-2 1.5-3.6 3.6-3.8A3.8 3.8 0 0 1 17 9.5c1.8.2 3.2 1.7 3.2 3.5 0 2-1.6 3.5-3.6 3.5H9.2A3.2 3.2 0 0 1 6 13.3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.2 18.2c1.7 1 3.5 1.5 5.4 1.5 1.7 0 3.4-.4 4.9-1.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M16.2 16.8l1.8 1.5-2.2.7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  if (key === 'fallback-linkedin') {
    return '<rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8.5" r="1.3" fill="currentColor"/><path d="M8 11v7m4-7v7m0-3.6c0-2 1-3.4 2.7-3.4 1.6 0 2.3 1 2.3 3.4V18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
  }
  return '<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" fill="currentColor"/>';
}

function resolveIcon(key) {
  if (!key) return null;
  if (simpleIcons[key]) return simpleIcons[key];
  const aliases = iconAliases[key] ?? iconAliases[key.replace(/^si/, 'si')] ?? [];
  for (const alias of aliases) {
    if (simpleIcons[alias]) return simpleIcons[alias];
  }
  const lower = key.toLowerCase();
  const match = Object.keys(simpleIcons).find((name) => name.toLowerCase() === lower);
  return match ? simpleIcons[match] : null;
}

function icon(canvas, key, x, y, size, options = {}) {
  const source = resolveIcon(key);
  const color = options.color ?? activeTheme.text;
  const shape = source
    ? `<path d="${esc(source.path)}" fill="${color}"/>`
    : fallbackIcon(key).replaceAll('currentColor', color);
  const classes = options.animate === false ? '' : `fade${options.className ? ` ${options.className}` : ''}`;
  const attrs = [
    `transform="translate(${fmt(x)} ${fmt(y)}) scale(${fmt(size / 24)})"`,
  ];
  if (classes) attrs.push(`class="${classes}"`);
  if (options.animate !== false) attrs.push(`style="--i:${fmt(options.i ?? 0)}"`);
  raw(canvas, `<g ${attrs.join(' ')}>${shape}</g>`);
}

async function subsetFor(characters) {
  const key = [...characters].sort().join('');
  if (fontCache.has(key)) return fontCache.get(key);
  const subset = await subsetFont(fontBuffer, key || ' ', { targetFormat: 'woff2' });
  const encoded = subset.toString('base64');
  fontCache.set(key, encoded);
  return encoded;
}

function cssFor(theme, encodedFont) {
  return `
@font-face{font-family:JM;src:url(data:font/woff2;base64,${encodedFont}) format('woff2');font-weight:400;font-style:normal}
text{font-family:JM,monospace;fill:${theme.text}}
.p,.fade,.flip,.drop,.branch{transform-box:fill-box;transform-origin:center}
.sweep{opacity:0}
.branch{stroke-dasharray:260;stroke-dashoffset:0}
@keyframes cell{0%,83%{opacity:1;transform:scale(1)}84%,90%{opacity:0;transform:scale(.3)}91%{opacity:0;transform:scale(.3)}93%,100%{opacity:1;transform:scale(1)}}
@keyframes fade{0%,83%{opacity:1;transform:translateY(0)}84%,90%{opacity:0;transform:translateY(-6px)}91%{opacity:0;transform:translateY(-6px)}94%,100%{opacity:1;transform:translateY(0)}}
@keyframes flip{0%,83%{opacity:1;transform:scaleX(1)}84%,90%{opacity:0;transform:scaleX(.05)}91%{opacity:0;transform:scaleX(.05)}94%,100%{opacity:1;transform:scaleX(1)}}
@keyframes drop{0%,83%{opacity:1;transform:translateY(0)}84%,90%{opacity:0;transform:translateY(-16px)}91%{opacity:0;transform:translateY(-16px)}94%,100%{opacity:1;transform:translateY(0)}}
@keyframes branch{0%,83%{stroke-dashoffset:0}84%,90%{stroke-dashoffset:260}91%{stroke-dashoffset:260}97%,100%{stroke-dashoffset:0}}
@keyframes sweep{0%,92%{opacity:0;transform:translateX(-120%)}94%{opacity:.35}98%{opacity:0;transform:translateX(120%)}100%{opacity:0;transform:translateX(-120%)}}
@media (prefers-reduced-motion:no-preference){
.p{animation:cell var(--dur) linear infinite;animation-delay:calc(var(--i,0)*var(--stagger))}
.fade{animation:fade var(--dur) linear infinite;animation-delay:calc(var(--i,0)*var(--stagger))}
.flip{animation:flip var(--dur) linear infinite;animation-delay:calc(var(--i,0)*var(--stagger))}
.drop{animation:drop var(--dur) linear infinite;animation-delay:calc(var(--i,0)*var(--stagger))}
.branch{animation:branch var(--dur) linear infinite}
.sweep{animation:sweep var(--dur) linear infinite}
}
@media (prefers-reduced-motion:reduce){
.p,.fade,.flip,.drop,.branch,.sweep{animation:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important}
.sweep{opacity:0!important}
}
`;
}

async function renderSvg(canvas, themeName, duration) {
  const encodedFont = await subsetFor(canvas.chars);
  const theme = config.colors[themeName];
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}" role="img" aria-labelledby="card-title card-desc" style="--dur:${duration}s;--stagger:${config.animation.staggerSeconds}s">
<title id="card-title">${esc(canvas.title)}</title>
<desc id="card-desc">${esc(canvas.description)}</desc>
<defs>${canvas.defs.join('')}</defs>
<style>${cssFor(theme, encodedFont)}</style>
${canvas.parts.join('\n')}
</svg>
`;
}

function durationFor(index) {
  const { minimumSeconds, maximumSeconds, cycleSeconds } = config.animation;
  return Math.min(maximumSeconds, Math.max(minimumSeconds, cycleSeconds + (index % 3)));
}

function hashText(value) {
  return createHash('sha1').update(value).digest('hex').slice(0, 7);
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function wrapText(value, maxChars, maxLines) {
  const words = String(value).split(/\s+/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last.length > maxChars - 3) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}...`;
    return kept;
  }
  return lines;
}

function buildSampleData() {
  const random = mulberry32(config.sampleData.seed);
  const today = new Date();
  const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const contributions = [];
  for (let offset = config.sampleData.days - 1; offset >= 0; offset -= 1) {
    const date = new Date(todayUtc - offset * 86400000).toISOString().slice(0, 10);
    const chance = random();
    let count = chance < 0.27 ? 0 : Math.floor(1 + chance * 9);
    if (offset < 9) count = Math.max(2, count);
    contributions.push({ date, count });
  }
  const totals = { ...config.sampleData.totals };
  totals.contributions = contributions.reduce((sum, day) => sum + day.count, 0);
  return {
    source: config.sampleData.source,
    fetchedAt: new Date().toISOString(),
    username: config.github.username,
    totals,
    contributions,
    languages: config.sampleData.languages.map((item) => ({ ...item }))
  };
}

async function loadData() {
  try {
    const data = JSON.parse(await readFile(dataPath, 'utf8'));
    if (!data.totals || !Array.isArray(data.contributions) || !Array.isArray(data.languages)) {
      throw new Error('incomplete data');
    }
    return data;
  } catch {
    return buildSampleData();
  }
}

function analyzeStreaks(contributions) {
  const days = [...contributions]
    .filter((day) => /^\d{4}-\d{2}-\d{2}$/.test(day.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  let current = 0;
  let cursor = days.length - 1;
  let currentEnd = days[cursor]?.date ?? null;
  while (cursor >= 0 && days[cursor].count > 0) {
    current += 1;
    cursor -= 1;
  }
  const currentStart = cursor + 1 < days.length ? days[cursor + 1].date : null;
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = 0;
  for (let index = 0; index < days.length; index += 1) {
    if (days[index].count > 0) {
      if (run === 0) runStart = index;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = days[runStart].date;
        longestEnd = days[index].date;
      }
    } else {
      run = 0;
    }
  }
  return {
    days,
    current,
    currentStart,
    currentEnd,
    longest,
    longestStart,
    longestEnd
  };
}

function levelForCount(count) {
  if (count <= 0) return 0;
  if (count <= 2) return 1;
  if (count <= 5) return 2;
  if (count <= 9) return 3;
  return 4;
}

function buildStreakDays(days) {
  const padded = [];
  if (!days.length) return padded;
  const firstDate = new Date(`${days[0].date}T00:00:00Z`);
  const padCount = firstDate.getUTCDay();
  for (let offset = padCount; offset > 0; offset -= 1) {
    padded.push({ date: new Date(firstDate.getTime() - offset * 86400000).toISOString().slice(0, 10), count: 0 });
  }
  padded.push(...days);
  const lastDate = new Date(`${days[days.length - 1].date}T00:00:00Z`);
  let index = 1;
  while (padded.length < 371) {
    padded.push({ date: new Date(lastDate.getTime() + index * 86400000).toISOString().slice(0, 10), count: 0 });
    index += 1;
  }
  return padded.slice(0, 371);
}

function allocateLanguages(languages) {
  const source = languages.filter((item) => (item.size ?? 0) > 0).map((item) => ({
    name: item.name,
    size: item.size,
    color: item.color || config.languageColors[item.name] || activeTheme.squares[2]
  }));
  if (!source.length) return [];
  const totalSize = source.reduce((sum, item) => sum + item.size, 0);
  const parts = source.map((item) => {
    const raw = (item.size / totalSize) * 100;
    return { ...item, raw, count: Math.floor(raw) };
  });
  let remaining = 100 - parts.reduce((sum, item) => sum + item.count, 0);
  const ordered = [...parts].sort((a, b) => (b.raw - b.count) - (a.raw - a.count));
  for (let index = 0; index < ordered.length && remaining > 0; index += 1, remaining -= 1) {
    ordered[index].count += 1;
  }
  return parts;
}

function compactNumber(value) {
  const number = Number(value) || 0;
  if (number >= 1000) return `${(number / 1000).toFixed(1)}k`;
  return String(number);
}

async function photoLevels(themeName) {
  const key = themeName;
  if (photoCache.has(key)) return photoCache.get(key);
  const size = config.header.photoGrid.columns;
  let pixels;
  try {
    const meta = await sharp(join(root, config.header.photo)).metadata();
    const side = Math.min(meta.width, meta.height);
    const left = Math.floor((meta.width - side) / 2);
    const top = Math.floor(Math.max(0, Math.min(meta.height - side, meta.height * 0.08)));
    const result = await sharp(join(root, config.header.photo))
      .extract({ left, top, width: side, height: side })
      .resize(size, size, { fit: 'fill' })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true });
    pixels = result.data;
  } catch {
    pixels = Buffer.alloc(size * size, 0);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const face = ((x - 20) / 13) ** 2 + ((y - 19) / 16) ** 2 < 1;
        pixels[y * size + x] = face ? 205 : 40;
      }
    }
  }
  const levels = [];
  for (let index = 0; index < pixels.length; index += 1) {
    const luminance = pixels[index] / 255;
    if (themeName === 'light' ? luminance > 0.84 : luminance < 0.16) {
      levels.push(0);
      continue;
    }
    const strength = themeName === 'light' ? 1 - luminance : luminance;
    const boosted = Math.max(0, Math.min(1, (strength - 0.5) * 1.35 + 0.5));
    levels.push(Math.max(1, Math.min(6, Math.round(boosted * 6))));
  }
  photoCache.set(key, levels);
  return levels;
}

function photoPalette(themeName) {
  const theme = config.colors[themeName];
  if (themeName === 'light') {
    return [theme.card, theme.squares[0], theme.squares[1], theme.squares[2], theme.squares[3], theme.squares[4], theme.text];
  }
  return [theme.card, theme.squares[0], theme.squares[2], theme.squares[3], theme.squares[4], theme.squares[1], theme.text];
}

async function buildHeader(themeName, index) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.headerHeight, 'VIGNESH header', 'Face grid and pixel name card');
  background(canvas);
  const levels = await photoLevels(themeName);
  const palette = photoPalette(themeName);
  const cell = config.sizes.photoCell;
  const gap = config.sizes.photoGap;
  const columns = config.header.photoGrid.columns;
  const gridX = 28;
  const gridY = 10;
  for (let row = 0; row < columns; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const index2 = row * columns + column;
      square(canvas, gridX + column * (cell + gap), gridY + row * (cell + gap), cell, palette[levels[index2]], {
        i: index2 / 10,
        rx: 2.5
      });
    }
  }
  raw(canvas, `<rect x="21" y="3" width="414" height="414" rx="12" fill="none" stroke="${activeTheme.border}" stroke-width="2"/>`);

  const name = config.header.name.toUpperCase();
  const pixel = config.sizes.pixelCell;
  const pixelGap = config.sizes.pixelGap;
  const glyphWidth = config.header.pixelFont.columns * pixel + (config.header.pixelFont.columns - 1) * pixelGap;
  const glyphHeight = config.header.pixelFont.rows * pixel + (config.header.pixelFont.rows - 1) * pixelGap;
  const letterGap = pixelGap * 4;
  const gridWidth = name.length * glyphWidth + (name.length - 1) * letterGap;
  const nameX = 490;
  const nameY = 72;
  const random = mulberry32(parseInt(hashText(name).slice(0, 8), 16));
  def(canvas, `<clipPath id="name-clip"><rect x="${nameX - 5}" y="${nameY - 5}" width="${gridWidth + 10}" height="${glyphHeight + 10}" rx="10"/></clipPath><linearGradient id="name-sweep" x1="0" x2="1"><stop offset="0" stop-color="${activeTheme.squares[4]}" stop-opacity="0"/><stop offset="0.5" stop-color="${activeTheme.text}" stop-opacity="0.7"/><stop offset="1" stop-color="${activeTheme.squares[4]}" stop-opacity="0"/></linearGradient>`);

  for (let letterIndex = 0; letterIndex < name.length; letterIndex += 1) {
    const glyph = PIXEL_FONT[name[letterIndex]] ?? PIXEL_FONT.Z;
    const offsetX = nameX + letterIndex * (glyphWidth + letterGap);
    for (let row = 0; row < config.header.pixelFont.rows; row += 1) {
      for (let column = 0; column < config.header.pixelFont.columns; column += 1) {
        const enabled = glyph[row][column] === '1';
        const level = random() < 0.55 ? 0 : 1 + Math.floor(random() * 2);
        const x = offsetX + column * (pixel + pixelGap);
        const y = nameY + row * (pixel + pixelGap);
        square(canvas, x, y, pixel, activeTheme.squares[level], {
          i: (letterIndex * 35 + row * 5 + column) / 4,
          opacity: enabled ? 0 : 0.45,
          rx: 2.5
        });
        if (enabled) {
          square(canvas, x, y, pixel, activeTheme.squares[themeName === 'light' ? 3 : 4], {
            i: 80 + letterIndex * 4 + column,
            rx: 2.5
          });
        }
      }
    }
  }
  raw(canvas, `<g clip-path="url(#name-clip)"><rect class="sweep" x="${nameX}" y="${nameY}" width="${gridWidth}" height="${glyphHeight}" fill="url(#name-sweep)"/></g>`);

  text(canvas, 490, 32, 'PROFILE / GITHUB', { size: 13, fill: activeTheme.secondary, spacing: 2, i: 1 });
  text(canvas, 490, 218, config.header.role, { size: 22, fill: activeTheme.text, i: 112 });
  text(canvas, 490, 252, config.header.location, { size: 17, fill: activeTheme.secondary, i: 116 });
  text(canvas, 490, 326, `github.com/${config.github.username}`, { size: 14, fill: activeTheme.secondary, i: 120 });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildAbout(themeName, index) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.aboutHeight, 'Commit log about card', 'Git style commit messages about VIGNESH');
  background(canvas);
  title(canvas, 'git log --graph', { x: 30, y: 46 });
  path(canvas, 'M60 68 V254', { className: 'branch', stroke: activeTheme.squares[3], strokeWidth: 3, strokeLinecap: 'round', pathLength: 260 });
  config.about.forEach((entry, entryIndex) => {
    const y = 98 + entryIndex * 48;
    const hash = hashText(`${entry.message}${entry.date}`);
    const suffix = entryIndex === 0 ? ' (HEAD -> main)' : '';
    circle(canvas, 60, y - 5, 6, activeTheme.squares[entryIndex === 0 ? 3 : 2], { i: entryIndex * 9 });
    text(canvas, 90, y, hash, { size: 15, fill: activeTheme.secondary, i: entryIndex * 9 + 1 });
    text(canvas, 160, y, `${entry.message}${suffix}`, { size: 19, fill: activeTheme.text, i: entryIndex * 9 + 2 });
    text(canvas, 1010, y, entry.date, { size: 15, fill: activeTheme.secondary, i: entryIndex * 9 + 3 });
  });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildStack(themeName, index) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.stackHeight, 'Technology stack', 'Tiles for every tool in the stack');
  background(canvas);
  title(canvas, `STACK / ${String(config.stack.length).padStart(2, '0')} TOOLS`, { x: 30, y: 46 });
  const tile = 130;
  const gap = 14;
  const columns = 8;
  const startX = (config.sizes.fullWidth - (columns * tile + (columns - 1) * gap)) / 2;
  config.stack.forEach((item, itemIndex) => {
    const column = itemIndex % columns;
    const row = Math.floor(itemIndex / columns);
    const x = startX + column * (tile + gap);
    const y = 74 + row * (tile + 12);
    square(canvas, x, y, tile, activeTheme.card, {
      i: itemIndex * 6,
      rx: 14,
      stroke: activeTheme.border,
      strokeWidth: 2,
      className: 'flip'
    });
    icon(canvas, item.icon, x + 41, y + 24, 48, { i: itemIndex * 6 + 1, className: 'flip', color: activeTheme.squares[3] });
    text(canvas, x + tile / 2, y + 106, item.name, {
      size: 13,
      fill: activeTheme.text,
      anchor: 'middle',
      i: itemIndex * 6 + 2
    });
  });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildStats(themeName, index, data, isSample) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.halfWidth, config.sizes.statsHeight, 'GitHub activity stats', 'Commits pull requests issues stars and repositories');
  background(canvas);
  title(canvas, 'ACTIVITY', { x: 28, y: 44 });
  if (isSample) sampleBadge(canvas);
  const metrics = [
    ['commits', 'COMMITS'],
    ['pullRequests', 'PRS'],
    ['issues', 'ISSUES'],
    ['stars', 'STARS'],
    ['repos', 'REPOS']
  ];
  const block = 12;
  const step = 16;
  const width = 86;
  const gap = 18;
  const startX = (config.sizes.halfWidth - (metrics.length * width + (metrics.length - 1) * gap)) / 2;
  const baseY = 282;
  metrics.forEach(([key, label], metricIndex) => {
    const value = Number(data.totals[key]) || 0;
    const blocks = Math.max(1, Math.min(10, Math.ceil(Math.log10(value + 1) * 4)));
    const x = startX + metricIndex * (width + gap);
    const height = blocks * step - 4;
    for (let level = 0; level < blocks; level += 1) {
      const y = baseY - (level + 1) * step + 4;
      const fill = activeTheme.squares[Math.max(1, Math.min(4, 4 - Math.floor((level / blocks) * 3)))];
      square(canvas, x + 5, y, width - 10, fill, {
        i: metricIndex * 8 + (blocks - level) * 1.3,
        rx: 3,
        stroke: activeTheme.border,
        strokeWidth: 1,
        className: 'drop'
      });
    }
    text(canvas, x + width / 2, baseY - height - 12, compactNumber(value), {
      size: 20,
      fill: activeTheme.text,
      anchor: 'middle',
      i: 18 + metricIndex * 4
    });
    text(canvas, x + width / 2, 312, label, {
      size: 12,
      fill: activeTheme.secondary,
      anchor: 'middle',
      i: 22 + metricIndex * 4
    });
  });
  text(canvas, 600, 338, 'log scale', { size: 11, fill: activeTheme.secondary, anchor: 'end', i: 110 });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildLanguages(themeName, index, data, isSample) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.halfWidth, config.sizes.languagesHeight, 'Language breakdown', 'Language sizes shown as a hundred square grid with legend');
  background(canvas);
  title(canvas, 'LANGUAGES', { x: 28, y: 44 });
  if (isSample) sampleBadge(canvas);
  const allocations = allocateLanguages(data.languages);
  const cells = [];
  allocations.forEach((item) => {
    for (let count = 0; count < item.count; count += 1) cells.push(item);
  });
  const cell = 14;
  const gap = 3;
  const x0 = 30;
  const y0 = 86;
  for (let position = 0; position < 100; position += 1) {
    const item = cells[position];
    const column = position % 10;
    const row = Math.floor(position / 10);
    square(canvas, x0 + column * (cell + gap), y0 + row * (cell + gap), cell, item?.color ?? activeTheme.squares[0], {
      i: position,
      rx: 3
    });
  }
  legendRows(canvas, allocations, 226, 102);
  text(canvas, 30, 322, '1 square = 1%', { size: 12, fill: activeTheme.secondary, i: 92 });
  return renderSvg(canvas, themeName, durationFor(index));
}

function legendRows(canvas, allocations, x, y) {
  if (!allocations.length) {
    text(canvas, x, y + 10, 'no language data', { size: 14, fill: activeTheme.secondary, i: 30 });
    return;
  }
  const top = allocations.slice(0, 4).map((item) => ({ name: item.name, count: item.count, color: item.color }));
  const otherCount = allocations.slice(4).reduce((sum, item) => sum + item.count, 0);
  if (otherCount > 0) top.push({ name: 'other', count: otherCount, color: activeTheme.squares[2] });
  top.forEach((item, row) => {
    const rowY = y + row * 36;
    circle(canvas, x + 6, rowY - 4, 6, item.color, { i: 28 + row * 5 });
    text(canvas, x + 22, rowY, item.name, { size: 14, fill: activeTheme.text, i: 30 + row * 5 });
    text(canvas, x + 330, rowY, `${item.count}%`, { size: 14, fill: activeTheme.secondary, anchor: 'end', i: 32 + row * 5 });
  });
}

function buildStreak(themeName, index, data, isSample) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.streakHeight, 'Contribution streak', 'Full year contribution graph with longest streak highlighted');
  background(canvas);
  title(canvas, 'CONTRIBUTION STREAK', { x: 30, y: 44 });
  if (isSample) sampleBadge(canvas);
  const analysis = analyzeStreaks(data.contributions);
  const days = buildStreakDays(analysis.days);
  const cell = 12;
  const step = 15;
  const x0 = 30;
  const y0 = 96;
  const longestDates = new Set();
  if (analysis.longestStart && analysis.longestEnd) {
    for (const day of analysis.days) {
      if (day.date >= analysis.longestStart && day.date <= analysis.longestEnd) longestDates.add(day.date);
    }
  }
  let longestOrder = 0;
  days.forEach((day, dayIndex) => {
    const week = Math.floor(dayIndex / 7);
    const weekday = dayIndex % 7;
    const x = x0 + week * step;
    const y = y0 + weekday * step;
    const level = levelForCount(day.count);
    square(canvas, x, y, cell, activeTheme.squares[level], {
      i: dayIndex / 3,
      rx: 3
    });
    if (longestDates.has(day.date)) {
      square(canvas, x + 2, y + 2, cell - 4, activeTheme.squares[themeName === 'light' ? 3 : 4], {
        i: 100 + longestOrder * 0.1,
        rx: 2
      });
      longestOrder += 1;
    }
  });
  const firstDay = days[0]?.date ?? '-';
  const lastDay = days[days.length - 1]?.date ?? '-';
  text(canvas, 30, 232, `${firstDay} -> ${lastDay}`, { size: 12, fill: activeTheme.secondary, i: 80 });

  const total = Number(data.totals.contributions) || analysis.days.reduce((sum, day) => sum + day.count, 0);
  text(canvas, 860, 96, 'TOTAL CONTRIBUTIONS', { size: 13, fill: activeTheme.secondary, spacing: 1, i: 84 });
  text(canvas, 860, 150, String(total), { size: 38, fill: activeTheme.text, i: 88 });
  text(canvas, 860, 178, 'last 365 days', { size: 13, fill: activeTheme.secondary, i: 90 });

  text(canvas, 860, 226, 'CURRENT STREAK', { size: 13, fill: activeTheme.secondary, spacing: 1, i: 94 });
  text(canvas, 860, 272, `${analysis.current} days`, { size: 30, fill: activeTheme.text, i: 98 });
  text(canvas, 860, 298, analysis.currentStart ? `${analysis.currentStart} -> ${analysis.currentEnd}` : 'no active streak', { size: 12, fill: activeTheme.secondary, i: 100 });

  text(canvas, 860, 338, 'LONGEST STREAK', { size: 13, fill: activeTheme.secondary, spacing: 1, i: 104 });
  text(canvas, 860, 384, `${analysis.longest} days`, { size: 30, fill: activeTheme.text, i: 108 });
  text(canvas, 860, 410, analysis.longestStart ? `${analysis.longestStart} -> ${analysis.longestEnd}` : 'no streak', { size: 12, fill: activeTheme.secondary, i: 112 });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildProjectsHeading(themeName, index) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.projectsHeadingHeight, 'Projects heading', 'Projects section heading');
  background(canvas);
  title(canvas, 'PROJECTS', { x: 30, y: 82, size: 36, spacing: 4 });
  text(canvas, 1246, 82, `${String(config.projects.length).padStart(2, '0')} REPOS`, {
    size: 18,
    fill: activeTheme.secondary,
    anchor: 'end',
    spacing: 2,
    i: 5
  });
  raw(canvas, `<path d="M30 112 H1250" fill="none" stroke="${activeTheme.border}" stroke-width="2"/>`);
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildProjectCard(themeName, index, project, projectIndex) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.halfWidth, config.sizes.projectHeight, `${project.name} project`, project.description);
  background(canvas);
  text(canvas, 30, 40, `REPO / ${String(projectIndex + 1).padStart(2, '0')}`, {
    size: 12,
    fill: activeTheme.secondary,
    spacing: 1.5,
    i: 0
  });
  text(canvas, 30, 74, project.name, { size: 28, fill: activeTheme.text, i: 2 });
  const lines = wrapText(project.description, 58, 3);
  lines.forEach((line, lineIndex) => {
    text(canvas, 30, 108 + lineIndex * 24, line, { size: 14, fill: activeTheme.secondary, i: 8 + lineIndex * 3 });
  });
  const languageColor = config.languageColors[project.language] ?? activeTheme.squares[3];
  circle(canvas, 36, 190, 6, languageColor, { i: 20 });
  text(canvas, 50, 195, project.language, { size: 14, fill: activeTheme.text, i: 21 });
  let tagX = 30;
  let tagY = 214;
  project.tags.forEach((tag, tagIndex) => {
    const tagWidth = Math.max(60, tag.length * 8 + 18);
    if (tagX + tagWidth > config.sizes.halfWidth - 30) {
      tagX = 30;
      tagY += 36;
    }
    square(canvas, tagX, tagY, 26, activeTheme.card, {
      i: 24 + tagIndex * 5,
      rx: 13,
      stroke: activeTheme.border,
      strokeWidth: 1.5,
      className: 'flip'
    });
    raw(canvas, `<rect x="${fmt(tagX)}" y="${fmt(tagY)}" width="${fmt(tagWidth)}" height="26" rx="13" fill="none" stroke="${activeTheme.border}" stroke-width="1.5" class="flip" style="--i:${fmt(24 + tagIndex * 5)}"/>`);
    text(canvas, tagX + tagWidth / 2, tagY + 18, tag, {
      size: 12,
      fill: activeTheme.secondary,
      anchor: 'middle',
      i: 26 + tagIndex * 5
    });
    tagX += tagWidth + 10;
  });
  return renderSvg(canvas, themeName, durationFor(index));
}

function linkLabel(url) {
  if (url.startsWith('mailto:')) return url.slice(7);
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
}

function buildLinkCard(themeName, index, link) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.linkWidth, config.sizes.linkHeight, `${link.name} link`, `Link to ${link.name}`);
  background(canvas);
  icon(canvas, link.icon, 18, 18, 44, { i: 0 });
  text(canvas, 74, 44, link.name, { size: 18, fill: activeTheme.text, i: 3 });
  text(canvas, 74, 68, linkLabel(link.url), { size: 11, fill: activeTheme.secondary, i: 5 });
  return renderSvg(canvas, themeName, durationFor(index));
}

function buildFooter(themeName, index) {
  setTheme(themeName);
  const canvas = createCanvas(config.sizes.fullWidth, config.sizes.footerHeight, 'Footer', 'Git push origin main and everything up to date');
  background(canvas);
  text(canvas, 36, 52, 'git push origin main', { size: 24, fill: activeTheme.text, i: 0 });
  const cell = 14;
  const gap = 4;
  const count = 48;
  for (let position = 0; position < count; position += 1) {
    square(canvas, 36 + position * (cell + gap), 86, cell, activeTheme.squares[position % 5 === 0 ? 4 : 3], {
      i: position * 1.6,
      rx: 3
    });
  }
  text(canvas, 930, 112, 'Everything up-to-date', { size: 18, fill: activeTheme.secondary, i: 104 });
  return renderSvg(canvas, themeName, durationFor(index));
}

const cards = [
  {
    slug: 'header',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.headerHeight,
    alt: 'VIGNESH profile header with a square portrait and pixel name',
    build: (themeName, index) => buildHeader(themeName, index)
  },
  {
    slug: 'about',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.aboutHeight,
    alt: 'Git log style about card with commit messages',
    build: (themeName, index) => buildAbout(themeName, index)
  },
  {
    slug: 'stack',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.stackHeight,
    alt: 'Technology stack tiles for all tools and languages',
    build: (themeName, index) => buildStack(themeName, index)
  },
  {
    slug: 'stats',
    layout: 'half',
    width: config.sizes.halfWidth,
    height: config.sizes.statsHeight,
    alt: 'GitHub activity stats shown as towers of blocks',
    build: (themeName, index, data, isSample) => buildStats(themeName, index, data, isSample)
  },
  {
    slug: 'languages',
    layout: 'half',
    width: config.sizes.halfWidth,
    height: config.sizes.languagesHeight,
    alt: 'Language breakdown as a hundred square grid with legend',
    build: (themeName, index, data, isSample) => buildLanguages(themeName, index, data, isSample)
  },
  {
    slug: 'streak',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.streakHeight,
    alt: 'Full year contribution graph with streak summary',
    build: (themeName, index, data, isSample) => buildStreak(themeName, index, data, isSample)
  },
  {
    slug: 'projects-heading',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.projectsHeadingHeight,
    alt: 'Projects section heading',
    build: (themeName, index) => buildProjectsHeading(themeName, index)
  },
  ...config.projects.map((project, projectIndex) => ({
    slug: `project-${project.slug}`,
    layout: 'half',
    width: config.sizes.halfWidth,
    height: config.sizes.projectHeight,
    alt: `${project.name} repository card`,
    link: project.url,
    build: (themeName, index) => buildProjectCard(themeName, index, project, projectIndex)
  })),
  ...config.links.map((link) => ({
    slug: `link-${link.slug}`,
    layout: 'link',
    width: config.sizes.linkWidth,
    height: config.sizes.linkHeight,
    alt: `${link.name} link button`,
    link: link.url,
    build: (themeName, index) => buildLinkCard(themeName, index, link)
  })),
  {
    slug: 'footer',
    layout: 'full',
    width: config.sizes.fullWidth,
    height: config.sizes.footerHeight,
    alt: 'Git push complete footer',
    build: (themeName, index) => buildFooter(themeName, index)
  }
];

function picture(card, percent) {
  const base = `profile/cards/${card.slug}`;
  return `<picture>
<source media="(prefers-color-scheme: dark)" srcset="${base}-dark.svg">
<source media="(prefers-color-scheme: light)" srcset="${base}-light.svg">
<img src="${base}-light.svg" alt="${esc(card.alt)}" width="${percent}%" style="width:${percent}%" loading="lazy">
</picture>`;
}

function linkedPicture(card, percent) {
  const image = picture(card, percent);
  return card.link ? `<a href="${esc(card.link)}" target="_blank" rel="noreferrer">${image}</a>` : image;
}

function groupedHtml(cards, percentMap, renderer) {
  const groups = [];
  let buffer = [];
  let bufferLayout = null;
  const flush = () => {
    if (buffer.length) groups.push(`<p align="center">\n${buffer.join('\n')}\n</p>`);
    buffer = [];
    bufferLayout = null;
  };
  for (const card of cards) {
    if (card.layout === 'full') {
      flush();
      groups.push(`<p align="center">\n${renderer(card, percentMap.full)}\n</p>`);
      continue;
    }
    if (bufferLayout && bufferLayout !== card.layout) flush();
    bufferLayout = card.layout;
    buffer.push(renderer(card, percentMap[card.layout]));
    const size = card.layout === 'half' ? 2 : 4;
    if (buffer.length === size) flush();
  }
  flush();
  return groups.join('\n\n');
}

function renderReadme() {
  return `# ${config.header.name}

${groupedHtml(cards, { full: 100, half: 49, link: 23 }, linkedPicture)}
`;
}

function previewImage(card, themeName, percent) {
  const image = `<img src="../profile/cards/${card.slug}-${themeName}.svg" alt="${esc(card.alt)}" style="width:${percent}%">`;
  return card.link ? `<a href="${esc(card.link)}" target="_blank" rel="noreferrer">${image}</a>` : image;
}

function previewColumn(cards, themeName) {
  return `<section class="theme ${themeName}">
<h2>${themeName === 'light' ? 'Light' : 'Dark'}</h2>
<div class="stack">
${groupedHtml(cards, { full: 100, half: 49, link: 23 }, (card, percent) => previewImage(card, themeName, percent))}
</div>
</section>`;
}

function renderPreview() {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Profile card preview</title>
<style>
body{margin:0;background:#efe8e2;color:#1e0b0c;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
h1{text-align:center;padding:24px 16px 0;margin:0;font-size:22px}
.preview{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,940px),1fr));gap:24px;padding:24px;align-items:start}
.theme{padding:16px;border-radius:18px;border:2px solid #ead3cc;background:#fbf3ec}
.theme.dark{border-color:#2e1a1c;background:#140a0b;color:#fbf3ec}
.theme h2{margin:0 0 16px;font-size:16px;text-transform:uppercase;letter-spacing:2px}
.stack{max-width:${config.sizes.readmeWidth}px;margin:0 auto}
.stack p{margin:0 0 10px;text-align:center;line-height:0}
.stack img{display:inline-block;vertical-align:top;margin:0;line-height:normal}
.stack a{text-decoration:none}
</style>
</head>
<body>
<h1>Profile card preview - GitHub README width</h1>
<main class="preview">
${previewColumn(cards, 'light')}
${previewColumn(cards, 'dark')}
</main>
</body>
</html>
`;
}

const data = await loadData();
const isSample = data.source !== 'github';
await mkdir(cardsDir, { recursive: true });

for (const [index, card] of cards.entries()) {
  for (const themeName of ['light', 'dark']) {
    const svg = await card.build(themeName, index, data, isSample);
    await writeFile(join(cardsDir, `${card.slug}-${themeName}.svg`), svg);
  }
}

await writeFile(join(root, 'README.md'), renderReadme());
await writeFile(join(root, 'preview', 'index.html'), renderPreview());
console.log(`Rendered ${cards.length} cards in light and dark, README.md, and preview/index.html${isSample ? ' using sample data' : ''}.`);
