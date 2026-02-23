import { CATEGORIES, GAMES } from '../data/games.js';
import { NesEmulator } from '../emulator/nes-emulator.js';

const state = {
  query: '',
  category: '全部',
  filteredGames: [...GAMES],
  currentGame: null,
  isMuted: false,
};

const elements = {
  totalGames: document.getElementById('totalGames'),
  totalCategories: document.getElementById('totalCategories'),
  onlinePlayers: document.getElementById('onlinePlayers'),
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  categoryChips: document.getElementById('categoryChips'),
  gameGrid: document.getElementById('gameGrid'),
  resultCount: document.getElementById('resultCount'),
  modal: document.getElementById('playerModal'),
  modalTitleZh: document.getElementById('modalTitleZh'),
  modalTitleEn: document.getElementById('modalTitleEn'),
  modalMeta: document.getElementById('modalMeta'),
  modalStatus: document.getElementById('modalStatus'),
  closeModalBtn: document.getElementById('closeModalBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  resetBtn: document.getElementById('resetBtn'),
  muteBtn: document.getElementById('muteBtn'),
  fullscreenBtn: document.getElementById('fullscreenBtn'),
  canvas: document.getElementById('nesCanvas'),
};

const emulator = new NesEmulator({
  canvas: elements.canvas,
  onStatus: (statusText) => {
    elements.modalStatus.textContent = statusText;
  },
});

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalize(value) {
  return value.trim().toLowerCase();
}

function getMapperLabel(game) {
  if (game.mapper === null || game.mapper === undefined) {
    return 'M?';
  }
  return `M${game.mapper}`;
}

function getCoverSources(game) {
  const sources = [`./assets/boxarts/${encodeURIComponent(game.id)}.png`, `./assets/screens/${encodeURIComponent(game.id)}.png`];
  if (game.coverFile) {
    sources.push(`./assets/covers/${encodeURIComponent(game.coverFile)}`);
  }
  return sources;
}

function filterGames() {
  const q = normalize(state.query);

  state.filteredGames = GAMES.filter((game) => {
    const matchCategory = state.category === '全部' || game.category === state.category;
    if (!matchCategory) {
      return false;
    }

    if (!q) {
      return true;
    }

    return (
      normalize(game.nameZh).includes(q) ||
      normalize(game.nameEn).includes(q) ||
      normalize(game.sourceRomLabel ?? '').includes(q) ||
      normalize(game.romFile ?? '').includes(q)
    );
  });
}

function renderCategoryChips() {
  const categories = ['全部', ...CATEGORIES];
  elements.categoryChips.innerHTML = categories
    .map((category) => {
      const activeClass = category === state.category ? 'chip chip--active' : 'chip';
      return `<button class="${activeClass}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`;
    })
    .join('');
}

function renderStats() {
  elements.totalGames.textContent = String(GAMES.length);
  elements.totalCategories.textContent = String(CATEGORIES.length);
  elements.onlinePlayers.textContent = String(240 + Math.floor(Math.random() * 90));
}

function renderResultCount() {
  elements.resultCount.textContent = `共 ${state.filteredGames.length} 款`;
}

function renderGameGrid() {
  if (!state.filteredGames.length) {
    elements.gameGrid.innerHTML = `
      <div class="empty-state">
        <h3>没有找到匹配的游戏</h3>
        <p>试试更短的关键词，或切换分类。</p>
      </div>
    `;
    return;
  }

  elements.gameGrid.innerHTML = state.filteredGames
    .map((game) => {
      const coverSources = getCoverSources(game);
      const [primarySource, ...fallbackSources] = coverSources;
      const mapperLabel = getMapperLabel(game);
      const supportText = game.mapperSupported === false ? '内核不支持' : '支持';
      const cardClass = game.mapperSupported === false ? 'game-card game-card--unsupported' : 'game-card';
      const playBtnClass = game.mapperSupported === false ? 'play-btn play-btn--disabled' : 'play-btn';
      const playBtnText = game.mapperSupported === false ? '查看原因' : '开始游戏';
      return `
        <article class="${cardClass}" data-id="${game.id}">
          <button type="button" class="game-card__cover-btn" data-action="play" data-id="${game.id}" aria-label="开始 ${escapeHtml(game.nameZh)}">
            <img
              class="game-card__cover"
              src="${escapeHtml(primarySource)}"
              data-fallbacks="${escapeHtml(fallbackSources.join('|'))}"
              onerror="const arr=(this.dataset.fallbacks||'').split('|').filter(Boolean);if(!arr.length){this.onerror=null;}else{this.src=arr[0];this.dataset.fallbacks=arr.slice(1).join('|');}"
              alt="${escapeHtml(game.nameZh)} 封面"
              loading="lazy"
            />
          </button>
          <div class="game-card__overlay">
            <h3 class="game-card__title">${escapeHtml(game.nameZh)}</h3>
            <p class="game-card__subtitle">${escapeHtml(game.nameEn)}</p>
            <p class="game-card__meta">${game.year} · ${escapeHtml(game.category)} · ${escapeHtml(mapperLabel)} ${escapeHtml(supportText)} · 评分 ${game.rating.toFixed(1)}</p>
            <button type="button" class="${playBtnClass}" data-action="play" data-id="${game.id}">${playBtnText}</button>
          </div>
        </article>
      `;
    })
    .join('');
}

function renderAll() {
  filterGames();
  renderCategoryChips();
  renderResultCount();
  renderGameGrid();
}

function openModal() {
  elements.modal.classList.add('is-open');
  elements.modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('body-lock');
}

function setPlayerControlsDisabled(disabled) {
  const controls = [elements.pauseBtn, elements.resetBtn, elements.muteBtn, elements.fullscreenBtn];
  controls.forEach((btn) => {
    btn.disabled = disabled;
  });
}

function closeModal() {
  if (!elements.modal.classList.contains('is-open')) {
    return;
  }
  elements.modal.classList.remove('is-open');
  elements.modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('body-lock');
  state.currentGame = null;
  emulator.stop();
  setPlayerControlsDisabled(false);
  elements.pauseBtn.textContent = '暂停';
}

async function playGameById(gameId) {
  const game = GAMES.find((item) => item.id === gameId);
  if (!game) {
    return;
  }

  state.currentGame = game;
  const mapperLabel = getMapperLabel(game);
  const mapperName = game.mapperName ?? 'Unknown';
  elements.modalTitleZh.textContent = game.nameZh;
  elements.modalTitleEn.textContent = game.nameEn;
  elements.modalMeta.textContent = `${game.year} · ${game.category} · ${mapperLabel} ${mapperName} · 评分 ${game.rating.toFixed(1)} · ${game.romFile}`;
  elements.pauseBtn.textContent = '暂停';

  if (game.mapperSupported === false) {
    emulator.stop();
    setPlayerControlsDisabled(true);
    elements.modalStatus.textContent = `当前内核 jsnes 不支持 ${mapperLabel}（${mapperName}），该 ROM 无法运行。`;
    openModal();
    return;
  }

  setPlayerControlsDisabled(false);
  elements.modalStatus.textContent = '准备启动...';
  openModal();

  try {
    await emulator.start(`./roms/${encodeURIComponent(game.romFile)}`);
  } catch (error) {
    setPlayerControlsDisabled(true);
    elements.modalStatus.textContent = `启动失败：${error.message}`;
  }
}

function bindEvents() {
  elements.searchInput.addEventListener('input', (event) => {
    state.query = event.target.value;
    renderAll();
  });

  elements.clearSearchBtn.addEventListener('click', () => {
    state.query = '';
    elements.searchInput.value = '';
    renderAll();
    elements.searchInput.focus();
  });

  elements.categoryChips.addEventListener('click', (event) => {
    const target = event.target.closest('button[data-category]');
    if (!target) {
      return;
    }

    state.category = target.dataset.category;
    renderAll();
  });

  elements.gameGrid.addEventListener('click', (event) => {
    const target = event.target.closest('button[data-action="play"]');
    if (!target) {
      return;
    }
    const { id } = target.dataset;
    playGameById(id);
  });

  elements.closeModalBtn.addEventListener('click', closeModal);

  elements.modal.addEventListener('click', (event) => {
    if (event.target === elements.modal) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && elements.modal.classList.contains('is-open')) {
      closeModal();
    }
  });

  elements.pauseBtn.addEventListener('click', () => {
    emulator.togglePause();
    elements.pauseBtn.textContent = emulator.paused ? '继续' : '暂停';
  });

  elements.resetBtn.addEventListener('click', () => {
    emulator.reset();
  });

  elements.muteBtn.addEventListener('click', () => {
    state.isMuted = !state.isMuted;
    emulator.setMuted(state.isMuted);
    elements.muteBtn.textContent = state.isMuted ? '取消静音' : '静音';
  });

  elements.fullscreenBtn.addEventListener('click', async () => {
    const panel = document.getElementById('playerPanel');
    if (!panel) {
      return;
    }

    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }

    if (panel.requestFullscreen) {
      await panel.requestFullscreen();
    }
  });

  window.addEventListener('beforeunload', () => {
    emulator.destroy();
  });
}

function bootstrap() {
  renderStats();
  renderAll();
  bindEvents();
}

bootstrap();
