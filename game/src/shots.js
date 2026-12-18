// Screenshot scenes behind ?shot=table|title|win|loss. Each one builds a
// real game through the rules engine and arranges a mid-duel position, so
// the frame is exactly what a player sees at that moment of a duel.

import { CARD_BY_ID } from './cards.js';
import { newGame } from './rules.js';

let shotUid = 50000;

function handCard(cardId) {
  return { uid: shotUid++, cardId };
}

function creature(cardId, { powerBonus = 0, damage = 0, shieldUp = null, frozen = false } = {}) {
  const card = CARD_BY_ID[cardId];
  return {
    uid: shotUid++,
    cardId,
    power: card.power + powerBonus,
    health: card.health - damage,
    maxHealth: card.health,
    shieldUp: shieldUp ?? card.keywords.includes('Shield'),
    frozen,
    tempPower: 0,
  };
}

function midDuel() {
  const game = newGame({ seed: 20261218, difficulty: 'standard' });
  game.phase = 'player';
  game.round = 4;
  game.omenLane = 1;
  game.player.life = 22;
  game.player.shield = 3;
  game.player.energy = 5;
  game.player.maxEnergy = 6;
  game.keeper.life = 18;
  game.keeper.energy = 6;
  game.keeper.maxEnergy = 6;
  game.player.lanes = [
    creature('kiln-golem', { powerBonus: 1 }),
    null,
    creature('thorn-stag', { damage: 1 }),
  ];
  game.keeper.lanes = [
    creature('storm-rider'),
    creature('reef-warden', { damage: 2 }),
    null,
  ];
  game.player.hand = ['flare-drake', 'kindle-bolt', 'mist-heron', 'briar-cub', 'second-wind'].map(handCard);
  game.keeper.hand = ['sky-lance', 'root-titan', 'cinder-imp', 'undertow'].map(handCard);
  game.player.deck = game.player.deck.slice(0, 14);
  game.keeper.deck = game.keeper.deck.slice(0, 13);
  game.log = [
    'Round 4. The omen favours the Sun Lane: creatures played there gain +1 power.',
    'Thorn Stag strikes the Keeper for 4.',
    'The Keeper plays Reef Warden with Resonance.',
    'You play Kiln Golem with Resonance.',
    'Storm Rider wounds Kiln Golem; its Shield negates the damage.',
  ];
  game.stats = { damageDealt: 12, damageTaken: 8, cardsPlayed: 7, resonances: 3, creaturesLost: 1 };
  return game;
}

export function stageShot(name) {
  if (name === 'title') {
    return { screen: 'title', game: newGame({ seed: 7 }), difficulty: 'standard' };
  }
  const game = midDuel();
  if (name === 'win') {
    game.winner = 'player';
    game.phase = 'over';
    game.keeper.life = 0;
    game.player.life = 14;
    game.round = 7;
    game.stats = { damageDealt: 30, damageTaken: 16, cardsPlayed: 16, resonances: 6, creaturesLost: 4 };
    game.log = ['Flare Drake strikes the Keeper for 7.', 'The Keeper\'s lantern goes out.'];
    return { screen: 'table', game, difficulty: 'standard', showEnd: true };
  }
  if (name === 'loss') {
    game.winner = 'keeper';
    game.phase = 'over';
    game.player.life = 0;
    game.player.shield = 0;
    game.keeper.life = 9;
    game.round = 8;
    game.stats = { damageDealt: 21, damageTaken: 30, cardsPlayed: 15, resonances: 4, creaturesLost: 7 };
    game.log = ['Cloud Serpent strikes you for 6.', 'Your lantern gutters out.'];
    return { screen: 'table', game, difficulty: 'standard', showEnd: true };
  }
  return { screen: 'table', game, difficulty: 'standard', selectedCardId: 'kindle-bolt' };
}
