import { TILE, GRAVITY, TERMINAL_VELOCITY, PLAYER, ENEMY_TYPES, TILES, KEYS } from '../constants';

export class GameEngine {
  constructor(mapData, enemies) {
    this.tiles = mapData.tiles;
    this.width = mapData.width;
    this.height = mapData.height;
    this.entities = mapData.entities;

    // Player
    this.player = this.createPlayer();

    // Enemies
    this.enemies = enemies.map(e => this.createEnemy(e));

    // Projectiles
    this.projectiles = [];

    // Particles
    this.particles = [];

    // Chests — track which are still unopened
    this.chests = mapData.entities.chests.map(c => ({ ...c, opened: false }));

    // Camera
    this.camera = { x: 0, y: 0 };

    // Game state
    this.gameOver = false;
    this.levelComplete = false;
    this.level = 1;
  }

  createPlayer() {
    const spawn = this.entities.playerSpawn || { x: 2, y: 10 };
    return {
      x: spawn.x * TILE,
      y: spawn.y * TILE,
      vx: 0,
      vy: 0,
      width: PLAYER.width,
      height: PLAYER.height,
      health: PLAYER.maxHealth,
      maxHealth: PLAYER.maxHealth,
      facing: 1, // 1 = right, -1 = left
      onGround: false,
      crouching: false,
      invincible: 0,
      // Whip attack
      whipping: false,
      whipTimer: 0,
      whipHit: new Set(),
      // Animations
      animFrame: 0,
      animTimer: 0,
      state: 'idle', // idle, run, jump, fall, crouch, whip
      // Equipment — inventory
      ownedWeapons: [],        // secondary weapons found in chests
      secondaryWeapon: null,   // currently selected
      secondaryCooldown: 0,
      // Double jump
      doubleJump: false,
      hasDoubleJump: false,
      // Power-up notification
      powerUpTimer: 0,
      currentPowerUp: null,
    };
  }

  createEnemy(data) {
    const type = ENEMY_TYPES[data.type];
    return {
      type: data.type,
      x: data.x * TILE,
      y: data.y * TILE,
      vx: 0,
      vy: 0,
      width: type.width,
      height: type.height,
      health: type.health,
      maxHealth: type.health,
      facing: -1,
      onGround: false,
      // AI state
      state: 'idle',
      timer: 0,
      patrolDir: 1,
      patrolTimer: 0,
      // Bat-specific
      batAngle: Math.random() * Math.PI * 2,
      // Cultist-specific
      fireballTimer: type.fireballCooldown || 0,
      // Vampire-specific
      teleportTimer: type.teleportCooldown || 0,
      teleportFlash: 0,
      // Skeleton attack
      attackTimer: 0,
      // Death
      dead: false,
      deathTimer: 0,
      // Animation
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
    };
  }

  update(keys, justPressed) {
    if (this.gameOver || this.levelComplete) return;

    this.updatePlayer(keys, justPressed);
    this.updateEnemies();
    this.updateProjectiles();
    this.updateParticles();
    this.updateCamera();
    this.checkCollisions();
  }

