/* Coin Quest - لعبة منصات ثنائية الأبعاد باستخدام Phaser 3 */
const W = 800, H = 450, WORLD_W = 2400;

// تشغيل الصوت بأسلوب Web Audio (بدون ملفات خارجية)
function beep(freq, dur = 0.1, type = 'square') {
  try {
    if (!beep.ctx) beep.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const o = beep.ctx.createOscillator(), g = beep.ctx.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = 0.05;
    o.connect(g); g.connect(beep.ctx.destination);
    o.start(); o.stop(beep.ctx.currentTime + dur);
  } catch (e) { /* الصوت اختياري */ }
}

/* ---------- Boot: إنشاء الأصول (Textures & Spritesheets) ---------- */
class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // بلاط الأرض
    g.fillStyle(0x6b4f3a).fillRect(0, 0, 32, 32).lineStyle(2, 0x4a3426).strokeRect(1, 1, 30, 30);
    g.generateTexture('ground', 32, 32); g.clear();

    // بلاط عشب للطبقة العلوية
    g.fillStyle(0x3fa34d).fillRect(0, 0, 32, 10).fillStyle(0x6b4f3a).fillRect(0, 10, 32, 22);
    g.generateTexture('grass', 32, 10); g.clear();

    // اللاعب
    g.fillStyle(0x3ea6ff).fillRect(0, 8, 24, 24).fillStyle(0xffe0bd).fillRect(4, 0, 16, 12);
    g.fillStyle(0x000000).fillRect(8, 4, 3, 3).fillRect(14, 4, 3, 3);
    g.generateTexture('player', 24, 32); g.clear();

    // علم النهاية
    g.fillStyle(0xdddddd).fillRect(0, 0, 3, 40);
    g.fillStyle(0xff4d6d).fillTriangle(3, 0, 22, 8, 3, 16);
    g.generateTexture('flag', 24, 40); g.clear();

    // خلفية متدرجة (تُستخدم كـ TileSprite)
    g.fillStyle(0x1b2a4a).fillRect(0, 0, 64, 64).fillStyle(0x24406e).fillRect(0, 32, 64, 32);
    g.generateTexture('sky', 64, 64); g.clear();

    // تلال بعيدة (طبقة ثانية للتمرير المتوازي)
    g.fillStyle(0x2a5a4a).fillCircle(32, 64, 32);
    g.generateTexture('hills', 64, 64); g.clear();

    // Spritesheet العملة: 4 إطارات (دوران)
    const coinCv = this.textures.createCanvas('coinSheet', 64, 16);
    const cctx = coinCv.getContext();
    [1, 0.7, 0.4, 0.7].forEach((sx, i) => {
      cctx.save(); cctx.translate(i * 16 + 8, 8); cctx.scale(sx, 1);
      cctx.beginPath(); cctx.arc(0, 0, 6, 0, Math.PI * 2);
      cctx.fillStyle = '#ffd23f'; cctx.fill();
      cctx.strokeStyle = '#b8860b'; cctx.lineWidth = 1.5; cctx.stroke();
      cctx.restore();
      coinCv.add(i, 0, i * 16, 0, 16, 16);
    });
    coinCv.refresh();

    // Spritesheet العدو (Slime): إطاران (منبسط / منتفخ)
    const slimeCv = this.textures.createCanvas('slimeSheet', 64, 16);
    const sctx = slimeCv.getContext();
    [[12, 6], [8, 12]].forEach(([h, _], i) => {
      sctx.fillStyle = '#e04f5f';
      sctx.beginPath();
      sctx.ellipse(i * 32 + 16, 16 - h / 2, 14, h / 2 + 2, 0, Math.PI, 0);
      sctx.fill();
      sctx.fillStyle = '#fff';
      sctx.fillRect(i * 32 + 10, 8, 3, 3); sctx.fillRect(i * 32 + 19, 8, 3, 3);
      slimeCv.add(i, 0, i * 32, 0, 32, 16);
    });
    slimeCv.refresh();

    this.anims.create({ key: 'spin', frames: this.anims.generateFrameNumbers('coinSheet', { start: 0, end: 3 }), frameRate: 8, repeat: -1 });
    this.anims.create({ key: 'bounce', frames: this.anims.generateFrameNumbers('slimeSheet', { start: 0, end: 1 }), frameRate: 4, repeat: -1 });

    this.scene.start('Menu');
  }
}

