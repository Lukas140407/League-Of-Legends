import Phaser from 'phaser';
import { CHAMPIONS, type ChampionData } from './data/champions';
import { ITEMS, type ItemData } from './data/items';

type Team = 'blue' | 'red';

interface EntityBase {
  id: string;
  team: Team;
  sprite: Phaser.GameObjects.Arc;
  shadow: Phaser.GameObjects.Ellipse;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  hp: number;
  maxHp: number;
  alive: boolean;
  radius: number;
}

interface ChampionEntity extends EntityBase {
  data: ChampionData;
  mana: number;
  maxMana: number;
  ad: number;
  ap: number;
  moveSpeed: number;
  attackSpeed: number;
  attackCd: number;
  slowTimer: number;
  respawnTimer: number;
  targetPos: Phaser.Math.Vector2 | null;
  attackTarget: EntityBase | null;
  cds: Record<string, number>;
  recallTimer: number;
  inBush: boolean;
}

interface MinionEntity extends EntityBase {
  kind: 'melee' | 'caster';
  speed: number;
  ad: number;
  range: number;
  attackCd: number;
  slowTimer: number;
}

interface StructureEntity extends EntityBase {
  kind: 'tower' | 'nexus';
  range: number;
  ad: number;
  attackCd: number;
  currentTarget: EntityBase | null;
}

interface Projectile {
  sprite: Phaser.GameObjects.Arc;
  team: Team;
  owner: 'player' | 'enemy' | 'minion' | 'tower';
  vx: number;
  vy: number;
  damage: number;
  color: number;
  life: number;
  target?: EntityBase;
  isSkillshot: boolean;
}

interface BushRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

class MobaScene extends Phaser.Scene {
  private readonly worldW = 1900;
  private readonly worldH = 1050;
  private readonly blueSpawn = new Phaser.Math.Vector2(170, 880);
  private readonly redSpawn = new Phaser.Math.Vector2(1730, 170);

  private player!: ChampionEntity;
  private enemy!: ChampionEntity;
  private minions: MinionEntity[] = [];
  private structures: StructureEntity[] = [];
  private projectiles: Projectile[] = [];
  private bushes: BushRect[] = [];

  private towerAggroLine!: Phaser.GameObjects.Graphics;
  private clickMarker!: Phaser.GameObjects.Arc;
  private waveTimer = 2;
  private gameEnded = false;

  // Progresjon
  private gold = 500;
  private xp = 0;
  private level = 1;
  private cs = 0;
  private kills = 0;
  private deaths = 0;
  private towerAggroOnPlayer = 0;

  constructor() {
    super('MobaScene');
  }

  create(): void {
    this.input.mouse?.disableContextMenu();
    this.cameras.main.setBounds(0, 0, this.worldW, this.worldH);

    this.drawMap();
    this.towerAggroLine = this.add.graphics().setDepth(9000);
    this.clickMarker = this.add.circle(0, 0, 14, 0x38bdf8, 0).setStrokeStyle(2, 0x38bdf8, 0).setDepth(5);

    // Strukturer (1 tårn + 1 Nexus per lag)
    this.structures.push(
      this.createStructure('blue', 'nexus', 190, 860, 48, 2200, 0, 0),
      this.createStructure('blue', 'tower', 560, 680, 30, 1500, 260, 85),
      this.createStructure('red', 'tower', 1340, 370, 30, 1500, 260, 85),
      this.createStructure('red', 'nexus', 1710, 190, 48, 2200, 0, 0),
    );

    // Champions
    this.player = this.createChampion('blue', CHAMPIONS.arcaneMage, 280, 810);
    this.enemy = this.createChampion('red', CHAMPIONS.shadowAssassin, 1620, 240);

    this.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.12);

