// Rules engine for Emberfall Duels: pure state transitions with no DOM,
// so the same code drives the table, the screenshot scenes and the tests.
//
// A round is: draw and refill energy, the player plays cards into three
// lanes, the Lantern Keeper answers with its open hand, then every lane
// clashes at once. A creature facing a rival fights it; a creature facing
// an empty lane hits the hero. First hero to 0 life loses.

import { CARD_BY_ID, deckListFor } from './cards.js';

export const DIFFICULTIES = {
  calm: { label: 'Calm', keeperLife: 20, keeperEnergyBonus: 0, blunder: 0.45 },
  standard: { label: 'Standard', keeperLife: 24, keeperEnergyBonus: 0, blunder: 0.2 },
  brutal: { label: 'Brutal', keeperLife: 30, keeperEnergyBonus: 1, blunder: 0 },
};

let nextUid = 1;

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function rng() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

function shuffled(ids, rng) {
  const deck = ids.map((id) => ({ uid: nextUid++, cardId: id }));
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function freshSide(side, life, rng) {
  return {
    side,
    life,
    maxLife: life,
    shield: 0,
    energy: 0,
    maxEnergy: 0,
    deck: shuffled(deckListFor(side), rng),
    hand: [],
    discard: [],
    lanes: [null, null, null],
    fatigue: 0,
  };
}

export function newGame({ seed = 1, difficulty = 'standard' } = {}) {
  const rng = makeRng(seed);
  const diff = DIFFICULTIES[difficulty] ?? DIFFICULTIES.standard;
  const game = {
    seed,
    difficulty,
    rng,
    round: 0,
    phase: 'title', // title | player | keeper | clash | over
    omenLane: 1,
    player: freshSide('player', 30, rng),
    keeper: freshSide('keeper', diff.keeperLife, rng),
    log: [],
    stats: { damageDealt: 0, damageTaken: 0, cardsPlayed: 0, resonances: 0, creaturesLost: 0 },
    winner: null,
    redrawUsed: false,
    lastEvents: [],
  };
  // The Keeper answers after seeing your plays, so you open with six cards
  // to its five: the open hand is information, not a free counter.
  drawCards(game, 'player', 6);
  drawCards(game, 'keeper', 5);
  return game;
}

export function sideOf(game, side) {
  return side === 'player' ? game.player : game.keeper;
}

export function rivalOf(side) {
  return side === 'player' ? 'keeper' : 'player';
}

export function cardOf(instance) {
  return CARD_BY_ID[instance.cardId];
}

function log(game, text) {
  game.log.unshift(text);
  game.log = game.log.slice(0, 30);
}

export function drawCards(game, side, count) {
  const who = sideOf(game, side);
  const drawn = [];
  for (let i = 0; i < count; i += 1) {
    if (who.hand.length >= 7) break;
    if (who.deck.length === 0) {
      who.fatigue += 1;
      damageHero(game, side, who.fatigue, 'fatigue');
      log(game, `${side === 'player' ? 'You' : 'The Keeper'} draw from an empty deck and take ${who.fatigue} fatigue.`);
      continue;
    }
    const card = who.deck.pop();
    who.hand.push(card);
    drawn.push(card);
  }
  return drawn;
}

export function damageHero(game, side, amount, source = '') {
  const who = sideOf(game, side);
  let left = amount;
  const absorbed = Math.min(who.shield, left);
  who.shield -= absorbed;
  left -= absorbed;
  who.life -= left;
  if (side === 'keeper') game.stats.damageDealt += left;
  else game.stats.damageTaken += left;
  if (who.life <= 0 && !game.winner) {
    game.winner = rivalOf(side);
    game.phase = 'over';
  }
  return { dealt: left, absorbed, source };
}

export function healHero(game, side, amount) {
  const who = sideOf(game, side);
  const healed = Math.min(amount, who.maxLife - who.life);
  who.life += healed;
  return healed;
}

// Resonance: a card whose suit matches a friendly creature already standing
// in a lane. Creatures arrive with +1/+1; spells gain +1 to their amount.
export function hasResonance(game, side, card) {
  return sideOf(game, side).lanes.some((c) => c && cardOf(c).suit === card.suit);
}

export function startRound(game) {
  game.round += 1;
  game.phase = 'player';
  game.omenLane = (game.round - 1) % 3;
  for (const side of ['player', 'keeper']) {
    const who = sideOf(game, side);
    const bonus = side === 'keeper' ? (DIFFICULTIES[game.difficulty]?.keeperEnergyBonus ?? 0) : 0;
    who.maxEnergy = Math.min(7, 2 + game.round + bonus);
    who.energy = who.maxEnergy;
    if (game.round > 1) drawCards(game, side, 1);
  }
  log(game, `Round ${game.round}. The omen favours the ${['Moon', 'Sun', 'Star'][game.omenLane]} Lane: creatures played there gain +1 power.`);
  return game;
}

export function legalPlays(game, side) {
  const who = sideOf(game, side);
  const plays = [];
  for (const instance of who.hand) {
    const card = cardOf(instance);
    if (card.cost > who.energy) continue;
    for (let lane = 0; lane < 3; lane += 1) {
      if (card.kind === 'creature' && who.lanes[lane]) continue;
      if (card.effect === 'buffLane' || card.effect === 'growLane') {
        if (!who.lanes[lane]) continue;
      }
      if (card.effect === 'freezeLane' && !sideOf(game, rivalOf(side)).lanes[lane]) continue;
      plays.push({ uid: instance.uid, lane });
    }
  }
  return plays;
}

function damageCreature(game, side, lane, amount, events, venom = false) {
  const who = sideOf(game, side);
  const creature = who.lanes[lane];
  if (!creature || amount <= 0) return;
  if (creature.shieldUp) {
    creature.shieldUp = false;
    events.push({ type: 'shieldPop', side, lane, uid: creature.uid });
    log(game, `${cardOf(creature).name}'s Shield negates the damage.`);
    return;
  }
  creature.health -= amount;
  events.push({ type: 'creatureDamage', side, lane, uid: creature.uid, amount });
  if (venom && creature.health > 0) creature.health = 0;
  if (creature.health <= 0) {
    who.lanes[lane] = null;
    who.discard.push(creature);
    if (side === 'player') game.stats.creaturesLost += 1;
    events.push({ type: 'creatureDeath', side, lane, uid: creature.uid, name: cardOf(creature).name });
    log(game, `${cardOf(creature).name} falls in the ${['Moon', 'Sun', 'Star'][lane]} Lane.`);
  }
}

// Play one card from hand. Returns the events the table animates, or null
// when the play is illegal (unaffordable, blocked lane, missing target).
export function playCard(game, side, uid, lane) {
  const who = sideOf(game, side);
  const foe = sideOf(game, rivalOf(side));
  const index = who.hand.findIndex((c) => c.uid === uid);
  if (index === -1) return null;
  const instance = who.hand[index];
  const card = cardOf(instance);
  if (card.cost > who.energy) return null;
  if (card.kind === 'creature' && who.lanes[lane]) return null;
  if ((card.effect === 'buffLane' || card.effect === 'growLane') && !who.lanes[lane]) return null;
  if (card.effect === 'freezeLane' && !foe.lanes[lane]) return null;

  const resonance = hasResonance(game, side, card);
  who.hand.splice(index, 1);
  who.energy -= card.cost;
  if (side === 'player') game.stats.cardsPlayed += 1;
  if (resonance && side === 'player') game.stats.resonances += 1;
  const events = [{ type: 'played', side, lane, uid, cardId: card.id, resonance }];
  const amount = (card.amount ?? 0) + (resonance ? 1 : 0);
  const actor = side === 'player' ? 'You play' : 'The Keeper plays';
  log(game, `${actor} ${card.name}${resonance ? ' with Resonance' : ''}.`);

  if (card.kind === 'creature') {
    const creature = {
      uid,
      cardId: card.id,
      power: card.power + (resonance ? 1 : 0) + (lane === game.omenLane ? 1 : 0),
      health: card.health + (resonance ? 1 : 0),
      maxHealth: card.health + (resonance ? 1 : 0),
      shieldUp: card.keywords.includes('Shield'),
      frozen: false,
      tempPower: 0,
    };
    who.lanes[lane] = creature;
    if (card.keywords.includes('Mend')) healHero(game, side, 2);
    if (card.keywords.includes('Draw')) drawCards(game, side, 1);
    return events;
  }

  who.discard.push(instance);
  switch (card.effect) {
    case 'burnLane': {
      if (foe.lanes[lane]) damageCreature(game, rivalOf(side), lane, amount, events);
      else {
        const hit = damageHero(game, rivalOf(side), Math.max(1, amount - 1), card.name);
        events.push({ type: 'heroDamage', side: rivalOf(side), lane, amount: hit.dealt });
      }
      break;
    }
    case 'buffLane': {
      const target = who.lanes[lane];
      target.tempPower += amount;
      if (resonance) drawCards(game, side, 1);
      break;
    }
    case 'growLane': {
      const target = who.lanes[lane];
      target.power += amount;
      target.health += amount;
      target.maxHealth += amount;
      break;
    }
    case 'healShield': {
      healHero(game, side, amount);
      who.shield += 3;
      break;
    }
    case 'freezeLane': {
      foe.lanes[lane].frozen = true;
      events.push({ type: 'frozen', side: rivalOf(side), lane, uid: foe.lanes[lane].uid });
      drawCards(game, side, 1);
      break;
    }
    case 'sweep': {
      for (let l = 0; l < 3; l += 1) damageCreature(game, rivalOf(side), l, amount, events);
      break;
    }
    case 'drawCards': {
      drawCards(game, side, amount);
      break;
    }
    default:
      break;
  }
  return events;
}

function creaturePower(creature) {
  return creature.power + (creature.tempPower ?? 0);
}

// Resolve all three lanes. Swift creatures strike first; if that kills the
// rival, there is no strike back. Frozen creatures skip the clash entirely.
export function resolveClash(game) {
  const events = [];
  for (let lane = 0; lane < 3; lane += 1) {
    const mine = game.player.lanes[lane];
    const theirs = game.keeper.lanes[lane];
    events.push({ type: 'laneStart', lane });
    const strike = (attacker, defender, atkSide, defSide) => {
      if (!attacker || attacker.frozen) return;
      if (defender) {
        damageCreature(game, defSide, lane, creaturePower(attacker), events, cardOf(attacker).keywords.includes('Venom'));
      } else {
        const bonus = lane === 1 ? 1 : 0;
        const hit = damageHero(game, defSide, creaturePower(attacker) + bonus, cardOf(attacker).name);
        events.push({ type: 'heroDamage', side: defSide, lane, amount: hit.dealt, absorbed: hit.absorbed });
        log(game, `${cardOf(attacker).name} strikes ${defSide === 'player' ? 'you' : 'the Keeper'} for ${hit.dealt}.`);
      }
      void atkSide;
    };
    const mineSwift = mine && cardOf(mine).keywords.includes('Swift');
    const theirsSwift = theirs && cardOf(theirs).keywords.includes('Swift');
    if (mineSwift && !theirsSwift) {
      strike(mine, theirs, 'player', 'keeper');
      if (game.keeper.lanes[lane] === theirs && theirs) strike(theirs, game.player.lanes[lane], 'keeper', 'player');
    } else if (theirsSwift && !mineSwift) {
      strike(theirs, mine, 'keeper', 'player');
      if (game.player.lanes[lane] === mine && mine) strike(mine, game.keeper.lanes[lane], 'player', 'keeper');
    } else {
      const myPower = mine && !mine.frozen ? creaturePower(mine) : 0;
      const theirPower = theirs && !theirs.frozen ? creaturePower(theirs) : 0;
      if (mine && theirs) {
        if (myPower) damageCreature(game, 'keeper', lane, myPower, events, cardOf(mine).keywords.includes('Venom'));
        if (theirPower) damageCreature(game, 'player', lane, theirPower, events, cardOf(theirs).keywords.includes('Venom'));
      } else {
        strike(mine, null, 'player', 'keeper');
        strike(theirs, null, 'keeper', 'player');
      }
    }
    // Lane blessings for survivors.
    if (lane === 0) {
      if (game.player.lanes[lane]) healHero(game, 'player', 1);
      if (game.keeper.lanes[lane]) healHero(game, 'keeper', 1);
    }
    if (lane === 2) {
      if (game.player.lanes[lane]) drawCards(game, 'player', 1);
      if (game.keeper.lanes[lane]) drawCards(game, 'keeper', 1);
    }
    for (const side of ['player', 'keeper']) {
      const creature = sideOf(game, side).lanes[lane];
      if (creature) {
        creature.frozen = false;
        creature.tempPower = 0;
      }
    }
    if (game.winner) break;
  }
  if (!game.winner) game.phase = 'player';
  game.lastEvents = events;
  return events;
}

export function redrawHand(game) {
  if (game.redrawUsed || game.round !== 1 || game.phase !== 'player') return false;
  game.redrawUsed = true;
  const who = game.player;
  who.deck.push(...who.hand);
  who.hand = [];
  // Reshuffle the returned cards back in.
  for (let i = who.deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(game.rng() * (i + 1));
    [who.deck[i], who.deck[j]] = [who.deck[j], who.deck[i]];
  }
  drawCards(game, 'player', 6);
  log(game, 'You shuffle your opening hand back and draw a new one.');
  return true;
}
