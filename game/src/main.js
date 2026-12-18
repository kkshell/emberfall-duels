// Emberfall Duels entry point: screen flow, mouse and keyboard input,
// turn sequencing with animation, and the drifting-ember backdrop.

import { DIFFICULTIES, cardOf, newGame, playCard, redrawHand, resolveClash, startRound } from './rules.js';
import { keeperTurn } from './ai.js';
import { endHtml, helpHtml, tableHtml, titleHtml } from './render.js';
import { stageShot } from './shots.js';
import { isMuted, setMuted, sfx } from './audio.js';

const app = document.getElementById('app');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(location.search);

const ui = {
  screen: 'title',
  difficulty: 'standard',
  selectedUid: null,
  busy: false,
  busyText: '',
  showHelp: false,
  showEnd: false,
  muted: false,
  newUids: new Set(),
  shakingUids: new Set(),
  clashLane: -1,
};
let game = newGame({ seed: Number(params.get('seed')) || 20261218 });

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function render() {
  let html = ui.screen === 'title' ? titleHtml(ui) : tableHtml(game, ui);
  if (ui.showHelp) html += helpHtml();
  if (ui.showEnd && game.winner) html += endHtml(game);
  app.innerHTML = html;
  statusLine.textContent = game.winner
    ? (game.winner === 'player' ? 'Victory. You win the duel.' : 'Defeat. The Keeper wins.')
    : `Round ${game.round}. You ${game.player.life} life, Keeper ${game.keeper.life} life.`;
}

function floatText(lane, side, text, heal = false) {
  const laneEl = app.querySelector(`[data-lane="${lane}"]`);
  if (!laneEl) return;
  const rect = laneEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floatNum${heal ? ' healNum' : ''}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2 - 24}px`;
  el.style.top = `${side === 'keeper' ? rect.top + 46 : rect.bottom - 96}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function announceEvents(events) {
  for (const event of events) {
    if (event.type === 'heroDamage' && event.amount > 0) {
      floatText(event.lane, event.side, `-${event.amount} ♥`);
      sfx.hurt();
    }
    if (event.type === 'creatureDamage') {
      ui.shakingUids.add(event.uid);
      floatText(event.lane, event.side, `-${event.amount}`);
    }
    if (event.type === 'creatureDeath') sfx.death();
    if (event.type === 'frozen') sfx.freeze();
    if (event.type === 'shieldPop') floatText(event.lane, event.side, 'SHIELD!', true);
  }
}

function beginDuel() {
  const seed = Number(params.get('seed')) || (Date.now() % 2147483647);
  game = newGame({ seed, difficulty: ui.difficulty });
  ui.screen = 'table';
  ui.selectedUid = null;
  ui.showEnd = false;
  ui.busy = false;
  startRound(game);
  ui.newUids = new Set(game.player.hand.map((c) => c.uid));
  render();
  sfx.deal();
  setTimeout(() => { ui.newUids.clear(); }, 600);
}

function finishIfOver() {
  if (!game.winner) return false;
  ui.busy = false;
  ui.showEnd = true;
  render();
  if (game.winner === 'player') sfx.win(); else sfx.lose();
  return true;
}

async function endTurn() {
  if (ui.busy || game.phase !== 'player' || game.winner) return;
  ui.selectedUid = null;
  ui.busy = true;
  ui.busyText = '🏮 The Keeper answers from its open hand…';
  game.phase = 'keeper';
  render();
  sfx.turn();
  await sleep(650);
  const blunder = DIFFICULTIES[game.difficulty]?.blunder ?? 0;
  await keeperTurn(game, async (events) => {
    const played = events.find((e) => e.type === 'played');
    if (played) {
      ui.newUids = new Set([played.uid]);
      if (played.resonance) sfx.resonance(); else sfx.play();
    }
    announceEvents(events);
    render();
    await sleep(780);
    ui.newUids.clear();
    ui.shakingUids.clear();
  }, blunder);
  if (finishIfOver()) return;

  ui.busyText = '⚔ The lanes clash!';
  render();
  for (let lane = 0; lane < 3; lane += 1) {
    if (game.player.lanes[lane] || game.keeper.lanes[lane]) {
      ui.clashLane = lane;
      render();
      sfx.clash();
      await sleep(520);
    }
  }
  ui.clashLane = -1;
  const events = resolveClash(game);
  announceEvents(events);
  render();
  await sleep(950);
  ui.shakingUids.clear();
  if (finishIfOver()) return;

  const before = new Set(game.player.hand.map((c) => c.uid));
  startRound(game);
  ui.newUids = new Set(game.player.hand.filter((c) => !before.has(c.uid)).map((c) => c.uid));
  ui.busy = false;
  ui.busyText = '';
  render();
  sfx.deal();
  setTimeout(() => { ui.newUids.clear(); render(); }, 650);
}

