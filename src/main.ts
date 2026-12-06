import './styles/main.css';
import './styles/ui-polish.css';
import { Game } from './game/Game';
import { MusicController } from './audio/MusicController';
import { isBuildTool } from './building/BuildEditor';
import { CRAFT_RECIPES, canCraft, countCostOwned } from './systems/Crafting';
import {
  enterFullscreenLandscape,
  isFullscreen,
  isTouchDevice,
  toggleFullscreenLandscape,
} from './systems/DisplayMode';
import { loadWorldState, type SavedGameState } from './systems/SaveSystem';
import { Hud } from './ui/Hud';

const status = document.getElementById('status')!;
const musicButton = document.getElementById('music-toggle') as HTMLButtonElement;
const menuToggle = document.getElementById('menu-toggle') as HTMLButtonElement | null;
const gameMenu = document.getElementById('game-menu') as HTMLDivElement | null;
const diveButton = document.getElementById('dive-toggle') as HTMLButtonElement | null;
const craftButton = document.getElementById('craft-toggle') as HTMLButtonElement | null;
const buildButton = document.getElementById('build-toggle') as HTMLButtonElement | null;
const buildBar = document.getElementById('build-bar') as HTMLDivElement;
const rotateButton = document.getElementById('rotate-cabin') as HTMLButtonElement;
const toolButtons = [...buildBar.querySelectorAll<HTMLButtonElement>('[data-tool]')];
const mapButton = document.getElementById('map-toggle') as HTMLButtonElement | null;
const animButton = document.getElementById('anim-toggle') as HTMLButtonElement | null;
const seasonButton = document.getElementById('season-toggle') as HTMLButtonElement | null;
const fullscreenButton = document.getElementById('fullscreen-toggle') as HTMLButtonElement | null;
const continueButton = document.getElementById('continue-world') as HTMLButtonElement | null;
const titleScreen = document.getElementById('title-screen')!;
const pauseScreen = document.getElementById('pause-screen')!;
const craftScreen = document.getElementById('craft-screen')!;
const mapScreen = document.getElementById('map-screen')!;
const villageScreen = document.getElementById('village-screen')!;
const villageText = (id: string, text: string) => { document.getElementById(`village-${id}`)!.textContent = text; };
const gearBadgesEl = document.getElementById('gear-badges')!;
const craftListEl = document.getElementById('craft-list')!;
const worldMapCanvas = document.getElementById('world-map-canvas') as HTMLCanvasElement;
const saveStatusEl = document.getElementById('save-status');
const settingsPanel = document.getElementById('settings-panel')!;
const creditsPanel = document.getElementById('credits-panel')!;
const gameCanvas = document.getElementById('game')!;

