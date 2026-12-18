// Table rendering: every screen is built from game state as DOM, so card
// text stays readable in screenshots and screen readers alike.

import { LANES, SUITS } from './cards.js';
import { cardOf, hasResonance } from './rules.js';
import { keeperIntent } from './ai.js';

export function esc(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

function suitStyle(card) {
  const suit = SUITS[card.suit];
  return `--suit:${suit.colour};--deep:${suit.deep};--glow:${suit.glow}`;
}

export function cardHtml(instance, opts = {}) {
  const card = cardOf(instance);
  const suit = SUITS[card.suit];
  const isCreature = card.kind === 'creature';
  const power = instance.power !== undefined ? instance.power + (instance.tempPower ?? 0) : card.power;
  const health = instance.health !== undefined ? instance.health : card.health;
  const hurt = isCreature && instance.maxHealth !== undefined && health < instance.maxHealth;
  const classes = [
    'card', opts.size ?? 'handCard', card.kind,
    opts.unaffordable ? 'unaffordable' : '',
    opts.playable ? 'playable' : '',
    opts.selected ? 'selected' : '',
    opts.dealt ? 'dealt' : '',
    opts.shaking ? 'shaking' : '',
    instance.frozen ? 'frozenCard' : '',
  ].filter(Boolean).join(' ');
  const keywords = (card.keywords ?? []).map((kw) => {
    if (kw === 'Shield' && instance.shieldUp === false) return '<span>Shield spent</span>';
    return `<span>${esc(kw)}</span>`;
  }).join('');
  const stats = isCreature
    ? `<div class="stats"><span class="pow" title="Power">⚔ ${power}</span><span class="kind">${suit.shape} ${suit.name}</span><span class="hp${hurt ? ' hurt' : ''}" title="Health">♥ ${health}</span></div>`
    : `<div class="stats"><span class="kind">✦ Spell</span><span class="kind">${suit.shape} ${suit.name}</span></div>`;
  return `<article class="${classes}" style="${suitStyle(card)}" data-uid="${instance.uid}" ${opts.attrs ?? ''}
    aria-label="${esc(card.name)}, cost ${card.cost}, ${suit.name} ${card.kind}${isCreature ? `, power ${power}, health ${health}` : ''}. ${esc(card.text)}">
    ${opts.resonance ? '<span class="resTag">✦ RESONANCE +1</span>' : ''}
    <div class="top"><span class="cost" title="Energy cost">${card.cost}</span>
      <span class="name">${esc(card.name)}</span>
      <span class="suitShape" title="${suit.name}">${suit.shape}</span></div>
    <div class="art"><span class="glyph">${esc(card.glyph)}</span><span class="suitWord">${suit.shape} ${suit.name}</span></div>
    ${keywords ? `<div class="kw">${keywords}</div>` : ''}
    <div class="text">${esc(card.text)}</div>
    ${stats}
  </article>`;
}

function heroLine(label, who) {
  return `<span class="chip">${label} <span class="life">♥ ${Math.max(0, who.life)}<small>/${who.maxLife}</small></span>
    ${who.shield ? `<span class="shieldTag">🛡 ${who.shield}</span>` : ''}</span>`;
}

export function tableHtml(game, ui) {
  const { player, keeper } = game;
  const selected = ui.selectedUid
    ? player.hand.find((c) => c.uid === ui.selectedUid)
    : null;
  const selectedCard = selected ? cardOf(selected) : null;

  const laneTargetable = (lane) => {
    if (!selectedCard || ui.busy || game.phase !== 'player') return false;
    if (selectedCard.kind === 'creature') return !player.lanes[lane];
    if (selectedCard.effect === 'buffLane' || selectedCard.effect === 'growLane') return Boolean(player.lanes[lane]);
    if (selectedCard.effect === 'freezeLane') return Boolean(keeper.lanes[lane]);
    return true;
  };

  const lanes = LANES.map((laneInfo, lane) => {
    const theirs = keeper.lanes[lane];
    const mine = player.lanes[lane];
    const slot = (creature, emptyText) => (creature
      ? cardHtml(creature, { size: 'boardCard', shaking: ui.shakingUids?.has(creature.uid) })
      : `<div class="slot">${emptyText}</div>`);
    return `<section class="lane${lane === game.omenLane ? ' omen' : ''}${laneTargetable(lane) ? ' targetable' : ''}${ui.clashLane === lane ? ' clashing' : ''}"
      data-lane="${lane}" aria-label="${laneInfo.name}. ${laneInfo.note}">
      ${slot(theirs, 'Keeper lane empty —<br>your creature hits ♥ directly')}
      <div class="vs">${laneInfo.icon} ${laneInfo.name.toUpperCase()}${lane === game.omenLane ? ' · OMEN +1 ⚔' : ''}</div>
      ${slot(mine, selectedCard?.kind === 'creature' ? 'Click to play here' : 'Your lane is empty')}
    </section>`;
  }).join('');

  const oppHand = keeper.hand.length
    ? keeper.hand.map((c) => cardHtml(c, { size: 'oppCard', dealt: ui.newUids?.has(c.uid) })).join('')
    : '<div class="emptyHand">The Keeper holds no cards.</div>';

  const playerHand = player.hand.map((instance, index) => {
    const card = cardOf(instance);
    const affordable = card.cost <= player.energy && game.phase === 'player' && !ui.busy;
    return cardHtml(instance, {
      size: 'handCard',
      unaffordable: card.cost > player.energy,
      playable: affordable,
      selected: instance.uid === ui.selectedUid,
      dealt: ui.newUids?.has(instance.uid),
      resonance: hasResonance(game, 'player', card),
      attrs: `data-hand-index="${index}" tabindex="0" role="button" title="Press ${index + 1} or click, then choose a lane"`,
    });
  }).join('');

  const pips = Array.from({ length: player.maxEnergy }, (_, i) =>
    `<span class="pip${i < player.energy ? ' full' : ''}"></span>`).join('');
  const banner = game.winner
    ? (game.winner === 'player' ? '🏆 Victory!' : 'The lantern goes out…')
    : ui.busy
      ? ui.busyText
      : selectedCard
        ? `Choose a lane for ${selectedCard.name} — or click it again to put it back.`
        : 'Your move: play cards, then End Turn to clash.';

  return `<div class="table">
    <div class="mainCol">
      <header class="keeperBar">
        <div class="portrait" aria-hidden="true">🏮</div>
        <div>
          <div class="who">The Lantern Keeper</div>
          <div style="font-size:13px;color:#cdb694">Open hand — you see every card it holds</div>
        </div>
        ${heroLine('Keeper', keeper)}
        <div class="intent">${esc(game.phase === 'player' && !game.winner ? keeperIntent(game) : 'The lanes are about to clash…')}</div>
        <button class="btn ghost small" data-action="help">? Help</button>
        <button class="btn ghost small" data-action="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound'}</button>
      </header>
      <div class="oppHand" aria-label="The Keeper's open hand">${oppHand}</div>
      <div class="lanes">${lanes}</div>
      <div class="playerHand" aria-label="Your hand">${playerHand || '<div class="emptyHand" style="color:#cdb694;font-style:italic">Your hand is empty — End Turn and draw.</div>'}</div>
    </div>
    <aside class="sideCol">
      <section class="panel">
        <h3>Round ${game.round} · ${esc(game.difficulty)} duel</h3>
        <div class="heroRow"><div class="portrait" aria-hidden="true">🕯️</div>
          <div><div style="font-size:19px;font-weight:800">You, the Ember Duellist</div>
          ${heroLine('You', player)}</div></div>
        <div style="margin-top:8px;font-size:15px">Energy <b>${player.energy}/${player.maxEnergy}</b>
          <span style="color:#cdb694">· deck ${player.deck.length} · Keeper deck ${keeper.deck.length}</span></div>
        <div class="energyPips" aria-label="Energy ${player.energy} of ${player.maxEnergy}">${pips}</div>
        <div class="turnBanner">${esc(banner)}</div>
        <button class="btn endTurnBtn" data-action="end-turn" ${ui.busy || game.phase !== 'player' || game.winner ? 'disabled' : ''}>
          ⚔ End Turn — Clash!</button>
        ${game.round === 1 && !game.redrawUsed && game.phase === 'player'
          ? '<button class="btn ghost small" data-action="redraw" style="width:100%;margin-top:8px">↻ Redraw opening hand (once)</button>'
          : ''}
        <button class="btn ghost small" data-action="concede" style="width:100%;margin-top:8px">Concede duel</button>
      </section>
      <section class="panel rulesMini">
        <h3>How a round works</h3>
        <b>1.</b> Play creatures into lanes; spells strike a lane.<br>
        <b>2.</b> The Keeper answers from its open hand.<br>
        <b>3.</b> Lanes clash: rivals fight, unopposed creatures hit ♥.<br>
        <b>✦ Resonance:</b> match a suit already on your board for +1.<br>
        <b>${LANES[game.omenLane].icon} Omen:</b> ${esc(LANES[game.omenLane].note)}
      </section>
      <section class="panel logPanel">
        <h3>Duel log</h3>
        <div class="logList">${game.log.map((line) => `<div>${esc(line)}</div>`).join('')}</div>
      </section>
    </aside>
  </div>`;
}

const FAN_IDS = ['flare-drake', 'tempest-queen', 'root-titan', 'deep-leviathan'];

export function titleHtml(ui) {
  const fan = FAN_IDS.map((id, i) => cardHtml({ uid: 9000 + i, cardId: id }, { size: 'handCard' })).join('');
  const legend = Object.values(SUITS).map((suit) =>
    `<span class="chip" style="border-color:${suit.colour}"><span style="color:${suit.colour};font-size:19px">${suit.shape}</span> ${suit.name}</span>`).join('');
  const diffs = ['calm', 'standard', 'brutal'].map((key) =>
    `<button class="diffBtn${ui.difficulty === key ? ' chosen' : ''}" data-action="difficulty" data-diff="${key}">
      ${key[0].toUpperCase()}${key.slice(1)}${key === 'calm' ? ' · Keeper ♥20' : key === 'brutal' ? ' · Keeper ♥30' : ' · Keeper ♥24'}</button>`).join('');
  return `<div class="titleScreen">
    <section>
      <h1 class="gameTitle">EMBERFALL<br>DUELS</h1>
      <p class="tagline">An <b>open-hand card duel</b>: you can see the Lantern Keeper's
        whole hand and its intended play. Counter every card across three lanes —
        block it, freeze it, or race it to zero.</p>
      <div class="suitLegend">${legend}</div>
      <div class="howGrid">
        <div class="howCard"><b>⚔ Three lanes clash</b>Creatures fight the rival opposite them;
          an unopposed creature strikes the hero's ♥ directly.</div>
        <div class="howCard"><b>✦ Resonance combos</b>Play a card matching a suit already on
          your board and it arrives stronger, or its spell hits harder.</div>
        <div class="howCard"><b>☾☀★ Lane omens</b>Each round one lane is blessed: +1 power,
          mending, bonus damage or a drawn card for whoever holds it.</div>
        <div class="howCard"><b>🏮 Read the Keeper</b>Swift, Shield, Venom, Freeze and sweep
          spells — its plan is announced, so every loss is a lesson.</div>
      </div>
      <div class="diffRow">${diffs}
        <button class="btn" data-action="start" style="font-size:22px;padding:14px 34px">▶ Start the duel</button>
      </div>
      <p class="keysLine">Mouse: click a card, then a lane. Keys: <kbd>1</kbd>–<kbd>7</kbd> pick a card,
        <kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> choose lane, <kbd>Space</kbd> end turn, <kbd>H</kbd> help, <kbd>M</kbd> mute.</p>
    </section>
    <section class="titleFan" aria-hidden="true">${fan}</section>
  </div>`;
}

export function endHtml(game) {
  const won = game.winner === 'player';
  const stats = game.stats;
  const box = (num, lab) => `<div class="statBox"><div class="num">${num}</div><div class="lab">${lab}</div></div>`;
  return `<div class="overlay"><section class="endPanel ${won ? 'win' : 'lose'}">
    <div style="font-size:52px">${won ? '🏆' : '🏮'}</div>
    <h2>${won ? 'VICTORY!' : 'DEFEAT'}</h2>
    <p>${won
      ? `The Lantern Keeper bows and trims its wick. You win in round ${game.round} with ♥ ${Math.max(0, game.player.life)} to spare — every counter you read paid off.`
      : `Your lantern gutters out in round ${game.round}. The Keeper's hand was open all along — next time, block its biggest lane or freeze the threat before the clash.`}</p>
    <div class="statGrid">
      ${box(stats.damageDealt, 'Damage dealt')}
      ${box(stats.cardsPlayed, 'Cards played')}
      ${box(stats.resonances, 'Resonances')}
      ${box(game.round, 'Rounds')}
    </div>
    <p>Final life — You ♥ ${Math.max(0, game.player.life)} · Keeper ♥ ${Math.max(0, game.keeper.life)}</p>
    <button class="btn" data-action="again" style="font-size:21px">↻ Duel again</button>
    <button class="btn ghost" data-action="title">Title screen</button>
  </section></div>`;
}

export function helpHtml() {
  return `<div class="overlay"><section class="endPanel helpPanel">
    <h2>How to duel</h2>
    <ul>
      <li><b>Goal:</b> reduce the Lantern Keeper to ♥0 before it does the same to you. You open with six cards to its five, because it answers after seeing your plays.</li>
      <li><b>Your turn:</b> energy refills and grows by 1 each round (max 7). Click a card in your hand, then a glowing lane. Creatures need an empty lane on your side; spells strike the lane you pick.</li>
      <li><b>Open hand:</b> the Keeper's cards and its intended play are shown at the top. If it plans a big creature for an empty lane, block that lane, freeze the creature after it lands, or out-race it.</li>
      <li><b>The clash:</b> after you End Turn, the Keeper plays, then all three lanes fight. Opposing creatures deal their ⚔ power to each other; unopposed creatures deal it to the hero (Sun Lane +1). Swift strikes first, Shield negates the first damage, Venom destroys anything it wounds, Frozen creatures skip the clash.</li>
      <li><b>✦ Resonance:</b> a card whose suit shape matches a friendly creature already standing gets +1/+1 (creatures) or +1 effect (spells). Build around one or two suits.</li>
      <li><b>☾☀★ Omens:</b> the blessed lane rotates each round and grants +1 power to creatures played there, plus its own blessing after the clash.</li>
      <li><b>Keys:</b> 1–7 pick a card, A/S/D play it to Moon/Sun/Star lane, Space ends the turn, H help, M mute.</li>
    </ul>
    <div style="text-align:center"><button class="btn" data-action="close-help">Back to the duel</button></div>
  </section></div>`;
}
