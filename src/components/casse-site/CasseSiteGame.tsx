import { useCallback, useEffect, useRef, useState } from 'react';
import { RetroSoundEngine } from './soundEffects';
import './casse-site.css';

interface CasseSiteGameProps {
  onClose: () => void;
}

const BEST_SCORE_STORAGE_KEY = 'casse_site_dino_best_score';
const METEOR_THRESHOLD_SCORE = 500;
const BOSS_THRESHOLD_SCORE = 1200;
const INITIAL_LIVES = 3;

type GamePhase = 'playing' | 'victory' | 'gameover';
type BrickKind = 'ui' | 'ads' | 'code' | 'data';
type PowerUpKind = 'triple' | 'shield' | 'pierce' | 'trap_bomb' | 'trap_glitch';

interface BrickTemplate {
  label: string;
  kind: BrickKind;
  hp: number;
  minLevel: number;
  color: string;
}

interface BrickEntity {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  kind: BrickKind;
  hp: number;
  maxHp: number;
  color: string;
  hitFlash: number;
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  pierce: boolean;
  label: string;
}

interface ObstacleEntity {
  kind: 'ground' | 'air';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  bobPhase: number;
}

interface MeteorEntity {
  warningTimer: number;
  warnX: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  label: string;
}

interface PowerUpEntity {
  kind: PowerUpKind;
  x: number;
  y: number;
  vy: number;
  size: number;
  label: string;
  color: string;
}

interface ParticleEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ShardEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface BossShieldBrick {
  hp: number;
  maxHp: number;
  offsetY: number;
  width: number;
  height: number;
}

interface BossState {
  active: boolean;
  tier: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  phase: number;
  attackTimer: number;
  hitFlash: number;
  shield: BossShieldBrick[];
}

interface StarEntity {
  x: number;
  y: number;
  size: number;
  speedFactor: number;
  alpha: number;
}

interface BrickStats {
  ui: number;
  ads: number;
  code: number;
  data: number;
  total: number;
}

interface GameReport {
  outcome: 'victory' | 'gameover';
  score: number;
  bestScore: number;
  maxCombo: number;
  levelReached: number;
  bossesDefeated: number;
  stats: BrickStats;
}

const BRICK_CATALOG: readonly BrickTemplate[] = [
  { label: '<button>', kind: 'ui', hp: 1, minLevel: 1, color: '#facc15' },
  { label: 'Navbar', kind: 'ui', hp: 1, minLevel: 1, color: '#38bdf8' },
  { label: 'Cookie Banner', kind: 'ads', hp: 1, minLevel: 1, color: '#fb923c' },
  { label: 'Pop-up Pub', kind: 'ads', hp: 2, minLevel: 1, color: '#f472b6' },
  { label: 'CSS !important', kind: 'code', hp: 2, minLevel: 1, color: '#c084fc' },
  { label: 'Cache JSON', kind: 'data', hp: 1, minLevel: 1, color: '#2dd4bf' },
  { label: 'Paywall 🔒', kind: 'ads', hp: 2, minLevel: 2, color: '#fb7185' },
  { label: 'node_modules', kind: 'code', hp: 3, minLevel: 2, color: '#a78bfa' },
  { label: 'Base SQL', kind: 'data', hp: 3, minLevel: 2, color: '#4ade80' },
  { label: 'Firewall 🔥', kind: 'code', hp: 3, minLevel: 3, color: '#f97316' },
  { label: 'Docker 🐳', kind: 'data', hp: 4, minLevel: 3, color: '#0ea5e9' },
  { label: 'Serveur Prod', kind: 'data', hp: 4, minLevel: 3, color: '#ef4444' },
];

const GROUND_LABELS = ['Erreur 404', 'Bug', 'Virus'] as const;
const AIR_LABELS = ['Spam Bot', 'Phishing'] as const;
const METEOR_LABELS = ['Crash Serveur', 'DDoS'] as const;
const BOSS_ATTACK_LABELS = ['Ban', '503', 'rm -rf'] as const;

function getLevelForScore(score: number): number {
  if (score >= BOSS_THRESHOLD_SCORE) return 4;
  if (score >= 1200) return 3;
  if (score >= METEOR_THRESHOLD_SCORE) return 2;
  return 1;
}

function readBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(score));
  } catch {
    // Ignore storage failures
  }
}

function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function circleRectOverlap(
  cx: number,
  cy: number,
  r: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= r * r;
}