try {
  let game: Game | null = null;
  let vitalsHud: Hud | null = null;

  const existingSave = loadWorldState();
  if (existingSave && continueButton) {
    continueButton.disabled = false;
    continueButton.innerHTML = 'CONTINUE <span>▶</span>';
  } else if (continueButton) {
    continueButton.innerHTML = 'CONTINUE <small>NO SAVE YET</small>';
  }

  const hideTitleDialogs = () => {
    settingsPanel.hidden = true;
    creditsPanel.hidden = true;
  };

  const launchWorld = (saved?: SavedGameState) => {
    game = new Game(
      gameCanvas as HTMLCanvasElement,
      status,
      Math.floor(Math.random() * 2_147_483_647),
      (hud) => {
        if (animButton) animButton.textContent = `Anim: ${hud.animationLabel} [T]`;
        if (seasonButton) seasonButton.textContent = `Season: ${hud.seasonLabel} [Q]`;
        if (buildButton) {
          buildButton.textContent = hud.buildMode ? 'EXIT BUILD' : 'BUILD MODE';
          buildButton.setAttribute('aria-pressed', String(hud.buildMode));
        }
        buildBar.hidden = !hud.buildMode;
        rotateButton.hidden = hud.buildTool !== 'cabin';
        for (const b of toolButtons) b.setAttribute('aria-pressed', String(b.dataset.tool === hud.buildTool));
        if (diveButton) diveButton.textContent = hud.underwater ? 'Surface [F]' : 'Dive [F]';
      },
      saved,
    );
    const popupBox = document.getElementById('villager-popup') as HTMLDivElement;
    let popupTimer = 0;
    game.onVillagerPopup = (popup) => {
      const activeGame = game!;
      const close = () => { window.clearTimeout(popupTimer); popupBox.hidden = true; };
      document.getElementById('popup-name')!.textContent = popup.name;
      document.getElementById('popup-text')!.textContent = popup.text;
      document.getElementById('popup-replies')!.replaceChildren(...popup.replies.map((reply) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = reply.label;
        button.addEventListener('click', () => { close(); activeGame.answerVillager(popup.npcId, reply.id); });
        return button;
      }));
      popupBox.hidden = false;
      window.clearTimeout(popupTimer);
      popupTimer = window.setTimeout(close, 12000);
    };
    game.onTalk = (npcId) => openVillage(npcId);
    game.onPanelRequest = (panel) => (panel === 'craft' ? openCraft() : openMap());
    hideTitleDialogs();
    titleScreen.hidden = true;
    gameCanvas.classList.add('playing');
    document.body.classList.add('in-game');
    vitalsHud?.dispose();
    vitalsHud = new Hud(game);
    if (isTouchDevice()) void enterFullscreenLandscape();
    game.start();
  };

  const closeGameMenu = () => {
    if (gameMenu) gameMenu.hidden = true;
    menuToggle?.setAttribute('aria-expanded', 'false');
  };
  menuToggle?.addEventListener('click', () => {
    if (!gameMenu) return;
    gameMenu.hidden = !gameMenu.hidden;
    menuToggle.setAttribute('aria-expanded', String(!gameMenu.hidden));
  });
  buildButton?.addEventListener('click', () => { closeGameMenu(); buildButton.blur(); game?.toggleBuildMode(); });
  rotateButton.addEventListener('click', () => { rotateButton.blur(); game?.rotateCabin(); });
  for (const b of toolButtons) {
    b.addEventListener('click', () => {
      b.blur();
      if (isBuildTool(b.dataset.tool)) game?.setBuildTool(b.dataset.tool);
    });
  }
  diveButton?.addEventListener('click', () => { closeGameMenu(); game?.requestDiveToggle(); });
  animButton?.addEventListener('click', () => { closeGameMenu(); game?.cycleAnimationType(); });
  seasonButton?.addEventListener('click', () => { closeGameMenu(); game?.cycleSeason(); });

  const syncFullscreenLabel = () => {
    if (!fullscreenButton) return;
    const active = isFullscreen();
    fullscreenButton.textContent = active ? '⛶ Exit FS' : '⛶ Fullscreen';
    fullscreenButton.setAttribute('aria-pressed', String(active));
  };
  syncFullscreenLabel();
  document.addEventListener('fullscreenchange', syncFullscreenLabel);
  fullscreenButton?.addEventListener('click', () => {
    closeGameMenu();
    void toggleFullscreenLandscape().then(syncFullscreenLabel);
  });
  musicButton.addEventListener('click', closeGameMenu);

  const music = new MusicController(musicButton);
  void music.start();

  document.getElementById('new-world')?.addEventListener('click', () => {
    launchWorld();
  });

  continueButton?.addEventListener('click', () => {
    const saved = loadWorldState();
    if (saved) launchWorld(saved);
  });

  document.getElementById('open-settings')?.addEventListener('click', () => {
    settingsPanel.hidden = false;
    creditsPanel.hidden = true;
  });
  document.getElementById('open-credits')?.addEventListener('click', () => {
    creditsPanel.hidden = false;
    settingsPanel.hidden = true;
  });
  document.getElementById('settings-music')?.addEventListener('click', () => musicButton.click());
  document.getElementById('pause-settings')?.addEventListener('click', () => musicButton.click());

  document.querySelectorAll<HTMLElement>('[data-close]').forEach((button) => {
    button.addEventListener('click', () => {
      settingsPanel.hidden = true;
      creditsPanel.hidden = true;
    });
  });

  const renderCraftModal = () => {
    if (!game) return;
    const activeGame = game;
    const inv = activeGame.getInventoryState();

    gearBadgesEl.replaceChildren();
    for (const badge of activeGame.getGearBadges()) {
      const span = document.createElement('span');
      span.className = `gear-badge${badge.owned ? ' owned' : ''}`;
      span.textContent = badge.owned ? `✓ ${badge.label}` : badge.label;
      gearBadgesEl.appendChild(span);
    }

    craftListEl.replaceChildren();
    for (const recipe of CRAFT_RECIPES) {
      const ownedGear = Boolean(recipe.gearKey && inv.gear[recipe.gearKey]);
      const craftable = canCraft(inv, recipe);

      const row = document.createElement('div');
      row.className = 'craft-row';

      const info = document.createElement('div');
      info.className = 'craft-info';

      const title = document.createElement('div');
      title.className = 'craft-title';
      title.textContent = recipe.name;

      const desc = document.createElement('div');
      desc.className = 'craft-desc';
      desc.textContent = recipe.summary;

      const cost = document.createElement('div');
      cost.className = 'craft-cost';
      cost.textContent = recipe.costs
        .map((c) => `${countCostOwned(inv, c)}/${c.amount} ${c.label}`)
        .join(' · ');

      info.append(title, desc, cost);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'craft-btn';
      btn.disabled = !craftable;
      btn.textContent = ownedGear
        ? 'EQUIPPED'
        : recipe.category === 'build'
          ? 'BUILD'
          : recipe.category === 'consume'
            ? 'USE'
            : 'CRAFT';
      btn.addEventListener('click', () => {
        const outcome = activeGame.craft(recipe.id);
        if (outcome.ok && recipe.structureKind) {
          closeOverlays();
          return;
        }
        renderCraftModal();
      });

      row.append(info, btn);
      craftListEl.appendChild(row);
    }
  };

  /** Shows a conversation when `npcId` is given, otherwise the village overview. */
  const openVillage = (npcId?: string, result = '') => {
    if (!game || game.isBuilding || !pauseScreen.hidden || !titleScreen.hidden) return;
    const activeGame = game;
    const talk = npcId ? activeGame.getConversation(npcId) : null;
    const report = talk ? null : activeGame.getVillageReport();
    const view = talk ?? report!;
    craftScreen.hidden = true;
    mapScreen.hidden = true;
    activeGame.pause();
    villageText('title', view.title);
    villageText('subtitle', view.subtitle);
    villageText('line', view.line);
    villageText('purse', view.purse);
    villageText('result', result);
    const list = document.getElementById('village-list')!;
    list.replaceChildren();
    for (const offer of talk?.offers ?? []) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'craft-btn';
      button.textContent = offer.label;
      button.addEventListener('click', () => openVillage(npcId, activeGame.tradeWith(npcId!, offer.id).message));
      list.appendChild(button);
    }
    for (const resident of report?.residents ?? []) {
      const row = document.createElement('p');
      row.textContent = resident;
      list.appendChild(row);
    }
    villageScreen.hidden = false;
    document.body.classList.add('paused');
  };

  const closeOverlays = () => {
    villageScreen.hidden = true;
    craftScreen.hidden = true;
    mapScreen.hidden = true;
    document.body.classList.remove('paused');
    game?.resume();
  };

  const openCraft = () => {
    if (!game || game.isBuilding || !pauseScreen.hidden || !titleScreen.hidden) return;
    mapScreen.hidden = true;
    game.pause();
    renderCraftModal();
    craftScreen.hidden = false;
    document.body.classList.add('paused');
  };

  const openMap = () => {
    if (!game || !pauseScreen.hidden || !titleScreen.hidden) return;
    craftScreen.hidden = true;
    game.pause();
    game.drawWorldMap(worldMapCanvas);
    mapScreen.hidden = false;
    document.body.classList.add('paused');
  };

  craftButton?.addEventListener('click', () => {
    closeGameMenu();
    if (craftScreen.hidden) openCraft();
    else closeOverlays();
  });
  mapButton?.addEventListener('click', () => {
    closeGameMenu();
    if (mapScreen.hidden) openMap();
    else closeOverlays();
  });
  document.getElementById('close-craft')?.addEventListener('click', closeOverlays);
  document.getElementById('close-map')?.addEventListener('click', closeOverlays);
  document.getElementById('close-village')?.addEventListener('click', closeOverlays);
  document.getElementById('village-toggle')?.addEventListener('click', () => { closeGameMenu(); openVillage(); });

  const pause = () => {
    if (!game) return;
    closeGameMenu();
    craftScreen.hidden = true;
    mapScreen.hidden = true;
    game.pause();
    const ok = game.saveProgress();
    if (saveStatusEl) {
      saveStatusEl.textContent = ok
        ? 'WORLD PROGRESS SAVED AUTOMATICALLY'
        : 'SAVED IN MEMORY (STORAGE UNAVAILABLE)';
    }
    pauseScreen.hidden = false;
    document.body.classList.add('paused');
  };
  const resume = () => {
    pauseScreen.hidden = true;
    document.body.classList.remove('paused');
    game?.resume();
  };

  document.getElementById('save-game')?.addEventListener('click', () => {
    if (!game) return;
    const ok = game.saveProgress();
    if (saveStatusEl) {
      saveStatusEl.textContent = ok
        ? 'WORLD PROGRESS SAVED ✓'
        : 'COULD NOT SAVE TO BROWSER STORAGE';
    }
  });

  document.getElementById('resume-game')?.addEventListener('click', resume);
  document.getElementById('pause-menu-button')?.addEventListener('click', pause);
  document.getElementById('return-title')?.addEventListener('click', () => window.location.reload());
  window.addEventListener('keydown', (event) => {
    if (!game || titleScreen.hidden === false) return;
    if (event.code === 'Escape') {
      event.preventDefault();
      if (gameMenu && !gameMenu.hidden) closeGameMenu();
      else if (!craftScreen.hidden || !mapScreen.hidden || !villageScreen.hidden) closeOverlays();
      else if (pauseScreen.hidden) pause();
      else resume();
      return;
    }
    if (!pauseScreen.hidden || !villageScreen.hidden) return;
    if (event.code === 'KeyC') {
      event.preventDefault();
      if (craftScreen.hidden) openCraft();
      else closeOverlays();
    } else if (event.code === 'KeyM') {
      event.preventDefault();
      if (mapScreen.hidden) openMap();
      else closeOverlays();
    }
  });
} catch (error) {
  console.error(error);
  status.textContent = `Could not start: ${error instanceof Error ? error.message : error}`;
}
