// ─── Game Constants ──────────────────────────────────────────────────────────

export const TILE = 32; // pixels per tile
export const GRAVITY = 0.6;
export const TERMINAL_VELOCITY = 12;
export const SCREEN_TILES_X = 25;
export const SCREEN_TILES_Y = 15;

export const KEYS = {
  // Movement
  LEFT: 'a',
  RIGHT: 'd',
  JUMP: 'w',
  CROUCH: 's',
  // Combat
  PRIMARY_ATTACK: 'j',
  SECONDARY_ATTACK: 'k',
  // Interaction
  INTERACT: 'e',
  // Inventory
  SWITCH_WEAPON: 'q',
};

export const PLAYER = {
  width: TILE,
  height: TILE * 2,
  speed: 3,
  jumpForce: -11,
  crouchHeight: TILE * 1.3,
  maxHealth: 100,
  invincibleFrames: 60,
  // Whip
  whipLength: 3 * TILE,
  whipWidth: TILE * 1.5,
  whipDuration: 12,
  whipDamage: 15,
};

export const SECONDARY_WEAPONS = {
  daggers: {
    name: 'Throwing Daggers',
    damage: 20,
    speed: 7,
    count: 3, // 3 projectiles spread
    pierce: false,
  },
  axes: {
    name: 'Throwing Axes',
    damage: 35,
    speed: 5,
    count: 1,
    pierce: true,
  },
  crossbow: {
    name: 'Crossbow',
    damage: 25,
    speed: 8,
    count: 1,
    pierce: false,
  },
};

export const ENEMY_TYPES = {
  bat: {
    width: TILE,
    height: TILE,
    health: 20,
    speed: 2,
    damage: 5,
    color: '#6B4C8A',
    err: true, // erratic movement
  },
  zombie: {
    width: TILE,
    height: TILE * 2,
    health: 40,
    speed: 0.7,
    damage: 8,
    color: '#5A7A50',
    patrol: true,
  },
  skeleton: {
    width: TILE,
    height: TILE * 2,
    health: 50,
    speed: 1.2,
    damage: 12,
    color: '#C8C8B0',
    swordAttack: true,
  },
  cultist: {
    width: TILE,
    height: TILE * 2,
    health: 35,
    speed: 0.5,
    damage: 15,
    color: '#8B2252',
    fireballAttack: true,
    fireballDamage: 15,
    fireballCooldown: 120,
  },
  vampire: {
    width: TILE,
    height: TILE * 2,
    health: 60,
    speed: 2.5,
    damage: 15,
    color: '#8B0000',
    teleport: true,
    teleportCooldown: 180,
  },
};

// ─── Tile IDs ────────────────────────────────────────────────────────────────
export const TILES = {
  EMPTY: 0,
  SOLID: 1,
  GROUND: 2,
  PLATFORM: 3, // solid platform
  SPIKE: 4,
  CHEST: 5,
  DOOR: 6,
  LADDER: 7,
  OPENED_CHEST: 8,
};

// ─── Colors ──────────────────────────────────────────────────────────────────
export const COLORS = {
  // Outdoor sky gradient
  skyTop: '#1A1A2E',
  skyBottom: '#16213E',
  // Castle interior
  castleWall: '#3E3E5C',
  castleFloor: '#4A4A6A',
  // Tile rendering
  ground: '#3D5A3D',
  groundTop: '#5A8A5A',
  platform: '#7A6A5A',
  brick: '#8B6B6B',
  brickDark: '#6B4B4B',
  // Player - Cele
  celeSkin: '#F5D0A9',
  celeHair: '#8B4513',
  celeArmor: '#4A2F1D',
  celeWhip: '#3A2010',
  celeBoots: '#2A1A0A',
};
