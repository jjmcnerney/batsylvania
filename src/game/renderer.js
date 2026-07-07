import { TILE, COLORS, ENEMY_TYPES, PLAYER } from '../constants';
import { LEVELS, TOTAL_LEVELS } from '../maps';

export function render(ctx, engine, screenW, screenH) {
  const cam = engine.camera;

  // Clear
  ctx.clearRect(0, 0, screenW, screenH);

  // Background
  drawBackground(ctx, engine, screenW, screenH);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);

  // Tiles
  drawTiles(ctx, engine, cam, screenW, screenH);

  // Enemies
  for (const e of engine.enemies) {
    if (e.dead) {
      drawDeathAnim(ctx, e);
    } else {
      drawEnemy(ctx, e);
    }
  }

  // Player
  drawPlayer(ctx, engine.player);

  // Whip
  if (engine.player.whipping) {
    drawWhip(ctx, engine.player);
  }

  // Projectiles
  drawProjectiles(ctx, engine.projectiles);

  // Particles
  drawParticles(ctx, engine.particles);

  // Chest interaction prompts
  drawChestPrompts(ctx, engine);

  ctx.restore();

  // HUD
  drawHUD(ctx, engine, screenW, screenH);

  // Overlays
  if (engine.gameOver) {
    drawGameOver(ctx, screenW, screenH);
  }
  if (engine.levelComplete) {
    drawLevelComplete(ctx, screenW, screenH, engine.level);
  }
}

function drawBackground(ctx, engine, w, h) {
  if (engine.level === 1) {
    // Night sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, COLORS.skyTop);
    grad.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    const starSeed = 42;
    for (let i = 0; i < 50; i++) {
      const sx = ((i * 9973 + starSeed) % w) + ((i * 337 + 71) % 5) - 2;
      const sy = ((i * 8831 + starSeed) % (h * 0.6)) + ((i * 191 + 71) % 3);
      const size = ((i * 3 + 71) % 3) + 1;
      ctx.globalAlpha = 0.3 + (Math.sin(Date.now() * 0.001 + i) * 0.3);
      ctx.fillRect(sx, sy, size, size);
    }
    ctx.globalAlpha = 1;

    // Moon
    ctx.fillStyle = '#E8E0C8';
    ctx.beginPath();
    ctx.arc(w * 0.8, h * 0.15, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.skyTop;
    ctx.beginPath();
    ctx.arc(w * 0.8 + 10, h * 0.15 - 5, 26, 0, Math.PI * 2);
    ctx.fill();

    // Distant hills / castle silhouette
    ctx.fillStyle = '#0D0D1A';
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 20) {
      const hillY = h * 0.6 + Math.sin(x * 0.01) * 30 + Math.sin(x * 0.005) * 20;
      ctx.lineTo(x, hillY);
    }
    ctx.lineTo(w, h);
    ctx.fill();

    // Castle silhouette in distance
    ctx.fillStyle = '#0A0A18';
    const castleX = w * 0.7;
    const castleY = h * 0.5;
    ctx.fillRect(castleX - 15, castleY - 40, 30, 60);
    ctx.fillRect(castleX - 25, castleY - 25, 10, 45);
    ctx.fillRect(castleX + 15, castleY - 25, 10, 45);
    // Towers
    ctx.fillRect(castleX - 27, castleY - 35, 14, 12);
    ctx.fillRect(castleX + 13, castleY - 35, 14, 12);
    // Spikes on towers
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(castleX - 27 + i * 3.5, castleY - 35);
      ctx.lineTo(castleX - 25.5 + i * 3.5, castleY - 42);
      ctx.lineTo(castleX - 24 + i * 3.5, castleY - 35);
      ctx.fill();
    }
  } else {
    // Castle interior - dark stone
    ctx.fillStyle = '#1A1A2E';
    ctx.fillRect(0, 0, w, h);
  }
}

function drawTiles(ctx, engine, cam, screenW, screenH) {
  const startX = Math.floor(cam.x / TILE);
  const endX = startX + Math.ceil(screenW / TILE) + 2;
  const startY = Math.floor(cam.y / TILE);
  const endY = startY + Math.ceil(screenH / TILE) + 2;

  for (let y = startY; y < endY; y++) {
    for (let x = startX; x < endX; x++) {
      if (y < 0 || y >= engine.height || x < 0 || x >= engine.width) continue;
      const tile = engine.tiles[y][x];
      const px = x * TILE;
      const py = y * TILE;

      switch (tile) {
        case 1: // SOLID
          drawSolidTile(ctx, px, py, engine.level);
          break;
        case 2: // GROUND
          drawGroundTile(ctx, px, py);
          break;
        case 3: // PLATFORM
          drawPlatformTile(ctx, px, py);
          break;
        case 4: // SPIKE
          drawSpikeTile(ctx, px, py);
          break;
        case 5: // CHEST
          drawChestTile(ctx, px, py);
          break;
        case 6: // DOOR
          drawDoorTile(ctx, px, py);
          break;
        case 8: // OPENED_CHEST
          drawOpenedChestTile(ctx, px, py);
          break;
      }
    }
  }
}

