// Tumbleworks — shared constants: world size, physics tuning, palette, tools, challenges.
// One job: every number the rest of the game agrees on lives here.

export const WORLD = {
  width: 1280,
  height: 720,
  gravity: 1400, // px / s^2, chunky arcade gravity so collapses read fast
  step: 1 / 60, // fixed physics step
  iterations: 24, // constraint solver passes per step (tighter = less sag under load)
  damping: 0.999, // verlet air drag per step
  groundFriction: 0.82,
  maxParts: 220,
};

export const PALETTE = {
  skyTop: '#7ec8f2',
  skyMid: '#bfe6f7',
  skyLow: '#ffe9b8',
  sun: '#ffd94d',
  hillFar: '#8fb98a',
  hillNear: '#6da368',
  groundTop: '#7a9b4e',
  groundDirt: '#6b4f2e',
  groundDirtDark: '#543d22',
  river: '#3f9fd8',
  riverDeep: '#2b7cb8',
  wood: '#b07a3f',
  woodDark: '#8a5a28',
  woodLight: '#d29a5b',
  steel: '#7d8aa0',
  steelDark: '#55627a',
  steelLight: '#aab8cc',
  rope: '#d8c49a',
  balloon: '#e84a5f',
  balloon2: '#ff9f43',
  rocket: '#e8e8ec',
  rocketFlame: '#ff7b2f',
  cart: '#e84a5f',
  cartDark: '#b32e40',
  tyre: '#2b2b33',
  hub: '#f2c14e',
  ball: '#3a3f4a',
  ballShine: '#6b7280',
  anchor: '#5b6470',
  particleWood: '#c89a5e',
  particleDust: '#d9c9a8',
  ink: '#22303f',
  inkSoft: '#4a5a6a',
  panel: '#fff8e7',
  panelEdge: '#22303f',
  accent: '#ff8c1a',
  star: '#ffc93c',
  danger: '#e23b3b',
  ok: '#3da35d',
};

// Build tools, in toolbar order. cost is the budget price of one placed part.
export const TOOLS = [
  { id: 'select', key: '1', name: 'Move', icon: '✥', cost: 0, hint: 'Drag parts to move them' },
  { id: 'beam', key: '2', name: 'Beam', icon: '━', cost: 5, hint: 'Drag to lay a wooden beam' },
  { id: 'plank', key: '3', name: 'Steel', icon: '═', cost: 9, hint: 'Drag to lay a steel plank' },
  { id: 'rope', key: '4', name: 'Rope', icon: '〰', cost: 3, hint: 'Drag to string a rope' },
  { id: 'wheel', key: '5', name: 'Wheel', icon: '◉', cost: 8, hint: 'Click to bolt on a wheel' },
  { id: 'balloon', key: '6', name: 'Balloon', icon: '🎈', cost: 7, hint: 'Click to tie on a balloon' },
  { id: 'rocket', key: '7', name: 'Rocket', icon: '🚀', cost: 12, hint: 'Click to strap on a rocket' },
  { id: 'ball', key: '8', name: 'Weight', icon: '●', cost: 6, hint: 'Click to drop a heavy ball' },
  { id: 'anchor', key: '9', name: 'Anchor', icon: '⚓', cost: 0, hint: 'Click a joint to pin it down' },
  { id: 'erase', key: '0', name: 'Erase', icon: '✕', cost: 0, hint: 'Click a part to remove it' },
];

// The three goals. Each one is a reason to build, break and rebuild.
export const CHALLENGES = [
  {
    id: 'gap',
    name: 'Gap Crosser',
    blurb: 'Bridge the river and drive the cart across.',
    budget: 160,
    goal: 'Get the cart to the far bank.',
  },
  {
    id: 'tower',
    name: 'Sky Tower',
    blurb: 'Build a tower 380 px tall that stands 10 s.',
    budget: 190,
    goal: 'Reach the dotted line and hold it.',
    targetHeight: 380,
  },
  {
    id: 'wreck',
    name: 'Wrecking Day',
    blurb: 'Build a fort that survives three ball swings.',
    budget: 160,
    goal: 'Keep 6+ beams standing after 3 hits.',
  },
];

export const CART = { wheelRadius: 16, chassisLength: 64, motorSpeed: 260 };
export const GROUND_Y = 560;
export const GAP = { left: 430, right: 850 };
export const WATER_Y = 622;
export const BALLOON_LIFT = 1000; // upward accel on its anchor point, px/s^2 (below gravity: lifts light parts, only lightens heavy ones)
export const ROCKET_THRUST = 1800;
export const WRECKING_BALL_RADIUS = 26;
