import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROM_DIR = path.resolve('roms');
const GAMES_PATH = path.resolve('src/data/games.js');
const COVERS_DIR = path.resolve('assets/covers');
const ROM_MAP_PATH = path.resolve('scripts/rom-map.tsv');
const LEGACY_ROM_RE = /^fc-\d+\.nes$/i;
const JSNES_SUPPORTED_MAPPERS = new Set([0, 1, 2, 3, 4, 5, 7, 11, 34, 38, 66, 94, 140, 180]);
const MAPPER_NAME_MAP = {
  0: 'NROM',
  1: 'MMC1',
  2: 'UNROM',
  3: 'CNROM',
  4: 'MMC3',
  5: 'MMC5',
  7: 'AOROM',
  9: 'MMC2',
  11: 'Color Dreams',
  34: 'BNROM/NINA-001',
  38: 'Mapper 38',
  66: 'GNROM',
  69: 'Sunsoft FME-7',
  83: 'Cony/Yoko Mapper 83',
  90: 'Mapper 90',
  94: 'Mapper 94',
  99: 'VS System Mapper 99',
  117: 'Mapper 117',
  140: 'Mapper 140',
  180: 'Mapper 180',
  182: 'Mapper 182',
  187: 'Mapper 187',
};

const ZH_NAME_MAP = {
  '1942': '1942',
  'Adventure Island': '高桥名人冒险岛',
  Arkanoid: '打砖块',
  'Bad Dudes': '坏小子',
  'Balloon Fight': '气球大战',
  Baseball: '棒球',
  'Battle City': '坦克大战',
  'Battle Tank': '坦克大战外传',
  Battletoads: '战蛙',
  'Binary Land': '二进制乐园',
  'Bionic Commando': '希特勒复活',
  'Blaster Master': '爆破大师',
  Bomberman: '炸弹人',
  'Boulder Dash': '推石头',
  'Captain America': '美国队长',
  'Captain Tsubasa': '天使之翼',
  'Championship Rally': '冠军拉力赛',
  'Circus Charlie': '马戏团',
  'Crash Boys': 'Crash Boys',
  'Cobra Triangle': '眼镜蛇三角',
  Conflict: '冲突',
  'Contra Force': '魂斗罗力量',
  Contra: '魂斗罗',
  'Cowboy Kid': '牛仔小子',
  Crystalis: '水晶战争',
  'Darkwing Duck': '黑暗之鸭',
  'Demon Sword': '魔剑道',
  'Desert Commander': '沙漠风暴',
  'Duck Tales': '唐老鸭历险记',
  'EarthBound Zero': '地球冒险',
  Excitebike: '越野机车',
  'F1 Race': 'F1赛车',
  'Fatal Fury 2': '饿狼传说2',
  'Final Fight 3': '快打旋风3',
  'Ghosts n Goblins': '魔界村',
  Godzilla: '哥斯拉',
  Golf: '高尔夫',
  Gradius: '宇宙巡航机',
  'Hammerin Harry': '铁锤小子',
  Hook: '铁钩船长',
  'Ikari Warriors': '怒',
  'Isolated Warrior': '孤独战士',
  'Jackie Chan': '成龙',
  'Jungle Book': '森林王子',
  'Kabuki Quantum': '歌舞伎量子',
  'Kickle Cubicle': '踢方块',
  'Life Force': '沙罗曼蛇',
  'Lion King': '狮子王',
  'Little Nemo': '梦之勇士',
  'Lode Runner': '淘金者',
  'Low G Man': '重力战士',
  'Lunar Pool': '月球台球',
  'Mach Rider': '机车大赛',
  'Maniac Mansion': '疯人院',
  'Mario Yoshi': '马里奥与耀西',
  'Marble Madness': '疯狂弹珠',
  'Mega Man 2': '洛克人2',
  'Mega Man 4': '洛克人4',
  'Mega Man': '洛克人',
  'Metal Gear': '合金装备',
  Metroid: '银河战士',
  'Micro Machines': '微型机器',
  'Mortal Kombat 4': '真人快打4',
  'Mr Gimmick': '奇米大冒险',
  'New Zealand Story': '新西兰物语',
  'Ninja Crusaders': '忍者十字军',
  'Over Horizon': '地平线突击',
  'Pac-Man': '吃豆人',
  'Parasol Stars': '彩虹伞星',
  Parodius: '幻想空战',
  Pinball: '弹珠台',
  'Probotector 2': '魂斗罗2 欧版',
  Probotector: '魂斗罗 欧版',
  'Punch-Out': '拳击',
  'RC Pro-Am': '遥控赛车',
  'Rad Racer': '方程式赛车',
  'Rainbow Islands': '彩虹岛',
  'Road Fighter': '公路赛车',
  RoboCop: '机械战警',
  'Rod Land': '魔棒大陆',
  'Rush n Attack': '绿色兵团',
  Rygar: '人间兵器',
  'San Guo Zhi 4': '三国志4',
  'San Guo Zhi': '三国志',
  Shadowgate: '暗影之门',
  Shatterhand: '霹雳神兵',
  'Silent Service': '静默潜航',
  'Spider-Man': '蜘蛛侠',
  'Street Fighter V Turbo': '街头霸王V Turbo',
  'Street Fighter Zero 2': '街霸ZERO2',
  'Super Donkey Kong': '超级大金刚',
  'Super Mario World': '超级马里奥世界',
  'King of Fighters 99': '拳皇99',
  'Gun Smoke': '荒野大镖客',
  TMNT: '忍者神龟',
  Tennis: '网球',
  Tetris: '俄罗斯方块',
  'World Heroes 2': '世界英雄2',
  'Wrecking Crew': '拆屋工',
  Xevious: '铁板阵',
};