function drawSolidTile(ctx, x, y, level) {
  if (level === 1) {
    // Outdoor stone wall
    ctx.fillStyle = '#6B6B8A';
    ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = '#5A5A7A';
    ctx.fillRect(x, y, TILE, 2);
    ctx.fillRect(x, y, 2, TILE);
    ctx.fillStyle = '#7A7A9A';
    ctx.fillRect(x + TILE - 2, y, 2, TILE);
    ctx.fillRect(x, y + TILE - 2, TILE, 2);
  } else {
    // Castle interior wall
    ctx.fillStyle = COLORS.castleWall;
    ctx.fillRect(x, y, TILE, TILE);
    // Brick pattern
    ctx.strokeStyle = '#2E2E4C';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, TILE, TILE);
    ctx.beginPath();
    ctx.moveTo(x, y + TILE / 2);
    ctx.lineTo(x + TILE, y + TILE / 2);
    ctx.stroke();
    if ((Math.floor(x / TILE) + Math.floor(y / TILE)) % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(x + TILE / 2, y);
      ctx.lineTo(x + TILE / 2, y + TILE / 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x + TILE / 2, y + TILE / 2);
      ctx.lineTo(x + TILE / 2, y + TILE);
      ctx.stroke();
    }
  }
}

function drawGroundTile(ctx, x, y) {
  // Dirt ground
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(x, y, TILE, TILE);
  // Grass top
  ctx.fillStyle = COLORS.groundTop;
  ctx.fillRect(x, y, TILE, 6);
  // Grass blades
  ctx.fillStyle = '#6AAA5A';
  if ((Math.floor(x / TILE) + Math.floor(y / TILE)) % 3 === 0) {
    ctx.fillRect(x + 4, y - 3, 2, 4);
    ctx.fillRect(x + 16, y - 2, 2, 3);
    ctx.fillRect(x + 26, y - 4, 2, 5);
  }
}

function drawPlatformTile(ctx, x, y) {
  ctx.fillStyle = COLORS.platform;
  ctx.fillRect(x, y, TILE, 8);
  // Wood grain
  ctx.fillStyle = '#6A5A4A';
  ctx.fillRect(x, y, TILE, 2);
  ctx.fillRect(x, y + 6, TILE, 2);
  // Support posts below
  if (Math.floor(x / TILE) % 2 === 0) {
    ctx.fillStyle = '#5A4A3A';
    ctx.fillRect(x + 4, y + 8, 4, 12);
    ctx.fillRect(x + TILE - 8, y + 8, 4, 12);
  }
}

function drawSpikeTile(ctx, x, y) {
  ctx.fillStyle = '#4A4A4A';
  ctx.fillRect(x, y + TILE * 0.7, TILE, TILE * 0.3);
  // Spikes
  ctx.fillStyle = '#C0C0C0';
  for (let i = 0; i < 4; i++) {
    const sx = x + i * (TILE / 4);
    ctx.beginPath();
    ctx.moveTo(sx, y + TILE * 0.7);
    ctx.lineTo(sx + TILE / 8, y);
    ctx.lineTo(sx + TILE / 4, y + TILE * 0.7);
    ctx.fill();
  }
  // Shine
  ctx.fillStyle = '#E0E0E0';
  for (let i = 0; i < 4; i++) {
    const sx = x + i * (TILE / 4) + 2;
    ctx.fillRect(sx, y + 6, 1, 4);
  }
}

function drawChestTile(ctx, x, y) {
  // Chest body
  ctx.fillStyle = '#8B6914';
  ctx.fillRect(x + 4, y + TILE * 0.6, TILE - 8, TILE * 0.4);
  // Lid
  ctx.fillStyle = '#A07B20';
  ctx.fillRect(x + 2, y + TILE * 0.4, TILE - 4, TILE * 0.25);
  // Metal trim
  ctx.fillStyle = '#FFD700';
  ctx.fillRect(x + 4, y + TILE * 0.55, TILE - 8, 3);
  // Lock
  ctx.fillStyle = '#FFD700';
  ctx.fillRect(x + TILE / 2 - 2, y + TILE * 0.55, 4, 6);
}