/* ---------- Menu ---------- */
class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }
  create() {
    this.add.tileSprite(0, 0, W, H, 'sky').setOrigin(0);
    this.add.text(W / 2, 130, 'Coin Quest', { fontFamily: 'monospace', fontSize: '52px', color: '#ffd23f' }).setOrigin(0.5);
    this.add.text(W / 2, 200, 'اجمع العملات، تجنب الأعداء، ووصل إلى العلم', { fontFamily: 'Tahoma, Arial', fontSize: '20px', color: '#ffffff' }).setOrigin(0.5);
    this.add.text(W / 2, 260, 'ابدأ بالضغط على SPACE أو النقر', { fontFamily: 'monospace', fontSize: '18px', color: '#9fb3c8' }).setOrigin(0.5);
    this.add.text(W / 2, 300, 'الحركة: ← → أو A D    القفز: ↑ أو W أو SPACE', { fontFamily: 'monospace', fontSize: '14px', color: '#9fb3c8' }).setOrigin(0.5);

    const start = () => this.scene.start('Game');
    this.input.keyboard.once('keydown-SPACE', start);
    this.input.once('pointerdown', start);
  }
}

/* ---------- Game ---------- */
class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init() { this.score = 0; this.lives = 3; this.invuln = false; this.won = false; }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, H);

    // خلفيات متوازية (TileSprite) تتحرك مع الكاميرا بسرعات مختلفة
    this.bgFar = this.add.tileSprite(0, 0, W, H, 'sky').setOrigin(0).setScrollFactor(0);
    this.bgHills = this.add.tileSprite(0, H - 120, W, 64, 'hills').setOrigin(0, 0).setScrollFactor(0).setAlpha(0.6);

    // المنصات (Static bodies)
    this.platforms = this.physics.add.staticGroup();
    const groundSegs = [[0, 416, 12], [480, 416, 10], [860, 416, 8], [1220, 416, 12], [1800, 416, 12], [2184, 416, 7]];
    const floatSegs = [[300, 320, 3], [650, 270, 3], [1000, 320, 4], [1350, 260, 3], [1650, 320, 3], [1950, 250, 3]];
    [...groundSegs, ...floatSegs].forEach(([x, y, n]) => {
      for (let i = 0; i < n; i++) {
        this.platforms.create(x + i * 32 + 16, y + 16, 'grass').setOrigin(0.5).refreshBody();
      }
    });

    // اللاعب (Dynamic body + Physics)
    this.player = this.physics.add.sprite(60, 300, 'player');
    this.player.setCollideWorldBounds(true).setBounce(0.05);
    this.physics.add.collider(this.player, this.platforms);

    // العملات (Object manipulation + Spritesheet animation)
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    const coinPos = [[330, 290], [380, 290], [700, 240], [1040, 290], [1080, 290], [1380, 230], [1700, 290], [1990, 220], [2060, 220]];
    coinPos.forEach(([x, y]) => this.coins.create(x, y, 'coinSheet').anims.play('spin'));

    // الأعداء (Slime) بحركة دورية
    this.enemies = this.physics.add.group();
    [[520, 384, -60], [900, 384, 70], [1400, 228, -50], [1900, 384, -70]].forEach(([x, y, vx]) => {
      const e = this.enemies.create(x, y, 'slimeSheet');
      e.setCollideWorldBounds(true).setVelocityX(vx).anims.play('bounce');
      e.body.setSize(26, 12).setOffset(3, 4);
    });
    this.physics.add.collider(this.enemies, this.platforms);

    // علم النهاية
    this.flag = this.physics.add.staticSprite(2330, 396, "flag");

    // التفاعلات (Overlap / Collision)
    this.physics.add.overlap(this.player, this.coins, (p, coin) => {
      coin.destroy(); this.score += 10; beep(880, 0.08); this.updateHud();
    });
    this.physics.add.overlap(this.player, this.enemies, (p, e) => this.onEnemyTouch(e));
    this.physics.add.overlap(this.player, this.flag, () => this.win());

    // الإدخال (Input)
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,D,SPACE');

    // الكاميرا
    this.cameras.main.setBounds(0, 0, WORLD_W, H);
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);

    // HUD
    const style = { fontFamily: 'monospace', fontSize: '18px', color: '#ffffff' };
    this.hud = this.add.text(12, 10, '', style).setScrollFactor(0).setDepth(10);
    this.msg = this.add.text(W / 2, H / 2, '', { fontFamily: 'Tahoma, Arial', fontSize: '28px', color: '#ffd23f' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(10);
    this.updateHud();
  }

  updateHud() { this.hud.setText(`Score: ${this.score}   Lives: ${this.lives}`); }

  onEnemyTouch(enemy) {
    if (!enemy.active || this.won) return;
    const stomp = this.player.body.velocity.y > 0 && this.player.body.bottom - enemy.body.top < 12;
    if (stomp) {
      enemy.disableBody(true, true);
      this.player.setVelocityY(-260);
      this.score += 50; beep(660, 0.1); this.updateHud();
    } else {
      this.hurt(enemy.x < this.player.x ? 1 : -1);
    }
  }

  hurt(dir) {
    if (this.invuln || this.won) return;
    this.lives--; this.updateHud(); beep(160, 0.25, 'sawtooth');
    if (this.lives <= 0) return this.gameOver();
    this.invuln = true;
    this.player.setTint(0xff6666).setVelocity(dir * 220, -250);
    this.time.delayedCall(1000, () => { this.invuln = false; this.player.clearTint(); });
  }

  gameOver() {
    this.won = true;
    this.player.setVelocity(0, 0).setTint(0x666666);
    this.msg.setText('انتهت اللعبة - اضغط SPACE للإعادة');
    this.input.keyboard.once('keydown-SPACE', () => this.scene.restart());
  }

  win() {
    if (this.won) return;
    this.won = true;
    this.player.setVelocity(0, 0);
    this.msg.setText(`أحسنت! المجموع: ${this.score} - اضغط SPACE للعب مرة أخرى`);
    beep(1040, 0.3);
    this.input.keyboard.once('keydown-SPACE', () => this.scene.restart());
  }

  update() {
    // parallax
    this.bgHills.tilePositionX = this.cameras.main.scrollX * 0.3;
    this.bgFar.tilePositionX = this.cameras.main.scrollX * 0.1;

    if (this.won) return;

    // Patrol للأعداء
    this.enemies.getChildren().forEach(e => {
      if (e.body.blocked.left) e.setVelocityX(Math.abs(e.body.velocity.x));
      if (e.body.blocked.right) e.setVelocityX(-Math.abs(e.body.velocity.x));
    });

    // الحركة والقفز
    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
                        Phaser.Input.Keyboard.JustDown(this.keys.W) ||
                        Phaser.Input.Keyboard.JustDown(this.keys.SPACE);

    if (!this.invuln) {
      if (left) { this.player.setVelocityX(-200); this.player.setFlipX(true); }
      else if (right) { this.player.setVelocityX(200); this.player.setFlipX(false); }
      else this.player.setVelocityX(0);
    }
    if (jumpPressed && this.player.body.blocked.down) {
      this.player.setVelocityY(-420); beep(440, 0.08);
    }

    // السقوط في الحفرة
    if (this.player.y > H + 40) {
      this.lives--; this.updateHud();
      if (this.lives <= 0) return this.gameOver();
      this.player.setPosition(60, 300).setVelocity(0, 0);
    }
  }
}

/* ---------- تهيئة اللعبة ---------- */
new Phaser.Game({
  type: Phaser.AUTO,
  width: W,
  height: H,
  pixelArt: true,
  backgroundColor: '#0d1117',
  physics: { default: 'arcade', arcade: { gravity: { y: 900 }, debug: false } },
  scene: [BootScene, MenuScene, GameScene],
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }
});
