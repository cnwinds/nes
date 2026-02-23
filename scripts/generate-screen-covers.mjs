import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import jsnes from 'jsnes';
import { PNG } from 'pngjs';

const ROM_DIR = path.resolve('roms');
const SCREEN_DIR = path.resolve('assets/screens');
const GAMES_PATH = path.resolve('src/data/games.js');

const W = 256;
const H = 240;
const WARMUP_FRAMES = 180;
const force = process.argv.includes('--force');

function romToBinaryString(bytes) {
  let out = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return out;
}

function frameToPng(frameBuffer) {
  const png = new PNG({ width: W, height: H });
  for (let i = 0; i < frameBuffer.length; i += 1) {
    const pixel = frameBuffer[i];
    const o = i * 4;
    png.data[o] = pixel & 0xff;
    png.data[o + 1] = (pixel >> 8) & 0xff;
    png.data[o + 2] = (pixel >> 16) & 0xff;
    png.data[o + 3] = 255;
  }
  return png;
}

function writePng(filePath, png) {
  return new Promise((resolve, reject) => {
    const stream = fs.createWriteStream(filePath);
    stream.on('finish', resolve);
    stream.on('error', reject);
    png.pack().pipe(stream);
  });
}

async function loadGames() {
  const mod = await import(`${pathToFileURL(GAMES_PATH).href}?t=${Date.now()}`);
  return Array.isArray(mod.GAMES) ? mod.GAMES : [];
}

async function captureGameCover(game) {
  const romPath = path.join(ROM_DIR, game.romFile);
  const outputPath = path.join(SCREEN_DIR, `${game.id}.png`);

  if (!fs.existsSync(romPath)) {
    throw new Error(`ROM missing: ${game.romFile}`);
  }

  if (!force && fs.existsSync(outputPath)) {
    const romStat = fs.statSync(romPath);
    const outStat = fs.statSync(outputPath);
    if (outStat.mtimeMs >= romStat.mtimeMs) {
      return 'cached';
    }
  }

  const romData = romToBinaryString(new Uint8Array(fs.readFileSync(romPath)));
  let frame = null;

  const nes = new jsnes.NES({
    onFrame: (frameBuffer) => {
      frame = frameBuffer;
    },
    onAudioSample: () => {},
  });

  nes.loadROM(romData);

  for (let i = 0; i < WARMUP_FRAMES; i += 1) {
    nes.frame();
  }

  if (!frame) {
    throw new Error('No frame captured');
  }

  const png = frameToPng(frame);
  await writePng(outputPath, png);
  return 'generated';
}

async function main() {
  fs.mkdirSync(SCREEN_DIR, { recursive: true });
  const games = await loadGames();

  let generated = 0;
  let cached = 0;
  let failed = 0;
  let unsupported = 0;

  for (const game of games) {
    if (game.mapperSupported === false) {
      unsupported += 1;
      continue;
    }

    try {
      const result = await captureGameCover(game);
      if (result === 'generated') {
        generated += 1;
      } else {
        cached += 1;
      }
    } catch (error) {
      failed += 1;
      console.warn(`[cover] ${game.romFile}: ${error.message}`);
    }
  }

  const keep = new Set(games.map((g) => `${g.id}.png`));
  for (const file of fs.readdirSync(SCREEN_DIR)) {
    if (!file.toLowerCase().endsWith('.png')) {
      continue;
    }
    if (!keep.has(file)) {
      fs.unlinkSync(path.join(SCREEN_DIR, file));
    }
  }

  console.log(`Games: ${games.length}`);
  console.log(`Unsupported skipped: ${unsupported}`);
  console.log(`Generated: ${generated}`);
  console.log(`Cached: ${cached}`);
  console.log(`Failed: ${failed}`);
}

await main();
