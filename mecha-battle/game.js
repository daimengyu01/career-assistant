(() => {
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const GAME_WIDTH = 800;
  const GAME_HEIGHT = 450;
  const GROUND_Y = 380;
  const GRAVITY = 0.6;
  const GAME_TIME = 99;

  const GameState = {
    MENU: 'menu',
    PLAYING: 'playing',
    ENDED: 'ended'
  };

  let gameState = GameState.MENU;
  let gameTime = GAME_TIME;
  let lastTime = 0;
  let timeAccumulator = 0;
  let particles = [];
  let hitEffects = [];

  const keys = {};

  class Mecha {
    constructor(x, y, colorScheme, facingRight = true) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.width = 48;
      this.height = 64;
      this.hp = 100;
      this.maxHp = 100;
      this.energy = 100;
      this.maxEnergy = 100;
      this.energyRegen = 0.3;
      this.speed = 3.5;
      this.jumpPower = -12;
      this.facingRight = facingRight;
      this.onGround = false;
      this.colorScheme = colorScheme;
      this.animFrame = 0;
      this.animTimer = 0;
      this.animSpeed = 120;

      this.state = 'idle';
      this.attackCooldown = 0;
      this.attackDuration = 0;
      this.hitStun = 0;
      this.isDefending = false;
      this.attackDamage = 15;
      this.attackEnergyCost = 20;
      this.defenseEnergyCost = 0.15;
      this.defenseDamageReduction = 0.7;
      this.attackRange = 55;
      this.knockbackForce = 4;
      this.invincibleTime = 0;
    }

    update(dt, opponent) {
      this.animTimer += dt;
      if (this.animTimer >= this.animSpeed) {
        this.animTimer = 0;
        this.animFrame = (this.animFrame + 1) % 4;
      }

      if (this.attackCooldown > 0) this.attackCooldown -= dt;
      if (this.attackDuration > 0) this.attackDuration -= dt;
      if (this.hitStun > 0) {
        this.hitStun -= dt;
      }
      if (this.invincibleTime > 0) this.invincibleTime -= dt;

      if (this.energy < this.maxEnergy) {
        this.energy = Math.min(this.maxEnergy, this.energy + this.energyRegen * (dt / 16));
      }

      if (this.hitStun <= 0 && this.attackDuration <= 0) {
        this.vx = 0;

        if (this.isDefending) {
          this.energy -= this.defenseEnergyCost * (dt / 16);
          if (this.energy <= 0) {
            this.energy = 0;
            this.isDefending = false;
          }
        }
      }

      this.vy += GRAVITY;
      this.x += this.vx;
      this.y += this.vy;

      if (this.y + this.height >= GROUND_Y) {
        this.y = GROUND_Y - this.height;
        this.vy = 0;
        this.onGround = true;
      } else {
        this.onGround = false;
      }

      this.x = Math.max(20, Math.min(GAME_WIDTH - 20 - this.width, this.x));

      if (opponent) {
        this.facingRight = this.x < opponent.x;
      }

      if (this.attackDuration > 0) {
        this.state = 'attack';
      } else if (!this.onGround) {
        this.state = 'jump';
      } else if (this.isDefending) {
        this.state = 'defend';
      } else if (Math.abs(this.vx) > 0.1) {
        this.state = 'walk';
      } else {
        this.state = 'idle';
      }

      if (this.hitStun > 0) {
        this.state = 'hurt';
      }
    }

    moveLeft() {
      if (this.hitStun > 0 || this.attackDuration > 0) return;
      this.vx = -this.speed;
    }

    moveRight() {
      if (this.hitStun > 0 || this.attackDuration > 0) return;
      this.vx = this.speed;
    }

    jump() {
      if (this.hitStun > 0 || this.attackDuration > 0) return;
      if (this.onGround) {
        this.vy = this.jumpPower;
        this.onGround = false;
        this._spawnDustParticles();
      }
    }

    attack() {
      if (this.hitStun > 0 || this.attackCooldown > 0 || this.attackDuration > 0) return;
      if (this.energy < this.attackEnergyCost) return;

      this.energy -= this.attackEnergyCost;
      this.attackCooldown = 400;
      this.attackDuration = 200;
      this._spawnAttackParticles();
    }

    defend(active) {
      if (this.hitStun > 0 || this.attackDuration > 0) {
        this.isDefending = false;
        return;
      }
      if (active && this.energy > 0) {
        this.isDefending = true;
      } else {
        this.isDefending = false;
      }
    }

    getAttackHitbox() {
      if (this.attackDuration <= 100 || this.attackDuration >= 180) return null;

      const hitboxWidth = this.attackRange;
      const hitboxHeight = 40;
      const y = this.y + 20;

      if (this.facingRight) {
        return {
          x: this.x + this.width - 5,
          y: y,
          width: hitboxWidth,
          height: hitboxHeight
        };
      } else {
        return {
          x: this.x - hitboxWidth + 5,
          y: y,
          width: hitboxWidth,
          height: hitboxHeight
        };
      }
    }

    getBodyHitbox() {
      return {
        x: this.x + 8,
        y: this.y + 5,
        width: this.width - 16,
        height: this.height - 8
      };
    }

    takeDamage(damage, attackerX) {
      if (this.invincibleTime > 0) return;

      let actualDamage = damage;
      if (this.isDefending) {
        actualDamage = damage * (1 - this.defenseDamageReduction);
      }

      this.hp = Math.max(0, this.hp - actualDamage);
      this.hitStun = 250;
      this.invincibleTime = 300;

      const direction = this.x > attackerX ? 1 : -1;
      this.vx = direction * this.knockbackForce;
      this.vy = -3;

      this._spawnHitParticles();
    }

    _spawnDustParticles() {
      for (let i = 0; i < 5; i++) {
        particles.push({
          x: this.x + this.width / 2 + (Math.random() - 0.5) * 20,
          y: this.y + this.height,
          vx: (Math.random() - 0.5) * 2,
          vy: -Math.random() * 2,
          size: 2 + Math.random() * 3,
          life: 400,
          maxLife: 400,
          color: '#8b7355'
        });
      }
    }

    _spawnAttackParticles() {
      const baseX = this.facingRight ? this.x + this.width + 10 : this.x - 10;
      for (let i = 0; i < 4; i++) {
        particles.push({
          x: baseX,
          y: this.y + 30 + (Math.random() - 0.5) * 20,
          vx: (this.facingRight ? 1 : -1) * (3 + Math.random() * 3),
          vy: (Math.random() - 0.5) * 2,
          size: 3 + Math.random() * 3,
          life: 200,
          maxLife: 200,
          color: this.colorScheme.accent
        });
      }
    }

    _spawnHitParticles() {
      for (let i = 0; i < 10; i++) {
        particles.push({
          x: this.x + this.width / 2,
          y: this.y + this.height / 2,
          vx: (Math.random() - 0.5) * 6,
          vy: (Math.random() - 0.5) * 6,
          size: 2 + Math.random() * 4,
          life: 500,
          maxLife: 500,
          color: '#ffcc00'
        });
      }
      hitEffects.push({
        x: this.x + this.width / 2,
        y: this.y + this.height / 2,
        life: 300,
        maxLife: 300,
        size: 30
      });
    }

    draw(ctx) {
      ctx.save();

      if (this.invincibleTime > 0 && Math.floor(this.invincibleTime / 50) % 2 === 0) {
        ctx.globalAlpha = 0.5;
      }

      const px = Math.round(this.x);
      const py = Math.round(this.y);

      if (!this.facingRight) {
        ctx.translate(px + this.width / 2, 0);
        ctx.scale(-1, 1);
        ctx.translate(-(px + this.width / 2), 0);
      }

      this._drawPixelMecha(ctx, px, py);

      ctx.restore();

      if (this.isDefending) {
        this._drawShield(ctx);
      }
    }

    _drawPixelMecha(ctx, x, y) {
      const c = this.colorScheme;
      const bobY = this.state === 'walk' ? Math.sin(this.animFrame * Math.PI / 2) * 2 : 0;
      const armOffset = this.state === 'attack' ? 12 : 0;
      const bodyY = y + bobY;

      ctx.fillStyle = c.primary;
      ctx.fillRect(x + 12, bodyY + 24, 24, 26);

      ctx.fillStyle = c.primaryLight;
      ctx.fillRect(x + 12, bodyY + 24, 6, 26);
      ctx.fillStyle = c.primaryDark;
      ctx.fillRect(x + 30, bodyY + 24, 6, 26);

      ctx.fillStyle = c.secondary;
      ctx.fillRect(x + 16, bodyY + 30, 16, 4);
      ctx.fillStyle = c.accent;
      ctx.fillRect(x + 20, bodyY + 34, 8, 2);

      ctx.fillStyle = c.primary;
      ctx.fillRect(x + 14, bodyY + 8, 20, 18);
      ctx.fillStyle = c.primaryLight;
      ctx.fillRect(x + 14, bodyY + 8, 5, 18);

      ctx.fillStyle = c.visor;
      ctx.fillRect(x + 18, bodyY + 13, 12, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 20, bodyY + 14, 3, 2);

      ctx.fillStyle = c.primaryDark;
      ctx.fillRect(x + 22, bodyY + 4, 4, 6);
      ctx.fillStyle = c.accent;
      ctx.fillRect(x + 23, bodyY + 2, 2, 3);

      ctx.fillStyle = c.primary;
      ctx.fillRect(x + 2, bodyY + 26, 10, 8);
      ctx.fillRect(x + 36, bodyY + 26 + armOffset, 10, 8);

      ctx.fillStyle = c.primaryDark;
      ctx.fillRect(x + 4, bodyY + 34, 6, 6);
      ctx.fillRect(x + 38, bodyY + 34 + armOffset, 6, 6);

      if (this.state === 'attack') {
        ctx.fillStyle = c.accent;
        ctx.fillRect(x + 42, bodyY + 28 + armOffset, 20, 4);
        ctx.fillStyle = c.primaryLight;
        ctx.fillRect(x + 58, bodyY + 26 + armOffset, 6, 8);
      }

      const legOffset = this.state === 'walk' ? [
        Math.sin(this.animFrame * Math.PI / 2) * 3,
        -Math.sin(this.animFrame * Math.PI / 2) * 3
      ] : [0, 0];

      ctx.fillStyle = c.primaryDark;
      ctx.fillRect(x + 14, bodyY + 50 + legOffset[0], 8, 14);
      ctx.fillRect(x + 26, bodyY + 50 + legOffset[1], 8, 14);

      ctx.fillStyle = c.secondary;
      ctx.fillRect(x + 12, bodyY + 60 + legOffset[0], 12, 4);
      ctx.fillRect(x + 24, bodyY + 60 + legOffset[1], 12, 4);

      ctx.fillStyle = c.accent;
      ctx.fillRect(x + 22, bodyY + 26, 4, 2);
    }

    _drawShield(ctx) {
      const cx = this.x + this.width / 2;
      const cy = this.y + this.height / 2;

      ctx.save();
      ctx.globalAlpha = 0.3 + Math.sin(Date.now() / 100) * 0.1;
      ctx.strokeStyle = this.colorScheme.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 0.1;
      ctx.fillStyle = this.colorScheme.accent;
      ctx.fill();
      ctx.restore();
    }
  }

  const blueScheme = {
    primary: '#3366cc',
    primaryLight: '#6699ff',
    primaryDark: '#1a3399',
    secondary: '#99ccff',
    accent: '#00ffff',
    visor: '#ff6600'
  };

  const redScheme = {
    primary: '#cc3333',
    primaryLight: '#ff6666',
    primaryDark: '#990000',
    secondary: '#ffcccc',
    accent: '#ffcc00',
    visor: '#00ff66'
  };

  let player1, player2;

  function initGame() {
    player1 = new Mecha(150, GROUND_Y - 64, blueScheme, true);
    player2 = new Mecha(600, GROUND_Y - 64, redScheme, false);
    gameTime = GAME_TIME;
    particles = [];
    hitEffects = [];
    timeAccumulator = 0;
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
    gradient.addColorStop(0, '#0a0a2e');
    gradient.addColorStop(0.5, '#1a1a4e');
    gradient.addColorStop(1, '#2a1a3e');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 50; i++) {
      const sx = (i * 137 + 50) % GAME_WIDTH;
      const sy = (i * 89 + 20) % (GROUND_Y - 80);
      const size = (i % 3) + 1;
      const twinkle = Math.sin(Date.now() / 500 + i) * 0.5 + 0.5;
      ctx.globalAlpha = 0.3 + twinkle * 0.7;
      ctx.fillRect(sx, sy, size, size);
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#1a1a3e';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y - 40);
    ctx.lineTo(80, GROUND_Y - 100);
    ctx.lineTo(160, GROUND_Y - 60);
    ctx.lineTo(250, GROUND_Y - 120);
    ctx.lineTo(340, GROUND_Y - 80);
    ctx.lineTo(420, GROUND_Y - 140);
    ctx.lineTo(520, GROUND_Y - 90);
    ctx.lineTo(620, GROUND_Y - 130);
    ctx.lineTo(720, GROUND_Y - 70);
    ctx.lineTo(800, GROUND_Y - 110);
    ctx.lineTo(800, GROUND_Y);
    ctx.lineTo(0, GROUND_Y);
    ctx.fill();

    ctx.fillStyle = '#0d0d26';
    const buildings = [
      { x: 50, w: 40, h: 80 },
      { x: 110, w: 30, h: 60 },
      { x: 160, w: 50, h: 100 },
      { x: 280, w: 35, h: 70 },
      { x: 340, w: 45, h: 90 },
      { x: 450, w: 40, h: 110 },
      { x: 530, w: 30, h: 65 },
      { x: 600, w: 55, h: 95 },
      { x: 700, w: 40, h: 75 },
      { x: 760, w: 30, h: 85 }
    ];
    buildings.forEach(b => {
      ctx.fillRect(b.x, GROUND_Y - b.h, b.w, b.h);
      ctx.fillStyle = '#ffcc66';
      for (let wy = GROUND_Y - b.h + 10; wy < GROUND_Y - 10; wy += 15) {
        for (let wx = b.x + 5; wx < b.x + b.w - 5; wx += 10) {
          if ((wx + wy) % 20 < 15) {
            ctx.globalAlpha = 0.4 + Math.sin(Date.now() / 1000 + wx + wy) * 0.2;
            ctx.fillRect(wx, wy, 3, 4);
          }
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0d0d26';
    });

    ctx.fillStyle = '#2a2a4a';
    ctx.fillRect(0, GROUND_Y, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);

    ctx.fillStyle = '#3a3a5a';
    for (let i = 0; i < GAME_WIDTH; i += 20) {
      ctx.fillRect(i, GROUND_Y, 2, 4);
    }

    ctx.fillStyle = '#1a1a3a';
    ctx.fillRect(0, GROUND_Y + 20, GAME_WIDTH, 2);
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }

    for (let i = hitEffects.length - 1; i >= 0; i--) {
      const h = hitEffects[i];
      h.life -= dt;
      h.size += dt * 0.1;
      if (h.life <= 0) {
        hitEffects.splice(i, 1);
      }
    }
  }

  function drawParticles() {
    particles.forEach(p => {
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      const size = Math.round(p.size);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), size, size);
    });
    ctx.globalAlpha = 1;

    hitEffects.forEach(h => {
      const alpha = h.life / h.maxLife;
      ctx.strokeStyle = `rgba(255, 255, 200, ${alpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.size, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  function checkCollision(box1, box2) {
    return box1.x < box2.x + box2.width &&
           box1.x + box1.width > box2.x &&
           box1.y < box2.y + box2.height &&
           box1.y + box1.height > box2.y;
  }

  function handleCombat() {
    const hitbox1 = player1.getAttackHitbox();
    const hitbox2 = player2.getAttackHitbox();
    const body1 = player1.getBodyHitbox();
    const body2 = player2.getBodyHitbox();

    if (hitbox1 && checkCollision(hitbox1, body2)) {
      player2.takeDamage(player1.attackDamage, player1.x);
    }
    if (hitbox2 && checkCollision(hitbox2, body1)) {
      player1.takeDamage(player2.attackDamage, player2.x);
    }
  }

  function updateHUD() {
    document.getElementById('hpBar1').style.width = (player1.hp / player1.maxHp * 100) + '%';
    document.getElementById('hpText1').textContent = Math.ceil(player1.hp);
    document.getElementById('hpBar2').style.width = (player2.hp / player2.maxHp * 100) + '%';
    document.getElementById('hpText2').textContent = Math.ceil(player2.hp);

    document.getElementById('energyBar1').style.width = (player1.energy / player1.maxEnergy * 100) + '%';
    document.getElementById('energyBar2').style.width = (player2.energy / player2.maxEnergy * 100) + '%';

    document.getElementById('defenseIcon1').parentElement.classList.toggle('active', player1.isDefending);
    document.getElementById('defenseIcon2').parentElement.classList.toggle('active', player2.isDefending);

    document.getElementById('timerText').textContent = Math.ceil(gameTime);
  }

  function handleInput() {
    if (keys['a'] || keys['A']) player1.moveLeft();
    if (keys['d'] || keys['D']) player1.moveRight();
    if (keys['w'] || keys['W']) player1.jump();
    if (keys['f'] || keys['F']) player1.attack();
    player1.defend(keys['g'] || keys['G']);

    if (keys['ArrowLeft']) player2.moveLeft();
    if (keys['ArrowRight']) player2.moveRight();
    if (keys['ArrowUp']) player2.jump();
    if (keys['/']) player2.attack();
    player2.defend(keys['.']);
  }

  function checkGameEnd() {
    if (player1.hp <= 0 || player2.hp <= 0 || gameTime <= 0) {
      gameState = GameState.ENDED;
      let winnerText, subText;

      if (player1.hp <= 0 && player2.hp <= 0) {
        winnerText = '⚡ 平局！ ⚡';
        subText = '两败俱伤';
      } else if (player1.hp <= 0) {
        winnerText = '🏆 红虎获胜！ 🏆';
        subText = '玩家 2 胜利';
      } else if (player2.hp <= 0) {
        winnerText = '🏆 蓝鹰获胜！ 🏆';
        subText = '玩家 1 胜利';
      } else {
        if (player1.hp > player2.hp) {
          winnerText = '🏆 蓝鹰获胜！ 🏆';
          subText = '时间结束 - 血量较高者胜';
        } else if (player2.hp > player1.hp) {
          winnerText = '🏆 红虎获胜！ 🏆';
          subText = '时间结束 - 血量较高者胜';
        } else {
          winnerText = '⚡ 平局！ ⚡';
          subText = '时间结束 - 血量相同';
        }
      }

      document.getElementById('winnerText').textContent = winnerText;
      document.getElementById('winSubText').textContent = subText;
      document.getElementById('endScreen').classList.remove('hidden');
    }
  }

  function gameLoop(currentTime) {
    const dt = Math.min(currentTime - lastTime, 50);
    lastTime = currentTime;

    drawBackground();

    if (gameState === GameState.PLAYING) {
      handleInput();

      player1.update(dt, player2);
      player2.update(dt, player1);

      handleCombat();

      updateParticles(dt);

      timeAccumulator += dt;
      if (timeAccumulator >= 1000) {
        gameTime -= 1;
        timeAccumulator -= 1000;
      }

      checkGameEnd();
      updateHUD();
    }

    if (player1 && player2) {
      player1.draw(ctx);
      player2.draw(ctx);
      drawParticles();
    }

    requestAnimationFrame(gameLoop);
  }

  document.addEventListener('keydown', (e) => {
    keys[e.key] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
  });

  document.addEventListener('keyup', (e) => {
    keys[e.key] = false;
  });

  document.getElementById('startBtn').addEventListener('click', () => {
    initGame();
    gameState = GameState.PLAYING;
    document.getElementById('startScreen').classList.add('hidden');
  });

  document.getElementById('restartBtn').addEventListener('click', () => {
    initGame();
    gameState = GameState.PLAYING;
    document.getElementById('endScreen').classList.add('hidden');
  });

  initGame();
  requestAnimationFrame(gameLoop);
})();