export function CasseSiteGame({ onClose }: CasseSiteGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const soundRef = useRef<RetroSoundEngine | null>(null);
  const isMutedRef = useRef(false);

  const [isMuted, setIsMuted] = useState(false);
  const [report, setReport] = useState<GameReport | null>(null);
  const [runId, setRunId] = useState(0);

  const handleExit = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.returnValue = '';
      dialog.close();
    }
    soundRef.current?.dispose();
    soundRef.current = null;
    onClose();
  }, [onClose]);

  const handleReplay = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.returnValue = '';
      dialog.close();
    }
    setReport(null);
    setRunId((prev) => prev + 1);
  }, []);

  const handleToggleMute = useCallback(() => {
    if (!soundRef.current) {
      soundRef.current = new RetroSoundEngine();
    }
    const nextMuted = soundRef.current.toggleMute();
    isMutedRef.current = nextMuted;
    setIsMuted(nextMuted);
  }, []);

  useEffect(() => {
    if (report && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [report]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!soundRef.current) {
      soundRef.current = new RetroSoundEngine();
    }
    soundRef.current.setMuted(isMutedRef.current);
    const sound = soundRef.current;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let groundY = Math.max(320, viewportH - 96);

    const resizeCanvas = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      groundY = Math.max(320, viewportH - 96);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resizeCanvas();

    const stars: StarEntity[] = Array.from({ length: 56 }, () => ({
      x: Math.random() * viewportW,
      y: Math.random() * (groundY - 40),
      size: 1 + Math.random() * 2,
      speedFactor: 0.08 + Math.random() * 0.24,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    const bricks: BrickEntity[] = [];
    const playerShots: ProjectileEntity[] = [];
    const bossShots: ProjectileEntity[] = [];
    const obstacles: ObstacleEntity[] = [];
    const meteors: MeteorEntity[] = [];
    const powerUps: PowerUpEntity[] = [];
    const particles: ParticleEntity[] = [];
    const shards: ShardEntity[] = [];
    const floatingTexts: FloatingText[] = [];

    const boss: BossState = {
      active: false,
      tier: 0,
      x: viewportW - 150,
      y: groundY - 155,
      width: 86,
      height: 94,
      hp: 12,
      maxHp: 12,
      phase: 0,
      attackTimer: 1.2,
      hitFlash: 0,
      shield: [
        { hp: 2, maxHp: 2, offsetY: -36, width: 24, height: 34 },
        { hp: 2, maxHp: 2, offsetY: 6, width: 24, height: 34 },
        { hp: 2, maxHp: 2, offsetY: 48, width: 24, height: 34 },
        { hp: 2, maxHp: 2, offsetY: 90, width: 24, height: 34 },
      ],
    };

    const dino = {
      x: 96,
      y: groundY - 54,
      vy: 0,
      width: 44,
      height: 54,
      onGround: true,
      crouching: false,
      legTimer: 0,
      lives: INITIAL_LIVES,
      hasShield: false,
      tripleTimer: 0,
      pierceTimer: 0,
      jammedTimer: 0,
      invulnTimer: 0,
    };

    let phase: GamePhase = 'playing';
    let score = 0;
    let level = 1;
    let bossesDefeated = 0;
    let nextBossScore = BOSS_THRESHOLD_SCORE;
    let bestScore = readBestScore();
    let combo = 0;
    let maxCombo = 0;
    let comboTimer = 0;
    let elapsed = 0;
    let speed = 320;
    let shootCooldown = 0;
    let obstacleSpawnTimer = 1.5;
    let meteorSpawnTimer = 2.2;
    let waveSpawnTimer = 0.1;
    let shakeTimer = 0;
    let shakeIntensity = 0;
    let bannerText = 'NIVEAU 1 — DÉMOLITION DU WEB !';
    let bannerTimer = 2.6;
    let meteorUnlocked = false;
    let rafId = 0;

    const stats: BrickStats = { ui: 0, ads: 0, code: 0, data: 0, total: 0 };
    const keysDown = new Set<string>();

    const triggerShake = (duration: number, intensity: number) => {
      if (prefersReducedMotion) return;
      shakeTimer = Math.max(shakeTimer, duration);
      shakeIntensity = Math.max(shakeIntensity, intensity);
    };

    const addFloatingText = (x: number, y: number, text: string, color: string) => {
      floatingTexts.push({
        x,
        y,
        vy: -55,
        life: 0.8,
        maxLife: 0.8,
        text,
        color,
      });
    };

    const spawnParticles = (
      px: number,
      py: number,
      color: string,
      count: number,
    ) => {
      for (let i = 0; i < count; i++) {
        if (particles.length >= 160) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const mag = 75 + Math.random() * 250;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 50,
          size: 3 + Math.random() * 4,
          life: 0.35 + Math.random() * 0.3,
          maxLife: 0.65,
          color,
        });
      }
    };

    const spawnBrickShards = (b: BrickEntity) => {
      const cols = 3;
      const rows = 2;
      const chunkW = b.width / cols;
      const chunkH = b.height / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (shards.length >= 90) shards.shift();
          const cx = b.x + c * chunkW + chunkW / 2;
          const cy = b.y + r * chunkH + chunkH / 2;
          const dirX = c - 1 + (Math.random() - 0.5) * 0.9;
          shards.push({
            x: cx,
            y: cy,
            vx: dirX * (95 + Math.random() * 130) - speed * 0.15,
            vy: -90 - Math.random() * 150 + r * 40,
            w: chunkW * (0.72 + Math.random() * 0.25),
            h: chunkH * (0.72 + Math.random() * 0.25),
            rot: (Math.random() - 0.5) * 0.5,
            vRot: (Math.random() - 0.5) * 14,
            life: 0.65 + Math.random() * 0.25,
            maxLife: 0.9,
            color: b.color,
          });
        }
      }
    };

    const spawnBrickWave = () => {
      const available = BRICK_CATALOG.filter((b) => b.minLevel <= Math.min(3, level));
      const lanes = 3;
      const cols = 3;
      const startX = viewportW + 40;
      const topMin = Math.max(92, groundY - 255);

      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < lanes; r++) {
          if (Math.random() < 0.16) continue;
          const tpl = available[Math.floor(Math.random() * available.length)];
          const scaledHp = level >= 3 && tpl.hp === 1 ? 2 : tpl.hp;
          bricks.push({
            x: startX + c * 134,
            y: topMin + r * 52,
            width: 112,
            height: 32,
            label: tpl.label,
            kind: tpl.kind,
            hp: scaledHp,
            maxHp: scaledHp,
            color: tpl.color,
            hitFlash: 0,
          });
        }
      }
    };

    const spawnPowerUp = (kind: PowerUpKind, x: number, y: number) => {
      if (kind === 'shield') {
        powerUps.push({
          kind: 'shield',
          x,
          y,
          vy: 165,
          size: 26,
          label: '🛡️',
          color: '#38bdf8',
        });
      } else if (kind === 'pierce') {
        powerUps.push({
          kind: 'pierce',
          x,
          y,
          vy: 165,
          size: 26,
          label: '🔥',
          color: '#f97316',
        });
      } else if (kind === 'triple') {
        powerUps.push({
          kind: 'triple',
          x,
          y,
          vy: 165,
          size: 26,
          label: '⚡',
          color: '#facc15',
        });
      } else if (kind === 'trap_bomb') {
        powerUps.push({
          kind: 'trap_bomb',
          x,
          y,
          vy: 195,
          size: 28,
          label: '💣',
          color: '#ef4444',
        });
      } else {
        powerUps.push({
          kind: 'trap_glitch',
          x,
          y,
          vy: 185,
          size: 28,
          label: '☣️',
          color: '#a855f7',
        });
      }
    };

    const maybeDropPowerUp = (brokenBrick: BrickEntity, currentCombo: number) => {
      const cx = brokenBrick.x + brokenBrick.width / 2;
      const cy = brokenBrick.y + brokenBrick.height / 2;

      // Traps (Pièges): 18% chance on brick break (24% on armored bricks)
      const trapChance = brokenBrick.maxHp >= 2 ? 0.24 : 0.15;
      if (Math.random() < trapChance) {
        spawnPowerUp(Math.random() < 0.58 ? 'trap_bomb' : 'trap_glitch', cx, cy);
        return;
      }

      // Rare Power-Ups: every 10x combo OR 14% on heavy 3+ HP bricks
      if (currentCombo > 0 && currentCombo % 10 === 0) {
        spawnPowerUp(currentCombo % 20 === 0 ? 'pierce' : 'triple', cx, cy);
        return;
      }

      if (brokenBrick.maxHp >= 3 && Math.random() < 0.14) {
        spawnPowerUp(!dino.hasShield ? 'shield' : 'pierce', cx, cy);
      }
    };

    const fireShot = (targetX?: number, targetY?: number) => {
      if (phase !== 'playing' || shootCooldown > 0) return;

      const startX = dino.x + dino.width + 6;
      const startY = dino.y + dino.height * 0.42;
      const isPierce = dino.pierceTimer > 0;
      const shotColor = isPierce ? '#f97316' : '#38bdf8';

      let baseAngle = 0;
      if (targetX !== undefined && targetY !== undefined) {
        const dx = Math.max(80, targetX - startX);
        const dy = targetY - startY;
        baseAngle = Math.atan2(dy, dx);
      }

      const speedShot = 920;
      const angles =
        dino.tripleTimer > 0
          ? [baseAngle - 0.15, baseAngle, baseAngle + 0.15]
          : [baseAngle];

      angles.forEach((angle) => {
        playerShots.push({
          x: startX,
          y: startY,
          vx: Math.cos(angle) * speedShot,
          vy: Math.sin(angle) * speedShot,
          radius: isPierce ? 8 : 6,
          color: shotColor,
          pierce: isPierce,
          label: '',
        });
      });

      shootCooldown = dino.jammedTimer > 0 ? 0.42 : 0.14;
      sound.playShoot();
      spawnParticles(startX, startY, shotColor, 3);
    };

    const spawnBoss = () => {
      if (boss.active || phase !== 'playing') return;
      boss.active = true;
      boss.tier += 1;
      const bossHp = 8 + boss.tier * 4;
      const shieldHp = 1 + Math.ceil(boss.tier / 2);
      boss.x = Math.max(460, viewportW - 155);
      boss.y = groundY - 155;
      boss.maxHp = bossHp;
      boss.hp = bossHp;
      boss.attackTimer = Math.max(0.65, 1.25 - boss.tier * 0.12);
      boss.hitFlash = 0;
      boss.shield.forEach((s) => {
        s.maxHp = shieldHp;
        s.hp = shieldHp;
      });
      bannerText = `⚠️ BOSS MÉGA-ADMIN MK-${boss.tier} (${bossHp} HP) !`;
      bannerTimer = 2.8;
      sound.playMeteorAlert();
      triggerShake(0.24, 8);
    };

    const finishGame = (outcome: 'victory' | 'gameover') => {
      if (phase !== 'playing') return;
      phase = outcome;
      if (outcome === 'victory') {
        score += 800;
        sound.playVictory();
        spawnParticles(
          boss.x + boss.width / 2,
          boss.y + boss.height / 2,
          '#4ade80',
          48,
        );
      } else {
        sound.playGameOver();
        spawnParticles(
          dino.x + dino.width / 2,
          dino.y + dino.height / 2,
          '#ef4444',
          32,
        );
      }

      if (score > bestScore) {
        bestScore = score;
        writeBestScore(bestScore);
      }

      setReport({
        outcome,
        score,
        bestScore,
        maxCombo,
        levelReached: level,
        bossesDefeated,
        stats: { ...stats },
      });
    };

    const handlePlayerDamage = () => {
      if (dino.invulnTimer > 0) return;

      if (dino.hasShield) {
        dino.hasShield = false;
        dino.invulnTimer = 1.1;
        sound.playBrickBreak();
        triggerShake(0.18, 7);
        spawnParticles(
          dino.x + dino.width / 2,
          dino.y + dino.height / 2,
          '#38bdf8',
          18,
        );
        addFloatingText(dino.x, dino.y - 14, '🛡️ BOUCLIER BRISÉ !', '#38bdf8');
        return;
      }

      dino.lives -= 1;
      if (dino.lives > 0) {
        dino.invulnTimer = 1.3;
        sound.playBossHit();
        triggerShake(0.2, 8);
        spawnParticles(
          dino.x + dino.width / 2,
          dino.y + dino.height / 2,
          '#ef4444',
          14,
        );
        addFloatingText(dino.x, dino.y - 16, `❤️ -1 VIE (${dino.lives} rest.)`, '#f87171');
        return;
      }

      finishGame('gameover');
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      const code = e.code;
      const key = e.key.toLowerCase();

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space' ||
        key === ' '
      ) {
        e.preventDefault();
      }

      keysDown.add(code);

      if ((code === 'ArrowUp' || key === 'w') && dino.onGround) {
        dino.vy = -785;
        dino.onGround = false;
        dino.crouching = false;
        sound.playJump();
        spawnParticles(dino.x + 18, groundY, '#94a3b8', 5);
      }

      if (code === 'Space' || code === 'Enter') {
        fireShot();
      }

      if (key === 'b' && !boss.active) {
        spawnBoss();
      }

      if (code === 'Escape') {
        handleExit();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || phase !== 'playing') return;
      const rect = canvas.getBoundingClientRect();
      fireShot(e.clientX - rect.left, e.clientY - rect.top);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resizeCanvas);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);

    let lastTime = performance.now();

    const update = (dt: number) => {
      for (const s of stars) {
        s.x -= speed * s.speedFactor * dt;
        if (s.x < 0) {
          s.x = viewportW;
          s.y = Math.random() * (groundY - 40);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 460 * dt;
        }
      }

      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.life -= dt;
        if (sh.life <= 0) {
          shards.splice(i, 1);
        } else {
          sh.x += sh.vx * dt;
          sh.y += sh.vy * dt;
          sh.vy += 620 * dt;
          sh.rot += sh.vRot * dt;
          if (sh.y > groundY - 4) {
            sh.y = groundY - 4;
            sh.vy = -Math.abs(sh.vy) * 0.32;
            sh.vx *= 0.72;
          }
        }
      }

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.life -= dt;
        if (ft.life <= 0) {
          floatingTexts.splice(i, 1);
        } else {
          ft.y += ft.vy * dt;
        }
      }

      if (phase !== 'playing') return;

      elapsed += dt;

      // Level progression
      const scoreLevel = getLevelForScore(score);
      if (scoreLevel > level && !boss.active) {
        level = scoreLevel;
        if (level === 2) {
          meteorUnlocked = true;
          bannerText = '🔥 NIVEAU 2 — BRIQUES BLINDÉES & MÉTÉORITES !';
          bannerTimer = 2.8;
          sound.playMeteorAlert();
        } else if (level === 3) {
          bannerText = '⚡ NIVEAU 3 — ZONE CRITIQUE (VITESSE MAX) !';
          bannerTimer = 2.8;
          sound.playMeteorAlert();
        }
      }

      speed = Math.min(760, 320 + (level - 1) * 55 + elapsed * 3.5);

      if (shootCooldown > 0) shootCooldown -= dt;
      if (bannerTimer > 0) bannerTimer -= dt;
      if (shakeTimer > 0) shakeTimer -= dt;
      if (dino.tripleTimer > 0) dino.tripleTimer -= dt;
      if (dino.pierceTimer > 0) dino.pierceTimer -= dt;
      if (dino.jammedTimer > 0) dino.jammedTimer -= dt;
      if (dino.invulnTimer > 0) dino.invulnTimer -= dt;

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      if (!boss.active && score >= nextBossScore) {
        spawnBoss();
      }

      // Dino movement
      const wantsCrouch = keysDown.has('ArrowDown') || keysDown.has('KeyS');
      if (dino.onGround) {
        dino.crouching = wantsCrouch;
        dino.width = dino.crouching ? 56 : 44;
        dino.height = dino.crouching ? 30 : 54;
        dino.y = groundY - dino.height;
        dino.legTimer += dt * (speed / 34);
      } else {
        dino.crouching = false;
        dino.width = 44;
        dino.height = 54;
        if (wantsCrouch) dino.vy += 1900 * dt;
        dino.vy += 2150 * dt;
        dino.y += dino.vy * dt;
        if (dino.y >= groundY - dino.height) {
          dino.y = groundY - dino.height;
          dino.vy = 0;
          dino.onGround = true;
          spawnParticles(dino.x + 20, groundY, '#64748b', 4);
        }
      }

      // Continuous steady brick waves throughout the entire game
      waveSpawnTimer -= dt;
      if (waveSpawnTimer <= 0 || bricks.length < 4) {
        spawnBrickWave();
        waveSpawnTimer = Math.max(1.5, 2.3 - level * 0.16);
      }

      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i];
        b.x -= speed * 0.4 * dt;
        if (b.hitFlash > 0) b.hitFlash -= dt;
        if (b.x + b.width < -40) {
          bricks.splice(i, 1);
        }
      }

      // Power-ups fall & pickup
      for (let i = powerUps.length - 1; i >= 0; i--) {
        const pu = powerUps[i];
        pu.x -= speed * 0.32 * dt;
        pu.y = Math.min(groundY - pu.size, pu.y + pu.vy * dt);

        if (
          rectsOverlap(
            dino.x,
            dino.y,
            dino.width,
            dino.height,
            pu.x,
            pu.y,
            pu.size,
            pu.size,
          )
        ) {
          if (pu.kind === 'trap_bomb') {
            addFloatingText(pu.x, pu.y - 10, '💣 PIÈGE !', '#ef4444');
            spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, '#ef4444', 18);
            powerUps.splice(i, 1);
            handlePlayerDamage();
            if (phase !== 'playing') return;
            continue;
          } else if (pu.kind === 'trap_glitch') {
            dino.jammedTimer = 2.5;
            sound.playBossHit();
            triggerShake(0.14, 5);
            addFloatingText(pu.x, pu.y - 10, '☣️ TIR RALENTI !', '#a855f7');
            spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, '#a855f7', 14);
            powerUps.splice(i, 1);
            continue;
          } else if (pu.kind === 'triple') {
            dino.tripleTimer = 6;
            addFloatingText(pu.x, pu.y - 10, '⚡ TRIPLE TIR !', '#facc15');
          } else if (pu.kind === 'shield') {
            dino.hasShield = true;
            addFloatingText(pu.x, pu.y - 10, '🛡️ PROTECTION !', '#38bdf8');
          } else {
            dino.pierceTimer = 6;
            addFloatingText(pu.x, pu.y - 10, '🔥 SUPER LASER !', '#f97316');
          }
          sound.playVictory();
          spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, pu.color, 14);
          powerUps.splice(i, 1);
          continue;
        }

        if (pu.x + pu.size < -20) {
          powerUps.splice(i, 1);
        }
      }

      // Boss update
      if (boss.active) {
        boss.x = Math.max(380, viewportW - 155);
        boss.phase += dt * 2.4;
        boss.y = groundY - 160 + Math.sin(boss.phase) * 62;
        if (boss.hitFlash > 0) boss.hitFlash -= dt;

        boss.attackTimer -= dt;
        if (boss.attackTimer <= 0) {
          boss.attackTimer = boss.hp <= 6 ? 0.95 : 1.25;
          const highShot = Math.random() < 0.5;
          bossShots.push({
            x: boss.x - 16,
            y: highShot ? groundY - 50 : groundY - 22,
            vx: -(420 + (boss.maxHp - boss.hp) * 14),
            vy: 0,
            radius: 12,
            color: '#fb7185',
            pierce: false,
            label:
              BOSS_ATTACK_LABELS[
                Math.floor(Math.random() * BOSS_ATTACK_LABELS.length)
              ],
          });
        }
      }

      // Player projectiles
      for (let i = playerShots.length - 1; i >= 0; i--) {
        const shot = playerShots[i];
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;

        if (
          shot.x > viewportW + 40 ||
          shot.x < -40 ||
          shot.y < -40 ||
          shot.y > groundY + 20
        ) {
          playerShots.splice(i, 1);
          continue;
        }

        let consumed = false;

        for (let j = bricks.length - 1; j >= 0; j--) {
          const b = bricks[j];
          if (
            circleRectOverlap(
              shot.x,
              shot.y,
              shot.radius,
              b.x,
              b.y,
              b.width,
              b.height,
            )
          ) {
            b.hp -= shot.pierce ? 2 : 1;
            b.hitFlash = 0.1;
            if (!shot.pierce) consumed = true;

            if (b.hp <= 0) {
              combo += 1;
              comboTimer = 2.5;
              if (combo > maxCombo) maxCombo = combo;
              const mult = Math.min(4, 1 + Math.floor((combo - 1) / 4));
              const basePts = b.maxHp >= 2 ? 120 : 80;
              const pts = basePts * mult;
              score += pts;
              stats[b.kind] += 1;
              stats.total += 1;

              sound.playBrickBreak();
              triggerShake(0.11, 5);
              spawnBrickShards(b);
              spawnParticles(b.x + b.width / 2, b.y + b.height / 2, b.color, 10);
              addFloatingText(
                b.x + b.width / 2,
                b.y,
                mult > 1 ? `+${pts} (x${mult})` : `+${pts}`,
                b.color,
              );
              maybeDropPowerUp(b, combo);
              bricks.splice(j, 1);
            } else {
              sound.playShoot();
              spawnParticles(b.x + b.width / 2, b.y + b.height / 2, '#ffffff', 6);
            }

            if (consumed) break;
          }
        }
        if (consumed) {
          playerShots.splice(i, 1);
          continue;
        }

        if (boss.active) {
          const shieldX = boss.x - 42;
          for (const sb of boss.shield) {
            if (sb.hp <= 0) continue;
            const sy = boss.y + sb.offsetY;
            if (
              circleRectOverlap(
                shot.x,
                shot.y,
                shot.radius,
                shieldX,
                sy,
                sb.width,
                sb.height,
              )
            ) {
              sb.hp -= shot.pierce ? 2 : 1;
              consumed = true;
              score += 50;
              sound.playBrickBreak();
              triggerShake(0.12, 6);
              spawnParticles(
                shieldX + sb.width / 2,
                sy + sb.height / 2,
                '#facc15',
                12,
              );
              break;
            }
          }

          if (consumed) {
            playerShots.splice(i, 1);
            continue;
          }

          if (
            circleRectOverlap(
              shot.x,
              shot.y,
              shot.radius,
              boss.x,
              boss.y,
              boss.width,
              boss.height,
            )
          ) {
            playerShots.splice(i, 1);
            boss.hp -= 1;
            boss.hitFlash = 0.16;
            score += 120;
            sound.playBossHit();
            triggerShake(0.16, 8);
            spawnParticles(
              boss.x + boss.width / 2,
              boss.y + boss.height / 2,
              '#f43f5e',
              16,
            );
            addFloatingText(boss.x + 20, boss.y - 16, 'HIT !', '#f43f5e');

            if (boss.hp <= 0) {
              boss.active = false;
              bossShots.length = 0;
              bossesDefeated += 1;
              level += 1;
              meteorUnlocked = true;
              const bonus = 600 * boss.tier;
              score += bonus;
              dino.lives = Math.min(4, dino.lives + 1);
              nextBossScore = score + 1600;
              sound.playVictory();
              triggerShake(0.24, 9);
              spawnParticles(
                boss.x + boss.width / 2,
                boss.y + boss.height / 2,
                '#4ade80',
                42,
              );
              addFloatingText(
                boss.x,
                boss.y,
                `+${bonus} • +1 ❤️ !`,
                '#4ade80',
              );
              bannerText = `🏆 MK-${boss.tier} VAINCU ! NIVEAU ${level} !`;
              bannerTimer = 3.0;
              break;
            }
          }
        }
      }

      // Endless obstacles (continuous throughout the entire game, even during Boss)
      obstacleSpawnTimer -= dt;
      if (obstacleSpawnTimer <= 0) {
        const isAir = score >= 150 && Math.random() < 0.44;
        obstacles.push({
          kind: isAir ? 'air' : 'ground',
          x: viewportW + 40,
          y: isAir ? groundY - 64 : groundY - 42,
          width: isAir ? 76 : 66,
          height: isAir ? 28 : 42,
          label: isAir
            ? AIR_LABELS[Math.floor(Math.random() * AIR_LABELS.length)]
            : GROUND_LABELS[Math.floor(Math.random() * GROUND_LABELS.length)],
          bobPhase: Math.random() * Math.PI * 2,
        });
        const baseDelay = boss.active
          ? Math.max(1.15, 1.8 - level * 0.12)
          : Math.max(0.75, 1.65 - level * 0.22);
        obstacleSpawnTimer = baseDelay + Math.random() * 0.65;
      }

      const dinoHitX = dino.x + 7;
      const dinoHitY = dino.y + 5;
      const dinoHitW = dino.width - 14;
      const dinoHitH = dino.height - 9;

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.x -= speed * dt;
        obs.bobPhase += dt * 7;
        const obsY =
          obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;

        if (obs.x + obs.width < -40) {
          obstacles.splice(i, 1);
          score += 15;
          continue;
        }

        if (
          rectsOverlap(
            dinoHitX,
            dinoHitY,
            dinoHitW,
            dinoHitH,
            obs.x + 4,
            obsY + 4,
            obs.width - 8,
            obs.height - 6,
          )
        ) {
          obstacles.splice(i, 1);
          handlePlayerDamage();
          if (phase !== 'playing') return;
        }
      }

      // Meteors (at level >= 2)
      if (meteorUnlocked && (!boss.active || boss.hp <= 6)) {
        meteorSpawnTimer -= dt;
        if (meteorSpawnTimer <= 0) {
          const targetLandX =
            80 + Math.random() * Math.min(480, viewportW * 0.55);
          const startX = Math.min(viewportW - 40, targetLandX + 260);
          meteors.push({
            warningTimer: 1.0,
            warnX: startX,
            x: startX,
            y: -24,
            vx: -260,
            vy: 560,
            radius: 17,
            label:
              METEOR_LABELS[Math.floor(Math.random() * METEOR_LABELS.length)],
          });
          sound.playMeteorAlert();
          meteorSpawnTimer = level >= 3 ? 1.55 + Math.random() : 2.1 + Math.random() * 1.2;
        }
      }

      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        if (m.warningTimer > 0) {
          m.warningTimer -= dt;
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        if (
          circleRectOverlap(
            m.x,
            m.y,
            m.radius - 3,
            dinoHitX,
            dinoHitY,
            dinoHitW,
            dinoHitH,
          )
        ) {
          meteors.splice(i, 1);
          handlePlayerDamage();
          if (phase !== 'playing') return;
          continue;
        }

        if (m.y + m.radius >= groundY) {
          triggerShake(0.1, 4);
          spawnParticles(m.x, groundY - 4, '#fb923c', 12);
          meteors.splice(i, 1);
        }
      }

      // Boss shots
      for (let i = bossShots.length - 1; i >= 0; i--) {
        const bs = bossShots[i];
        bs.x += bs.vx * dt;
        bs.y += bs.vy * dt;

        if (bs.x < -40) {
          bossShots.splice(i, 1);
          continue;
        }

        if (
          circleRectOverlap(
            bs.x,
            bs.y,
            bs.radius - 2,
            dinoHitX,
            dinoHitY,
            dinoHitW,
            dinoHitH,
          )
        ) {
          bossShots.splice(i, 1);
          handlePlayerDamage();
          if (phase !== 'playing') return;
        }
      }
    };

    const drawDino = () => {
      if (dino.invulnTimer > 0 && Math.floor(dino.invulnTimer * 16) % 2 === 0) {
        return;
      }
      const dx = dino.x;
      const dy = dino.y;
      ctx.save();

      if (dino.hasShield) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          dx + dino.width / 2,
          dy + dino.height / 2,
          Math.max(dino.width, dino.height) * 0.72,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }

      if (dino.crouching) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(dx, dy + 6, 40, 18);
        ctx.fillRect(dx + 34, dy + 2, 22, 16);
        ctx.fillRect(dx - 8, dy + 10, 10, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 46, dy + 6, 4, 4);
        ctx.fillStyle = dino.pierceTimer > 0 ? '#f97316' : '#38bdf8';
        ctx.fillRect(dx + 48, dy + 16, 10, 4);
      } else {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(dx - 8, dy + 22, 10, 12);
        ctx.fillRect(dx + 2, dy + 16, 26, 24);
        ctx.fillRect(dx + 16, dy, 28, 20);
        ctx.fillRect(dx + 28, dy + 18, 14, 5);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 32, dy + 5, 4, 4);
        ctx.fillStyle = dino.pierceTimer > 0 ? '#f97316' : '#38bdf8';
        ctx.fillRect(dx + 28, dy + 23, 14, 5);
        ctx.fillStyle = '#16a34a';
        const step = Math.floor(dino.legTimer) % 2 === 0;
        if (dino.onGround) {
          ctx.fillRect(dx + 6, dy + 40, 7, step ? 14 : 9);
          ctx.fillRect(dx + 19, dy + 40, 7, step ? 9 : 14);
        } else {
          ctx.fillRect(dx + 6, dy + 40, 7, 11);
          ctx.fillRect(dx + 19, dy + 40, 7, 11);
        }
      }
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, viewportW, viewportH);

      ctx.save();
      if (shakeTimer > 0 && !prefersReducedMotion) {
        const sx = (Math.random() - 0.5) * 2 * shakeIntensity;
        const sy = (Math.random() - 0.5) * 2 * shakeIntensity;
        ctx.translate(sx, sy);
      }

      const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#050814');
      skyGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, viewportW, viewportH);

      for (const s of stars) {
        ctx.fillStyle = `rgba(148, 163, 184, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      ctx.fillStyle = '#090e1c';
      ctx.fillRect(0, groundY, viewportW, viewportH - groundY);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(viewportW, groundY);
      ctx.stroke();

      const dashOffset = (elapsed * speed) % 64;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 2;
      for (let gx = -dashOffset; gx < viewportW; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, groundY + 18);
        ctx.lineTo(gx + 28, groundY + 18);
        ctx.stroke();
      }

      // Bricks with HP indicator for armored bricks
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      for (const b of bricks) {
        ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : 'rgba(15, 23, 42, 0.94)';
        ctx.fillRect(b.x, b.y, b.width, b.height);
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.hp > 1 ? 3 : 2;
        ctx.strokeRect(b.x, b.y, b.width, b.height);
        ctx.fillStyle = b.hitFlash > 0 ? '#0f172a' : b.color;
        ctx.fillText(b.label, b.x + b.width / 2, b.y + b.height / 2);

        if (b.maxHp > 1) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
          ctx.fillRect(b.x + 6, b.y + b.height - 5, b.width - 12, 3);
          ctx.fillStyle = b.color;
          ctx.fillRect(
            b.x + 6,
            b.y + b.height - 5,
            ((b.width - 12) * b.hp) / b.maxHp,
            3,
          );
        }

        if (b.hp < b.maxHp) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(b.x + 14, b.y + 2);
          ctx.lineTo(b.x + 26, b.y + 13);
          ctx.lineTo(b.x + 18, b.y + 24);
          ctx.moveTo(b.x + b.width - 18, b.y + 4);
          ctx.lineTo(b.x + b.width - 28, b.y + 18);
          ctx.stroke();
        }
      }

      for (const pu of powerUps) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(pu.x, pu.y, pu.size, pu.size);
        ctx.strokeStyle = pu.color;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(pu.x, pu.y, pu.size, pu.size);
        ctx.font = '15px sans-serif';
        ctx.fillText(pu.label, pu.x + pu.size / 2, pu.y + pu.size / 2 + 1);
      }

      for (const obs of obstacles) {
        const obsY =
          obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
        ctx.fillStyle = obs.kind === 'ground' ? '#dc2626' : '#9333ea';
        ctx.fillRect(obs.x, obsY, obs.width, obs.height);
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 2;
        ctx.strokeRect(obs.x, obsY, obs.width, obs.height);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(obs.label, obs.x + obs.width / 2, obsY + obs.height / 2);
      }

      for (const m of meteors) {
        if (m.warningTimer > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(m.warnX, 46);
          ctx.lineTo(m.warnX - 240, groundY);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = '#facc15';
          ctx.font = 'bold 18px sans-serif';
          ctx.fillText(`⚠️ ${m.label}`, m.warnX - 20, 56);
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.fillText(m.label, m.x, m.y - m.radius - 10);
          ctx.restore();
        }
      }

      if (boss.active) {
        const shieldX = boss.x - 42;
        for (const sb of boss.shield) {
          if (sb.hp <= 0) continue;
          const sy = boss.y + sb.offsetY;
          ctx.fillStyle = sb.hp === 2 ? '#0ea5e9' : '#38bdf8';
          ctx.fillRect(shieldX, sy, sb.width, sb.height);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.strokeRect(shieldX, sy, sb.width, sb.height);
        }

        ctx.fillStyle = boss.hitFlash > 0 ? '#ffffff' : '#be123c';
        ctx.fillRect(boss.x, boss.y, boss.width, boss.height);
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 3;
        ctx.strokeRect(boss.x, boss.y, boss.width, boss.height);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(boss.x + 14, boss.y + 20, 14, 12);
        ctx.fillRect(boss.x + 54, boss.y + 20, 14, 12);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(boss.x + 18, boss.y + 24, 6, 6);
        ctx.fillRect(boss.x + 58, boss.y + 24, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px ui-monospace, monospace';
        ctx.fillText(
          `MÉGA-ADMIN MK-${boss.tier} (${boss.hp}/${boss.maxHp})`,
          boss.x + boss.width / 2,
          boss.y - 12,
        );

        const barW = 110;
        const barX = boss.x + boss.width / 2 - barW / 2;
        const barY = boss.y - 28;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.fillRect(barX, barY, barW, 10);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(barX, barY, (boss.hp / boss.maxHp) * barW, 10);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(barX, barY, barW, 10);
      }

      for (const shot of playerShots) {
        ctx.fillStyle = shot.color;
        ctx.beginPath();
        ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      for (const bs of bossShots) {
        ctx.fillStyle = bs.color;
        ctx.beginPath();
        ctx.arc(bs.x, bs.y, bs.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px ui-monospace, monospace';
        ctx.fillText(bs.label, bs.x, bs.y);
      }

      drawDino();

      for (const sh of shards) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, sh.life / sh.maxLife);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-sh.w / 2, -sh.h / 2, sh.w, sh.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.font = 'bold 13px ui-monospace, monospace';
      for (const ft of floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
      }
      ctx.globalAlpha = 1;

      // Top-left HUD
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(14, 14, 415, 68);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(14, 14, 415, 68);

      const hearts = '❤️'.repeat(Math.max(0, dino.lives));
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 16px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `LVL ${level}  |  SCORE: ${score}${combo > 1 ? ` 🔥x${combo}` : ''}`,
        28,
        34,
      );

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `VIES: ${hearts || '0'}  |  BEST: ${Math.max(bestScore, score)}  |  BRIQUES: ${stats.total}`,
        28,
        59,
      );

      let badgeX = 14;
      if (dino.hasShield) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('🛡️ PROTECTION', badgeX, 100);
        badgeX += 124;
      }
      if (dino.tripleTimer > 0) {
        ctx.fillStyle = '#facc15';
        ctx.fillText(`⚡ TRIPLE (${Math.ceil(dino.tripleTimer)}s)`, badgeX, 100);
        badgeX += 130;
      }
      if (dino.pierceTimer > 0) {
        ctx.fillStyle = '#f97316';
        ctx.fillText(`🔥 LASER (${Math.ceil(dino.pierceTimer)}s)`, badgeX, 100);
        badgeX += 120;
      }
      if (dino.jammedTimer > 0) {
        ctx.fillStyle = '#c084fc';
        ctx.fillText(`☣️ TIR RALENTI (${Math.ceil(dino.jammedTimer)}s)`, badgeX, 100);
      }

      ctx.textAlign = 'center';
      if (bannerTimer > 0) {
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(bannerText, viewportW / 2, 114);
      }

      ctx.fillStyle = 'rgba(226, 232, 240, 0.82)';
      ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        '↑/W: Saut | ↓/S: Crouch | Espace/Entrée/Clic: Tir | B: Boss | Échap: Retour',
        viewportW / 2,
        viewportH - 22,
      );

      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      update(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', resizeCanvas);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [handleExit, runId]);

  const handleDialogCancel = useCallback(
    (e: React.SyntheticEvent<HTMLDialogElement>) => {
      e.preventDefault();
      handleExit();
    },
    [handleExit],
  );

  const handleDialogClose = useCallback(() => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
  }, []);

  return (
    <div className="casse-site-screen">
      <canvas
        ref={canvasRef}
        className="casse-site-canvas"
        aria-label="Jeu Casse-Site Dino Breaker"
      />

      <div className="casse-site-hud-controls">
        <button
          type="button"
          className="casse-site-hud-btn"
          onClick={handleToggleMute}
          aria-label={isMuted ? 'Activer le son 8-bit' : 'Couper le son 8-bit'}
        >
          {isMuted ? '🔇 Muet' : '🔊 Son'}
        </button>
        <button
          type="button"
          className="casse-site-hud-btn"
          onClick={handleExit}
        >
          ← Retour au site
        </button>
      </div>

      <dialog
        ref={dialogRef}
        className="casse-site-dialog"
        aria-labelledby="casse-site-report-title"
        onCancel={handleDialogCancel}
        onClose={handleDialogClose}
      >
        {report && (
          <div className="casse-site-dialog-body">
            <div className="casse-site-dialog-header">
              <span
                className={`casse-site-badge ${
                  report.outcome === 'victory'
                    ? 'casse-site-badge--victory'
                    : 'casse-site-badge--gameover'
                }`}
              >
                {report.outcome === 'victory'
                  ? '🏆 Victoire — Méga-Admin vaincu'
                  : '💥 Game Over — Système planté'}
              </span>
              <h1
                id="casse-site-report-title"
                className="casse-site-dialog-title"
              >
                Rapport de Démolition
              </h1>
            </div>

            <div className="casse-site-stats-grid">
              <div className="casse-site-stat-box">
                <span className="casse-site-stat-label">Score</span>
                <span className="casse-site-stat-value">{report.score}</span>
              </div>
              <div className="casse-site-stat-box">
                <span className="casse-site-stat-label">Record</span>
                <span className="casse-site-stat-value">
                  {report.bestScore}
                </span>
              </div>
              <div className="casse-site-stat-box">
                <span className="casse-site-stat-label">Niveau / Boss</span>
                <span className="casse-site-stat-value">
                  N{report.levelReached} • 🏆{report.bossesDefeated}
                </span>
              </div>
            </div>

            <div className="casse-site-breakdown">
              <p className="casse-site-breakdown-title">
                Briques détruites ({report.stats.total})
              </p>
              <div className="casse-site-breakdown-pills">
                <span className="casse-site-pill">
                  UI / Composants : {report.stats.ui}
                </span>
                <span className="casse-site-pill">
                  Pubs / Cookies : {report.stats.ads}
                </span>
                <span className="casse-site-pill">
                  Code / CSS : {report.stats.code}
                </span>
                <span className="casse-site-pill">
                  Données / SQL : {report.stats.data}
                </span>
              </div>
            </div>

            <div className="casse-site-dialog-actions">
              <button
                type="button"
                className="casse-site-btn casse-site-btn--secondary"
                onClick={handleExit}
              >
                Retour au site
              </button>
              <button
                type="button"
                className="casse-site-btn casse-site-btn--primary"
                onClick={handleReplay}
                autoFocus
              >
                Rejouer
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