function drawOpenedChestTile(ctx, x, y) {
  // Opened chest body (darker)
  ctx.fillStyle = '#5A4A10';
  ctx.fillRect(x + 4, y + TILE * 0.6, TILE - 8, TILE * 0.4);
  // Lid flipped open (up)
  ctx.fillStyle = '#6B5A18';
  ctx.fillRect(x + 2, y + TILE * 0.15, TILE - 4, TILE * 0.2);
  // Metal trim
  ctx.fillStyle = '#8B7A20';
  ctx.fillRect(x + 4, y + TILE * 0.55, TILE - 8, 3);
  // Empty inside (dark cavity)
  ctx.fillStyle = '#2A1A00';
  ctx.fillRect(x + 6, y + TILE * 0.4, TILE - 12, TILE * 0.2);
}

function drawDoorTile(ctx, x, y) {
  // Door frame
  ctx.fillStyle = '#4A3520';
  ctx.fillRect(x, y - TILE, TILE, TILE * 2);
  // Door
  ctx.fillStyle = '#6B4C2A';
  ctx.fillRect(x + 2, y - TILE + 2, TILE - 4, TILE * 2 - 4);
  // Arch top
  ctx.beginPath();
  ctx.arc(x + TILE / 2, y - TILE + 2, TILE / 2 - 2, Math.PI, 0);
  ctx.fillStyle = '#6B4C2A';
  ctx.fill();
  // Handle
  ctx.fillStyle = '#FFD700';
  ctx.beginPath();
  ctx.arc(x + TILE * 0.7, y + TILE * 0.3, 3, 0, Math.PI * 2);
  ctx.fill();
  // Glow
  const glow = 0.3 + Math.sin(Date.now() * 0.005) * 0.2;
  ctx.fillStyle = `rgba(100, 200, 255, ${glow})`;
  ctx.fillRect(x + 2, y - TILE + 2, TILE - 4, TILE * 2 - 4);
}

function drawPlayer(ctx, player) {
  const p = player;
  const facing = p.facing;

  // Invincibility flash
  if (p.invincible > 0 && Math.floor(p.invincible / 3) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  const x = p.x;
  const y = p.y;
  const w = p.width;
  const h = p.height;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 4);

  // ── Cape (behind player) ──
  ctx.fillStyle = '#4A1020';
  const capeWave = Math.sin(Date.now() * 0.003) * 3;
  if (facing > 0) {
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h * 0.38);
    ctx.lineTo(x - 2 + capeWave, y + h - 2);
    ctx.lineTo(x + w - 8 + capeWave, y + h - 2);
    ctx.lineTo(x + w - 3, y + h * 0.38);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(x + 3, y + h * 0.38);
    ctx.lineTo(x + 2 - capeWave, y + h - 2);
    ctx.lineTo(x + w + 8 - capeWave, y + h - 2);
    ctx.lineTo(x + w - 3, y + h * 0.38);
    ctx.fill();
  }

  // ── Legs ──
  const t = Date.now() * 0.003;
  let leftLegY, rightLegY;
  if (!p.onGround) {
    // Airborne — slight jump pose
    leftLegY = y + h - 10;
    rightLegY = y + h - 16;
  } else if (Math.abs(p.vx) > 0) {
    // Running — alternating stride
    const stride = Math.sin(t * 2.5) * 3;
    leftLegY = y + h - 14 + stride;
    rightLegY = y + h - 14 - stride;
  } else {
    // Idle — gentle alternating sway
    const sway = Math.sin(t * 0.8) * 1;
    leftLegY = y + h - 14 + sway;
    rightLegY = y + h - 14 - sway;
  }
  ctx.fillStyle = COLORS.celeArmor;
  // Left leg
  ctx.fillRect(x + 4, leftLegY, 8, 14);
  // Right leg
  ctx.fillRect(x + w - 12, rightLegY, 8, 14);
  // Boots
  ctx.fillStyle = COLORS.celeBoots;
  ctx.fillRect(x + 2, leftLegY + 8, 10, 6);
  ctx.fillRect(x + w - 12, rightLegY + 8, 10, 6);

  // ── Body ──
  // Leather armor torso
  ctx.fillStyle = COLORS.celeArmor;
  ctx.fillRect(x + 3, y + h * 0.35, w - 6, h * 0.35);
  // Belt
  ctx.fillStyle = '#3A1A0A';
  ctx.fillRect(x + 2, y + h * 0.65, w - 4, 4);
  // Belt buckle
  ctx.fillStyle = '#C0A040';
  ctx.fillRect(x + w / 2 - 3, y + h * 0.64, 6, 6);

  // ── Arms ──
  ctx.fillStyle = COLORS.celeSkin;
  const armBase = y + h * 0.38;
  if (p.whipping) {
    // Whip arm extended
    const armX = facing > 0 ? x + w - 4 : x - 16;
    ctx.fillRect(armX, armBase, 16, 6);
  } else {
    // Left arm
    ctx.fillRect(x - 2, armBase, 6, 12);
    // Right arm (whip hand)
    ctx.fillRect(x + w - 4, armBase, 6, 12);
  }

  // ── Head ──
  const headY = y + h * 0.05;
  const headSize = TILE * 0.65;
  // Face
  ctx.fillStyle = COLORS.celeSkin;
  ctx.fillRect(x + (w - headSize) / 2, headY, headSize, headSize);
  // Hair (brown)
  ctx.fillStyle = COLORS.celeHair;
  ctx.fillRect(x + (w - headSize) / 2 - 2, headY - 2, headSize + 4, headSize * 0.5);
  // Hair flowing back
  if (facing > 0) {
    ctx.fillRect(x + (w - headSize) / 2 - 3, headY - 2, 4, headSize);
  } else {
    ctx.fillRect(x + (w + headSize) / 2 - 1, headY - 2, 4, headSize);
  }
  // Eyes
  ctx.fillStyle = '#FFFFFF';
  const eyeX = facing > 0 ? x + w * 0.55 : x + w * 0.2;
  ctx.fillRect(eyeX, headY + headSize * 0.4, 5, 4);
  ctx.fillRect(eyeX - (facing > 0 ? -7 : 7), headY + headSize * 0.4, 5, 4);
  // Pupils
  ctx.fillStyle = '#2A4A2A';
  ctx.fillRect(eyeX + (facing > 0 ? 1 : 1), headY + headSize * 0.45, 3, 3);
  ctx.fillRect(eyeX - (facing > 0 ? -5 : 9) + (facing > 0 ? 1 : 1), headY + headSize * 0.45, 3, 3);
  // Mouth
  ctx.fillStyle = '#C08080';
  ctx.fillRect(eyeX - 2, headY + headSize * 0.75, 5, 2);

  ctx.globalAlpha = 1;
}