  updatePlayer(keys, justPressed) {
    const p = this.player;

    // Horizontal movement
    p.vx = 0;
    if (keys[KEYS.LEFT]) {
      p.vx = -PLAYER.speed;
      p.facing = -1;
    }
    if (keys[KEYS.RIGHT]) {
      p.vx = PLAYER.speed;
      p.facing = 1;
    }

    // Crouch — keep feet on ground when toggling height
    const wasCrouching = p.crouching;
    const wantCrouch = keys[KEYS.CROUCH] && p.onGround && !p.whipping;
    const heightDiff = PLAYER.height - PLAYER.crouchHeight;

    if (wantCrouch && !wasCrouching) {
      // Just started crouching — shift down so feet stay on ground
      p.y += heightDiff;
      p.height = PLAYER.crouchHeight;
    } else if (!wantCrouch && wasCrouching && p.height === PLAYER.crouchHeight) {
      // Released crouch — stand up if there's headroom
      const headTileY = Math.floor(p.y / TILE);
      if (headTileY >= 0 && headTileY < this.height) {
        const tileAbove = this.tiles[headTileY][Math.floor((p.x + p.width / 2) / TILE)];
        if (tileAbove !== TILES.SOLID) {
          p.y -= heightDiff;
          p.height = PLAYER.height;
        }
      }
      // else: ceiling blocks standing — stay crouched until player moves
    }
    p.crouching = p.height === PLAYER.crouchHeight;

    // Jump — jumpRequested is set on keydown, consumed when jump fires, cleared on keyup
    // This means if you tap W while mid-air, the request persists until you land and jump
    if (p.jumpRequested) {
      if (p.onGround) {
        p.vy = PLAYER.jumpForce;
        p.onGround = false;
        p.doubleJump = false;
        p.jumpRequested = false; // consumed
      } else if (p.hasDoubleJump && !p.doubleJump) {
        p.vy = PLAYER.jumpForce * 0.8;
        p.doubleJump = true;
        p.jumpRequested = false; // consumed
      }
      // If we can't jump right now (mid-air without double jump), leave request active
      // so it fires as soon as we land
    }

    // Primary attack — use justPressed so every tap registers
    if (justPressed && justPressed[KEYS.PRIMARY_ATTACK] && !p.whipping) {
      p.whipping = true;
      p.whipTimer = PLAYER.whipDuration;
      p.whipHit = new Set();
    }

    // Secondary attack — use justPressed
    if (justPressed && justPressed[KEYS.SECONDARY_ATTACK] && p.secondaryCooldown <= 0 && p.secondaryWeapon) {
      this.fireSecondaryWeapon(p);
      // Per-weapon cooldown (frames at 60fps)
      p.secondaryCooldown = p.secondaryWeapon === 'crossbow' ? 300 : p.secondaryWeapon === 'daggers' ? 180 : 60;
    }

    // Switch secondary weapon — cycle through owned
    if (justPressed && justPressed[KEYS.SWITCH_WEAPON] && p.ownedWeapons.length > 1) {
      const currentIdx = p.ownedWeapons.indexOf(p.secondaryWeapon);
      const nextIdx = (currentIdx + 1) % p.ownedWeapons.length;
      p.secondaryWeapon = p.ownedWeapons[nextIdx];
      p.powerUpTimer = 60;
      const label = p.secondaryWeapon === 'daggers' ? 'Throwing Daggers' : p.secondaryWeapon === 'axes' ? 'Throwing Axes' : 'Crossbow';
      p.currentPowerUp = label;
    }

    // Interact — open chests
    if (justPressed && justPressed[KEYS.INTERACT]) {
      this.tryInteractChest(p);
    }

    // Physics
    if (!p.onGround) {
      p.vy += GRAVITY;
      if (p.vy > TERMINAL_VELOCITY) p.vy = TERMINAL_VELOCITY;
    }

    // Move and collide
    this.moveEntity(p, this.tiles);

    // Timers
    if (p.whipping) {
      p.whipTimer--;
      if (p.whipTimer <= 0) {
        p.whipping = false;
      }
    }
    if (p.secondaryCooldown > 0) p.secondaryCooldown--;
    if (p.invincible > 0) p.invincible--;
    if (p.powerUpTimer > 0) p.powerUpTimer--;

    // Animation
    p.animTimer++;
    if (p.animTimer > 24) {
      p.animTimer = 0;
      p.animFrame = (p.animFrame + 1) % 4;
    }

    // State tracking
    if (!p.onGround) {
      p.state = p.vy < 0 ? 'jump' : 'fall';
    } else if (Math.abs(p.vx) > 0) {
      p.state = p.crouching ? 'crouch' : 'run';
    } else {
      p.state = p.crouching ? 'crouch' : 'idle';
    }
    if (p.whipping) p.state = 'whip';

    // Fall death
    if (p.y > this.height * TILE + 200) {
      p.health = 0;
    }

    if (p.health <= 0) {
      this.gameOver = true;
    }

    // Check exit
    const exit = this.entities.exit;
    if (exit) {
      const px = Math.floor((p.x + p.width / 2) / TILE);
      const py = Math.floor((p.y + p.height / 2) / TILE);
      if (px === exit.x && Math.abs(py - exit.y) <= 1) {
        this.levelComplete = true;
      }
    }
  }

  fireSecondaryWeapon(player) {
    const weapon = this.getWeaponData(player.secondaryWeapon);
    const spread = weapon.count > 1 ? 0.15 : 0;

    for (let i = 0; i < weapon.count; i++) {
      const angle = (i - (weapon.count - 1) / 2) * spread;

      // Axes throw with an arc (projectile motion)
      const isAxe = player.secondaryWeapon === 'axes';

      this.projectiles.push({
        x: player.x + player.width / 2 + player.facing * TILE,
        y: player.y + player.height * 0.3 - i * 5,
        vx: isAxe ? 2.5 * player.facing : weapon.speed * Math.cos(angle) * player.facing,
        vy: isAxe ? -12 : weapon.speed * Math.sin(angle),
        width: 8,
        height: 8,
        damage: weapon.damage,
        pierce: weapon.pierce,
        type: 'player',
        weaponType: player.secondaryWeapon,
        life: isAxe ? 180 : 120,
        gravity: isAxe ? 0.6 : 0, // axes follow arc trajectory
        hit: new Set(),
      });
    }
  }

