// Headless balance check: a greedy stand-in player duels the Lantern Keeper
// across seeds and difficulties. Every duel must end, and the greedy player
// should win often on Calm, sometimes on Standard, rarely on Brutal.
import assert from 'node:assert/strict';
import { cardOf, legalPlays, newGame, playCard, resolveClash, startRound } from '../game/src/rules.js';
import { keeperTurn } from '../game/src/ai.js';

function greedyPlayerTurn(game) {
  for (let guard = 0; guard < 8 && !game.winner; guard += 1) {
    const plays = legalPlays(game, 'player');
    if (plays.length === 0) return;
    let best = null;
    let bestScore = 0.2;
    for (const play of plays) {
      const instance = game.player.hand.find((c) => c.uid === play.uid);
      const card = cardOf(instance);
      const theirs = game.keeper.lanes[play.lane];
      let score = card.cost * 1.7;
      if (card.kind === 'creature') {
        score += card.power * 1.2 + card.health * 0.5;
        if (!theirs) score += card.power * 0.9;
        else if (card.power >= theirs.health) score += 3;
      } else if (card.effect === 'burnLane') {
        score += theirs ? (card.amount >= theirs.health ? 5 : 2) : 3;
      } else if (card.effect === 'healShield') {
        score += game.player.life <= 14 ? 5 : 0.5;
      } else if (card.effect === 'drawCards') score += 2.5;
      else if (card.effect === 'freezeLane') score += theirs ? 2 + theirs.power * 0.7 : -5;
      else if (card.effect === 'sweep') score += game.keeper.lanes.filter(Boolean).length * 2.4;
      else score += 2.2;
      if (score > bestScore) { bestScore = score; best = play; }
    }
    if (!best) return;
    if (!playCard(game, 'player', best.uid, best.lane)) return;
  }
}

async function duel(seed, difficulty) {
  const game = newGame({ seed, difficulty });
  const blunder = { calm: 0.45, standard: 0.2, brutal: 0 }[difficulty];
  for (let round = 0; round < 40 && !game.winner; round += 1) {
    startRound(game);
    greedyPlayerTurn(game);
    if (game.winner) break;
    game.phase = 'keeper';
    await keeperTurn(game, null, blunder);
    if (game.winner) break;
    resolveClash(game);
  }
  assert.ok(game.winner, `duel seed=${seed} ${difficulty} must end`);
  assert.ok(game.round <= 25, `duel seed=${seed} ${difficulty} ran ${game.round} rounds`);
  return game;
}

for (const difficulty of ['calm', 'standard', 'brutal']) {
  let wins = 0;
  let rounds = 0;
  const games = 120;
  for (let seed = 1; seed <= games; seed += 1) {
    const game = await duel(seed * 7919, difficulty);
    if (game.winner === 'player') wins += 1;
    rounds += game.round;
  }
  console.log(`${difficulty}: greedy player wins ${wins}/${games}, average ${(rounds / games).toFixed(1)} rounds`);
}
console.log('all duels ended cleanly');