function drawWhip(ctx, player) {
  const p = player;
  const startX = p.facing > 0 ? p.x + p.width : p.x;
  const startY = p.y + p.height * 0.4;
  const length = PLAYER.whipLength * (p.whipTimer / PLAYER.whipDuration);

  ctx.strokeStyle = COLORS.celeWhip;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';

  // Whip segments
  const segments = 6;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const sx = startX + p.facing * length * t;
    const sy = startY + Math.sin(t * Math.PI * 2 - Date.now() * 0.02) * 8 * t;
    ctx.lineTo(sx, sy);
  }
  ctx.stroke();

  // Tip spark
  const tipX = startX + p.facing * length;
  const tipY = startY + Math.sin(Math.PI * 2 - Date.now() * 0.02) * 8;
  ctx.fillStyle = '#FFAA44';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy(ctx, enemy) {
  const e = enemy;

  // Hit flash
  if (e.hitFlash > 0) {
    ctx.globalAlpha = 0.6 + Math.sin(e.hitFlash * 2) * 0.4;
  }

  // Vampire teleport flash
  if (e.type === 'vampire' && e.teleportFlash > 0) {
    ctx.globalAlpha = 0.3 + Math.random() * 0.7;
  }

  const x = e.x;
  const y = e.y;

  switch (e.type) {
    case 'bat':
      drawBat(ctx, e);
      break;
    case 'zombie':
      drawZombie(ctx, e);
      break;
    case 'skeleton':
      drawSkeleton(ctx, e);
      break;
    case 'cultist':
      drawCultist(ctx, e);
      break;
    case 'vampire':
      drawVampire(ctx, e);
      break;
  }

  // Health bar for enemies
  if (e.health < e.maxHealth && !e.dead) {
    const barW = TILE;
    const barH = 3;
    const barX = x;
    const barY = y - 8;
    ctx.fillStyle = '#333';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = '#E04040';
    ctx.fillRect(barX, barY, barW * (e.health / e.maxHealth), barH);
  }

  ctx.globalAlpha = 1;
}

