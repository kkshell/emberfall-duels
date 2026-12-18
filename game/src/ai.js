// The Lantern Keeper: an open-hand opponent. Its hand is face up and its
// intended play is announced before you act, so every Keeper card is a
// puzzle you can counter — block the lane, freeze the threat, or race it.

import { cardOf, hasResonance, legalPlays, playCard, sideOf } from './rules.js';
import { LANES } from './cards.js';

// Score one candidate play from the Keeper's seat. Higher is better.
export function scorePlay(game, play) {
  const keeper = game.keeper;
  const player = game.player;
  const instance = keeper.hand.find((c) => c.uid === play.uid);
  if (!instance) return -Infinity;
  const card = cardOf(instance);
  const lane = play.lane;
  const mine = keeper.lanes[lane];
  const theirs = player.lanes[lane];
  let score = card.cost * 1.6;
  if (hasResonance(game, 'keeper', card)) score += 2.2;
  if (lane === game.omenLane && card.kind === 'creature') score += 1.1;

  if (card.kind === 'creature') {
    score += card.power * 1.15 + card.health * 0.55;
    if (card.keywords.includes('Swift')) score += 1.4;
    if (card.keywords.includes('Shield')) score += 1.2;
    if (card.keywords.includes('Venom')) score += theirs && theirs.health >= 4 ? 3.4 : 1.0;
    if (!theirs) {
      score += card.power * 0.9; // unopposed: straight at your life total
      if (lane === 1) score += 1.0; // Sun Lane bonus
      if (card.power + (lane === 1 ? 1 : 0) >= player.life + player.shield) score += 40; // lethal
    } else {
      if (card.power >= theirs.health) score += 3.0; // trades up: kills the blocker
      if (theirs.power >= card.health) score -= 1.6; // dies in the trade
      score += Math.min(theirs.power, 5) * 0.35; // blocking a big attacker
    }
    if (lane === 0) score += 0.5;
    if (lane === 2) score += 0.7;
    return score;
  }

  switch (card.effect) {
    case 'burnLane':
      if (theirs) {
        score += card.amount >= theirs.health ? 4.6 + theirs.power * 0.5 : card.amount * 0.9;
        if (theirs.shieldUp) score -= 2.4;
      } else {
        score += (card.amount - 1) * 1.5;
        if (card.amount - 1 >= player.life + player.shield) score += 40;
      }
      break;
    case 'freezeLane':
      score += theirs ? 2.4 + theirs.power * 0.8 : -5;
      break;
    case 'sweep': {
      const targets = player.lanes.filter(Boolean);
      score += targets.length * 2.6 + targets.filter((c) => c.health <= card.amount).length * 2.4;
      if (targets.length === 0) score -= 6;
      break;
    }
    case 'healShield':
      score += keeper.life <= 14 ? 5.2 : keeper.life <= 22 ? 2.6 : 0.4;
      break;
    case 'growLane':
    case 'buffLane':
      score += mine ? 2.8 + (theirs ? 0.6 : mine.power * 0.3) : -5;
      break;
    case 'drawCards':
      score += keeper.hand.length <= 3 ? 3.4 : 1.8;
      break;
    default:
      break;
  }
  return score;
}

export function bestPlay(game) {
  const plays = legalPlays(game, 'keeper');
  let best = null;
  let bestScore = 0.4; // the Keeper holds a card rather than waste it
  for (const play of plays) {
    const score = scorePlay(game, play);
    if (score > bestScore) {
      bestScore = score;
      best = play;
    }
  }
  return best;
}

// The announced intent shown on the table before the player acts.
export function keeperIntent(game) {
  const play = bestPlay(game);
  if (!play) return 'The Keeper is holding its cards this round.';
  const instance = game.keeper.hand.find((c) => c.uid === play.uid);
  const card = cardOf(instance);
  if (card.kind === 'creature') {
    return `Keeper intends: ${card.name} (${card.power}/${card.health}) to the ${LANES[play.lane].name}. Block it, freeze it, or race it.`;
  }
  return `Keeper intends: cast ${card.name} on the ${LANES[play.lane].name}.`;
}

// Play the Keeper's whole turn, one card at a time so the table can animate
// each play. onPlay(events, play) is awaited between cards when provided.
export async function keeperTurn(game, onPlay = null, blunderRate = 0) {
  const played = [];
  for (let guard = 0; guard < 8 && !game.winner; guard += 1) {
    const plays = legalPlays(game, 'keeper');
    if (plays.length === 0) break;
    let play = bestPlay(game);
    if (!play) break;
    if (blunderRate > 0 && game.rng() < blunderRate && plays.length > 1) {
      play = plays[Math.floor(game.rng() * plays.length)];
    }
    const events = playCard(game, 'keeper', play.uid, play.lane);
    if (!events) break;
    played.push(play);
    if (onPlay) await onPlay(events, play);
  }
  void sideOf;
  return played;
}