  getWeaponData(type) {
    const weapons = {
      daggers: { damage: 20, speed: 7, count: 3, pierce: false },
      axes: { damage: 35, speed: 5, count: 1, pierce: true },
      crossbow: { damage: 25, speed: 8, count: 1, pierce: false },
    };
    return weapons[type] || weapons.daggers;
  }

  updateEnemies() {
    for (const e of this.enemies) {
      if (e.dead) {
        e.deathTimer++;
        continue;
      }

      // Hit flash timer
      if (e.hitFlash > 0) e.hitFlash--;

      const distToPlayer = Math.abs(
        (e.x + e.width / 2) - (this.player.x + this.player.width / 2)
      );

      // Only update if near screen
      if (distToPlayer > this.width * TILE * 0.6) continue;

      e.animTimer++;
      if (e.animTimer > 10) {
        e.animTimer = 0;
        e.animFrame = (e.animFrame + 1) % 4;
      }

      switch (e.type) {
        case 'bat':
          this.updateBat(e);
          break;
        case 'zombie':
          this.updateZombie(e);
          break;
        case 'skeleton':
          this.updateSkeleton(e);
          break;
        case 'cultist':
          this.updateCultist(e);
          break;
        case 'vampire':
          this.updateVampire(e);
          break;
      }

      // Gravity for ground enemies
      if (e.type !== 'bat') {
        if (!e.onGround) {
          e.vy += GRAVITY;
          if (e.vy > TERMINAL_VELOCITY) e.vy = TERMINAL_VELOCITY;
        }
      }

      this.moveEntity(e, this.tiles);

      // Fall death
      if (e.y > this.height * TILE + 200) {
        e.dead = true;
      }
    }

    // Remove dead enemies
    this.enemies = this.enemies.filter(e => !(e.dead && e.deathTimer > 30));
  }

  updateBat(e) {
    e.timer++;
    // Erratic flying movement
    e.batAngle += (Math.random() - 0.5) * 0.5;
    e.vx = Math.sin(e.batAngle) * ENEMY_TYPES.bat.speed * 2;
    e.vy = Math.cos(e.batAngle * 0.7) * ENEMY_TYPES.bat.speed;

    // Face direction
    e.facing = e.vx > 0 ? 1 : -1;
  }

  updateZombie(e) {
    e.patrolTimer++;

    // Move toward player if close, otherwise patrol
    const px = this.player.x;
    if (Math.abs(px - e.x) < 6 * TILE) {
      e.facing = px > e.x ? 1 : -1;
      e.vx = e.facing * ENEMY_TYPES.zombie.speed;
    } else {
      // Patrol
      if (e.patrolTimer > 120) {
        e.patrolDir *= -1;
        e.patrolTimer = 0;
      }
      e.facing = e.patrolDir;
      e.vx = e.facing * ENEMY_TYPES.zombie.speed * 0.5;
    }
  }

  updateSkeleton(e) {
    const px = this.player.x;
    const dist = Math.abs(px - e.x);

    if (dist < 6 * TILE) {
      e.facing = px > e.x ? 1 : -1;

      if (dist > TILE * 2) {
        e.vx = e.facing * ENEMY_TYPES.skeleton.speed;
      } else {
        e.vx = 0;
        // Attack
        e.attackTimer++;
        if (e.attackTimer >= 40) {
          e.attackTimer = 0;
          this.damagePlayer(ENEMY_TYPES.skeleton.damage);
        }
      }
    } else {
      e.patrolTimer++;
      if (e.patrolTimer > 180) {
        e.patrolDir *= -1;
        e.patrolTimer = 0;
      }
      e.vx = e.patrolDir * ENEMY_TYPES.skeleton.speed * 0.3;
      e.facing = e.patrolDir;
    }
  }