function drawBat(ctx, e) {
  const x = e.x;
  const y = e.y;
  const wingAngle = Math.sin(Date.now() * 0.02 + e.batAngle) * 0.5;

  // Body
  ctx.fillStyle = '#5A3A6A';
  ctx.beginPath();
  ctx.ellipse(x + TILE / 2, y + TILE / 2, 6, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wings
  ctx.fillStyle = '#6B4C8A';
  ctx.save();
  ctx.translate(x + TILE / 2, y + TILE / 2);
  // Left wing
  ctx.save();
  ctx.rotate(-wingAngle - 0.3);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-14, -6);
  ctx.lineTo(-10, 4);
  ctx.fill();
  ctx.restore();
  // Right wing
  ctx.save();
  ctx.rotate(wingAngle + 0.3);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, -6);
  ctx.lineTo(10, 4);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // Eyes
  ctx.fillStyle = '#FF4444';
  ctx.fillRect(x + 8, y + 10, 3, 3);
  ctx.fillRect(x + 18, y + 10, 3, 3);

  // Fangs
  ctx.fillStyle = '#FFF';
  ctx.fillRect(x + 10, y + 16, 2, 3);
  ctx.fillRect(x + 18, y + 16, 2, 3);
}

function drawZombie(ctx, e) {
  const x = e.x;
  const y = e.y;
  const w = e.width;
  const h = e.height;
  const anim = Math.sin(e.animFrame * Math.PI / 2) * 2;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 4);

  // Legs
  ctx.fillStyle = '#4A5A40';
  ctx.fillRect(x + 4, y + h - 14 + anim, 8, 14);
  ctx.fillRect(x + w - 12, y + h - 14 - anim, 8, 14);

  // Body (tattered clothes)
  ctx.fillStyle = '#5A7A50';
  ctx.fillRect(x + 3, y + h * 0.3, w - 6, h * 0.4);
  // Torn shirt
  ctx.fillStyle = '#6A8A60';
  ctx.fillRect(x + 5, y + h * 0.32, w - 10, 4);

  // Arms
  ctx.fillStyle = '#7A9A70';
  // Left arm dangling
  ctx.fillRect(x - 4, y + h * 0.35 + anim, 6, 16);
  // Right arm slightly raised
  ctx.fillRect(x + w - 2, y + h * 0.35 - anim, 6, 16);

  // Head
  ctx.fillStyle = '#8AAA80';
  ctx.fillRect(x + w * 0.2, y + 2, w * 0.6, w * 0.7);
  // Sagging skin
  ctx.fillRect(x + w * 0.15, y + w * 0.6, w * 0.7, 4);

  // Eyes (hollow)
  ctx.fillStyle = '#FF3333';
  ctx.fillRect(x + 8, y + 12, 5, 4);
  ctx.fillRect(x + 17, y + 12, 5, 4);
  ctx.fillStyle = '#000';
  ctx.fillRect(x + 9, y + 13, 3, 2);
  ctx.fillRect(x + 18, y + 13, 3, 2);

  // Mouth
  ctx.fillStyle = '#3A2A2A';
  ctx.fillRect(x + 10, y + 20, 12, 5);
  // Teeth
  ctx.fillStyle = '#D0D0B0';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(x + 11 + i * 3, y + 20, 2, 2);
  }

  // Blood stains
  ctx.fillStyle = 'rgba(120, 20, 20, 0.5)';
  ctx.fillRect(x + 6, y + h * 0.4, 4, 3);
  ctx.fillRect(x + w - 10, y + h * 0.5, 5, 2);
}

function drawSkeleton(ctx, e) {
  const x = e.x;
  const y = e.y;
  const w = e.width;
  const h = e.height;
  const anim = Math.sin(e.animFrame * Math.PI / 2) * 3;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 4);

  // Legs
  ctx.fillStyle = '#B0B0A0';
  ctx.fillRect(x + 5, y + h - 14 + anim, 6, 14);
  ctx.fillRect(x + w - 11, y + h - 14 - anim, 6, 14);

  // Body / ribcage
  ctx.fillStyle = '#C8C8B0';
  ctx.fillRect(x + 5, y + h * 0.3, w - 10, h * 0.35);
  // Ribs
  ctx.strokeStyle = '#A0A090';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.35 + i * 6, 8, -0.5, Math.PI + 0.5);
    ctx.stroke();
  }

  // Sword arm
  ctx.fillStyle = '#C8C8B0';
  if (e.attackTimer > 30) {
    // Attack animation
    ctx.fillRect(x + w - 4, y + h * 0.35, 16, 5);
    // Sword blade
    ctx.fillStyle = '#C0C0D0';
    ctx.fillRect(x + w + 10, y + h * 0.25, 3, 20);
    // Sword guard
    ctx.fillStyle = '#8A8A70';
    ctx.fillRect(x + w + 6, y + h * 0.35, 12, 3);
  } else {
    ctx.fillRect(x + w - 2, y + h * 0.35, 6, 14);
    // Sword at rest
    ctx.fillStyle = '#C0C0D0';
    ctx.fillRect(x + w - 1, y + h * 0.2, 3, 20);
    ctx.fillStyle = '#8A8A70';
    ctx.fillRect(x + w - 3, y + h * 0.35, 8, 3);
  }

  // Shield arm
  ctx.fillStyle = '#C8C8B0';
  ctx.fillRect(x - 4, y + h * 0.35, 6, 14);
  // Shield
  ctx.fillStyle = '#7A6A50';
  ctx.fillRect(x - 10, y + h * 0.25, 10, 18);
  ctx.fillStyle = '#8A7A60';
  ctx.fillRect(x - 8, y + h * 0.28, 6, 12);

  // Skull head
  ctx.fillStyle = '#D8D8C8';
  ctx.fillRect(x + 5, y + 2, w - 10, w * 0.65);
  // Eye sockets
  ctx.fillStyle = '#2A0A0A';
  ctx.fillRect(x + 7, y + 10, 5, 5);
  ctx.fillRect(x + 16, y + 10, 5, 5);
  // Glowing red eyes
  ctx.fillStyle = '#FF2020';
  ctx.fillRect(x + 8, y + 11, 3, 3);
  ctx.fillRect(x + 17, y + 11, 3, 3);
  // Mouth (jaw)
  ctx.fillStyle = '#2A0A0A';
  ctx.fillRect(x + 8, y + 18, 12, 5);
  // Teeth
  ctx.fillStyle = '#D0D0C0';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(x + 9 + i * 2, y + 18, 1, 2);
  }
}