const YEAR_MAP = {
  '1942': 1985,
  'Adventure Island': 1986,
  Arkanoid: 1986,
  'Balloon Fight': 1985,
  Baseball: 1983,
  'Battle City': 1985,
  Battletoads: 1991,
  Bomberman: 1985,
  'Captain Tsubasa': 1988,
  'Circus Charlie': 1984,
  'Crash Boys': 1992,
  Contra: 1987,
  'Contra Force': 1992,
  Crystalis: 1990,
  'Darkwing Duck': 1992,
  'Duck Tales': 1989,
  Excitebike: 1984,
  'F1 Race': 1984,
  'Ghosts n Goblins': 1986,
  Golf: 1984,
  Gradius: 1986,
  'Life Force': 1987,
  'Lode Runner': 1984,
  'Mario Yoshi': 1992,
  'Mach Rider': 1985,
  'Mega Man': 1987,
  'Mega Man 2': 1988,
  'Mega Man 4': 1991,
  'Metal Gear': 1987,
  Metroid: 1986,
  'Pac-Man': 1984,
  Pinball: 1984,
  'Punch-Out': 1987,
  Rygar: 1987,
  'Gun Smoke': 1988,
  'King of Fighters 99': 1999,
  'Street Fighter V Turbo': 1995,
  Tetris: 1989,
  Tennis: 1984,
  Xevious: 1988,
};

const CATEGORY_RULES = [
  { re: /tetris|arkanoid|boulder|kickle|lode runner|maniac mansion|marble|pinball|binary|shadowgate|mario yoshi|yoshi/i, category: '解谜' },
  { re: /f1|race|racer|rally|road fighter|rc pro-am|micro machines|mach rider|rad racer|championship/i, category: '竞速' },
  { re: /baseball|tennis|golf|captain tsubasa|punch-out|crash boys/i, category: '体育' },
  { re: /mortal kombat|fatal fury|street fighter|world heroes|king of fighters|kof/i, category: '格斗' },
  { re: /crystalis|earthbound|san guo zhi|maniac mansion/i, category: 'RPG' },
  { re: /desert commander|conflict|silent service/i, category: '策略' },
  { re: /1942|gradius|life force|xevious|over horizon|parodius|contra|probotector|ikari|isolated warrior|battle city|battle tank|cobra|gun smoke/i, category: '射击' },
  { re: /adventure island|duck tales|darkwing|little nemo|lion king|jungle book|super mario world|super donkey kong|wrecking crew|rainbow islands|new zealand|rod land|parasol/i, category: '平台' },
  { re: /tmnt|battletoads|bionic|metal gear|metroid|rygar|robocop|godzilla|hammerin harry|blaster master|ninja|shatterhand|spider-man|jackie chan|bad dudes|demon sword|mr gimmick|kabuki|hook|low g man/i, category: '动作' },
];