  updateCultist(e) {
    e.fireballTimer--;
    if (e.fireballTimer <= 0) {
      e.fireballTimer = ENEMY_TYPES.cultist.fireballCooldown;
      // Fire fireball
      this.projectiles.push({
        x: e.x + e.width / 2 + e.facing * TILE,
        y: e.y + e.height * 0.3,
        vx: 4 * e.facing,
        vy: 0,
        width: 10,
        height: 10,
        damage: ENEMY_TYPES.cultist.fireballDamage,
        type: 'enemy',
        weaponType: 'fireball',
        life: 180,
      });
    }

    // Walk away from player or maintain distance
    const px = this.player.x;
    const dist = Math.abs(px - e.x);
    if (dist < 4 * TILE) {
      e.facing = px > e.x ? 1 : -1;
      e.vx = -e.facing * ENEMY_TYPES.cultist.speed;
    } else if (dist > 8 * TILE) {
      e.facing = px > e.x ? 1 : -1;
      e.vx = e.facing * ENEMY_TYPES.cultist.speed;
    } else {
      e.vx = 0;
    }
  }

  updateVampire(e) {
    e.teleportTimer--;
    if (e.teleportFlash > 0) e.teleportFlash--;

    if (e.teleportTimer <= 0) {
      e.teleportTimer = ENEMY_TYPES.vampire.teleportCooldown;
      // Teleport near player
      e.teleportFlash = 10;
      const offset = (Math.random() * 4 + 2) * TILE * (Math.random() > 0.5 ? 1 : -1);
      const newX = this.player.x + offset;
      const clampedX = Math.max(0, Math.min(newX, (this.width - 1) * TILE));
      // Find ground below
      const tileX = Math.floor(clampedX / TILE);
      const tileY = Math.floor(e.y / TILE);
      // Move up to find a valid spot
      let safeY = e.y;
      for (let y = tileY; y >= 0; y--) {
        if (this.tiles[y] && this.tiles[y][tileX] !== TILES.SOLID &&
            this.tiles[y + 1] && this.tiles[y + 1][tileX] !== TILES.EMPTY) {
          safeY = y * TILE;
          break;
        }
      }
      e.x = clampedX;
      e.y = safeY;

      // Teleport particles
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: e.x + e.width / 2,
          y: e.y + e.height / 2,
          vx: (Math.random() - 0.5) * 4,
          vy: (Math.random() - 0.5) * 4,
          life: 20,
          maxLife: 20,
          color: `hsl(${330 + Math.random() * 30}, 70%, 50%)`,
          size: 3 + Math.random() * 4,
        });
      }
    }

    // Chase player
    const px = this.player.x;
    if (Math.abs(px - e.x) > TILE) {
      e.facing = px > e.x ? 1 : -1;
      e.vx = e.facing * ENEMY_TYPES.vampire.speed;
    } else {
      e.vx = 0;
    }
  }

  updateProjectiles() {
    for (const proj of this.projectiles) {
      // Apply gravity to arcing projectiles (axes)
      if (proj.gravity) proj.vy += proj.gravity;

      proj.x += proj.vx;
      proj.y += proj.vy;
      proj.life--;

      // Tile collision
      const tileX = Math.floor(proj.x / TILE);
      const tileY = Math.floor(proj.y / TILE);
      if (this.isSolid(tileX, tileY)) {
        proj.life = 0;
      }

      // Hit detection
      if (proj.type === 'player') {
        for (const e of this.enemies) {
          if (e.dead || proj.hit.has(e)) continue;
          if (this.rectsOverlap(proj, e)) {
            e.health -= proj.damage;
            e.hitFlash = 6;
            // Hit particles
            this.spawnHitParticles(e.x + e.width / 2, e.y + e.height / 2, '#FF4444');
            if (!proj.pierce) proj.life = 0;
            proj.hit.add(e);
            if (e.health <= 0) {
              e.dead = true;
              this.spawnDeathParticles(e);
            }
          }
        }
      } else if (proj.type === 'enemy') {
        const p = this.player;
        if (p.invincible <= 0 && this.rectsOverlap(proj, p)) {
          this.damagePlayer(proj.damage);
          proj.life = 0;
        }
      }
    }

    this.projectiles = this.projectiles.filter(p => p.life > 0);
  }

  updateParticles() {
    for (const p of this.particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life--;
    }
    this.particles = this.particles.filter(p => p.life > 0);
  }

  tryInteractChest(p) {
    const chestRange = TILE * 2;
    for (const chest of this.chests) {
      if (chest.opened) continue;
      const chestX = chest.x * TILE;
      const chestY = chest.y * TILE;
      const dist = Math.abs((p.x + p.width / 2) - (chestX + TILE / 2));
      const distY = Math.abs((p.y + p.height / 2) - (chestY + TILE / 2));
      if (dist < chestRange && distY < chestRange) {
        chest.opened = true;
        this.tiles[chest.y][chest.x] = TILES.OPENED_CHEST;

        // Determine loot
        if (!p.hasDoubleJump) {
          p.hasDoubleJump = true;
          p.powerUpTimer = 180;
          p.currentPowerUp = 'Double Jump!';
        } else {
          const allWeapons = ['daggers', 'axes', 'crossbow'];
          const available = allWeapons.filter(w => !p.ownedWeapons.includes(w));
          if (available.length > 0) {
            const weapon = available[Math.floor(Math.random() * available.length)];
            p.ownedWeapons.push(weapon);
            if (!p.secondaryWeapon) {
              p.secondaryWeapon = weapon;
            }
            const label = weapon === 'daggers' ? 'Throwing Daggers' : weapon === 'axes' ? 'Throwing Axes' : 'Crossbow';
            p.powerUpTimer = 180;
            p.currentPowerUp = label;
          } else {
            const heal = Math.min(30, p.maxHealth - p.health);
            p.health += heal;
            p.powerUpTimer = 180;
            p.currentPowerUp = `+${heal} HP`;
          }
        }

        for (let i = 0; i < 12; i++) {
          this.particles.push({
            x: chestX + TILE / 2,
            y: chestY + TILE / 2,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 30,
            maxLife: 30,
            color: '#FFD700',
            size: 2 + Math.random() * 3,
          });
        }
        return;
      }
    }
  }

  damagePlayer(amount) {
    if (this.player.invincible > 0) return;
    this.player.health -= amount;
    this.player.invincible = PLAYER.invincibleFrames;
    this.spawnHitParticles(
      this.player.x + this.player.width / 2,
      this.player.y + this.player.height / 2,
      '#FF0000'
    );
  }

  moveEntity(entity, tiles) {
    const TILE = 32;

    // ── X movement ──────────────────────────────────────────────────────────
    const prevX = entity.x;
    entity.x += entity.vx;

    // Only check X collision if moving
    if (entity.vx !== 0) {
      // Check leading-edge tile column from the NEW position
      const checkLeft = entity.vx < 0;
      const checkRight = entity.vx > 0;
      let hitX = false;

      if (checkLeft) {
        const xEdge = Math.floor(entity.x / TILE);
        const yTop = Math.floor(entity.y / TILE);
        const yBottom = Math.floor((entity.y + entity.height - 1) / TILE);
        for (let ty = yTop; ty <= yBottom; ty++) {
          const tile = tiles[ty]?.[xEdge];
          if (tile === TILES.SOLID || tile === TILES.GROUND || tile === TILES.PLATFORM) {
            hitX = true;
            break;
          }
        }
      }
      if (!hitX && checkRight) {
        const xEdge = Math.floor((entity.x + entity.width - 1) / TILE);
        const yTop = Math.floor(entity.y / TILE);
        const yBottom = Math.floor((entity.y + entity.height - 1) / TILE);
        for (let ty = yTop; ty <= yBottom; ty++) {
          const tile = tiles[ty]?.[xEdge];
          if (tile === TILES.SOLID || tile === TILES.GROUND || tile === TILES.PLATFORM) {
            hitX = true;
            break;
          }
        }
      }

      if (hitX) {
        entity.x = prevX;
        entity.vx = 0;
      }
    }

    // ── Y movement ──────────────────────────────────────────────────────────
    const prevY = entity.y;
    entity.y += entity.vy;
    entity.onGround = false;

    // Only check Y collision if moving vertically
    if (entity.vy !== 0) {
      const xLeft = Math.floor(entity.x / TILE);
      const xRight = Math.floor((entity.x + entity.width - 1) / TILE);

      if (entity.vy > 0) {
        // Falling — check tiles directly below the entity (after movement)
        const footY = Math.floor((entity.y + entity.height) / TILE);
        for (let tx = xLeft; tx <= xRight; tx++) {
          const tile = tiles[footY]?.[tx];
          if (tile === TILES.SOLID || tile === TILES.GROUND || tile === TILES.PLATFORM) {
            entity.y = footY * TILE - entity.height;
            entity.vy = 0;
            entity.onGround = true;
            return;
          }
        }
      } else {
        // Jumping up — check tiles directly above the entity (after movement)
        const headY = Math.floor(entity.y / TILE);
        for (let tx = xLeft; tx <= xRight; tx++) {
          const tile = tiles[headY]?.[tx];
          if (tile === TILES.SOLID || tile === TILES.GROUND || tile === TILES.PLATFORM) {
            entity.y = (headY + 1) * TILE;
            entity.vy = 0;
            break;
          }
        }
      }
    } else {
      // Not moving vertically — check if standing on ground
      const footY = Math.floor((entity.y + entity.height) / TILE);
      const xLeft = Math.floor(entity.x / TILE);
      const xRight = Math.floor((entity.x + entity.width - 1) / TILE);
      for (let tx = xLeft; tx <= xRight; tx++) {
        const tile = tiles[footY]?.[tx];
        if (tile === TILES.SOLID || tile === TILES.GROUND || tile === TILES.PLATFORM) {
          entity.onGround = true;
          break;
        }
      }
    }

    // Check spikes
    const footTileY = Math.floor((entity.y + entity.height) / TILE);
    const bodyTileX1 = Math.floor(entity.x / TILE);
    const bodyTileX2 = Math.floor((entity.x + entity.width - 1) / TILE);
    for (let ty = Math.floor(entity.y / TILE); ty <= footTileY; ty++) {
      for (let tx = bodyTileX1; tx <= bodyTileX2; tx++) {
        if (tiles[ty]?.[tx] === TILES.SPIKE && entity === this.player) {
          this.damagePlayer(20);
        }
      }
    }
  }

  isSolid(tx, ty) {
    if (ty < 0 || ty >= this.tiles.length || tx < 0 || tx >= this.tiles[0].length) return true;
    return this.tiles[ty][tx] === TILES.SOLID || this.tiles[ty][tx] === TILES.GROUND || this.tiles[ty][tx] === TILES.PLATFORM;
  }

  rectsOverlap(a, b) {
    return a.x < b.x + b.width &&
           a.x + a.width > b.x &&
           a.y < b.y + b.height &&
           a.y + a.height > b.y;
  }

  checkCollisions() {
    const p = this.player;

    // Whip collision
    if (p.whipping) {
      const whipRect = {
        x: p.facing > 0 ? p.x + p.width : p.x - PLAYER.whipLength,
        y: p.y + TILE * 0.3,
        width: PLAYER.whipLength,
        height: PLAYER.whipWidth,
      };

      for (const e of this.enemies) {
        if (e.dead || p.whipHit.has(e)) continue;
        if (this.rectsOverlap(whipRect, e)) {
          e.health -= PLAYER.whipDamage;
          e.hitFlash = 6;
          // Knockback
          e.vx = p.facing * 3;
          e.vy = -2;
          p.whipHit.add(e);
          this.spawnHitParticles(e.x + e.width / 2, e.y + e.height / 2, '#FFAA44');
          if (e.health <= 0) {
            e.dead = true;
            this.spawnDeathParticles(e);
          }
        }
      }
    }

    // Enemy contact damage
    if (p.invincible <= 0) {
      for (const e of this.enemies) {
        if (e.dead) continue;
        if (this.rectsOverlap(p, e)) {
          const type = ENEMY_TYPES[e.type];
          this.damagePlayer(type.damage);

          // Knockback
          const knockDir = p.x < e.x ? -1 : 1;
          p.vx = knockDir * 4;
          p.vy = -3;
        }
      }
    }
  }

  spawnHitParticles(x, y, color) {
    for (let i = 0; i < 6; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        life: 15,
        maxLife: 15,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  spawnDeathParticles(enemy) {
    for (let i = 0; i < 15; i++) {
      this.particles.push({
        x: enemy.x + enemy.width / 2,
        y: enemy.y + enemy.height / 2,
        vx: (Math.random() - 0.5) * 8,
        vy: (Math.random() - 0.5) * 8,
        life: 30,
        maxLife: 30,
        color: ENEMY_TYPES[enemy.type].color,
        size: 3 + Math.random() * 5,
      });
    }
  }

  updateCamera() {
    const p = this.player;
    const screenW = 1024;
    const screenH = 768;
    const halfW = screenW / 2;
    const halfH = screenH / 2;
    const mapBottom = this.height * TILE;

    // Horizontal: center on player
    this.camera.x = p.x + p.width / 2 - halfW;

    // Vertical: keep bottom of map at bottom of screen, follow player up
    const targetY = mapBottom - screenH;
    this.camera.y = targetY;

    // Clamp to map bounds
    this.camera.x = Math.max(0, Math.min(this.camera.x, this.width * TILE - screenW));
    this.camera.y = Math.min(this.camera.y, mapBottom - screenH);
  }
}