    // Input: Høyreklikk bevegelse / angrep
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.gameEnded || !this.player.alive) return;
      if (pointer.rightButtonDown()) {
        this.player.recallTimer = 0;
        const clickedEnemy = this.findEnemyAt(pointer.worldX, pointer.worldY, 'blue');
        if (clickedEnemy) {
          this.player.attackTarget = clickedEnemy;
          this.player.targetPos = null;
          this.showClickMarker(clickedEnemy.sprite.x, clickedEnemy.sprite.y, 0xef4444);
        } else {
          this.player.attackTarget = null;
          this.player.targetPos = new Phaser.Math.Vector2(pointer.worldX, pointer.worldY);
          this.showClickMarker(pointer.worldX, pointer.worldY, 0x38bdf8);
        }
      }
    });

    // Taster
    this.input.keyboard?.on('keydown-Q', () => this.castQ());
    this.input.keyboard?.on('keydown-W', () => this.castW());
    this.input.keyboard?.on('keydown-E', () => this.castE());
    this.input.keyboard?.on('keydown-R', () => this.castR());
    this.input.keyboard?.on('keydown-F', () => this.castFlash());
    this.input.keyboard?.on('keydown-B', () => this.startRecall());
    this.input.keyboard?.on('keydown-P', () => this.toggleShop());

    this.setupShopUI();
  }

  private drawMap(): void {
    const g = this.add.graphics();
    g.fillStyle(0x14261c, 1);
    g.fillRect(0, 0, this.worldW, this.worldH);

    // Base-plattformer
    g.fillStyle(0x1e3a8a, 0.35);
    g.fillCircle(this.blueSpawn.x, this.blueSpawn.y, 170);
    g.fillStyle(0x7f1d1d, 0.35);
    g.fillCircle(this.redSpawn.x, this.redSpawn.y, 170);

    // Diagonal steinbane
    g.lineStyle(260, 0x334155, 1);
    g.lineBetween(180, 870, 1720, 180);
    g.lineStyle(6, 0x475569, 0.7);
    g.lineBetween(180, 870, 1720, 180);

    // River i midten
    g.lineStyle(80, 0x0ea5e9, 0.25);
    g.lineBetween(620, 0, 1280, this.worldH);

    // Busker (gir usynlighet)
    this.bushes = [
      { x: 820, y: 310, w: 120, h: 70 },
      { x: 960, y: 670, w: 120, h: 70 },
    ];
    for (const b of this.bushes) {
      g.fillStyle(0x14532d, 0.85);
      g.fillRoundedRect(b.x, b.y, b.w, b.h, 18);
      g.lineStyle(2, 0x22c55e, 0.6);
      g.strokeRoundedRect(b.x, b.y, b.w, b.h, 18);
    }
  }

  private createEntityBars(x: number, y: number, width: number, color: number) {
    const bg = this.add.rectangle(x, y, width, 6, 0x0f172a).setStrokeStyle(1, 0x334155);
    const fill = this.add.rectangle(x, y, width, 6, color);
    return { bg, fill };
  }

  private createChampion(team: Team, data: ChampionData, x: number, y: number): ChampionEntity {
    const shadow = this.add.ellipse(x, y + 14, 42, 18, 0x000000, 0.35);
    const sprite = this.add.circle(x, y, 22, data.color).setStrokeStyle(3, 0xffffff);
    const bars = this.createEntityBars(x, y - 34, 52, team === 'blue' ? 0x22c55e : 0xef4444);
    return {
      id: `${team}_champ`,
      team,
      data,
      sprite,
      shadow,
      hpBarBg: bars.bg,
      hpBarFill: bars.fill,
      hp: data.maxHp,
      maxHp: data.maxHp,
      mana: data.maxMana,
      maxMana: data.maxMana,
      ad: data.attackDamage,
      ap: 0,
      moveSpeed: data.moveSpeed,
      attackSpeed: data.attackSpeed,
      attackCd: 0,
      slowTimer: 0,
      respawnTimer: 0,
      targetPos: null,
      attackTarget: null,
      cds: { Q: 0, W: 0, E: 0, R: 0, F: 0 },
      recallTimer: 0,
      inBush: false,
      alive: true,
      radius: 22,
    };
  }

  private createStructure(
    team: Team,
    kind: 'tower' | 'nexus',
    x: number,
    y: number,
    radius: number,
    maxHp: number,
    range: number,
    ad: number,
  ): StructureEntity {
    const color = kind === 'nexus' ? (team === 'blue' ? 0x2563eb : 0xdc2626) : team === 'blue' ? 0x1d4ed8 : 0xb91c1c;
    const stroke = team === 'blue' ? 0xbfdbfe : 0xfecaca;
    const shadow = this.add.ellipse(x, y + radius * 0.5, radius * 2.1, radius * 0.9, 0x000000, 0.4);
    const sprite = this.add.circle(x, y, radius, color).setStrokeStyle(5, stroke);
    const bars = this.createEntityBars(x, y - radius - 14, kind === 'nexus' ? 80 : 58, team === 'blue' ? 0x38bdf8 : 0xf87171);

    if (kind === 'tower') {
      this.add.circle(x, y, range, color, 0.05).setStrokeStyle(1, stroke, 0.18);
    }

    return {
      id: `${team}_${kind}`,
      team,
      kind,
      sprite,
      shadow,
      hpBarBg: bars.bg,
      hpBarFill: bars.fill,
      hp: maxHp,
      maxHp,
      range,
      ad,
      attackCd: 0,
      currentTarget: null,
      alive: true,
      radius,
    };
  }

  private spawnWave(): void {
    const configs: Array<{ kind: 'melee' | 'caster'; hp: number; ad: number; range: number; r: number }> = [
      { kind: 'melee', hp: 220, ad: 14, range: 45, r: 12 },
      { kind: 'melee', hp: 220, ad: 14, range: 45, r: 12 },
      { kind: 'caster', hp: 140, ad: 20, range: 175, r: 10 },
    ];
    configs.forEach((c, idx) => {
      const off = (idx - 1) * 32;
      this.createMinion('blue', c.kind, 320 + off, 790 + off * 0.4, c.hp, c.ad, c.range, c.r);
      this.createMinion('red', c.kind, 1580 + off, 260 + off * 0.4, c.hp, c.ad, c.range, c.r);
    });
  }

  private createMinion(
    team: Team,
    kind: 'melee' | 'caster',
    x: number,
    y: number,
    maxHp: number,
    ad: number,
    range: number,
    radius: number,
  ): void {
    const color = team === 'blue' ? 0x60a5fa : 0xf87171;
    const shadow = this.add.ellipse(x, y + 9, radius * 1.9, radius * 0.9, 0x000000, 0.3);
    const sprite = this.add.circle(x, y, radius, color).setStrokeStyle(2, 0x0f172a);
    const bars = this.createEntityBars(x, y - radius - 10, 28, team === 'blue' ? 0x22c55e : 0xef4444);
    this.minions.push({
      id: `${team}_min_${Math.random().toString(36).slice(2, 7)}`,
      team,
      kind,
      sprite,
      shadow,
      hpBarBg: bars.bg,
      hpBarFill: bars.fill,
      hp: maxHp,
      maxHp,
      speed: 78,
      ad,
      range,
      attackCd: 0,
      slowTimer: 0,
      alive: true,
      radius,
    });
  }

  private showClickMarker(x: number, y: number, color: number): void {
    this.clickMarker.setPosition(x, y).setScale(1).setAlpha(1).setStrokeStyle(2, color, 1);
    this.tweens.add({ targets: this.clickMarker, scale: 0.25, alpha: 0, duration: 280 });
  }

  private floatingText(x: number, y: number, text: string, color: string, size = 14): void {
    const t = this.add.text(x, y - 20, text, { fontSize: `${size}px`, fontStyle: 'bold', color }).setDepth(9500);
    this.tweens.add({
      targets: t,
      y: y - 58,
      alpha: 0,
      duration: 700,
      onComplete: () => t.destroy(),
    });
  }

  private isInBush(x: number, y: number): boolean {
    return this.bushes.some((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  }

  private findEnemyAt(x: number, y: number, myTeam: Team): EntityBase | null {
    const enemies = this.getEnemies(myTeam);
    for (const e of enemies) {
      if (!e.alive) continue;
      if (Phaser.Math.Distance.Between(x, y, e.sprite.x, e.sprite.y) <= e.radius + 14) {
        return e;
      }
    }
    return null;
  }

  private getEnemies(myTeam: Team): EntityBase[] {
    const res: EntityBase[] = [];
    const oppChamp = myTeam === 'blue' ? this.enemy : this.player;
    if (oppChamp.alive && !oppChamp.inBush) res.push(oppChamp);
    for (const m of this.minions) if (m.alive && m.team !== myTeam) res.push(m);
    for (const s of this.structures) if (s.alive && s.team !== myTeam) res.push(s);
    return res;
  }

  private damageEntity(target: EntityBase, amount: number, source: 'player' | 'enemy' | 'minion' | 'tower'): void {
    if (!target.alive) return;
    target.hp -= amount;
    if (source === 'player') {
      this.floatingText(target.sprite.x, target.sprite.y, `${Math.round(amount)}`, '#fbbf24', 15);
      if (target === this.enemy) {
        this.towerAggroOnPlayer = 4.0;
      }
    }
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.sprite.setVisible(false);
      target.shadow.setVisible(false);
      target.hpBarBg.setVisible(false);
      target.hpBarFill.setVisible(false);

      if (target === this.enemy) {
        this.enemy.respawnTimer = 10;
        if (source === 'player') {
          this.gold += 300;
          this.kills++;
          this.gainXp(180);
          this.floatingText(target.sprite.x, target.sprite.y - 10, '+300g', '#facc15', 18);
        }
      } else if (target === this.player) {
        this.player.respawnTimer = 8;
        this.deaths++;
      } else if (target.id.includes('_min_')) {
        if (source === 'player') {
          this.gold += 28;
          this.cs++;
          this.gainXp(45);
          this.floatingText(target.sprite.x, target.sprite.y, '+28g', '#facc15', 13);
        }
        target.sprite.destroy();
        target.shadow.destroy();
        target.hpBarBg.destroy();
        target.hpBarFill.destroy();
      } else if (target.id.includes('_tower')) {
        this.gold += source === 'player' ? 250 : 0;
        this.floatingText(target.sprite.x, target.sprite.y, 'TÅRN ØDELAGT!', '#38bdf8', 20);
      } else if (target.id.includes('_nexus')) {
        this.gameEnded = true;
        const win = target.team === 'red';
        const overlay = document.getElementById('gameover');
        const title = document.getElementById('go-title');
        if (title) {
          title.textContent = win ? 'SEIER!' : 'TAP!';
          title.style.color = win ? '#38bdf8' : '#ef4444';
        }
        overlay?.classList.add('open');
      }
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    const needed = this.level * 120;
    if (this.xp >= needed) {
      this.xp -= needed;
      this.level++;
      this.player.maxHp += 70;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 120);
      this.player.maxMana += 40;
      this.player.mana = Math.min(this.player.maxMana, this.player.mana + 80);
      this.player.ad += 4;
      this.floatingText(this.player.sprite.x, this.player.sprite.y - 18, `LEVEL ${this.level}!`, '#a78bfa', 18);
    }
  }

  // --- EVNER ---
  private castQ(): void {
    if (!this.player.alive || this.player.cds.Q > 0) return;
    const ab = this.player.data.abilities[0];
    if (this.player.mana < ab.manaCost) return;
    this.player.mana -= ab.manaCost;
    this.player.cds.Q = ab.cooldown;
    this.player.recallTimer = 0;

    const p = this.input.activePointer;
    const angle = Phaser.Math.Angle.Between(this.player.sprite.x, this.player.sprite.y, p.worldX, p.worldY);
    const speed = ab.speed ?? 680;
    const dmg = ab.damage + this.player.ap * ab.apRatio;

    const sprite = this.add.circle(this.player.sprite.x, this.player.sprite.y, 10, 0x38bdf8).setStrokeStyle(2, 0xffffff);
    this.projectiles.push({
      sprite,
      team: 'blue',
      owner: 'player',
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: dmg,
      color: 0x38bdf8,
      life: ab.range / speed,
      isSkillshot: true,
    });
  }

  private castW(): void {
    if (!this.player.alive || this.player.cds.W > 0) return;
    const ab = this.player.data.abilities[1];
    if (this.player.mana < ab.manaCost) return;
    this.player.mana -= ab.manaCost;
    this.player.cds.W = ab.cooldown;
    this.player.recallTimer = 0;

    const p = this.input.activePointer;
    const dist = Math.min(
      ab.range,
      Phaser.Math.Distance.Between(this.player.sprite.x, this.player.sprite.y, p.worldX, p.worldY),
    );
    const angle = Phaser.Math.Angle.Between(this.player.sprite.x, this.player.sprite.y, p.worldX, p.worldY);
    const tx = this.player.sprite.x + Math.cos(angle) * dist;
    const ty = this.player.sprite.y + Math.sin(angle) * dist;
    const radius = ab.radius ?? 105;

    const ring = this.add.circle(tx, ty, radius, 0x38bdf8, 0.25).setStrokeStyle(3, 0x7dd3fc).setDepth(10);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.15, duration: 450, onComplete: () => ring.destroy() });

    const dmg = ab.damage + this.player.ap * ab.apRatio;
    for (const e of this.getEnemies('blue')) {
      if (Phaser.Math.Distance.Between(tx, ty, e.sprite.x, e.sprite.y) <= radius + e.radius) {
        this.damageEntity(e, dmg, 'player');
        if ('slowTimer' in e) (e as MinionEntity | ChampionEntity).slowTimer = 2.0;
      }
    }
  }

  private castE(): void {
    if (!this.player.alive || this.player.cds.E > 0) return;
    const ab = this.player.data.abilities[2];
    if (this.player.mana < ab.manaCost) return;
    this.player.mana -= ab.manaCost;
    this.player.cds.E = ab.cooldown;
    this.player.recallTimer = 0;
    this.dashToCursor(this.player, ab.range);
  }

  private castR(): void {
    if (!this.player.alive || this.player.cds.R > 0) return;
    const ab = this.player.data.abilities[3];
    if (this.player.mana < ab.manaCost) return;
    this.player.mana -= ab.manaCost;
    this.player.cds.R = ab.cooldown;
    this.player.recallTimer = 0;

    const p = this.input.activePointer;
    const angle = Phaser.Math.Angle.Between(this.player.sprite.x, this.player.sprite.y, p.worldX, p.worldY);
    const ex = this.player.sprite.x + Math.cos(angle) * ab.range;
    const ey = this.player.sprite.y + Math.sin(angle) * ab.range;

    const beam = this.add.graphics().setDepth(8500);
    beam.lineStyle(26, 0x38bdf8, 0.85);
    beam.lineBetween(this.player.sprite.x, this.player.sprite.y, ex, ey);
    beam.lineStyle(10, 0xffffff, 1);
    beam.lineBetween(this.player.sprite.x, this.player.sprite.y, ex, ey);
    this.tweens.add({ targets: beam, alpha: 0, duration: 420, onComplete: () => beam.destroy() });

    const dmg = ab.damage + this.player.ap * ab.apRatio;
    const line = new Phaser.Geom.Line(this.player.sprite.x, this.player.sprite.y, ex, ey);
    for (const e of this.getEnemies('blue')) {
      const nearest = Phaser.Geom.Line.GetNearestPoint(line, new Phaser.Geom.Point(e.sprite.x, e.sprite.y));
      if (Phaser.Math.Distance.Between(nearest.x, nearest.y, e.sprite.x, e.sprite.y) <= e.radius + 22) {
        this.damageEntity(e, dmg, 'player');
      }
    }
    this.cameras.main.shake(180, 0.008);
  }

  private castFlash(): void {
    if (!this.player.alive || this.player.cds.F > 0) return;
    this.player.cds.F = 20;
    this.player.recallTimer = 0;
    this.dashToCursor(this.player, 240);
    this.floatingText(this.player.sprite.x, this.player.sprite.y, 'FLASH!', '#fde047', 14);
  }

  private startRecall(): void {
    if (!this.player.alive) return;
    this.player.targetPos = null;
    this.player.attackTarget = null;
    this.player.recallTimer = 4.0;
    this.floatingText(this.player.sprite.x, this.player.sprite.y, 'Recall (4s)...', '#38bdf8', 13);
  }

  private dashToCursor(champ: ChampionEntity, range: number): void {
    const p = this.input.activePointer;
    const angle = Phaser.Math.Angle.Between(champ.sprite.x, champ.sprite.y, p.worldX, p.worldY);
    champ.sprite.x = Phaser.Math.Clamp(champ.sprite.x + Math.cos(angle) * range, 40, this.worldW - 40);
    champ.sprite.y = Phaser.Math.Clamp(champ.sprite.y + Math.sin(angle) * range, 40, this.worldH - 40);
    champ.targetPos = null;
  }

  private toggleShop(): void {
    document.getElementById('shop')?.classList.toggle('open');
  }

  private setupShopUI(): void {
    const grid = document.getElementById('shop-grid');
    document.getElementById('btn-shop')?.addEventListener('click', () => this.toggleShop());
    document.getElementById('btn-close-shop')?.addEventListener('click', () => this.toggleShop());
    if (!grid) return;

    ITEMS.forEach((item: ItemData) => {
      const btn = document.createElement('button');
      btn.className = 'shop-item';
      btn.innerHTML = `<div><strong>${item.name}</strong></div><div class="cost">${item.cost}g</div><div class="desc">${item.desc}</div>`;
      btn.onclick = () => {
        if (this.gold < item.cost) return;
        this.gold -= item.cost;
        if (item.stats.ad) this.player.ad += item.stats.ad;
        if (item.stats.ap) this.player.ap += item.stats.ap;
        if (item.stats.hp) {
          this.player.maxHp += item.stats.hp;
          this.player.hp += item.stats.hp;
        }
        if (item.stats.moveSpeed) this.player.moveSpeed += item.stats.moveSpeed;
        if (item.stats.attackSpeed) this.player.attackSpeed += item.stats.attackSpeed;
        this.floatingText(this.player.sprite.x, this.player.sprite.y, `+${item.name}`, '#facc15', 14);
      };
      grid.appendChild(btn);
    });
  }

  private syncEntityVisuals(e: EntityBase, barOffset: number, barW: number): void {
    e.shadow.setPosition(e.sprite.x, e.sprite.y + e.radius * 0.55).setDepth(e.sprite.y - 1);
    e.sprite.setDepth(e.sprite.y);
    e.hpBarBg.setPosition(e.sprite.x, e.sprite.y - barOffset).setDepth(e.sprite.y + 15);
    e.hpBarFill.setPosition(e.sprite.x - (barW * (1 - e.hp / e.maxHp)) / 2, e.sprite.y - barOffset).setDepth(e.sprite.y + 16);
    e.hpBarFill.width = Math.max(0, barW * (e.hp / e.maxHp));
  }

  update(_time: number, deltaMs: number): void {
    if (this.gameEnded) return;
    const dt = deltaMs / 1000;

    // Passiv gull og mana/HP regen i basen
    this.gold += dt * 3;
    this.towerAggroOnPlayer = Math.max(0, this.towerAggroOnPlayer - dt);

    // Cooldowns
    for (const k of ['Q', 'W', 'E', 'R', 'F']) {
      this.player.cds[k] = Math.max(0, this.player.cds[k] - dt);
      this.enemy.cds[k] = Math.max(0, this.enemy.cds[k] - dt);
    }

    // Spiller oppdatering
    this.updatePlayer(dt);
    this.updateEnemyAI(dt);

    // Minion waves
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.waveTimer = 25;
      this.spawnWave();
    }
    this.updateMinions(dt);
    this.updateStructures(dt);
    this.updateProjectiles(dt);
    this.updateHUD();
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (!p.alive) {
      p.respawnTimer -= dt;
      if (p.respawnTimer <= 0) {
        p.alive = true;
        p.hp = p.maxHp;
        p.mana = p.maxMana;
        p.sprite.setPosition(this.blueSpawn.x + 60, this.blueSpawn.y - 40).setVisible(true);
        p.shadow.setVisible(true);
        p.hpBarBg.setVisible(true);
        p.hpBarFill.setVisible(true);
      }
      return;
    }

    p.inBush = this.isInBush(p.sprite.x, p.sprite.y);
    p.sprite.setAlpha(p.inBush ? 0.55 : 1);
    p.slowTimer = Math.max(0, p.slowTimer - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.mana = Math.min(p.maxMana, p.mana + dt * 10);

    // Base healing
    if (Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, this.blueSpawn.x, this.blueSpawn.y) < 160) {
      p.hp = Math.min(p.maxHp, p.hp + dt * 120);
      p.mana = Math.min(p.maxMana, p.mana + dt * 120);
    }

    // Recall
    if (p.recallTimer > 0) {
      p.recallTimer -= dt;
      if (p.recallTimer <= 0) {
        p.sprite.setPosition(this.blueSpawn.x + 40, this.blueSpawn.y - 40);
        this.floatingText(p.sprite.x, p.sprite.y, 'Tilbake i basen!', '#38bdf8', 15);
      }
    }

    const speed = p.moveSpeed * (p.slowTimer > 0 ? 0.65 : 1);

    if (p.attackTarget && p.attackTarget.alive) {
      const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, p.attackTarget.sprite.x, p.attackTarget.sprite.y);
      if (dist <= p.data.attackRange + p.attackTarget.radius) {
        if (p.attackCd <= 0) {
          p.attackCd = 1 / p.attackSpeed;
          const sprite = this.add.circle(p.sprite.x, p.sprite.y, 5, 0xfef08a);
          this.projectiles.push({
            sprite,
            team: 'blue',
            owner: 'player',
            vx: 0,
            vy: 0,
            damage: p.ad,
            color: 0xfef08a,
            life: 1.5,
            target: p.attackTarget,
            isSkillshot: false,
          });
        }
      } else {
        const ang = Phaser.Math.Angle.Between(p.sprite.x, p.sprite.y, p.attackTarget.sprite.x, p.attackTarget.sprite.y);
        p.sprite.x += Math.cos(ang) * speed * dt;
        p.sprite.y += Math.sin(ang) * speed * dt;
      }
    } else if (p.targetPos) {
      const dist = Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, p.targetPos.x, p.targetPos.y);
      if (dist > 6) {
        const ang = Phaser.Math.Angle.Between(p.sprite.x, p.sprite.y, p.targetPos.x, p.targetPos.y);
        p.sprite.x += Math.cos(ang) * speed * dt;
        p.sprite.y += Math.sin(ang) * speed * dt;
      } else {
        p.targetPos = null;
      }
    }

    this.syncEntityVisuals(p, 34, 52);
  }

  private updateEnemyAI(dt: number): void {
    const e = this.enemy;
    if (!e.alive) {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) {
        e.alive = true;
        e.hp = e.maxHp;
        e.sprite.setPosition(this.redSpawn.x - 60, this.redSpawn.y + 40).setVisible(true);
        e.shadow.setVisible(true);
        e.hpBarBg.setVisible(true);
        e.hpBarFill.setVisible(true);
      }
      return;
    }

    e.slowTimer = Math.max(0, e.slowTimer - dt);
    e.attackCd = Math.max(0, e.attackCd - dt);
    if (Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.redSpawn.x, this.redSpawn.y) < 160) {
      e.hp = Math.min(e.maxHp, e.hp + dt * 100);
    }

    const speed = e.moveSpeed * (e.slowTimer > 0 ? 0.65 : 1);

    // Trekke seg tilbake ved lavt liv
    if (e.hp < e.maxHp * 0.3) {
      const ang = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.redSpawn.x, this.redSpawn.y);
      e.sprite.x += Math.cos(ang) * speed * dt;
      e.sprite.y += Math.sin(ang) * speed * dt;
      this.syncEntityVisuals(e, 34, 52);
      return;
    }

    // Finn nærmeste mål
    let closest: EntityBase | null = null;
    let bestD = 99999;
    for (const target of this.getEnemies('red')) {
      const d = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.sprite.x, target.sprite.y);
      if (d < bestD) {
        bestD = d;
        closest = target;
      }
    }

    if (closest) {
      // Kaster Q-dolk hvis i rekkevidde
      if (bestD < 320 && e.cds.Q <= 0) {
        e.cds.Q = e.data.abilities[0].cooldown;
        const ang = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, closest.sprite.x, closest.sprite.y);
        const s = 540;
        const sp = this.add.circle(e.sprite.x, e.sprite.y, 8, 0xf43f5e);
        this.projectiles.push({
          sprite: sp,
          team: 'red',
          owner: 'enemy',
          vx: Math.cos(ang) * s,
          vy: Math.sin(ang) * s,
          damage: e.data.abilities[0].damage,
          color: 0xf43f5e,
          life: 0.7,
          isSkillshot: true,
        });
      }

      if (bestD > e.data.attackRange + closest.radius) {
        const ang = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, closest.sprite.x, closest.sprite.y);
        e.sprite.x += Math.cos(ang) * speed * dt;
        e.sprite.y += Math.sin(ang) * speed * dt;
      } else if (e.attackCd <= 0) {
        e.attackCd = 1 / e.attackSpeed;
        this.damageEntity(closest, e.ad, 'enemy');
      }
    }

    this.syncEntityVisuals(e, 34, 52);
  }

  private updateMinions(dt: number): void {
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      if (!m.alive) {
        this.minions.splice(i, 1);
        continue;
      }
      m.attackCd = Math.max(0, m.attackCd - dt);
      m.slowTimer = Math.max(0, m.slowTimer - dt);

      let target: EntityBase | null = null;
      let bestD = 99999;
      for (const e of this.getEnemies(m.team)) {
        const d = Phaser.Math.Distance.Between(m.sprite.x, m.sprite.y, e.sprite.x, e.sprite.y);
        if (d < bestD && d < 260) {
          bestD = d;
          target = e;
        }
      }

      if (target) {
        if (bestD <= m.range + target.radius) {
          if (m.attackCd <= 0) {
            m.attackCd = 1.25;
            this.damageEntity(target, m.ad, 'minion');
          }
        } else {
          const ang = Phaser.Math.Angle.Between(m.sprite.x, m.sprite.y, target.sprite.x, target.sprite.y);
          m.sprite.x += Math.cos(ang) * m.speed * (m.slowTimer > 0 ? 0.6 : 1) * dt;
          m.sprite.y += Math.sin(ang) * m.speed * (m.slowTimer > 0 ? 0.6 : 1) * dt;
        }
      } else {
        const goal = m.team === 'blue' ? this.redSpawn : this.blueSpawn;
        const ang = Phaser.Math.Angle.Between(m.sprite.x, m.sprite.y, goal.x, goal.y);
        m.sprite.x += Math.cos(ang) * m.speed * (m.slowTimer > 0 ? 0.6 : 1) * dt;
        m.sprite.y += Math.sin(ang) * m.speed * (m.slowTimer > 0 ? 0.6 : 1) * dt;
      }

      this.syncEntityVisuals(m, m.radius + 10, 28);
    }
  }

  private updateStructures(dt: number): void {
    this.towerAggroLine.clear();
    for (const s of this.structures) {
      if (!s.alive) continue;
      this.syncEntityVisuals(s, s.radius + 14, s.kind === 'nexus' ? 80 : 58);
      if (s.kind !== 'tower') continue;

      s.attackCd = Math.max(0, s.attackCd - dt);
      const enemies = this.getEnemies(s.team).filter(
        (e) => Phaser.Math.Distance.Between(s.sprite.x, s.sprite.y, e.sprite.x, e.sprite.y) <= s.range,
      );

      let chosen: EntityBase | null = null;
      if (s.team === 'red' && this.towerAggroOnPlayer > 0 && enemies.includes(this.player)) {
        chosen = this.player;
      } else {
        chosen = enemies.find((e) => e.id.includes('_min_')) ?? enemies[0] ?? null;
      }

      if (chosen) {
        this.towerAggroLine.lineStyle(3, chosen === this.player ? 0xef4444 : 0xfacc15, 0.85);
        this.towerAggroLine.lineBetween(s.sprite.x, s.sprite.y, chosen.sprite.x, chosen.sprite.y);
        if (s.attackCd <= 0) {
          s.attackCd = 1.15;
          const sp = this.add.circle(s.sprite.x, s.sprite.y, 7, 0xf97316);
          this.projectiles.push({
            sprite: sp,
            team: s.team,
            owner: 'tower',
            vx: 0,
            vy: 0,
            damage: s.ad,
            color: 0xf97316,
            life: 1.5,
            target: chosen,
            isSkillshot: false,
          });
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      let hit = false;

      if (!pr.isSkillshot && pr.target) {
        if (!pr.target.alive) {
          hit = true;
        } else {
          const ang = Phaser.Math.Angle.Between(pr.sprite.x, pr.sprite.y, pr.target.sprite.x, pr.target.sprite.y);
          pr.sprite.x += Math.cos(ang) * 580 * dt;
          pr.sprite.y += Math.sin(ang) * 580 * dt;
          if (Phaser.Math.Distance.Between(pr.sprite.x, pr.sprite.y, pr.target.sprite.x, pr.target.sprite.y) < pr.target.radius + 8) {
            this.damageEntity(pr.target, pr.damage, pr.owner);
            hit = true;
          }
        }
      } else {
        pr.sprite.x += pr.vx * dt;
        pr.sprite.y += pr.vy * dt;
        for (const e of this.getEnemies(pr.team)) {
          if (Phaser.Math.Distance.Between(pr.sprite.x, pr.sprite.y, e.sprite.x, e.sprite.y) < e.radius + 10) {
            this.damageEntity(e, pr.damage, pr.owner);
            hit = true;
            break;
          }
        }
      }

      pr.sprite.setDepth(pr.sprite.y + 8);
      if (hit || pr.life <= 0) {
        pr.sprite.destroy();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updateHUD(): void {
    const p = this.player;
    const set = (id: string, txt: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    set('lbl-lvl', `${this.level}`);
    set('lbl-cs', `${this.cs}`);
    set('lbl-kd', `${this.kills}/${this.deaths}`);
    set('lbl-gold', `${Math.floor(this.gold)}`);
    set('st-ad', `${Math.round(p.ad)}`);
    set('st-ap', `${Math.round(p.ap)}`);
    set('st-as', `${p.attackSpeed.toFixed(2)}`);
    set('st-ms', `${Math.round(p.moveSpeed)}`);
    set('lbl-hp', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    set('lbl-mana', `${Math.ceil(p.mana)} / ${p.maxMana}`);

    const hpBar = document.getElementById('bar-hp');
    const manaBar = document.getElementById('bar-mana');
    if (hpBar) hpBar.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    if (manaBar) manaBar.style.width = `${Math.max(0, (p.mana / p.maxMana) * 100)}%`;

    for (const k of ['Q', 'W', 'E', 'R', 'F']) {
      const slot = document.getElementById(`slot-${k}`);
      const cd = p.cds[k];
      set(`cd-${k}`, cd > 0 ? `${cd.toFixed(1)}s` : 'Klar');
      if (slot) {
        slot.classList.toggle('ready', cd <= 0);
        slot.classList.toggle('on-cd', cd > 0);
      }
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: window.innerWidth,
  height: window.innerHeight,
  backgroundColor: '#0b1120',
  scene: [MobaScene],
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
});