function drawCultist(ctx, e) {
  const x = e.x;
  const y = e.y;
  const w = e.width;
  const h = e.height;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 4);

  // Robe body
  ctx.fillStyle = '#6A1A3A';
  ctx.fillRect(x + 3, y + h * 0.35, w - 6, h * 0.65);
  // Robe hem
  ctx.fillStyle = '#8B2252';
  ctx.fillRect(x + 2, y + h - 6, w - 4, 6);

  // Hood
  ctx.fillStyle = '#5A1030';
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h * 0.35);
  ctx.lineTo(x + w / 2, y - 2);
  ctx.lineTo(x + w - 3, y + h * 0.35);
  ctx.fill();

  // Face (shadowy)
  ctx.fillStyle = '#3A0A20';
  ctx.fillRect(x + 8, y + 8, w - 16, h * 0.25);
  // Glowing eyes
  ctx.fillStyle = '#FF6600';
  ctx.fillRect(x + 10, y + 12, 4, 3);
  ctx.fillRect(x + 18, y + 12, 4, 3);
  // Eye glow
  ctx.fillStyle = 'rgba(255, 100, 0, 0.3)';
  ctx.beginPath();
  ctx.arc(x + 12, y + 13, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 20, y + 13, 6, 0, Math.PI * 2);
  ctx.fill();

  // Staff arm
  ctx.fillStyle = '#8B2252';
  ctx.fillRect(x + w - 4, y + h * 0.4, 6, 12);
  // Staff
  ctx.fillStyle = '#5A3A2A';
  ctx.fillRect(x + w + 1, y + 4, 3, h - 4);
  // Staff gem
  const gemGlow = Math.sin(Date.now() * 0.005) * 0.3 + 0.7;
  ctx.fillStyle = `rgba(255, 100, 0, ${gemGlow})`;
  ctx.beginPath();
  ctx.arc(x + w + 2, y + 4, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 200, 0, ${gemGlow})`;
  ctx.beginPath();
  ctx.arc(x + w + 2, y + 4, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawVampire(ctx, e) {
  const x = e.x;
  const y = e.y;
  const w = e.width;
  const h = e.height;
  const anim = Math.sin(e.animFrame * Math.PI / 2) * 2;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 4);

  // Cape (behind body)
  ctx.fillStyle = '#4A0020';
  const capeWave = Math.sin(Date.now() * 0.005) * 4;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h * 0.3);
  ctx.lineTo(x - 4 + capeWave, y + h);
  ctx.lineTo(x + w + 4 - capeWave, y + h);
  ctx.lineTo(x + w - 3, y + h * 0.3);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#2A2A3A';
  ctx.fillRect(x + 4, y + h - 14 + anim, 8, 14);
  ctx.fillRect(x + w - 12, y + h - 14 - anim, 8, 14);

  // Body (elegant dark suit)
  ctx.fillStyle = '#1A1A2A';
  ctx.fillRect(x + 3, y + h * 0.3, w - 6, h * 0.4);
  // Suit details
  ctx.fillStyle = '#2A2A4A';
  ctx.fillRect(x + w / 2 - 1, y + h * 0.32, 2, h * 0.35);
  // Red cravat
  ctx.fillStyle = '#8B0000';
  ctx.fillRect(x + w / 2 - 3, y + h * 0.32, 6, 6);

  // Arms
  ctx.fillStyle = '#1A1A2A';
  // Left arm
  ctx.fillRect(x - 2, y + h * 0.35, 6, 14);
  // Right arm
  ctx.fillRect(x + w - 4, y + h * 0.35, 6, 14);
  // Hands
  ctx.fillStyle = '#F5D0A9';
  ctx.fillRect(x - 2, y + h * 0.35 + 12, 6, 4);
  ctx.fillRect(x + w - 4, y + h * 0.35 + 12, 6, 4);

  // Head
  ctx.fillStyle = '#F5D0A9';
  ctx.fillRect(x + 6, y + 2, w - 12, w * 0.65);

  // Hair (slicked back)
  ctx.fillStyle = '#1A1A1A';
  ctx.fillRect(x + 4, y, w - 8, w * 0.3);

  // Eyes (menacing red)
  ctx.fillStyle = '#FF0000';
  ctx.fillRect(x + 8, y + 10, 5, 3);
  ctx.fillRect(x + 17, y + 10, 5, 3);
  // Eye glow
  ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.arc(x + 10, y + 11, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 19, y + 11, 5, 0, Math.PI * 2);
  ctx.fill();

  // Fangs
  ctx.fillStyle = '#FFF';
  ctx.fillRect(x + 10, y + 16, 2, 4);
  ctx.fillRect(x + 18, y + 16, 2, 4);
}

function drawDeathAnim(ctx, e) {
  const progress = e.deathTimer / 30;
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = ENEMY_TYPES[e.type].color;

  // Dissolving into particles effect
  const size = Math.max(2, TILE * (1 - progress));
  ctx.fillRect(
    e.x + TILE / 2 - size / 2,
    e.y + TILE - size / 2,
    size,
    size
  );
  ctx.globalAlpha = 1;
}

function drawProjectiles(ctx, projectiles) {
  for (const proj of projectiles) {
    if (proj.type === 'player') {
      switch (proj.weaponType) {
        case 'daggers':
          // Dagger
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(Math.atan2(proj.vy, proj.vx) + Math.PI / 2);
          ctx.fillStyle = '#C0C0D0';
          ctx.beginPath();
          ctx.moveTo(0, -8);
          ctx.lineTo(-3, 0);
          ctx.lineTo(3, 0);
          ctx.fill();
          // Handle
          ctx.fillStyle = '#5A3A2A';
          ctx.fillRect(-2, 0, 4, 5);
          ctx.restore();
          break;
        case 'axes':
          // Axe — spins while arcing
          proj.spinAngle = (proj.spinAngle || 0) + 0.2; // ~2 rotations/sec
          ctx.save();
          ctx.translate(proj.x, proj.y);
          ctx.rotate(proj.spinAngle);
          // Blade (larger for visibility)
          ctx.fillStyle = '#B0B0B0';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-14, -8);
          ctx.lineTo(-12, 8);
          ctx.fill();
          // Handle
          ctx.fillStyle = '#5A3A2A';
          ctx.fillRect(-3, -3, 6, 16);
          ctx.restore();
          break;
        case 'crossbow':
          // Bolt
          ctx.fillStyle = '#C0C0D0';
          ctx.fillRect(proj.x - 6, proj.y - 1, 12, 2);
          // Fletching
          ctx.fillStyle = '#8B0000';
          ctx.fillRect(proj.x - 8, proj.y - 3, 4, 6);
          break;
      }
    } else if (proj.weaponType === 'fireball') {
      // Fireball
      const t = Date.now() * 0.01;
      // Outer glow
      ctx.fillStyle = 'rgba(255, 100, 0, 0.3)';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, 10, 0, Math.PI * 2);
      ctx.fill();
      // Core
      ctx.fillStyle = '#FF6600';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, 6, 0, Math.PI * 2);
      ctx.fill();
      // Inner
      ctx.fillStyle = '#FFCC00';
      ctx.beginPath();
      ctx.arc(proj.x + Math.sin(t) * 2, proj.y + Math.cos(t) * 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const alpha = p.life / p.maxLife;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawChestPrompts(ctx, engine) {
  const p = engine.player;
  if (!engine.chests) return;

  for (const chest of engine.chests) {
    if (chest.opened) continue;
    const chestX = chest.x * TILE;
    const chestY = chest.y * TILE;
    const dist = Math.abs((p.x + p.width / 2) - (chestX + TILE / 2));
    const distY = Math.abs((p.y + p.height / 2) - (chestY + TILE / 2));
    if (dist < TILE * 2 && distY < TILE * 2) {
      // Pulsing prompt
      const pulse = 0.7 + Math.sin(Date.now() * 0.005) * 0.3;
      ctx.fillStyle = `rgba(255, 215, 0, ${pulse})`;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[E] Open', chestX + TILE / 2, chestY - 8);
    }
  }
}

function drawHUD(ctx, engine, w, h) {
  const p = engine.player;

  // Health bar background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(10, 10, 204, 24);
  ctx.fillRect(10, 10, 204, 4);

  // Health bar
  const healthPct = p.health / p.maxHealth;
  const healthColor = healthPct > 0.5 ? '#44CC44' : healthPct > 0.25 ? '#CCAA44' : '#CC4444';
  ctx.fillStyle = healthColor;
  ctx.fillRect(12, 14, 200 * healthPct, 18);

  // Health text
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`HP: ${Math.max(0, p.health)}/${p.maxHealth}`, 16, 28);

  // Name
  ctx.font = 'bold 16px monospace';
  ctx.fillStyle = '#FFD700';
  ctx.textAlign = 'left';
  ctx.fillText('CELE', 16, 50);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#AAA';
  ctx.fillText('Vampire Hunter', 16, 62);

  // Weapon info - right side
  ctx.textAlign = 'right';
  ctx.font = '12px monospace';
  ctx.fillStyle = '#FFA500';
  ctx.fillText(`Primary: Barbed Whip`, w - 16, 24);
  if (p.secondaryWeapon) {
    const label = p.secondaryWeapon === 'daggers' ? 'Throwing Daggers' : p.secondaryWeapon === 'axes' ? 'Throwing Axes' : 'Crossbow';
    ctx.fillStyle = p.secondaryCooldown > 0 ? 'rgba(255,100,100,0.7)' : '#88CCFF';
    ctx.fillText(`Secondary: ${label}${p.secondaryCooldown > 0 ? ` (${(p.secondaryCooldown/60).toFixed(1)}s)` : ''}`, w - 16, 40);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillText(`Secondary: ---`, w - 16, 40);
  }

  // Inventory display
  if (p.ownedWeapons.length > 0) {
    const invX = w - 16 - (p.ownedWeapons.length * 12);
    const invY = 52;
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.textAlign = 'right';
    ctx.fillText('Inventory:', w - 16, invY);
    const weaponIcons = { daggers: '🗡', axes: '🪓', crossbow: '🏹' };
    ctx.font = '14px serif';
    let ix = w - 16;
    for (let i = p.ownedWeapons.length - 1; i >= 0; i--) {
      const wName = p.ownedWeapons[i];
      const icon = weaponIcons[wName] || '?';
      if (p.secondaryWeapon === wName) {
        ctx.fillStyle = '#88CCFF';
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
      }
      ctx.fillText(icon, ix, invY + 18);
      ix -= 16;
    }
  }

  // Double jump indicator
  if (p.hasDoubleJump) {
    ctx.textAlign = 'left';
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(255,215,0,0.6)';
    ctx.fillText('★ Double Jump', 16, 74);
  }

  // Level indicator
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#FFF';
  const lvlName = LEVELS[engine.level]?.name || 'Unknown';
  ctx.fillText(`Level ${engine.level}: ${lvlName}`, w / 2, 20);

  // Power-up notification
  if (p.powerUpTimer > 0) {
    const alpha = Math.min(1, p.powerUpTimer / 30);
    ctx.fillStyle = `rgba(255, 215, 0, ${alpha})`;
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${p.currentPowerUp} ★`, w / 2, 55);
  }

  // Controls help
  ctx.textAlign = 'left';
  ctx.font = '10px monospace';
  ctx.fillStyle = 'rgba(255,255,255,0.4)';
  ctx.fillText('A/D: Move  W: Jump  S: Crouch  J: Whip  K: Secondary  E: Interact  Q: Switch', 10, h - 10);
}

function drawGameOver(ctx, w, h) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.font = 'bold 48px monospace';
  ctx.fillStyle = '#CC2222';
  ctx.fillText('GAME OVER', w / 2, h / 2 - 40);

  ctx.font = '20px monospace';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('Press R to restart', w / 2, h / 2 + 20);
}

function drawLevelComplete(ctx, w, h, level) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.font = 'bold 36px monospace';
  ctx.fillStyle = '#FFD700';
  ctx.fillText(`LEVEL ${level} COMPLETE!`, w / 2, h / 2 - 40);

  ctx.font = '20px monospace';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(level < TOTAL_LEVELS ? `Press ENTER to continue to Level ${level + 1}` : 'YOU HAVE CONQUERED BATSylvania!', w / 2, h / 2 + 20);
}
