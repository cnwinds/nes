import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const GAMES_PATH = path.resolve('src/data/games.js');
const BOXART_DIR = path.resolve('assets/boxarts');
const BASE_URL = 'https://thumbnails.libretro.com/Nintendo%20-%20Nintendo%20Entertainment%20System/Named_Boxarts/';
const FORCE = process.argv.includes('--force');
const REQUEST_TIMEOUT_MS = 10000;
const RETRIES = 2;
const REGION_SUFFIXES = [' (USA)', ' (Japan)', ' (Europe)', ' (World)'];
const ALIAS_MAP = {
  'Crash Boys.nes': ['Crash n the Boys Street Challenge', "Crash 'n the Boys - Street Challenge"],
  'EarthBound Zero.nes': ['Earth Bound', 'EarthBound Beginnings', 'Mother'],
  'Gun Smoke.nes': ['Gun.Smoke'],
  'Mario Yoshi.nes': ['Yoshi', 'Mario & Yoshi'],
  'Probotector 2.nes': ['Probotector II - Return of the Evil Forces', 'Super C', 'Contra II'],
  'RC Pro-Am.nes': ['R.C. Pro-Am'],
  'Street Fighter V Turbo.nes': ['Street Fighter 5 Turbo', 'Street Fighter V'],
  'TMNT.nes': ['Teenage Mutant Ninja Turtles'],
};

function uniq(values) {
  return [...new Set(values.filter(Boolean))];
}

function cleanName(value) {
  return value
    .replace(/\.nes$/i, '')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCandidates(game) {
  const nameEn = cleanName(game.nameEn || '');
  const romBase = cleanName(game.romFile || '');
  const aliases = (ALIAS_MAP[game.romFile] ?? []).map((item) => cleanName(item));

  const base = uniq([
    nameEn,
    romBase,
    ...aliases,
    nameEn.replaceAll('&', 'and'),
    romBase.replaceAll('&', 'and'),
    nameEn.replace(/^The\s+/i, ''),
    romBase.replace(/^The\s+/i, ''),
  ]);

  const extended = [];
  for (const item of base) {
    extended.push(item);
    for (const suffix of REGION_SUFFIXES) {
      extended.push(item + suffix);
    }
  }

  return uniq(extended).map((name) => `${name}.png`);
}

async function loadGames() {
  const mod = await import(`${pathToFileURL(GAMES_PATH).href}?t=${Date.now()}`);
  return Array.isArray(mod.GAMES) ? mod.GAMES : [];
}

async function fetchBinary(url) {
  let lastError = null;
  for (let attempt = 1; attempt <= RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'user-agent': 'FC-Online-Arcade/1.0',
        },
      });
      clearTimeout(timer);

      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      return new Uint8Array(await response.arrayBuffer());
    } catch (error) {
      clearTimeout(timer);
      lastError = error;
      if (attempt < RETRIES) {
        await new Promise((resolve) => setTimeout(resolve, 220 * attempt));
      }
    }
  }
  throw lastError ?? new Error('fetch failed');
}

function toUrl(fileName) {
  return `${BASE_URL}${encodeURIComponent(fileName)}`;
}

async function main() {
  fs.mkdirSync(BOXART_DIR, { recursive: true });
  const games = await loadGames();

  let downloaded = 0;
  let existed = 0;
  let missing = 0;

  for (const game of games) {
    const outputPath = path.join(BOXART_DIR, `${game.id}.png`);
    if (!FORCE && fs.existsSync(outputPath)) {
      existed += 1;
      continue;
    }

    const candidates = buildCandidates(game);
    let matched = false;

    for (const fileName of candidates) {
      const url = toUrl(fileName);
      try {
        const bytes = await fetchBinary(url);
        if (!bytes) {
          continue;
        }
        fs.writeFileSync(outputPath, bytes);
        downloaded += 1;
        matched = true;
        break;
      } catch (error) {
        // try next candidate
      }
    }

    if (!matched) {
      missing += 1;
    }
  }

  const keep = new Set(games.map((g) => `${g.id}.png`));
  for (const file of fs.readdirSync(BOXART_DIR)) {
    if (!file.toLowerCase().endsWith('.png')) {
      continue;
    }
    if (!keep.has(file)) {
      fs.unlinkSync(path.join(BOXART_DIR, file));
    }
  }

  console.log(`Games: ${games.length}`);
  console.log(`Already exists: ${existed}`);
  console.log(`Downloaded: ${downloaded}`);
  console.log(`Missing match: ${missing}`);
}

await main();