function tryPlaySelected(lane) {
  if (!ui.selectedUid || ui.busy || game.phase !== 'player') return;
  const instance = game.player.hand.find((c) => c.uid === ui.selectedUid);
  if (!instance) return;
  const card = cardOf(instance);
  const events = playCard(game, 'player', ui.selectedUid, lane);
  if (!events) {
    sfx.hurt();
    return;
  }
  ui.selectedUid = null;
  if (events[0].resonance) sfx.resonance();
  else if (card.kind === 'spell') sfx.spell();
  else sfx.play();
  if (card.effect === 'healShield') sfx.heal();
  announceEvents(events);
  render();
  setTimeout(() => { ui.shakingUids.clear(); if (!game.winner) render(); }, 700);
  finishIfOver();
}

function selectCard(uid) {
  if (ui.busy || game.phase !== 'player' || game.winner) return;
  const instance = game.player.hand.find((c) => c.uid === uid);
  if (!instance) return;
  if (cardOf(instance).cost > game.player.energy) {
    sfx.hurt();
    return;
  }
  ui.selectedUid = ui.selectedUid === uid ? null : uid;
  sfx.select();
  render();
}

app.addEventListener('click', (event) => {
  const actionEl = event.target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    if (action === 'start' || action === 'again') beginDuel();
    else if (action === 'difficulty') { ui.difficulty = actionEl.dataset.diff; sfx.select(); render(); }
    else if (action === 'end-turn') endTurn();
    else if (action === 'redraw') { if (redrawHand(game)) { ui.selectedUid = null; sfx.deal(); render(); } }
    else if (action === 'concede') {
      if (!game.winner) { game.winner = 'keeper'; game.phase = 'over'; }
      ui.showEnd = true; render(); sfx.lose();
    } else if (action === 'title') { ui.screen = 'title'; ui.showEnd = false; render(); }
    else if (action === 'help') { ui.showHelp = true; render(); }
    else if (action === 'close-help') { ui.showHelp = false; render(); }
    else if (action === 'mute') { ui.muted = setMuted(!isMuted()); render(); }
    return;
  }
  const handCard = event.target.closest('[data-hand-index]');
  if (handCard) {
    selectCard(Number(handCard.dataset.uid));
    return;
  }
  const laneEl = event.target.closest('[data-lane]');
  if (laneEl && ui.selectedUid) tryPlaySelected(Number(laneEl.dataset.lane));
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'h') { ui.showHelp = !ui.showHelp; render(); return; }
  if (key === 'm') { ui.muted = setMuted(!isMuted()); render(); return; }
  if (ui.screen === 'title') {
    if (key === 'enter' || key === ' ') { event.preventDefault(); beginDuel(); }
    return;
  }
  if (key >= '1' && key <= '7') {
    const instance = game.player.hand[Number(key) - 1];
    if (instance) selectCard(instance.uid);
  } else if (key === 'a') tryPlaySelected(0);
  else if (key === 's') tryPlaySelected(1);
  else if (key === 'd') tryPlaySelected(2);
  else if (key === ' ') { event.preventDefault(); endTurn(); }
  else if (key === 'escape') { ui.selectedUid = null; ui.showHelp = false; render(); }
});

// Drifting embers behind the table, drawn on a plain canvas.
function startEmbers() {
  const canvas = document.getElementById('embers');
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  const resize = () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);
  const motes = Array.from({ length: 70 }, () => ({
    x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2,
    speed: 0.008 + Math.random() * 0.03, sway: Math.random() * Math.PI * 2,
  }));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tick = 0;
  function frame() {
    tick += 1;
    ctx.clearRect(0, 0, width, height);
    for (const mote of motes) {
      const x = (mote.x + Math.sin(tick / 90 + mote.sway) * 0.008) * width;
      const y = ((mote.y - tick * mote.speed / 100) % 1 + 1) % 1 * height;
      const glow = 0.35 + 0.3 * Math.sin(tick / 24 + mote.sway);
      ctx.beginPath();
      ctx.arc(x, y, mote.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, ${150 + Math.floor(glow * 60)}, 70, ${glow})`;
      ctx.fill();
    }
    if (!reduced) requestAnimationFrame(frame);
  }
  frame();
}

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot);
  game = staged.game;
  ui.screen = staged.screen;
  ui.difficulty = staged.difficulty;
  ui.showEnd = Boolean(staged.showEnd);
  if (staged.selectedCardId) {
    const instance = game.player.hand.find((c) => c.cardId === staged.selectedCardId);
    if (instance) ui.selectedUid = instance.uid;
  }
}
startEmbers();
render();