const CATEGORY_ORDER = ['平台', '动作', '射击', 'RPG', '解谜', '体育', '竞速', '格斗', '策略', '未分类', '益智', '动作解谜', '精度测试', 'CPU测试'];

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function toDisplayName(fileName) {
  return fileName
    .replace(/\.nes$/i, '')
    .replaceAll('_', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toSlug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom';
}

function hashInt(value) {
  let h = 2166136261;
  for (const char of value) {
    h ^= char.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function inferCategory(name) {
  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(name)) {
      return rule.category;
    }
  }
  return '未分类';
}

function inferYear(name) {
  return YEAR_MAP[name] ?? 1990;
}

function inferZhName(name) {
  return ZH_NAME_MAP[name] ?? name;
}

function inferRating(seed) {
  const value = 7 + (hashInt(seed) % 30) / 10;
  return Number(value.toFixed(1));
}

function categoryHue(category) {
  const preset = {
    平台: 194,
    动作: 16,
    射击: 42,
    RPG: 145,
    解谜: 264,
    体育: 210,
    竞速: 345,
    格斗: 8,
    策略: 168,
    未分类: 202,
    益智: 188,
    动作解谜: 328,
    精度测试: 46,
    CPU测试: 132,
  };
  if (preset[category] !== undefined) {
    return preset[category];
  }
  return 180 + (hashInt(category) % 140);
}

function makeCoverSvg(game) {
  const hue = categoryHue(game.category);
  const safeZh = escapeXml(game.nameZh);
  const safeEn = escapeXml(game.nameEn);
  const safeCategory = escapeXml(game.category);
  const safeRom = escapeXml(game.romFile);
  const safeId = escapeXml(game.id);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" role="img" aria-label="${safeZh} 封面">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="hsl(${hue}, 88%, 56%)"/>
      <stop offset="100%" stop-color="hsl(${(hue + 58) % 360}, 84%, 28%)"/>
    </linearGradient>
    <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse">
      <path d="M22 0H0V22" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="640" height="360" fill="url(#bg)"/>
  <rect width="640" height="360" fill="url(#grid)"/>
  <rect x="24" y="24" width="592" height="312" rx="20" fill="rgba(0,0,0,0.28)" stroke="rgba(255,255,255,0.42)"/>

  <text x="46" y="82" font-family="'Noto Sans SC','Microsoft YaHei',sans-serif" font-size="20" fill="rgba(255,255,255,0.94)">FC ONLINE ARCADE</text>
  <text x="46" y="132" font-family="'Noto Sans SC','Microsoft YaHei',sans-serif" font-size="39" font-weight="700" fill="#ffffff">${safeZh}</text>
  <text x="46" y="174" font-family="'Bebas Neue','Arial',sans-serif" font-size="31" letter-spacing="1" fill="rgba(255,255,255,0.95)">${safeEn}</text>

  <rect x="46" y="208" width="250" height="44" rx="10" fill="rgba(255,255,255,0.9)"/>
  <text x="58" y="237" font-family="'Noto Sans SC','Microsoft YaHei',sans-serif" font-size="20" font-weight="700" fill="#092232">${safeCategory}</text>

  <text x="46" y="302" font-family="'Noto Sans SC','Microsoft YaHei',sans-serif" font-size="20" fill="rgba(255,255,255,0.92)">${safeRom}</text>
  <text x="590" y="316" text-anchor="end" font-family="'Bebas Neue','Arial',sans-serif" font-size="35" fill="rgba(255,255,255,0.9)">${safeId}</text>
</svg>
`;
}

async function loadExistingGames() {
  if (!fs.existsSync(GAMES_PATH)) {
    return [];
  }

  try {
    const url = `${pathToFileURL(GAMES_PATH).href}?t=${Date.now()}`;
    const mod = await import(url);
    if (Array.isArray(mod.GAMES)) {
      return mod.GAMES;
    }
  } catch (error) {
    console.warn(`Failed to load existing games: ${error.message}`);
  }

  return [];
}

function ensureNumericYear(value, fallback) {
  const num = Number(value);
  if (Number.isFinite(num)) {
    return Math.round(num);
  }
  return fallback;
}

function ensureRating(value, seed) {
  const num = Number(value);
  if (Number.isFinite(num)) {
    return Number(num.toFixed(1));
  }
  return inferRating(seed);
}

function readMapperInfo(romFile) {
  const romPath = path.join(ROM_DIR, romFile);

  try {
    const romBuffer = fs.readFileSync(romPath);
    if (romBuffer.length < 16) {
      return {
        mapper: null,
        mapperName: 'Invalid ROM Header',
        mapperSupported: false,
      };
    }

    const header = romBuffer.subarray(0, 16);
    const isINes = header[0] === 0x4e && header[1] === 0x45 && header[2] === 0x53 && header[3] === 0x1a;

    if (!isINes) {
      return {
        mapper: null,
        mapperName: 'Unknown ROM Format',
        mapperSupported: false,
      };
    }

    const mapper = (header[6] >> 4) | (header[7] & 0xf0);
    return {
      mapper,
      mapperName: MAPPER_NAME_MAP[mapper] ?? `Unknown Mapper ${mapper}`,
      mapperSupported: JSNES_SUPPORTED_MAPPERS.has(mapper),
    };
  } catch {
    return {
      mapper: null,
      mapperName: 'Read Error',
      mapperSupported: false,
    };
  }
}

function scoreRomName(fileName) {
  let score = 0;
  if (LEGACY_ROM_RE.test(fileName)) {
    score += 1000;
  }
  score += fileName.length;
  return score;
}

function selectRomFiles() {
  const allRomFiles = fs
    .readdirSync(ROM_DIR)
    .filter((file) => file.toLowerCase().endsWith('.nes'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));

  const namedRomFiles = allRomFiles.filter((file) => !LEGACY_ROM_RE.test(file));
  const usingNamedOnly = namedRomFiles.length > 0;
  const candidateFiles = usingNamedOnly ? namedRomFiles : allRomFiles;
  const ignoredLegacyCount = usingNamedOnly ? allRomFiles.length - namedRomFiles.length : 0;

  const uniqueByHash = new Map();
  const uniqueFiles = [];
  let hashDedupRemovedCount = 0;

  for (const romFile of candidateFiles) {
    const romPath = path.join(ROM_DIR, romFile);
    const romBuffer = fs.readFileSync(romPath);
    const romHash = crypto.createHash('sha1').update(romBuffer).digest('hex');
    const key = `${romBuffer.length}:${romHash}`;

    const existing = uniqueByHash.get(key);
    if (!existing) {
      uniqueByHash.set(key, romFile);
      uniqueFiles.push(romFile);
      continue;
    }

    hashDedupRemovedCount += 1;

    const keepCurrent = scoreRomName(romFile) < scoreRomName(existing);
    if (!keepCurrent) {
      continue;
    }

    uniqueByHash.set(key, romFile);
    const index = uniqueFiles.indexOf(existing);
    if (index >= 0) {
      uniqueFiles[index] = romFile;
    }
  }

  uniqueFiles.sort((a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }));

  return {
    allRomCount: allRomFiles.length,
    ignoredLegacyCount,
    hashDedupRemovedCount,
    romFiles: uniqueFiles,
  };
}

const romSelection = selectRomFiles();
const romFiles = romSelection.romFiles;

const existingGames = await loadExistingGames();
const existingByRom = new Map(existingGames.filter((item) => item && item.romFile).map((item) => [item.romFile, item]));

let maxId = 0;
for (const game of existingGames) {
  const m = String(game.id ?? '').match(/^fc-(\d+)$/i);
  if (m) {
    maxId = Math.max(maxId, Number(m[1]));
  }
}

function nextId() {
  maxId += 1;
  return `fc-${String(maxId).padStart(3, '0')}`;
}

const games = [];
let newCount = 0;

for (const romFile of romFiles) {
  const existing = existingByRom.get(romFile);
  const title = toDisplayName(romFile);
  const mapperInfo = readMapperInfo(romFile);

  if (existing) {
    const id = /^fc-\d+$/i.test(String(existing.id ?? '')) ? String(existing.id) : nextId();
    games.push({
      id,
      nameZh: String(existing.nameZh ?? inferZhName(title)),
      nameEn: String(existing.nameEn ?? title),
      year: ensureNumericYear(existing.year, inferYear(title)),
      category: String(existing.category ?? inferCategory(title)),
      rating: ensureRating(existing.rating, `${romFile}:rating`),
      romFile,
      coverFile: String(existing.coverFile ?? `${id}.svg`),
      sourceRom: String(existing.sourceRom ?? toSlug(title)),
      sourceRomLabel: String(existing.sourceRomLabel ?? title),
      mapper: mapperInfo.mapper,
      mapperName: mapperInfo.mapperName,
      mapperSupported: mapperInfo.mapperSupported,
    });
    continue;
  }

  const id = nextId();
  games.push({
    id,
    nameZh: inferZhName(title),
    nameEn: title,
    year: inferYear(title),
    category: inferCategory(title),
    rating: inferRating(romFile),
    romFile,
    coverFile: `${id}.svg`,
    sourceRom: toSlug(title),
    sourceRomLabel: title,
    mapper: mapperInfo.mapper,
    mapperName: mapperInfo.mapperName,
    mapperSupported: mapperInfo.mapperSupported,
  });
  newCount += 1;
}

const categories = [...new Set(games.map((game) => game.category))].sort((a, b) => {
  const ai = CATEGORY_ORDER.indexOf(a);
  const bi = CATEGORY_ORDER.indexOf(b);
  if (ai === -1 && bi === -1) {
    return a.localeCompare(b, 'zh');
  }
  if (ai === -1) {
    return 1;
  }
  if (bi === -1) {
    return -1;
  }
  return ai - bi;
});

fs.mkdirSync(COVERS_DIR, { recursive: true });
const keepCoverFiles = new Set();
for (const game of games) {
  const coverFile = game.coverFile;
  keepCoverFiles.add(coverFile);
  fs.writeFileSync(path.join(COVERS_DIR, coverFile), makeCoverSvg(game), 'utf8');
}

for (const file of fs.readdirSync(COVERS_DIR)) {
  if (!file.toLowerCase().endsWith('.svg')) {
    continue;
  }
  if (!keepCoverFiles.has(file)) {
    fs.unlinkSync(path.join(COVERS_DIR, file));
  }
}

const gamesOutput = `export const CATEGORIES = ${JSON.stringify(categories, null, 2)};\n\nexport const GAMES = ${JSON.stringify(games, null, 2)};\n`;
fs.writeFileSync(GAMES_PATH, gamesOutput, 'utf8');

const romMapOutput = games.map((game) => `${game.romFile}\t${game.sourceRom}`).join('\n') + '\n';
fs.writeFileSync(ROM_MAP_PATH, romMapOutput, 'utf8');

console.log(`ROM files: ${romFiles.length}`);
console.log(`Ignored legacy fc ROMs: ${romSelection.ignoredLegacyCount}`);
console.log(`Hash dedup removed: ${romSelection.hashDedupRemovedCount}`);
console.log(`ROM files scanned: ${romSelection.allRomCount}`);
console.log(`Games synced: ${games.length}`);
console.log(`Newly integrated: ${newCount}`);
console.log(`Covers generated: ${games.length}`);
