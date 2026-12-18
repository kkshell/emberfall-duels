// Card catalogue for Emberfall Duels. Four suits, each told apart by colour,
// shape and name at once: Ember triangle, Tide circle, Thorn star, Storm diamond.
// Every card is original to this game; art is a code-drawn glyph over a suit gradient.

export const SUITS = {
  ember: { name: 'Ember', shape: '▲', colour: '#ff7a3c', deep: '#7a2410', glow: '#ffb37a' },
  tide: { name: 'Tide', shape: '●', colour: '#39b6ff', deep: '#0d3d63', glow: '#9fe2ff' },
  thorn: { name: 'Thorn', shape: '✦', colour: '#58d977', deep: '#14532a', glow: '#b6ffc7' },
  storm: { name: 'Storm', shape: '◆', colour: '#b98cff', deep: '#3b1d6e', glow: '#e2ccff' },
};

export const LANES = [
  { name: 'Moon Lane', icon: '☾', note: 'Creatures here mend their hero for 1 after the clash.' },
  { name: 'Sun Lane', icon: '☀', note: 'Unopposed creatures here deal +1 damage to the hero.' },
  { name: 'Star Lane', icon: '★', note: 'A creature that survives here draws its owner a card.' },
];

// kind: creature | spell. Creatures carry power/health and a keyword list.
// Spells carry an effect the rules engine resolves against a chosen lane.
export const CARDS = [
  // Ember — direct damage and swift attackers.
  { id: 'cinder-imp', name: 'Cinder Imp', suit: 'ember', kind: 'creature', cost: 1, power: 2, health: 1, keywords: ['Swift'], glyph: '♨', text: 'Swift. Strikes before its rival in the clash.' },
  { id: 'ash-hound', name: 'Ash Hound', suit: 'ember', kind: 'creature', cost: 2, power: 3, health: 2, keywords: [], glyph: '♞', text: 'A loyal spark with teeth.' },
  { id: 'kiln-golem', name: 'Kiln Golem', suit: 'ember', kind: 'creature', cost: 4, power: 4, health: 6, keywords: ['Shield'], glyph: '♜', text: 'Shield. The first damage it takes is negated.' },
  { id: 'flare-drake', name: 'Flare Drake', suit: 'ember', kind: 'creature', cost: 5, power: 6, health: 5, keywords: ['Swift'], glyph: '♝', text: 'Swift. The sky catches fire politely.' },
  { id: 'kindle-bolt', name: 'Kindle Bolt', suit: 'ember', kind: 'spell', cost: 2, effect: 'burnLane', amount: 3, glyph: '↯', text: 'Deal 3 damage to the rival creature in a lane, or 2 to the rival hero if the lane is empty.' },
  { id: 'ember-surge', name: 'Ember Surge', suit: 'ember', kind: 'spell', cost: 1, effect: 'buffLane', amount: 2, glyph: '↑', text: 'Give your creature in a lane +2 power this round. Draw a card if it has Resonance.' },

  // Tide — draw, healing and shields.
  { id: 'brook-sprite', name: 'Brook Sprite', suit: 'tide', kind: 'creature', cost: 1, power: 1, health: 3, keywords: ['Mend'], glyph: '♟', text: 'Mend. When played, heal your hero for 2.' },
  { id: 'reef-warden', name: 'Reef Warden', suit: 'tide', kind: 'creature', cost: 3, power: 2, health: 6, keywords: ['Shield'], glyph: '♖', text: 'Shield. The first damage it takes is negated.' },
  { id: 'mist-heron', name: 'Mist Heron', suit: 'tide', kind: 'creature', cost: 3, power: 3, health: 4, keywords: ['Draw'], glyph: '♗', text: 'When played, draw a card.' },
  { id: 'deep-leviathan', name: 'Deep Leviathan', suit: 'tide', kind: 'creature', cost: 6, power: 7, health: 8, keywords: [], glyph: '♛', text: 'It was never really asleep.' },
  { id: 'tide-mend', name: 'Tide Mend', suit: 'tide', kind: 'spell', cost: 2, effect: 'healShield', amount: 4, glyph: '✚', text: 'Heal your hero for 4 and gain 3 Shield.' },
  { id: 'undertow', name: 'Undertow', suit: 'tide', kind: 'spell', cost: 2, effect: 'freezeLane', amount: 0, glyph: '❄', text: 'Freeze the rival creature in a lane: it skips the next clash. Draw a card.' },

  // Thorn — venom, growth and stubborn bodies.
  { id: 'briar-cub', name: 'Briar Cub', suit: 'thorn', kind: 'creature', cost: 1, power: 1, health: 2, keywords: ['Venom'], glyph: '♙', text: 'Venom. Any creature it damages is destroyed.' },
  { id: 'thorn-stag', name: 'Thorn Stag', suit: 'thorn', kind: 'creature', cost: 3, power: 4, health: 4, keywords: [], glyph: '♘', text: 'Antlers first, questions later.' },
  { id: 'root-titan', name: 'Root Titan', suit: 'thorn', kind: 'creature', cost: 5, power: 5, health: 9, keywords: ['Shield'], glyph: '♔', text: 'Shield. The first damage it takes is negated.' },
  { id: 'spore-fox', name: 'Spore Fox', suit: 'thorn', kind: 'creature', cost: 2, power: 2, health: 3, keywords: ['Draw'], glyph: '♞', text: 'When played, draw a card.' },
  { id: 'overgrow', name: 'Overgrow', suit: 'thorn', kind: 'spell', cost: 2, effect: 'growLane', amount: 2, glyph: '✿', text: 'Give your creature in a lane +2/+2 permanently.' },
  { id: 'seed-burst', name: 'Seed Burst', suit: 'thorn', kind: 'spell', cost: 3, effect: 'sweep', amount: 2, glyph: '✹', text: 'Deal 2 damage to every rival creature.' },

  // Storm — tempo, stuns and finishing bolts.
  { id: 'gale-moth', name: 'Gale Moth', suit: 'storm', kind: 'creature', cost: 1, power: 2, health: 2, keywords: [], glyph: '♟', text: 'Drawn to every lantern, including yours.' },
  { id: 'storm-rider', name: 'Storm Rider', suit: 'storm', kind: 'creature', cost: 3, power: 4, health: 3, keywords: ['Swift'], glyph: '♝', text: 'Swift. Strikes before its rival in the clash.' },
  { id: 'cloud-serpent', name: 'Cloud Serpent', suit: 'storm', kind: 'creature', cost: 4, power: 5, health: 5, keywords: [], glyph: '♜', text: 'Thunder keeps its appointments.' },
  { id: 'tempest-queen', name: 'Tempest Queen', suit: 'storm', kind: 'creature', cost: 6, power: 6, health: 7, keywords: ['Shield', 'Swift'], glyph: '♕', text: 'Shield and Swift. The court adjourns.' },
  { id: 'sky-lance', name: 'Sky Lance', suit: 'storm', kind: 'spell', cost: 3, effect: 'burnLane', amount: 4, glyph: '⚡', text: 'Deal 4 damage to the rival creature in a lane, or 3 to the rival hero if the lane is empty.' },
  { id: 'second-wind', name: 'Second Wind', suit: 'storm', kind: 'spell', cost: 1, effect: 'drawCards', amount: 2, glyph: '≋', text: 'Draw 2 cards.' },
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((card) => [card.id, card]));

// Each duellist brings 26 cards: two copies of a 13-card suit-leaning list,
// so Resonance (matching a suit already on your board) is a real plan.
const PLAYER_LIST = [
  'cinder-imp', 'ash-hound', 'flare-drake', 'kindle-bolt', 'ember-surge',
  'brook-sprite', 'mist-heron', 'tide-mend', 'briar-cub', 'thorn-stag',
  'root-titan', 'spore-fox', 'second-wind',
];
const KEEPER_LIST = [
  'cinder-imp', 'ash-hound', 'kiln-golem', 'kindle-bolt', 'reef-warden',
  'mist-heron', 'undertow', 'briar-cub', 'thorn-stag', 'seed-burst',
  'storm-rider', 'cloud-serpent', 'sky-lance',
];

export function deckListFor(side) {
  const list = side === 'player' ? PLAYER_LIST : KEEPER_LIST;
  return [...list, ...list];
}

export function suitOf(card) {
  return SUITS[card.suit];
}
