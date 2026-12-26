// Builds the app icon (SVG + PNG sizes) from the Cburnett knight, recoloured in oxblood ink.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const INK = '#7a2c1d';
const PAPER = '#f2e7d0';
const PAPER_DEEP = '#e6d6b6';

// Cburnett black knight (lichess-org/lila, GPL-2.0+ / BSD), recoloured.
const knight = (fill, detail, x, y, scale) => `
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path fill="${fill}" d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"/>
    <path fill="${fill}" d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3"/>
    <path fill="${detail}" stroke="${detail}" stroke-width="1" d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5"/>
    <path fill="${detail}" stroke="none" d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z" opacity=".35"/>
  </g>`;

const plate = ({ bleed = false } = {}) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="pg" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stop-color="${PAPER}"/>
      <stop offset="100%" stop-color="${PAPER_DEEP}"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="${bleed ? 0 : 96}" fill="${INK}"/>
  <rect x="${bleed ? 18 : 20}" y="${bleed ? 18 : 20}" width="${bleed ? 476 : 472}" height="${bleed ? 476 : 472}" rx="${bleed ? 0 : 80}" fill="url(#pg)"/>
  <rect x="${bleed ? 34 : 34}" y="${bleed ? 34 : 34}" width="${bleed ? 444 : 444}" height="${bleed ? 444 : 444}" rx="${bleed ? 0 : 68}" fill="none" stroke="${INK}" stroke-width="3" opacity=".55"/>
  ${knight(INK, PAPER, bleed ? 150 : 136, bleed ? 122 : 100, 5.4)}
  <g stroke="${INK}" stroke-width="4" opacity=".8">
    <line x1="176" y1="${bleed ? 424 : 408}" x2="248" y2="${bleed ? 424 : 408}"/>
    <line x1="264" y1="${bleed ? 424 : 408}" x2="336" y2="${bleed ? 424 : 408}"/>
  </g>
  <rect x="252" y="${bleed ? 420 : 404}" width="8" height="8" fill="${INK}" transform="rotate(45 256 ${bleed ? 424 : 408})"/>
</svg>`;

const dir = 'public/icons';
await mkdir(dir, { recursive: true });

const regular = Buffer.from(plate());
const maskable = Buffer.from(plate({ bleed: true }));
await writeFile('public/favicon.svg', regular);

const png = (buf, size) => sharp(buf, { density: 384 }).resize(size, size).png().toBuffer();
await writeFile(`${dir}/icon-192.png`, await png(regular, 192));
await writeFile(`${dir}/icon-512.png`, await png(regular, 512));
await writeFile(`${dir}/icon-maskable-512.png`, await png(maskable, 512));
await writeFile(`${dir}/apple-touch-icon.png`, await png(maskable, 180));
await writeFile(`${dir}/favicon-32.png`, await png(regular, 32));
console.log('icons written');
