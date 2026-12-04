import { useCallback, useEffect, useRef, useState } from 'react';
import { RetroSoundEngine } from './soundEffects';
import './casse-site.css';

interface CasseSiteGameProps {
  onClose: () => void;
}

const BEST_SCORE_STORAGE_KEY = 'casse_site_dino_best_score';
const INITIAL_LIVES = 3;
const MAX_LIVES = 3;
const OVERDRIVE_DURATION = 4.5;
const DASH_COOLDOWN = 3.8;
const DASH_ARMOR_DURATION = 0.18;

type GamePhase = 'playing' | 'victory' | 'gameover';
type CharacterGender = 'homme' | 'femme';
type BrickKind = 'ui' | 'ads' | 'code' | 'data';
type PowerUpKind =
  | 'triple'
  | 'shield'
  | 'pierce'
  | 'life'
  | 'wrecking_ball'
  | 'trap_bomb'
  | 'trap_glitch';

interface BrickTemplate {
  label: string;
  kind: BrickKind;
  hp: number;
  minLevel: number;
  color: string;
  sideColor: string;
  explosive?: boolean;
  explosionRadius?: number;
}

interface CrackPoint {
  x: number;
  y: number;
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
  sideColor: string;
  hitFlash: number;
  explosive: boolean;
  explosionRadius: number;
  cracks: CrackPoint[][];
}

interface ProjectileEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  pierce: boolean;
  damage: number;
  label: string;
  explosiveSplash?: number;
}

interface ObstacleEntity {
  kind: 'ground' | 'air';
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  bobPhase: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  armored: boolean;
}

interface MeteorEntity {
  warningTimer: number;
  warnX: number;
  targetLandX: number;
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
  isTrap: boolean;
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
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  color: string;
  sideColor: string;
  points: CrackPoint[];
}

interface ShockwaveEntity {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface GroundCrackEntity {
  x: number;
  y: number;
  width: number;
  life: number;
  maxLife: number;
  offsets: number[];
}

interface WreckingBallState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  timer: number;
  rot: number;
  brickHitCooldown: number;
  bossHitCooldown: number;
}

interface ShatterShard {
  cx: number;
  cy: number;
  polyLocal: CrackPoint[];
  vx: number;
  vy: number;
  vRot: number;
}

interface CrackLine {
  points: CrackPoint[];
}

interface ShatterTransitionState {
  active: boolean;
  elapsed: number;
  duration: number;
  crackDuration: number;
  epicenterX: number;
  epicenterY: number;
  shards: ShatterShard[];
  cracks: CrackLine[];
}

interface LevelPacingConfig {
  maxActiveObstacles: number;
  delayMin: number;
  delayMax: number;
  airChance: number;
  minGapPx: number;
  meteorsEnabled: boolean;
  maxMeteors: number;
  meteorDelayMin: number;
  meteorDelayMax: number;
  trapChance: number;
  waveMinBricks: number;
  waveMaxBricks: number;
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

interface BossPersonality {
  name: string;
  frontColor: string;
  topColor: string;
  sideColor: string;
  borderColor: string;
  eyeColor: string;
  attacks: readonly string[];
  burstCount: number;
}

interface BossState {
  active: boolean;
  tier: number;
  personality: BossPersonality;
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

const BOSS_PERSONALITIES: readonly BossPersonality[] = [
  {
    name: 'MÉGA-ADMIN',
    frontColor: '#be123c',
    topColor: '#fb7185',
    sideColor: '#881337',
    borderColor: '#fda4af',
    eyeColor: '#facc15',
    attacks: ['Ban', '503', 'rm -rf'],
    burstCount: 1,
  },
  {
    name: 'CYBER-PHANTOM',
    frontColor: '#7c3aed',
    topColor: '#c084fc',
    sideColor: '#4c1d95',
    borderColor: '#ddd6fe',
    eyeColor: '#22d3ee',
    attacks: ['XSS', 'SQLi', 'DDoS'],
    burstCount: 2,
  },
  {
    name: 'OVERLORD AI',
    frontColor: '#b45309',
    topColor: '#facc15',
    sideColor: '#78350f',
    borderColor: '#fef08a',
    eyeColor: '#ef4444',
    attacks: ['SEGFAULT', 'PANIC', '418'],
    burstCount: 2,
  },
  {
    name: 'OMEGA CORE',
    frontColor: '#db2777',
    topColor: '#f472b6',
    sideColor: '#831843',
    borderColor: '#fbcfe8',
    eyeColor: '#4ade80',
    attacks: ['KERNEL', 'OVERFLOW', '0xDEAD'],
    burstCount: 3,
  },
];

const BRICK_CATALOG: readonly BrickTemplate[] = [
  { label: '<button>', kind: 'ui', hp: 1, minLevel: 1, color: '#facc15', sideColor: '#a16207' },
  { label: 'Navbar', kind: 'ui', hp: 1, minLevel: 1, color: '#38bdf8', sideColor: '#0369a1' },
  { label: 'Modal UI', kind: 'ui', hp: 1, minLevel: 1, color: '#60a5fa', sideColor: '#1d4ed8' },
  { label: 'Cookie Banner', kind: 'ads', hp: 1, minLevel: 1, color: '#fb923c', sideColor: '#c2410c' },
  { label: 'Cache JSON', kind: 'data', hp: 1, minLevel: 1, color: '#2dd4bf', sideColor: '#0f766e' },
  {
    label: '💥 <script> BOOM',
    kind: 'code',
    hp: 1,
    minLevel: 1,
    color: '#f97316',
    sideColor: '#9a3412',
    explosive: true,
    explosionRadius: 125,
  },
  { label: 'Pop-up Pub', kind: 'ads', hp: 2, minLevel: 2, color: '#f472b6', sideColor: '#be185d' },
  { label: 'CSS !important', kind: 'code', hp: 2, minLevel: 2, color: '#c084fc', sideColor: '#7e22ce' },
  { label: 'Paywall 🔒', kind: 'ads', hp: 2, minLevel: 2, color: '#fb7185', sideColor: '#be123c' },
  { label: 'CORS Error', kind: 'code', hp: 2, minLevel: 2, color: '#f59e0b', sideColor: '#b45309' },
  {
    label: '🧨 rm -rf /*',
    kind: 'code',
    hp: 2,
    minLevel: 2,
    color: '#ef4444',
    sideColor: '#991b1b',
    explosive: true,
    explosionRadius: 130,
  },
  { label: 'node_modules', kind: 'code', hp: 3, minLevel: 3, color: '#a78bfa', sideColor: '#5b21b6' },
  { label: 'SQL Join', kind: 'data', hp: 3, minLevel: 3, color: '#4ade80', sideColor: '#15803d' },
  { label: 'Firewall 🔥', kind: 'code', hp: 3, minLevel: 3, color: '#f97316', sideColor: '#9a3412' },
  { label: 'Docker 🐳', kind: 'data', hp: 4, minLevel: 4, color: '#0ea5e9', sideColor: '#0369a1' },
  { label: 'Serveur Prod', kind: 'data', hp: 4, minLevel: 4, color: '#ef4444', sideColor: '#991b1b' },
];

type FormationType =
  | 'staircase'
  | 'pyramid'
  | 'zigzag'
  | 'arch'
  | 'towers'
  | 'diagonal';

const FORMATIONS: readonly FormationType[] = [
  'staircase',
  'pyramid',
  'zigzag',
  'arch',
  'towers',
  'diagonal',
];

const GROUND_LABELS_L1 = ['404', 'Bug', 'Virus'] as const;
const GROUND_LABELS = ['Erreur 404', 'Bug', 'Virus'] as const;
const ARMORED_LABELS = ['⚡ Firewall', '💣 Mine'] as const;
const AIR_LABELS = ['Spam Bot', 'Phishing'] as const;
const METEOR_LABELS = ['Crash Serveur', 'DDoS'] as const;

function getLevelPacing(level: number, viewportW: number): LevelPacingConfig {
  if (level <= 1) {
    return {
      maxActiveObstacles: 1,
      delayMin: 3.0,
      delayMax: 4.0,
      airChance: 0,
      minGapPx: 420,
      meteorsEnabled: false,
      maxMeteors: 0,
      meteorDelayMin: 4.0,
      meteorDelayMax: 5.0,
      trapChance: 0,
      waveMinBricks: 4,
      waveMaxBricks: 5,
    };
  }
  if (level === 2) {
    return {
      maxActiveObstacles: 2,
      delayMin: 2.1,
      delayMax: 3.0,
      airChance: 0.3,
      minGapPx: 330,
      meteorsEnabled: true,
      maxMeteors: 1,
      meteorDelayMin: 3.0,
      meteorDelayMax: 4.0,
      trapChance: 0.14,
      waveMinBricks: 5,
      waveMaxBricks: 7,
    };
  }
  if (level === 3) {
    return {
      maxActiveObstacles: viewportW > 1200 ? 3 : 2,
      delayMin: 1.7,
      delayMax: 2.45,
      airChance: 0.38,
      minGapPx: 280,
      meteorsEnabled: true,
      maxMeteors: 2,
      meteorDelayMin: 2.4,
      meteorDelayMax: 3.4,
      trapChance: 0.18,
      waveMinBricks: 6,
      waveMaxBricks: 8,
    };
  }
  return {
    maxActiveObstacles: 3,
    delayMin: 1.4,
    delayMax: 2.0,
    airChance: 0.44,
    minGapPx: 245,
    meteorsEnabled: true,
    maxMeteors: 2,
    meteorDelayMin: 2.0,
    meteorDelayMax: 2.9,
    trapChance: 0.22,
    waveMinBricks: 7,
    waveMaxBricks: 9,
  };
}

function getLevelBrickGoal(lvl: number): number {
  if (lvl <= 1) return 20;
  if (lvl === 2) return 28;
  if (lvl === 3) return 32;
  return 34 + (lvl - 4) * 8;
}

function isBossLevel(_lvl: number): boolean {
  return true;
}

function getDifficultyName(level: number): string {
  if (level === 1) return 'FACILE';
  if (level === 2) return 'MOYEN';
  if (level === 3) return 'DIFFICILE';
  return 'HARDCORE';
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

function draw3DBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  depth: number,
  frontFill: string,
  _topFill: string,
  sideFill: string,
  borderColor: string,
  borderWidth = 2,
): void {
  // Fast 3D offset depth block (zero path allocation)
  ctx.fillStyle = sideFill;
  ctx.fillRect(x + depth, y + depth, w, h);

  ctx.fillStyle = frontFill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(x, y, w, h);
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  fill: string,
  stroke?: string,
  lineWidth = 1.5,
): void {
  const r = Math.min(radius, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawVectorHeart(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  filled: boolean,
): void {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.85);
  ctx.bezierCurveTo(cx - s * 1.4, cy - s * 0.05, cx - s * 0.85, cy - s * 1.05, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.85, cy - s * 1.05, cx + s * 1.4, cy - s * 0.05, cx, cy + s * 0.85);
  ctx.closePath();
  if (filled) {
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(51, 65, 85, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function generateBrickCracks(width: number, height: number): CrackPoint[][] {
  const c1: CrackPoint[] = [
    { x: width * (0.16 + Math.random() * 0.08), y: 2 },
    { x: width * (0.24 + Math.random() * 0.08), y: height * 0.45 },
    { x: width * (0.15 + Math.random() * 0.1), y: height - 3 },
  ];
  const c2: CrackPoint[] = [
    { x: width * (0.72 + Math.random() * 0.12), y: 2 },
    { x: width * (0.64 + Math.random() * 0.1), y: height * 0.52 },
    { x: width * (0.78 + Math.random() * 0.08), y: height - 2 },
  ];
  const c3: CrackPoint[] = [
    { x: width * 0.42, y: height * 0.2 },
    { x: width * 0.54, y: height * 0.55 },
    { x: width * 0.46, y: height - 2 },
  ];
  return [c1, c2, c3];
}

function intersectRayWithRect(
  ox: number,
  oy: number,
  angle: number,
  w: number,
  h: number,
): CrackPoint {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = cos > 1e-6 ? (w - ox) / cos : cos < -1e-6 ? -ox / cos : Infinity;
  const ty = sin > 1e-6 ? (h - oy) / sin : sin < -1e-6 ? -oy / sin : Infinity;
  const t = Math.max(1, Math.min(tx, ty));
  return {
    x: Math.max(0, Math.min(w, ox + cos * t)),
    y: Math.max(0, Math.min(h, oy + sin * t)),
  };
}

function buildShatterGeometry(
  ex: number,
  ey: number,
  w: number,
  h: number,
): { shards: ShatterShard[]; cracks: CrackLine[] } {
  const clampedEx = Math.max(24, Math.min(w - 24, ex));
  const clampedEy = Math.max(24, Math.min(h - 24, ey));
  const spokeCount = 10;
  const baseStep = (Math.PI * 2) / spokeCount;

  const angles: number[] = [];
  for (let i = 0; i < spokeCount; i++) {
    angles.push(i * baseStep + (Math.random() - 0.5) * baseStep * 0.36);
  }
  angles.sort((a, b) => a - b);

  const edgePts: CrackPoint[] = [];
  const midPts: CrackPoint[] = [];
  const cracks: CrackLine[] = [];

  for (let i = 0; i < spokeCount; i++) {
    const a = angles[i];
    const edge = intersectRayWithRect(clampedEx, clampedEy, a, w, h);
    edgePts.push(edge);

    const midFactor = 0.34 + Math.random() * 0.14;
    const mid: CrackPoint = {
      x: clampedEx + (edge.x - clampedEx) * midFactor,
      y: clampedEy + (edge.y - clampedEy) * midFactor,
    };
    midPts.push(mid);

    // Jagged radial crack line from epicenter to viewport edge
    const perpX = -Math.sin(a);
    const perpY = Math.cos(a);
    const p1: CrackPoint = {
      x: clampedEx + (edge.x - clampedEx) * 0.22 + perpX * (Math.random() - 0.5) * 14,
      y: clampedEy + (edge.y - clampedEy) * 0.22 + perpY * (Math.random() - 0.5) * 14,
    };
    const p2: CrackPoint = {
      x: clampedEx + (edge.x - clampedEx) * 0.62 + perpX * (Math.random() - 0.5) * 20,
      y: clampedEy + (edge.y - clampedEy) * 0.62 + perpY * (Math.random() - 0.5) * 20,
    };
    cracks.push({
      points: [{ x: clampedEx, y: clampedEy }, p1, mid, p2, edge],
    });
  }

  // Concentric mid-ring crack
  cracks.push({
    points: [...midPts, midPts[0]],
  });

  const rectCorners: CrackPoint[] = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ];
  const cornerInfos = rectCorners.map((c) => {
    let ang = Math.atan2(c.y - clampedEy, c.x - clampedEx);
    while (ang < angles[0]) ang += Math.PI * 2;
    while (ang >= angles[0] + Math.PI * 2) ang -= Math.PI * 2;
    return { pt: c, ang };
  });

  const shards: ShatterShard[] = [];
  const pushShard = (pts: CrackPoint[], speedMult: number) => {
    let cx = 0;
    let cy = 0;
    for (const p of pts) {
      cx += p.x;
      cy += p.y;
    }
    cx /= pts.length;
    cy /= pts.length;
    const dx = cx - clampedEx;
    const dy = cy - clampedEy;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speedOut = (180 + Math.random() * 240) * speedMult;
    shards.push({
      cx,
      cy,
      polyLocal: pts.map((p) => ({ x: p.x - cx, y: p.y - cy })),
      vx: (dx / dist) * speedOut + (Math.random() - 0.5) * 70,
      vy: (dy / dist) * speedOut - 95 - Math.random() * 90,
      vRot: (Math.random() - 0.5) * 5.2,
    });
  };

  for (let i = 0; i < spokeCount; i++) {
    const nextIdx = (i + 1) % spokeCount;
    const a0 = angles[i];
    const a1 = nextIdx === 0 ? angles[0] + Math.PI * 2 : angles[nextIdx];

    // Inner triangular shard
    pushShard([{ x: clampedEx, y: clampedEy }, midPts[i], midPts[nextIdx]], 1.2);

    // Outer polygon shard (including any viewport corners strictly inside sector)
    const betweenCorners = cornerInfos
      .filter((ci) => {
        let ang = ci.ang;
        if (ang < a0) ang += Math.PI * 2;
        return ang > a0 && ang < a1;
      })
      .sort((ca, cb) => {
        const aa = ca.ang < a0 ? ca.ang + Math.PI * 2 : ca.ang;
        const ab = cb.ang < a0 ? cb.ang + Math.PI * 2 : cb.ang;
        return aa - ab;
      })
      .map((ci) => ci.pt);

    pushShard(
      [midPts[i], edgePts[i], ...betweenCorners, edgePts[nextIdx], midPts[nextIdx]],
      0.95,
    );
  }

  return { shards, cracks };
}

export function CasseSiteGame({ onClose }: CasseSiteGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const soundRef = useRef<RetroSoundEngine | null>(null);
  const isMutedRef = useRef(false);
  const touchActionsRef = useRef<{
    jump: () => void;
    setCrouch: (active: boolean) => void;
    dash: () => void;
    shoot: () => void;
  } | null>(null);

  const [started, setStarted] = useState(false);
  const [character, setCharacter] = useState<CharacterGender | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [report, setReport] = useState<GameReport | null>(null);
  const [runId, setRunId] = useState(0);
  const [museumPlayerName, setMuseumPlayerName] = useState<string | null>(() => {
    return window.ChronosAtari?.getSquad()?.localPlayer?.name ?? null;
  });

  useEffect(() => {
    const api = window.ChronosAtari;
    if (!api) return;
    return api.onSquadUpdate((squad) => {
      setMuseumPlayerName(squad.localPlayer?.name ?? null);
    });
  }, []);

  const handleExit = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.returnValue = '';
      dialog.close();
    }
    soundRef.current?.dispose();
    soundRef.current = null;
    setReport(null);
    setCharacter(null);
    setStarted(false);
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

  const handleChangeCharacter = useCallback(() => {
    const dialog = dialogRef.current;
    if (dialog?.open) {
      dialog.returnValue = '';
      dialog.close();
    }
    setReport(null);
    setCharacter(null);
  }, []);

  const handleToggleMute = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.currentTarget.blur();
      if (!soundRef.current) {
        soundRef.current = new RetroSoundEngine();
      }
      const nextMuted = soundRef.current.toggleMute();
      isMutedRef.current = nextMuted;
      setIsMuted(nextMuted);
      canvasRef.current?.focus();
    },
    [],
  );

  useEffect(() => {
    if (report && dialogRef.current && !dialogRef.current.open) {
      dialogRef.current.showModal();
    }
  }, [report]);

  useEffect(() => {
    if (!character) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    // Ensure keyboard focus stays on the canvas so Space/Enter never clicks HUD buttons
    canvas.focus();

    if (!soundRef.current) {
      soundRef.current = new RetroSoundEngine();
    }
    soundRef.current.setMuted(isMutedRef.current);
    const sound = soundRef.current;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Reusable offscreen snapshot canvas for R2 screen-shatter transitions (zero getImageData)
    const snapshotCanvas = document.createElement('canvas');
    const snapshotCtx = snapshotCanvas.getContext('2d', { alpha: false });

    // Pre-measure brick, obstacle & boss-shot label widths once for 60 FPS non-clipping text
    const brickWidthCache = new Map<string, number>();
    ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const tpl of BRICK_CATALOG) {
      brickWidthCache.set(
        tpl.label,
        Math.max(116, Math.ceil(ctx.measureText(tpl.label).width) + 28),
      );
    }

    const labelPillWidthCache = new Map<string, number>();
    ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
    for (const pers of BOSS_PERSONALITIES) {
      for (const atk of pers.attacks) {
        labelPillWidthCache.set(
          atk,
          Math.max(50, Math.ceil(ctx.measureText(atk).width) + 18),
        );
      }
    }

    let BASE_DINO_X = window.innerWidth < 520 ? 44 : 96;
    let viewportW = window.innerWidth;
    let viewportH = window.innerHeight;
    let groundY = Math.max(320, viewportH - 96);
    let skyGrad: CanvasGradient;
    let floorGrad: CanvasGradient;

    const stars: StarEntity[] = [];
    const bricks: BrickEntity[] = [];
    const playerShots: ProjectileEntity[] = [];
    const bossShots: ProjectileEntity[] = [];
    const obstacles: ObstacleEntity[] = [];
    const meteors: MeteorEntity[] = [];
    const powerUps: PowerUpEntity[] = [];
    const particles: ParticleEntity[] = [];
    const shards: ShardEntity[] = [];
    const shockwaves: ShockwaveEntity[] = [];
    const groundCracks: GroundCrackEntity[] = [];
    const floatingTexts: FloatingText[] = [];

    const boss: BossState = {
      active: false,
      tier: 0,
      personality: BOSS_PERSONALITIES[0],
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
      x: BASE_DINO_X,
      y: groundY - 54,
      vy: 0,
      width: 44,
      height: 54,
      onGround: true,
      crouching: false,
      slamming: false,
      legTimer: 0,
      lives: INITIAL_LIVES,
      hasShield: false,
      tripleTimer: 0,
      pierceTimer: 0,
      jammedTimer: 0,
      invulnTimer: 0,
    };

    const wreckingBall: WreckingBallState = {
      active: false,
      x: 0,
      y: 0,
      vx: 440,
      vy: -340,
      radius: 14,
      timer: 0,
      rot: 0,
      brickHitCooldown: 0,
      bossHitCooldown: 0,
    };

    const shatterTransition: ShatterTransitionState = {
      active: false,
      elapsed: 0,
      duration: prefersReducedMotion ? 0.38 : 0.95,
      crackDuration: prefersReducedMotion ? 0.14 : 0.22,
      epicenterX: 0,
      epicenterY: 0,
      shards: [],
      cracks: [],
    };

    let pendingSnapshotResize = false;

    const getBossTargetX = () =>
      Math.max(Math.min(240, viewportW - boss.width - 20), viewportW - 155);

    const resizeCanvas = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
      BASE_DINO_X = viewportW < 520 ? 44 : 96;
      groundY =
        viewportW <= 900
          ? Math.max(240, viewportH - 120)
          : Math.max(320, viewportH - 96);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (!shatterTransition.active) {
        snapshotCanvas.width = canvas.width;
        snapshotCanvas.height = canvas.height;
        pendingSnapshotResize = false;
      } else {
        pendingSnapshotResize = true;
      }

      skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
      skyGrad.addColorStop(0, '#040712');
      skyGrad.addColorStop(1, '#0f172a');

      floorGrad = ctx.createLinearGradient(0, groundY, 0, viewportH);
      floorGrad.addColorStop(0, '#0c152b');
      floorGrad.addColorStop(1, '#040711');

      if (dino.onGround) {
        dino.y = groundY - dino.height;
      }
      if (boss.active) {
        boss.x = getBossTargetX();
      }
    };
    resizeCanvas();

    for (let i = 0; i < 28; i++) {
      stars.push({
        x: Math.random() * viewportW,
        y: Math.random() * (groundY - 40),
        size: 1 + Math.random() * 2.2,
        speedFactor: 0.08 + Math.random() * 0.25,
        alpha: 0.25 + Math.random() * 0.6,
      });
    }

    let phase: GamePhase = 'playing';
    let score = 0;
    let level = 1;
    let levelBricksBroken = 0;
    let levelBrickGoal = getLevelBrickGoal(1);
    let bossDefeatedThisLevel = false;
    let bossesDefeated = 0;
    let bestScore = readBestScore();
    const initialRecord = bestScore;
    let recordBrokenThisRun = false;
    let recordBurstTimer = 0;
    let recordBurstPopped = false;
    let combo = 0;
    let maxCombo = 0;
    let comboTimer = 0;
    let elapsed = 0;
    let speed = 265;
    let shootCooldown = 0;
    let obstacleSpawnTimer = 2.2;
    let meteorSpawnTimer = 3.2;
    let waveSpawnTimer = 0.1;
    let bossWaveTimer = 4.5;
    let formationIndex = 0;
    let shakeTimer = 0;
    let shakeIntensity = 0;
    let hitStopTimer = 0;
    let takssirMeter = 0;
    let takssirTimer = 0;
    let dashTimer = 0;
    let dashArmorTimer = 0;
    let dashCooldown = 0;
    let bannerText = 'NIVEAU 1 (FACILE) — OBJECTIF: 20 BRIQUES !';
    let bannerTimer = 2.6;
    let rafId = 0;

    const stats: BrickStats = { ui: 0, ads: 0, code: 0, data: 0, total: 0 };
    const keysDown = new Set<string>();

    const triggerShake = (duration: number, intensity: number) => {
      if (prefersReducedMotion) return;
      shakeTimer = Math.max(shakeTimer, duration);
      shakeIntensity = Math.max(shakeIntensity, intensity);
    };

    const addFloatingText = (x: number, y: number, text: string, color: string) => {
      if (floatingTexts.length >= 12) floatingTexts.shift();
      floatingTexts.push({
        x,
        y,
        vy: -55,
        life: 0.85,
        maxLife: 0.85,
        text,
        color,
      });
    };

    const addShockwave = (x: number, y: number, maxRadius: number, color: string) => {
      if (shockwaves.length >= 8) shockwaves.shift();
      shockwaves.push({
        x,
        y,
        radius: 16,
        maxRadius,
        life: 0.36,
        maxLife: 0.36,
        color,
      });
    };

    const addGroundCrack = (x: number, width: number) => {
      if (groundCracks.length >= 8) groundCracks.shift();
      groundCracks.push({
        x,
        y: groundY,
        width,
        life: 2.2,
        maxLife: 2.2,
        offsets: [
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 12,
        ],
      });
    };

    const spawnParticles = (
      px: number,
      py: number,
      color: string,
      count: number,
    ) => {
      const cappedCount = Math.min(count, 10);
      for (let i = 0; i < cappedCount; i++) {
        if (particles.length >= 48) particles.shift();
        const angle = Math.random() * Math.PI * 2;
        const mag = 75 + Math.random() * 220;
        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag - 50,
          size: 3 + Math.random() * 4,
          life: 0.3 + Math.random() * 0.25,
          maxLife: 0.55,
          color,
        });
      }
    };

    const spawnAngularShards = (
      cx: number,
      cy: number,
      w: number,
      h: number,
      color: string,
      sideColor: string,
      count = 5,
    ) => {
      const shardCount = Math.min(6, Math.max(5, count));
      for (let i = 0; i < shardCount; i++) {
        if (shards.length >= 36) shards.shift();
        const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const sx = cx + (Math.random() - 0.5) * w * 0.55;
        const sy = cy + (Math.random() - 0.5) * h * 0.45;
        const rBase = 7 + Math.random() * 6;
        const verts = i % 2 === 0 ? 3 : 4;
        const points: CrackPoint[] = [];
        for (let v = 0; v < verts; v++) {
          const va = (v / verts) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const vr = rBase * (0.65 + Math.random() * 0.6);
          points.push({ x: Math.cos(va) * vr, y: Math.sin(va) * vr });
        }
        shards.push({
          x: sx,
          y: sy,
          vx: Math.cos(angle) * (110 + Math.random() * 140) - speed * 0.12,
          vy: -110 - Math.random() * 150,
          rot: (Math.random() - 0.5) * 0.8,
          vRot: (Math.random() - 0.5) * 14,
          life: 0.55 + Math.random() * 0.22,
          maxLife: 0.77,
          color,
          sideColor,
          points,
        });
      }
    };

    const addTakssir = (baseAmount: number) => {
      if (takssirTimer > 0) return;
      const comboScale = 1 + Math.min(0.25, combo * 0.02);
      takssirMeter = Math.min(100, takssirMeter + baseAmount * comboScale);
      if (takssirMeter >= 100) {
        takssirMeter = 0;
        takssirTimer = OVERDRIVE_DURATION;
        sound.playTakssirActivate();
        triggerShake(0.22, 7);
        spawnParticles(
          dino.x + dino.width / 2,
          dino.y + dino.height / 2,
          '#f97316',
          18,
        );
        addFloatingText(
          dino.x + 20,
          dino.y - 24,
          '💥 TAKSSIR OVERDRIVE !',
          '#f97316',
        );
      }
    };

    const spawnBrickWave = (): boolean => {
      const maxExistingRight = bricks.reduce(
        (max, b) => Math.max(max, b.x + b.width),
        0,
      );
      if (maxExistingRight > viewportW - 40) {
        return false;
      }

      const pacing = getLevelPacing(level, viewportW);
      const available = BRICK_CATALOG.filter((b) => b.minLevel <= level);
      const formation = FORMATIONS[formationIndex % FORMATIONS.length];
      formationIndex += 1;

      const startX = Math.max(viewportW + 50, maxExistingRight + 60);
      const compactTopOffset = viewportW < 700 ? 48 : 0;
      const brickHeight = 32;
      const rowH = 48;
      const maxBrickBottom = groundY - 72;
      const topMin = Math.max(
        120,
        Math.min(
          Math.max(182 + compactTopOffset, groundY - 265),
          maxBrickBottom - brickHeight,
        ),
      );
      const colW = 168;
      const maxValidRow = Math.max(
        0,
        Math.floor((maxBrickBottom - brickHeight - topMin) / rowH),
      );

      const slots: Array<{ c: number; r: number }> = [];
      if (formation === 'staircase') {
        for (let c = 0; c < 4; c++) {
          for (let r = 0; r <= c % 3; r++) slots.push({ c, r });
        }
      } else if (formation === 'pyramid') {
        slots.push(
          { c: 0, r: 2 },
          { c: 1, r: 1 },
          { c: 1, r: 2 },
          { c: 2, r: 0 },
          { c: 2, r: 1 },
          { c: 2, r: 2 },
          { c: 3, r: 1 },
          { c: 3, r: 2 },
        );
      } else if (formation === 'zigzag') {
        for (let c = 0; c < 4; c++) {
          slots.push({ c, r: c % 2 === 0 ? 0 : 1 });
          slots.push({ c, r: c % 2 === 0 ? 2 : 3 });
        }
      } else if (formation === 'arch') {
        slots.push(
          { c: 0, r: 1 },
          { c: 0, r: 2 },
          { c: 1, r: 0 },
          { c: 2, r: 0 },
          { c: 3, r: 1 },
          { c: 3, r: 2 },
        );
      } else if (formation === 'towers') {
        for (let r = 0; r < 3; r++) {
          slots.push({ c: 0, r }, { c: 2, r }, { c: 3, r: Math.min(2, r + 1) });
        }
      } else {
        for (let c = 0; c < 4; c++) {
          slots.push({ c, r: c % 3 }, { c, r: (c + 1) % 3 });
        }
      }

      const targetCount = boss.active
        ? 4
        : pacing.waveMinBricks +
          Math.floor(
            Math.random() * (pacing.waveMaxBricks - pacing.waveMinBricks + 1),
          );

      const finalSlots: Array<{ c: number; r: number }> = [];
      const usedSlots = new Set<string>();
      for (const s of slots) {
        if (finalSlots.length >= targetCount) break;
        const clampedR = Math.min(s.r, maxValidRow);
        const key = `${s.c}:${clampedR}`;
        if (!usedSlots.has(key)) {
          usedSlots.add(key);
          finalSlots.push({ c: s.c, r: clampedR });
        }
      }

      if (finalSlots.length < targetCount) {
        for (let r = 0; r <= maxValidRow && finalSlots.length < targetCount; r++) {
          for (let c = 0; c < 4 && finalSlots.length < targetCount; c++) {
            const key = `${c}:${r}`;
            if (!usedSlots.has(key)) {
              usedSlots.add(key);
              finalSlots.push({ c, r });
            }
          }
        }
      }

      for (const slot of finalSlots) {
        const tpl = available[Math.floor(Math.random() * available.length)];
        const brickWidth = brickWidthCache.get(tpl.label) ?? 124;
        bricks.push({
          x: startX + slot.c * colW,
          y: topMin + slot.r * rowH,
          width: brickWidth,
          height: brickHeight,
          label: tpl.label,
          kind: tpl.kind,
          hp: tpl.hp,
          maxHp: tpl.hp,
          color: tpl.color,
          sideColor: tpl.sideColor,
          hitFlash: 0,
          explosive: Boolean(tpl.explosive),
          explosionRadius: tpl.explosionRadius ?? 125,
          cracks: generateBrickCracks(brickWidth, brickHeight),
        });
      }
      return true;
    };

    const spawnPowerUp = (kind: PowerUpKind, x: number, y: number) => {
      if (kind === 'shield') {
        powerUps.push({
          kind: 'shield',
          x,
          y,
          vy: 155,
          size: 26,
          label: '🛡️',
          color: '#38bdf8',
          isTrap: false,
        });
      } else if (kind === 'pierce') {
        powerUps.push({
          kind: 'pierce',
          x,
          y,
          vy: 155,
          size: 26,
          label: '🔥',
          color: '#f97316',
          isTrap: false,
        });
      } else if (kind === 'triple') {
        powerUps.push({
          kind: 'triple',
          x,
          y,
          vy: 155,
          size: 26,
          label: '⚡',
          color: '#facc15',
          isTrap: false,
        });
      } else if (kind === 'wrecking_ball') {
        powerUps.push({
          kind: 'wrecking_ball',
          x,
          y,
          vy: 150,
          size: 28,
          label: '🔨',
          color: '#fbbf24',
          isTrap: false,
        });
      } else if (kind === 'life') {
        powerUps.push({
          kind: 'life',
          x,
          y,
          vy: 150,
          size: 26,
          label: '❤️',
          color: '#f43f5e',
          isTrap: false,
        });
      } else if (kind === 'trap_bomb') {
        powerUps.push({
          kind: 'trap_bomb',
          x,
          y,
          vy: 165,
          size: 28,
          label: '💣',
          color: '#ef4444',
          isTrap: true,
        });
      } else {
        powerUps.push({
          kind: 'trap_glitch',
          x,
          y,
          vy: 160,
          size: 28,
          label: '☣️',
          color: '#a855f7',
          isTrap: true,
        });
      }
    };

    const hasNearbyObstacle = () =>
      obstacles.some((o) => o.x > dino.x - 40 && o.x < dino.x + 280);

    const maybeDropPowerUp = (brokenBrick: BrickEntity, currentCombo: number) => {
      const cx = brokenBrick.x + brokenBrick.width / 2;
      const cy = brokenBrick.y + brokenBrick.height / 2;
      const pacing = getLevelPacing(level, viewportW);

      const pickCombatPowerUp = (): PowerUpKind => {
        const r = Math.random();
        if (r < 0.32) return 'wrecking_ball';
        if (r < 0.66) return 'triple';
        return 'pierce';
      };

      // Tightened Power-Ups: 9x combo OR 16% on 2+ HP bricks OR 5% on 1 HP bricks
      if (currentCombo > 0 && currentCombo % 9 === 0) {
        if (!dino.hasShield && Math.random() < 0.2) {
          spawnPowerUp('shield', cx, cy);
        } else {
          spawnPowerUp(
            currentCombo % 27 === 0 ? 'wrecking_ball' : pickCombatPowerUp(),
            cx,
            cy,
          );
        }
        return;
      }

      const powerChance = brokenBrick.maxHp >= 2 ? 0.16 : 0.05;
      if (Math.random() < powerChance) {
        if (!dino.hasShield && Math.random() < 0.2) {
          spawnPowerUp('shield', cx, cy);
        } else {
          spawnPowerUp(pickCombatPowerUp(), cx, cy);
        }
        return;
      }

      // Shootable traps (Level 2+, up to 2 in L3+, never near obstacles)
      const maxTraps = level >= 3 ? 2 : 1;
      if (
        !boss.active &&
        pacing.trapChance > 0 &&
        !hasNearbyObstacle() &&
        powerUps.filter((p) => p.isTrap).length < maxTraps &&
        Math.random() < pacing.trapChance
      ) {
        spawnPowerUp(Math.random() < 0.55 ? 'trap_bomb' : 'trap_glitch', cx, cy);
      }
    };

    const destroyObstacleAt = (idx: number, bonusLabel = '+60 TAKSSIR !') => {
      const obs = obstacles[idx];
      if (!obs) return;
      const obsY =
        obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
      const cx = obs.x + obs.width / 2;
      const cy = obsY + obs.height / 2;
      const fillCol = obs.armored
        ? '#facc15'
        : obs.kind === 'ground'
          ? '#f87171'
          : '#c084fc';
      const sideCol = obs.armored
        ? '#991b1b'
        : obs.kind === 'ground'
          ? '#991b1b'
          : '#6b21a8';

      score += 60;
      addTakssir(5);
      sound.playBrickBreak(combo);
      triggerShake(0.12, 5);
      spawnAngularShards(cx, cy, obs.width, obs.height, fillCol, sideCol, 5);
      spawnParticles(cx, cy, fillCol, 10);
      addFloatingText(cx, obsY - 10, bonusLabel, fillCol);
      obstacles.splice(idx, 1);
    };

    const processBrickDestructions = (
      initialExplosions: Array<{
        x: number;
        y: number;
        radius: number;
        depth: number;
      }> = [],
    ) => {
      const explosionQueue = [...initialExplosions];

      const sweepDeadBricks = (_fromChain: boolean, depth: number) => {
        for (let idx = bricks.length - 1; idx >= 0; idx--) {
          const b = bricks[idx];
          if (b.hp > 0) continue;

          combo += 1;
          comboTimer = 2.5;
          if (combo > maxCombo) maxCombo = combo;
          const mult = Math.min(4, 1 + Math.floor((combo - 1) / 4));
          const basePts = b.explosive ? 140 : b.maxHp >= 2 ? 120 : 80;
          const pts = basePts * mult;
          score += pts;
          stats[b.kind] += 1;
          stats.total += 1;
          levelBricksBroken += 1;

          const cx = b.x + b.width / 2;
          const cy = b.y + b.height / 2;

          sound.playBrickBreak(combo);
          triggerShake(b.explosive ? 0.16 : 0.11, b.explosive ? 6 : 5);
          if (b.maxHp >= 2 || b.explosive) {
            hitStopTimer = Math.max(hitStopTimer, 0.02);
          }

          spawnAngularShards(cx, cy, b.width, b.height, b.color, b.sideColor, 6);
          spawnParticles(cx, cy, b.color, 10);
          addFloatingText(
            cx,
            b.y,
            mult > 1 ? `+${pts} (x${mult})` : `+${pts}`,
            b.color,
          );
          addTakssir(4);
          maybeDropPowerUp(b, combo);

          if (b.explosive && depth < 5) {
            explosionQueue.push({
              x: cx,
              y: cy,
              radius: b.explosionRadius,
              depth: depth + 1,
            });
          }

          bricks.splice(idx, 1);
        }
      };

      sweepDeadBricks(false, 0);

      while (explosionQueue.length > 0) {
        const exp = explosionQueue.shift();
        if (!exp) break;

        sound.playChainBlast();
        triggerShake(0.2, 8);
        hitStopTimer = Math.max(hitStopTimer, 0.022);
        addShockwave(exp.x, exp.y, exp.radius, '#fb923c');
        spawnParticles(exp.x, exp.y, '#facc15', 10);

        for (const other of bricks) {
          if (other.hp <= 0) continue;
          const ox = other.x + other.width / 2;
          const oy = other.y + other.height / 2;
          const dist = Math.hypot(ox - exp.x, oy - exp.y);
          if (dist <= exp.radius) {
            other.hp -= 2;
            other.hitFlash = 0.12;
          }
        }
        sweepDeadBricks(true, exp.depth);

        for (let oi = obstacles.length - 1; oi >= 0; oi--) {
          const obs = obstacles[oi];
          const obsY =
            obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
          const ox = obs.x + obs.width / 2;
          const oy = obsY + obs.height / 2;
          if (Math.hypot(ox - exp.x, oy - exp.y) <= exp.radius) {
            destroyObstacleAt(oi, '+60 CHAÎNE !');
          }
        }
      }
    };

    const advanceToLevel = (targetLevel: number, customBanner?: string) => {
      // Snapshot current frame BEFORE modifying world state
      if (snapshotCtx && canvas.width > 0 && canvas.height > 0) {
        snapshotCtx.setTransform(1, 0, 0, 1, 0, 0);
        snapshotCtx.drawImage(canvas, 0, 0);
      }

      const ex = dino.x + dino.width / 2;
      const ey = dino.y + dino.height / 2;
      const geom = buildShatterGeometry(ex, ey, viewportW, viewportH);

      shatterTransition.active = true;
      shatterTransition.elapsed = 0;
      shatterTransition.duration = prefersReducedMotion ? 0.38 : 0.95;
      shatterTransition.crackDuration = prefersReducedMotion ? 0.14 : 0.22;
      shatterTransition.epicenterX = ex;
      shatterTransition.epicenterY = ey;
      shatterTransition.shards = geom.shards;
      shatterTransition.cracks = geom.cracks;

      // Clear active hazards and grant safe transition invulnerability
      bossShots.length = 0;
      meteors.length = 0;
      obstacles.length = 0;
      playerShots.length = 0;
      bricks.length = 0;
      dashTimer = 0;
      dashArmorTimer = 0;
      dino.x = BASE_DINO_X;
      dino.slamming = false;
      dino.invulnTimer = Math.max(dino.invulnTimer, 1.05);
      obstacleSpawnTimer = 1.6;
      meteorSpawnTimer = 2.2;

      level = targetLevel;
      levelBricksBroken = 0;
      levelBrickGoal = getLevelBrickGoal(level);
      bossDefeatedThisLevel = false;

      spawnBrickWave();
      waveSpawnTimer = 2.4;

      if (customBanner) {
        bannerText = customBanner;
        bannerTimer = 3.2;
      } else if (level === 2) {
        bannerText = `🦖 NV.2 — MÉTÉORITES & PARE-FEUX ! (OBJECTIF: ${levelBrickGoal})`;
        bannerTimer = 2.9;
      } else if (level === 3) {
        bannerText = `🦖 NV.3 — DINO APEX TIR x2 + BOSS ! (OBJECTIF: ${levelBrickGoal})`;
        bannerTimer = 2.9;
      } else {
        bannerText = `🦖 NV.${level} — HYPER DINO ! (OBJECTIF: ${levelBrickGoal})`;
        bannerTimer = 2.9;
      }

      sound.playScreenShatter();
    };

    const findKeyboardTarget = (
      startX: number,
      startY: number,
    ): { x: number; y: number; isThreat: boolean } | null => {
      // Priority 1: Immediate threats (obstacles & traps) approaching Dino
      let closestThreat: { x: number; y: number; dist: number } | null = null;
      const threatHorizon = dino.x + 360;

      for (const obs of obstacles) {
        if (obs.x + obs.width <= startX + 6 || obs.x > threatHorizon) continue;
        const ox = obs.x + obs.width / 2;
        const oy =
          (obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y) +
          obs.height / 2;
        const dist = obs.x - startX;
        if (!closestThreat || dist < closestThreat.dist) {
          const leadTime = Math.min(0.18, Math.max(0.03, dist / 920));
          closestThreat = {
            x: ox - speed * leadTime,
            y: oy,
            dist,
          };
        }
      }

      for (const pu of powerUps) {
        if (!pu.isTrap) continue;
        if (pu.x + pu.size <= startX + 6 || pu.x > threatHorizon) continue;
        const dist = pu.x - startX;
        if (!closestThreat || dist < closestThreat.dist) {
          closestThreat = {
            x: pu.x + pu.size / 2,
            y: pu.y + pu.size / 2,
            dist,
          };
        }
      }

      if (closestThreat) {
        return { x: closestThreat.x, y: closestThreat.y, isThreat: true };
      }

      // Priority 2: Bricks & Boss when path ahead is clear
      let bestBrick: BrickEntity | null = null;
      let bestDist = Infinity;

      for (const b of bricks) {
        if (b.x + b.width <= startX + 12 || b.x > viewportW - 8) continue;
        const bx = b.x + b.width / 2;
        const by = b.y + b.height / 2;
        const dist = (bx - startX) + Math.abs(by - startY) * 0.35;
        if (dist < bestDist) {
          bestDist = dist;
          bestBrick = b;
        }
      }

      if (boss.active) {
        const shieldX = boss.x - 42;
        for (const sb of boss.shield) {
          if (sb.hp <= 0) continue;
          const sx = shieldX + sb.width / 2;
          const sy = boss.y + sb.offsetY + sb.height / 2;
          const dist = (sx - startX) + Math.abs(sy - startY) * 0.35;
          if (!bestBrick || dist < bestDist) {
            return { x: sx, y: sy, isThreat: false };
          }
        }
        const bossCx = boss.x + boss.width / 2;
        const bossCy = boss.y + boss.height / 2;
        if (!bestBrick || bossCx - startX < bestDist) {
          return { x: bossCx, y: bossCy, isThreat: false };
        }
      }

      if (bestBrick) {
        const leadTime = Math.min(0.22, Math.max(0.05, (bestBrick.x - startX) / 920));
        return {
          x: bestBrick.x + bestBrick.width / 2 - speed * 0.42 * leadTime,
          y: bestBrick.y + bestBrick.height / 2,
          isThreat: false,
        };
      }

      return null;
    };

    const fireShot = (targetX?: number, targetY?: number) => {
      if (phase !== 'playing' || shatterTransition.active || shootCooldown > 0) {
        return;
      }

      const startX = dino.x + dino.width + 6;
      const startY = dino.y + dino.height * 0.42;
      const isPierce = dino.pierceTimer > 0;
      const isOverdrive = takssirTimer > 0;
      const baseDamage = level >= 3 ? 2 : 1;
      const shotColor = isOverdrive
        ? '#f97316'
        : isPierce
          ? '#fb923c'
          : level >= 4
            ? '#ec4899'
            : level === 3
              ? '#facc15'
              : '#38bdf8';

      let baseAngle = 0;
      if (targetX !== undefined && targetY !== undefined) {
        const dx = Math.max(80, targetX - startX);
        const dy = targetY - startY;
        baseAngle = Math.atan2(dy, dx);
      } else {
        const autoTarget = findKeyboardTarget(startX, startY);
        if (autoTarget) {
          const dx = Math.max(40, autoTarget.x - startX);
          const dy = autoTarget.y - startY;
          baseAngle = Math.atan2(dy, dx);
        }
      }

      const speedShot = level >= 3 ? 980 : 920;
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
          radius: isOverdrive ? 9 : isPierce || level >= 3 ? 8 : 6,
          color: shotColor,
          pierce: isPierce,
          damage: baseDamage + (isPierce ? 1 : 0) + (isOverdrive ? 1 : 0),
          label: '',
          explosiveSplash: isOverdrive ? 72 : 0,
        });
      });

      const baseCd = Math.max(0.1, 0.14 - (level - 1) * 0.015);
      shootCooldown = dino.jammedTimer > 0 ? 0.38 : baseCd;
      sound.playShoot();
      spawnParticles(startX, startY, shotColor, 3);
    };

    const handleBossDefeated = () => {
      boss.active = false;
      bossDefeatedThisLevel = true;
      bossesDefeated += 1;
      const bonus = 600 * boss.tier;
      score += bonus;
      const healed = dino.lives < INITIAL_LIVES;
      if (healed) {
        dino.lives += 1;
      }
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
        healed ? `+${bonus} • +1 ❤️ !` : `+${bonus} !`,
        '#4ade80',
      );
      window.ChronosAtari?.submitScore(score);
      window.ChronosAtari?.emitEvent('boss_defeated', {
        level,
        boss: boss.personality.name,
        score,
      });
      advanceToLevel(
        level + 1,
        `🏆 ${boss.personality.name} VAINCU ! ÉVOLUTION NV.${level + 1} !`,
      );
    };

    const spawnBoss = () => {
      if (boss.active || phase !== 'playing' || shatterTransition.active) return;
      boss.active = true;
      boss.tier += 1;
      boss.personality =
        BOSS_PERSONALITIES[(boss.tier - 1) % BOSS_PERSONALITIES.length];
      const bossHp = 8 + level * 4;
      const shieldHp = level <= 1 ? 1 : 2 + Math.floor(level / 3);
      boss.x = getBossTargetX();
      boss.y = groundY - 155;
      boss.maxHp = bossHp;
      boss.hp = bossHp;
      boss.attackTimer = Math.max(0.75, 1.3 - boss.tier * 0.08);
      boss.hitFlash = 0;
      bossWaveTimer = 4.5;
      boss.shield.forEach((s) => {
        s.maxHp = shieldHp;
        s.hp = shieldHp;
      });
      bannerText = `⚠️ BOSS ${boss.personality.name} MK-${boss.tier} (${bossHp} HP) !`;
      bannerTimer = 2.8;
      sound.playMeteorAlert();
      triggerShake(0.24, 8);
    };

    const finishGame = (outcome: 'victory' | 'gameover') => {
      if (phase !== 'playing') return;
      phase = outcome;
      if (outcome === 'victory') {
        sound.playVictory();
      } else {
        sound.playGameOver();
      }
      spawnParticles(
        dino.x + dino.width / 2,
        dino.y + dino.height / 2,
        outcome === 'victory' ? '#4ade80' : '#ef4444',
        32,
      );

      if (score > bestScore) {
        bestScore = score;
        writeBestScore(bestScore);
      }

      window.ChronosAtari?.submitScore(score);
      window.ChronosAtari?.emitEvent(outcome, {
        score,
        level,
        bossesDefeated,
      });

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
        dino.invulnTimer = 0.5;
        sound.playBrickBreak(combo);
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
        dino.invulnTimer = 1.05;
        sound.playBossHit();
        triggerShake(0.2, 8);
        spawnParticles(
          dino.x + dino.width / 2,
          dino.y + dino.height / 2,
          '#ef4444',
          14,
        );
        addFloatingText(
          dino.x,
          dino.y - 16,
          `-1 VIE (${dino.lives} rest.)`,
          '#f87171',
        );
        return;
      }

      finishGame('gameover');
    };

    let touchCrouch = false;

    const triggerJump = () => {
      if (phase !== 'playing' || shatterTransition.active) return;
      if (dino.onGround) {
        dino.vy = -785;
        dino.onGround = false;
        dino.crouching = false;
        dino.slamming = false;
        sound.playJump();
        spawnParticles(dino.x + 18, groundY, '#94a3b8', 5);
      }
    };

    const triggerDash = () => {
      if (phase !== 'playing' || shatterTransition.active) return;
      if (dashCooldown <= 0 && dashTimer <= 0) {
        dashTimer = 0.22;
        dashArmorTimer = DASH_ARMOR_DURATION;
        dashCooldown = DASH_COOLDOWN;
        sound.playTakssirActivate();
        triggerShake(0.14, 6);
        spawnParticles(dino.x, dino.y + dino.height / 2, '#facc15', 10);
        addFloatingText(dino.x + 16, dino.y - 16, '⚡ SMASH DASH !', '#facc15');
      }
    };

    touchActionsRef.current = {
      jump: triggerJump,
      setCrouch: (active: boolean) => {
        touchCrouch = active;
      },
      dash: triggerDash,
      shoot: () => fireShot(),
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        handleExit();
        return;
      }
      if (phase !== 'playing' || shatterTransition.active) return;
      const code = e.code;
      const key = e.key.toLowerCase();

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'Space' ||
        code === 'Enter' ||
        key === ' '
      ) {
        e.preventDefault();
      }

      keysDown.add(code);

      if (code === 'ArrowUp' || key === 'w') {
        triggerJump();
      }

      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
        triggerDash();
      }

      if (code === 'Space' || code === 'Enter') {
        fireShot();
      }

      if (key === 'b' && !boss.active) {
        spawnBoss();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
      }
      keysDown.delete(e.code);
    };

    const onCanvasPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || phase !== 'playing' || shatterTransition.active) return;
      canvas.focus();
      const rect = canvas.getBoundingClientRect();
      fireShot(e.clientX - rect.left, e.clientY - rect.top);
    };

    const onWindowBlur = () => {
      keysDown.clear();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        keysDown.clear();
      } else {
        lastTime = performance.now();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', resizeCanvas);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    canvas.addEventListener('pointerdown', onCanvasPointerDown);

    let lastTime = performance.now();

    const updateAmbient = (dt: number) => {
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

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        if (sw.life <= 0) {
          shockwaves.splice(i, 1);
        } else {
          const progress = 1 - sw.life / sw.maxLife;
          sw.radius = 16 + (sw.maxRadius - 16) * progress;
        }
      }

      for (let i = groundCracks.length - 1; i >= 0; i--) {
        const gc = groundCracks[i];
        gc.life -= dt;
        gc.x -= speed * 0.65 * dt;
        if (gc.life <= 0 || gc.x + gc.width < -20) {
          groundCracks.splice(i, 1);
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
    };

    const update = (dt: number) => {
      updateAmbient(dt);
      if (shakeTimer > 0) shakeTimer -= dt;

      if (shatterTransition.active) {
        shatterTransition.elapsed += dt;
        if (shatterTransition.elapsed >= shatterTransition.duration) {
          shatterTransition.active = false;
          if (pendingSnapshotResize) {
            snapshotCanvas.width = canvas.width;
            snapshotCanvas.height = canvas.height;
            pendingSnapshotResize = false;
          }
        }
        return;
      }

      if (phase !== 'playing') return;

      if (hitStopTimer > 0) {
        hitStopTimer -= dt;
        return;
      }

      elapsed += dt;

      // Persist new best score live & trigger Dino Grow + Burst celebration when beating cached record
      if (score > bestScore) {
        bestScore = score;
        writeBestScore(bestScore);
      }
      if (initialRecord > 0 && !recordBrokenThisRun && score > initialRecord) {
        recordBrokenThisRun = true;
        recordBurstTimer = prefersReducedMotion ? 0.6 : 1.25;
        recordBurstPopped = false;
        dino.invulnTimer = Math.max(dino.invulnTimer, 2.0);
        bannerText = `🏆 RECORD BATTU ! (${score} PTS)`;
        bannerTimer = 3.2;
        sound.playTakssirActivate();
        addFloatingText(dino.x + 18, dino.y - 24, '🏆 RECORD BATTU !', '#facc15');
        window.ChronosAtari?.submitScore(score);
        window.ChronosAtari?.emitEvent('record_broken', { score });
      }
      if (recordBurstTimer > 0) {
        recordBurstTimer = Math.max(0, recordBurstTimer - dt);
        if (recordBurstTimer <= 0.7 && !recordBurstPopped) {
          recordBurstPopped = true;
          sound.playScreenShatter();
          sound.playVictory();
          triggerShake(0.28, 10);
          const burstCx = dino.x + dino.width / 2;
          const burstCy = dino.y - dino.height * 0.4;
          addShockwave(burstCx, burstCy, 220, '#facc15');
          spawnParticles(burstCx, burstCy, '#4ade80', 22);
          spawnParticles(burstCx, burstCy, '#facc15', 18);
          for (let si = 0; si < 10; si++) {
            if (shards.length >= 36) shards.shift();
            const angle = (Math.PI * 2 * si) / 10 + (Math.random() - 0.5) * 0.3;
            const mag = 170 + Math.random() * 190;
            shards.push({
              x: burstCx,
              y: burstCy,
              vx: Math.cos(angle) * mag,
              vy: Math.sin(angle) * mag - 120,
              rot: Math.random() * Math.PI,
              vRot: (Math.random() - 0.5) * 16,
              life: 0.75 + Math.random() * 0.25,
              maxLife: 1.0,
              color: si % 2 === 0 ? '#4ade80' : '#facc15',
              sideColor: si % 2 === 0 ? '#15803d' : '#a16207',
              points: [
                { x: -11, y: -7 },
                { x: 10, y: -9 },
                { x: 12, y: 7 },
                { x: -7, y: 9 },
              ],
            });
          }
          addFloatingText(
            dino.x + 20,
            dino.y - 72,
            '💥 NOUVEAU RECORD !',
            '#facc15',
          );
        }
      }

      // Explicit per-level destruction goal progression + Boss gate on Boss levels
      if (levelBricksBroken >= levelBrickGoal) {
        if (isBossLevel(level) && !boss.active && !bossDefeatedThisLevel) {
          spawnBoss();
        } else if (!boss.active && (!isBossLevel(level) || bossDefeatedThisLevel)) {
          advanceToLevel(level + 1);
          return;
        }
      }

      speed = Math.min(760, 265 + (level - 1) * 85 + elapsed * 3.2);

      if (shootCooldown > 0) shootCooldown -= dt;
      if (bannerTimer > 0) bannerTimer -= dt;
      if (dino.tripleTimer > 0) dino.tripleTimer -= dt;
      if (dino.pierceTimer > 0) dino.pierceTimer -= dt;
      if (dino.jammedTimer > 0) dino.jammedTimer -= dt;
      if (dino.invulnTimer > 0) dino.invulnTimer -= dt;
      if (takssirTimer > 0) takssirTimer = Math.max(0, takssirTimer - dt);
      if (dashCooldown > 0) dashCooldown = Math.max(0, dashCooldown - dt);
      if (dashArmorTimer > 0) dashArmorTimer = Math.max(0, dashArmorTimer - dt);

      if (dashTimer > 0) {
        dashTimer = Math.max(0, dashTimer - dt);
        const dashProgress = 1 - dashTimer / 0.22;
        dino.x = BASE_DINO_X + Math.sin(dashProgress * Math.PI) * 115;
      } else {
        dino.x = BASE_DINO_X;
      }

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) combo = 0;
      }

      // Dino movement & Ground Slam Shockwave
      const wantsCrouch =
        touchCrouch || keysDown.has('ArrowDown') || keysDown.has('KeyS');
      if (dino.onGround) {
        dino.crouching = wantsCrouch;
        dino.slamming = false;
        dino.width = dino.crouching ? 56 : 44;
        dino.height = dino.crouching ? 30 : 54;
        dino.y = groundY - dino.height;
        dino.legTimer += dt * (speed / 34);
      } else {
        dino.crouching = false;
        dino.width = 44;
        dino.height = 54;
        if (wantsCrouch) {
          if (groundY - (dino.y + dino.height) >= 40) {
            dino.slamming = true;
          }
          dino.vy += 2200 * dt;
        }
        dino.vy += 2150 * dt;
        dino.y += dino.vy * dt;
        if (dino.y >= groundY - dino.height) {
          dino.y = groundY - dino.height;
          dino.vy = 0;
          dino.onGround = true;

          if (dino.slamming) {
            dino.slamming = false;
            const slamX = dino.x + dino.width / 2;
            const slamRadius = 180;
            sound.playSlam();
            triggerShake(0.22, 8);
            hitStopTimer = Math.max(hitStopTimer, 0.02);
            addShockwave(slamX, groundY - 4, slamRadius, '#facc15');
            addGroundCrack(slamX, 130);
            spawnParticles(slamX, groundY - 4, '#facc15', 14);
            addFloatingText(slamX, groundY - 64, '💥 SLAM !', '#facc15');

            for (let oi = obstacles.length - 1; oi >= 0; oi--) {
              const obs = obstacles[oi];
              const ox = obs.x + obs.width / 2;
              if (Math.abs(ox - slamX) <= slamRadius) {
                if (obs.armored) {
                  obs.hp -= 2;
                  obs.hitFlash = 0.14;
                  if (obs.hp <= 0) {
                    destroyObstacleAt(oi, '+80 SLAM !');
                    score += 20;
                  }
                } else {
                  destroyObstacleAt(oi, '+80 SLAM !');
                  score += 20;
                }
              }
            }

            for (const b of bricks) {
              const bx = b.x + b.width / 2;
              if (
                Math.abs(bx - slamX) <= slamRadius &&
                b.y + b.height >= groundY - 190
              ) {
                b.hp -= 1;
                b.hitFlash = 0.12;
              }
            }
            processBrickDestructions();
          } else {
            const landX = dino.x + dino.width / 2;
            addGroundCrack(landX, 78);
            addShockwave(landX, groundY - 3, 58, '#38bdf8');
            triggerShake(0.08, 3);
            spawnParticles(landX, groundY - 2, '#38bdf8', 7);
          }
        }
      }

      // Brick waves (boss fight de-clutter: pause regular waves; only small wave every 4.5s if empty)
      if (boss.active) {
        if (bricks.length === 0) {
          bossWaveTimer -= dt;
          if (bossWaveTimer <= 0) {
            bossWaveTimer = spawnBrickWave() ? 4.5 : 0.25;
          }
        }
      } else {
        waveSpawnTimer -= dt;
        if (waveSpawnTimer <= 0 || bricks.length < 2) {
          if (spawnBrickWave()) {
            waveSpawnTimer = Math.max(2.1, 3.1 - level * 0.15);
          } else {
            waveSpawnTimer = 0.25;
          }
        }
      }

      for (let i = bricks.length - 1; i >= 0; i--) {
        const b = bricks[i];
        b.x -= speed * 0.42 * dt;
        if (b.hitFlash > 0) b.hitFlash -= dt;
        if (b.x + b.width < -40) {
          bricks.splice(i, 1);
        }
      }

      const dinoHitX = dino.x + 7;
      const dinoHitY = dino.y + 5;
      const dinoHitW = dino.width - 14;
      const dinoHitH = dino.height - 9;

      // Overdrive / Smash Dash contact demolition on bricks; otherwise unbroken bricks hurt Dino
      if (takssirTimer > 0 || dashArmorTimer > 0) {
        let smashedAny = false;
        for (const b of bricks) {
          if (
            rectsOverlap(
              dino.x - 4,
              dino.y - 4,
              dino.width + 8,
              dino.height + 8,
              b.x,
              b.y,
              b.width,
              b.height,
            )
          ) {
            b.hp = 0;
            smashedAny = true;
          }
        }
        if (smashedAny) {
          processBrickDestructions();
        }
      } else {
        for (let i = bricks.length - 1; i >= 0; i--) {
          const b = bricks[i];
          if (
            rectsOverlap(
              dinoHitX,
              dinoHitY,
              dinoHitW,
              dinoHitH,
              b.x + 2,
              b.y + 2,
              b.width - 4,
              b.height - 4,
            )
          ) {
            spawnAngularShards(
              b.x + b.width / 2,
              b.y + b.height / 2,
              b.width,
              b.height,
              b.color,
              b.sideColor,
              5,
            );
            bricks.splice(i, 1);
            handlePlayerDamage();
            if (phase !== 'playing') return;
          }
        }
      }

      // Wrecking Ball Demolition Power-Up
      if (wreckingBall.active) {
        wreckingBall.timer -= dt;
        if (wreckingBall.brickHitCooldown > 0) wreckingBall.brickHitCooldown -= dt;
        if (wreckingBall.bossHitCooldown > 0) wreckingBall.bossHitCooldown -= dt;

        if (wreckingBall.timer <= 0) {
          wreckingBall.active = false;
          spawnParticles(wreckingBall.x, wreckingBall.y, '#fbbf24', 12);
        } else {
          wreckingBall.x += wreckingBall.vx * dt;
          wreckingBall.y += wreckingBall.vy * dt;
          wreckingBall.rot += 9 * dt;

          if (wreckingBall.x - wreckingBall.radius < 20) {
            wreckingBall.x = 20 + wreckingBall.radius;
            wreckingBall.vx = Math.abs(wreckingBall.vx);
          } else if (wreckingBall.x + wreckingBall.radius > viewportW - 20) {
            wreckingBall.x = viewportW - 20 - wreckingBall.radius;
            wreckingBall.vx = -Math.abs(wreckingBall.vx);
          }

          if (wreckingBall.y - wreckingBall.radius < 68) {
            wreckingBall.y = 68 + wreckingBall.radius;
            wreckingBall.vy = Math.abs(wreckingBall.vy);
          } else if (wreckingBall.y + wreckingBall.radius > groundY - 4) {
            wreckingBall.y = groundY - 4 - wreckingBall.radius;
            wreckingBall.vy = -Math.abs(wreckingBall.vy);
            spawnParticles(wreckingBall.x, groundY - 4, '#fbbf24', 4);
          }

          if (wreckingBall.brickHitCooldown <= 0) {
            let hitBrick = false;
            for (const b of bricks) {
              if (
                circleRectOverlap(
                  wreckingBall.x,
                  wreckingBall.y,
                  wreckingBall.radius,
                  b.x,
                  b.y,
                  b.width,
                  b.height,
                )
              ) {
                b.hp -= 2;
                b.hitFlash = 0.12;
                hitBrick = true;
                wreckingBall.vy = -wreckingBall.vy;
                wreckingBall.brickHitCooldown = 0.04;
                break;
              }
            }
            if (hitBrick) {
              processBrickDestructions();
            }
          }

          for (let oi = obstacles.length - 1; oi >= 0; oi--) {
            const obs = obstacles[oi];
            const obsY =
              obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
            if (
              circleRectOverlap(
                wreckingBall.x,
                wreckingBall.y,
                wreckingBall.radius,
                obs.x,
                obsY,
                obs.width,
                obs.height,
              )
            ) {
              destroyObstacleAt(oi, '+60 BOULE !');
              wreckingBall.vy = -Math.abs(wreckingBall.vy);
            }
          }

          if (boss.active && wreckingBall.bossHitCooldown <= 0) {
            if (
              circleRectOverlap(
                wreckingBall.x,
                wreckingBall.y,
                wreckingBall.radius,
                boss.x,
                boss.y,
                boss.width,
                boss.height,
              )
            ) {
              wreckingBall.bossHitCooldown = 0.28;
              wreckingBall.vx = -Math.abs(wreckingBall.vx);
              boss.hp -= 1;
              boss.hitFlash = 0.14;
              score += 100;
              addTakssir(10);
              sound.playBossHit();
              triggerShake(0.14, 6);
              spawnParticles(
                wreckingBall.x,
                wreckingBall.y,
                '#fbbf24',
                10,
              );
              addFloatingText(boss.x + 18, boss.y - 14, '🔨 SMASH !', '#fbbf24');
              if (boss.hp <= 0) {
                handleBossDefeated();
                return;
              }
            }
          }
        }
      }

      // Power-ups, Life Gifts & Traps
      for (let i = powerUps.length - 1; i >= 0; i--) {
        const pu = powerUps[i];
        pu.x -= speed * 0.3 * dt;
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
            spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, '#ef4444', 16);
            powerUps.splice(i, 1);
            handlePlayerDamage();
            if (phase !== 'playing') return;
            continue;
          } else if (pu.kind === 'trap_glitch') {
            dino.jammedTimer = 2.4;
            sound.playBossHit();
            triggerShake(0.14, 5);
            addFloatingText(pu.x, pu.y - 10, '☣️ TIR RALENTI !', '#a855f7');
            spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, '#a855f7', 14);
            powerUps.splice(i, 1);
            continue;
          } else if (pu.kind === 'life') {
            dino.lives = Math.min(MAX_LIVES, dino.lives + 1);
            addFloatingText(pu.x, pu.y - 10, '+1 VIE EXTRA !', '#f43f5e');
          } else if (pu.kind === 'triple') {
            dino.tripleTimer = 5.5;
            addFloatingText(pu.x, pu.y - 10, '⚡ TRIPLE TIR !', '#facc15');
          } else if (pu.kind === 'shield') {
            dino.hasShield = true;
            addFloatingText(pu.x, pu.y - 10, '🛡️ PROTECTION !', '#38bdf8');
          } else if (pu.kind === 'wrecking_ball') {
            wreckingBall.active = true;
            wreckingBall.timer = 4.5;
            wreckingBall.x = dino.x + dino.width + 20;
            wreckingBall.y = Math.max(90, dino.y - 20);
            wreckingBall.vx = 440;
            wreckingBall.vy = -340;
            addFloatingText(pu.x, pu.y - 10, '🔨 BOULE TAKSSIR !', '#fbbf24');
          } else {
            dino.pierceTimer = 5.5;
            addFloatingText(pu.x, pu.y - 10, '🔥 SUPER LASER !', '#f97316');
          }
          sound.playPowerUp();
          spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, pu.color, 14);
          powerUps.splice(i, 1);
          continue;
        }

        if (pu.x + pu.size < -20) {
          powerUps.splice(i, 1);
        }
      }

      // Boss update with personality burst attacks
      if (boss.active) {
        boss.x = getBossTargetX();
        boss.phase += dt * 2.3;
        boss.y = groundY - 160 + Math.sin(boss.phase) * 62;
        if (boss.hitFlash > 0) boss.hitFlash -= dt;

        boss.attackTimer -= dt;
        if (boss.attackTimer <= 0) {
          const halfHp = boss.hp <= boss.maxHp / 2;
          boss.attackTimer = halfHp
            ? Math.max(0.72, 1.02 - boss.tier * 0.06)
            : Math.max(0.95, 1.35 - boss.tier * 0.06);
          const attacks = boss.personality.attacks;
          const count = halfHp
            ? Math.max(2, boss.personality.burstCount)
            : boss.personality.burstCount;
          for (let bIdx = 0; bIdx < count; bIdx++) {
            const highShot = bIdx % 2 === 0 ? Math.random() < 0.5 : true;
            const spreadY = bIdx === 2 ? -95 : highShot ? -50 : -22;
            bossShots.push({
              x: boss.x - 16 - bIdx * 18,
              y: groundY + spreadY,
              vx: -(460 + boss.tier * 35 + (boss.maxHp - boss.hp) * 8 + bIdx * 24),
              vy: 0,
              radius: 12,
              color: boss.personality.topColor,
              pierce: false,
              damage: 1,
              label: attacks[Math.floor(Math.random() * attacks.length)],
            });
          }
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

        // Shootable traps
        for (let tIdx = powerUps.length - 1; tIdx >= 0; tIdx--) {
          const pu = powerUps[tIdx];
          if (!pu.isTrap) continue;
          if (
            circleRectOverlap(
              shot.x,
              shot.y,
              shot.radius,
              pu.x,
              pu.y,
              pu.size,
              pu.size,
            )
          ) {
            if (!shot.pierce) consumed = true;
            score += 40;
            addTakssir(3);
            sound.playBrickBreak(combo);
            triggerShake(0.08, 3);
            spawnParticles(pu.x + pu.size / 2, pu.y + pu.size / 2, pu.color, 12);
            addFloatingText(pu.x, pu.y - 8, '+40 PIÈGE DÉTRUIT', pu.color);
            powerUps.splice(tIdx, 1);
            if (consumed) break;
          }
        }
        if (consumed) {
          playerShots.splice(i, 1);
          continue;
        }

        // Breakable Obstacles
        for (let oi = obstacles.length - 1; oi >= 0; oi--) {
          const obs = obstacles[oi];
          const obsY =
            obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
          if (
            circleRectOverlap(
              shot.x,
              shot.y,
              shot.radius,
              obs.x,
              obsY,
              obs.width,
              obs.height,
            )
          ) {
            obs.hp -= takssirTimer > 0 && !obs.armored ? obs.hp : shot.damage;
            obs.hitFlash = 0.1;
            if (!shot.pierce) consumed = true;
            if (obs.hp <= 0) {
              destroyObstacleAt(oi, '+60 TAKSSIR !');
            } else {
              sound.playShoot();
              spawnParticles(shot.x, shot.y, '#ffffff', 5);
            }
            if (consumed) break;
          }
        }
        if (consumed) {
          playerShots.splice(i, 1);
          continue;
        }

        let hitAnyBrick = false;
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
            b.hp -= shot.damage;
            b.hitFlash = 0.1;
            hitAnyBrick = true;
            if (!shot.pierce) consumed = true;

            if (b.hp > 0) {
              addTakssir(2);
              sound.playShoot();
              spawnParticles(b.x + b.width / 2, b.y + b.height / 2, '#ffffff', 6);
            }

            // Overdrive Demolition Bolt 72px radial splash
            if (shot.explosiveSplash && shot.explosiveSplash > 0) {
              addShockwave(shot.x, shot.y, shot.explosiveSplash, '#f97316');
              for (const neighbor of bricks) {
                if (neighbor === b || neighbor.hp <= 0) continue;
                const nx = neighbor.x + neighbor.width / 2;
                const ny = neighbor.y + neighbor.height / 2;
                if (Math.hypot(nx - shot.x, ny - shot.y) <= shot.explosiveSplash) {
                  neighbor.hp -= 1;
                  neighbor.hitFlash = 0.1;
                }
              }
            }

            if (consumed) break;
          }
        }
        if (hitAnyBrick) {
          processBrickDestructions();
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
              sb.hp -= shot.damage;
              consumed = true;
              score += 50;
              addTakssir(3);
              sound.playBrickBreak(combo);
              triggerShake(0.12, 6);
              if (sb.hp <= 0) {
                hitStopTimer = Math.max(hitStopTimer, 0.02);
              }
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
            const bossDmg = (level >= 3 ? 2 : 1) + (takssirTimer > 0 ? 1 : 0);
            boss.hp -= bossDmg;
            boss.hitFlash = 0.16;
            score += 120;
            addTakssir(8);
            sound.playBossHit();
            triggerShake(0.16, 8);
            spawnParticles(
              boss.x + boss.width / 2,
              boss.y + boss.height / 2,
              boss.personality.topColor,
              16,
            );
            addFloatingText(boss.x + 20, boss.y - 16, `-${bossDmg} HIT !`, '#f43f5e');

            if (boss.hp <= 0) {
              handleBossDefeated();
              return;
            }
          }
        }
      }

      // Level-scaled obstacles with active cap & anti-overlap guard (R3)
      const pacing = getLevelPacing(level, viewportW);
      const effectiveMaxObstacles = boss.active ? 1 : pacing.maxActiveObstacles;
      const effectiveMinGap = boss.active
        ? Math.max(pacing.minGapPx, 380)
        : pacing.minGapPx;

      obstacleSpawnTimer -= dt;
      if (obstacleSpawnTimer <= 0) {
        const spawnX = viewportW + 40;
        const hasTooCloseObs = obstacles.some(
          (o) => o.x > viewportW - effectiveMinGap,
        );
        const hasMeteorOverlap = meteors.some((m) => {
          const timeToGround =
            m.warningTimer + (groundY - Math.max(0, m.y)) / m.vy;
          const obsTimeToLand =
            (spawnX - m.targetLandX) / Math.max(1, speed);
          return Math.abs(timeToGround - obsTimeToLand) < 0.75;
        });

        if (
          obstacles.length < effectiveMaxObstacles &&
          !hasTooCloseObs &&
          !hasMeteorOverlap
        ) {
          const airChance = boss.active
            ? pacing.airChance * 0.65
            : pacing.airChance;
          const isAir = level >= 2 && Math.random() < airChance;
          const isArmored =
            level >= 2 &&
            !isAir &&
            Math.random() < (level === 2 ? 0.35 : 0.45);
          const obsLabel = isAir
            ? AIR_LABELS[Math.floor(Math.random() * AIR_LABELS.length)]
            : isArmored
              ? ARMORED_LABELS[Math.floor(Math.random() * ARMORED_LABELS.length)]
              : level === 1
                ? GROUND_LABELS_L1[
                    Math.floor(Math.random() * GROUND_LABELS_L1.length)
                  ]
                : GROUND_LABELS[Math.floor(Math.random() * GROUND_LABELS.length)];
          const obsHp = level === 1 ? 2 : level === 2 ? 3 : 4;
          const obsWidth = isAir
            ? 80
            : isArmored
              ? 106
              : level === 1
                ? 52
                : obsLabel.length > 6
                  ? 88
                  : 62;
          const obsHeight = isAir ? 28 : isArmored ? 40 : level === 1 ? 34 : 38;

          obstacles.push({
            kind: isAir ? 'air' : 'ground',
            x: spawnX,
            y: isAir
              ? Math.random() < 0.45
                ? groundY - 82
                : groundY - 64
              : groundY - obsHeight,
            width: obsWidth,
            height: obsHeight,
            label: obsLabel,
            bobPhase: Math.random() * Math.PI * 2,
            hp: obsHp,
            maxHp: obsHp,
            hitFlash: 0,
            armored: isArmored,
          });

          const rawDelay =
            pacing.delayMin +
            Math.random() * (pacing.delayMax - pacing.delayMin);
          obstacleSpawnTimer = boss.active ? rawDelay * 1.85 : rawDelay;
        } else {
          obstacleSpawnTimer = 0.35;
        }
      }

      for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.x -= speed * (obs.kind === 'air' ? 1.12 : 1.0) * dt;
        obs.bobPhase += dt * 7;
        if (obs.hitFlash > 0) obs.hitFlash -= dt;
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
          if (
            (takssirTimer > 0 || dashArmorTimer > 0) &&
            !obs.armored &&
            obs.kind === 'ground'
          ) {
            destroyObstacleAt(i, '+80 TAKSSIR !');
            score += 20;
            hitStopTimer = Math.max(hitStopTimer, 0.02);
          } else {
            obstacles.splice(i, 1);
            handlePlayerDamage();
            if (phase !== 'playing') return;
          }
        }
      }

      // Meteors (from Level 2+, capped & anti-overlap guarded with exact trajectory)
      const meteorsAllowed =
        pacing.meteorsEnabled && (!boss.active || boss.hp <= boss.maxHp / 2);
      const effectiveMaxMeteors = boss.active ? 1 : pacing.maxMeteors;

      if (meteorsAllowed) {
        meteorSpawnTimer -= dt;
        if (meteorSpawnTimer <= 0) {
          if (meteors.length < effectiveMaxMeteors) {
            const meteorVy = 560;
            const fallTime = (groundY + 24) / meteorVy;
            const targetLandX = Math.max(
              48,
              Math.min(
                viewportW - 48,
                80 + Math.random() * Math.min(480, viewportW * 0.55),
              ),
            );
            const totalTime = 1.0 + fallTime;
            const overlapsObs = obstacles.some((o) => {
              const obsSpeed = speed * (o.kind === 'air' ? 1.12 : 1.0);
              const projectedX = o.x - obsSpeed * totalTime;
              return Math.abs(projectedX - targetLandX) < 150;
            });

            if (!overlapsObs) {
              const startX = Math.max(
                60,
                Math.min(viewportW - 30, targetLandX + 260 * fallTime),
              );
              const meteorVx = (targetLandX - startX) / fallTime;
              meteors.push({
                warningTimer: 1.0,
                warnX: startX,
                targetLandX,
                x: startX,
                y: -24,
                vx: meteorVx,
                vy: meteorVy,
                radius: 17,
                label:
                  METEOR_LABELS[
                    Math.floor(Math.random() * METEOR_LABELS.length)
                  ],
              });
              sound.playMeteorAlert();
              const baseMeteorDelay =
                pacing.meteorDelayMin +
                Math.random() * (pacing.meteorDelayMax - pacing.meteorDelayMin);
              meteorSpawnTimer = boss.active
                ? Math.max(3.2, baseMeteorDelay)
                : baseMeteorDelay;
            } else {
              meteorSpawnTimer = 0.45;
            }
          } else {
            meteorSpawnTimer = 0.5;
          }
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

        if (bs.x < -60) {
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
      if (
        dino.invulnTimer > 0 &&
        dashTimer <= 0 &&
        Math.floor(dino.invulnTimer * 16) % 2 === 0
      ) {
        return;
      }
      const dx = dino.x;
      const dy = dino.y;
      ctx.save();

      if (recordBurstTimer > 0 && !prefersReducedMotion) {
        // Brief invisible shatter pause right after bursting (0.70 -> 0.45)
        if (recordBurstTimer <= 0.7 && recordBurstTimer > 0.45) {
          return;
        }
        const scale =
          recordBurstTimer > 0.7
            ? 1 + ((1.25 - recordBurstTimer) / 0.55) * 1.8
            : 1 + (recordBurstTimer / 0.45) * 0.28;
        const pivotX = dx + dino.width / 2;
        const pivotY = groundY;
        ctx.translate(pivotX, pivotY);
        ctx.scale(scale, scale);
        ctx.translate(-pivotX, -pivotY);
      }

      // Smash Dash crisp afterimage silhouettes
      if (dashTimer > 0 && !prefersReducedMotion) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.25)';
        ctx.fillRect(dx - 26, dy + 8, dino.width, dino.height - 12);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
        ctx.fillRect(dx - 48, dy + 12, dino.width, dino.height - 18);
      }

      // Evolution color palette by level
      const evoPalette =
        level >= 4
          ? {
              body: '#db2777',
              top: '#f472b6',
              side: '#831843',
              border: '#500724',
              spike: '#facc15',
            }
          : level === 3
            ? {
                body: '#d97706',
                top: '#facc15',
                side: '#92400e',
                border: '#451a03',
                spike: '#ef4444',
              }
            : level === 2
              ? {
                  body: '#0891b2',
                  top: '#22d3ee',
                  side: '#155e75',
                  border: '#083344',
                  spike: '#38bdf8',
                }
              : {
                  body: '#22c55e',
                  top: '#4ade80',
                  side: '#15803d',
                  border: '#14532d',
                  spike: '#86efac',
                };

      // Ground 3D shadow
      const heightRatio = Math.max(0.35, 1 - (groundY - dino.height - dy) / 220);
      ctx.fillStyle = `rgba(0, 0, 0, ${0.45 * heightRatio})`;
      ctx.beginPath();
      ctx.ellipse(
        dx + dino.width / 2,
        groundY + 5,
        dino.width * 0.55 * heightRatio,
        6 * heightRatio,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Takssir Overdrive demolition aura (zero shadowBlur)
      if (takssirTimer > 0) {
        const pulse = 0.55 + 0.35 * Math.sin(elapsed * 10);
        ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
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

        ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          dx + dino.width / 2,
          dy + dino.height / 2,
          Math.max(dino.width, dino.height) * 0.84,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      } else if (level >= 3) {
        // Evolution aura for level 3+
        ctx.strokeStyle =
          level >= 4 ? 'rgba(236, 72, 153, 0.5)' : 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          dx + dino.width / 2,
          dy + dino.height / 2,
          Math.max(dino.width, dino.height) * 0.65,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }

      if (dino.hasShield) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          dx + dino.width / 2,
          dy + dino.height / 2,
          Math.max(dino.width, dino.height) * 0.76,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }

      if (dino.crouching) {
        draw3DBox(
          ctx,
          dx,
          dy + 6,
          40,
          18,
          6,
          evoPalette.body,
          evoPalette.top,
          evoPalette.side,
          evoPalette.border,
          1,
        );
        draw3DBox(
          ctx,
          dx + 34,
          dy + 2,
          22,
          16,
          6,
          evoPalette.body,
          evoPalette.top,
          evoPalette.side,
          evoPalette.border,
          1,
        );
        ctx.fillStyle = evoPalette.side;
        ctx.fillRect(dx - 8, dy + 10, 10, 8);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 46, dy + 6, 4, 4);

        if (character === 'homme') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(dx + 43, dy + 10, 14, 7);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(dx + 46, dy + 12, 8, 2);
        } else {
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(dx + 33, dy + 3, 24, 4);
          ctx.fillRect(dx + 25, dy + 1, 9, 3);
          ctx.fillRect(dx + 24, dy + 5, 10, 3);
        }

        ctx.fillStyle =
          takssirTimer > 0 || dino.pierceTimer > 0 ? '#f97316' : '#38bdf8';
        ctx.fillRect(dx + 48, dy + 16, 10, 4);
      } else {
        ctx.fillStyle = evoPalette.side;
        ctx.fillRect(dx - 8, dy + 22, 10, 12);

        if (level >= 2) {
          ctx.fillStyle = evoPalette.spike;
          ctx.fillRect(dx + 4, dy + 11, 5, 6);
          ctx.fillRect(dx + 11, dy + 6, 5, 7);
        }

        draw3DBox(
          ctx,
          dx + 2,
          dy + 16,
          26,
          24,
          6,
          evoPalette.body,
          evoPalette.top,
          evoPalette.side,
          evoPalette.border,
          1,
        );
        draw3DBox(
          ctx,
          dx + 16,
          dy,
          28,
          20,
          6,
          evoPalette.body,
          evoPalette.top,
          evoPalette.side,
          evoPalette.border,
          1,
        );
        ctx.fillStyle = evoPalette.body;
        ctx.fillRect(dx + 28, dy + 18, 14, 5);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(dx + 32, dy + 5, 4, 4);

        if (character === 'homme') {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(dx + 27, dy + 10, 18, 9);
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(dx + 31, dy + 13, 11, 2);
        } else {
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(dx + 15, dy + 2, 30, 5);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(dx + 16, dy + 3, 5, 3);
          ctx.fillStyle = '#ec4899';
          ctx.fillRect(dx + 7, dy, 9, 3);
          ctx.fillRect(dx + 6, dy + 4, 10, 3);
        }

        ctx.fillStyle =
          takssirTimer > 0 || dino.pierceTimer > 0 ? '#f97316' : '#38bdf8';
        ctx.fillRect(dx + 28, dy + 23, 14, 5);
        ctx.fillStyle = evoPalette.side;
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
      // World pass (screen shake wrapped inside world save/restore ONLY)
      ctx.save();
      if (shakeTimer > 0 && !prefersReducedMotion) {
        const sx = Math.round((Math.random() - 0.5) * 2 * shakeIntensity);
        const sy = Math.round((Math.random() - 0.5) * 2 * shakeIntensity);
        ctx.translate(sx, sy);
      }

      ctx.fillStyle = skyGrad;
      ctx.fillRect(-12, -12, viewportW + 24, groundY + 12);

      // Stars: single fillStyle + globalAlpha (zero per-frame rgba string allocations)
      ctx.fillStyle = '#94a3b8';
      for (const s of stars) {
        ctx.globalAlpha = s.alpha;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }
      ctx.globalAlpha = 1;

      // 3D Perspective Cyber-Grid Floor
      ctx.fillStyle = floorGrad;
      ctx.fillRect(-12, groundY, viewportW + 24, viewportH - groundY + 12);

      const vanishX = viewportW * 0.5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = -6; i <= 6; i++) {
        const bx = vanishX + i * 140;
        const tx = vanishX + i * 32;
        ctx.moveTo(tx, groundY);
        ctx.lineTo(bx, viewportH);
      }
      const floorDepthOffset = (elapsed * speed * 0.5) % 34;
      for (let fy = groundY + floorDepthOffset; fy < viewportH; fy += 34) {
        ctx.moveTo(0, fy);
        ctx.lineTo(viewportW, fy);
      }
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(viewportW, groundY);
      ctx.stroke();

      // Ground impact cracks from Slam
      for (const gc of groundCracks) {
        ctx.globalAlpha = Math.max(0, Math.min(1, gc.life / gc.maxLife));
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gc.x - gc.width * 0.5, gc.y + 4);
        ctx.lineTo(gc.x - gc.width * 0.22, gc.y + 10 + gc.offsets[0]);
        ctx.lineTo(gc.x, gc.y + 5 + gc.offsets[1]);
        ctx.lineTo(gc.x + gc.width * 0.26, gc.y + 12 + gc.offsets[2]);
        ctx.lineTo(gc.x + gc.width * 0.5, gc.y + 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Shockwaves (Slam & Chain Blast rings)
      for (const sw of shockwaves) {
        ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 3D Extruded Bricks with crisp high-contrast text & procedural cracks
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';

      for (const b of bricks) {
        draw3DBox(
          ctx,
          b.x,
          b.y,
          b.width,
          b.height,
          5,
          b.hitFlash > 0 ? '#ffffff' : b.explosive ? '#27120c' : '#0f172a',
          b.color,
          b.sideColor,
          b.color,
          b.hp > 1 || b.explosive ? 2.5 : 2,
        );

        const textX = Math.round(b.x + b.width / 2);
        const textY = Math.round(b.y + b.height / 2);
        if (b.hitFlash <= 0) {
          ctx.fillStyle = '#020617';
          ctx.fillText(b.label, textX + 1, textY + 1);
        }
        ctx.fillStyle = b.hitFlash > 0 ? '#0f172a' : '#f8fafc';
        ctx.fillText(b.label, textX, textY);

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
          const ratioDamaged = 1 - b.hp / b.maxHp;
          const cracksToShow = Math.max(
            1,
            Math.ceil(ratioDamaged * b.cracks.length),
          );
          ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          for (let ci = 0; ci < cracksToShow && ci < b.cracks.length; ci++) {
            const pts = b.cracks[ci];
            ctx.moveTo(b.x + pts[0].x, b.y + pts[0].y);
            for (let pi = 1; pi < pts.length; pi++) {
              ctx.lineTo(b.x + pts[pi].x, b.y + pts[pi].y);
            }
          }
          ctx.stroke();
        }
      }

      // 3D Power-Up, Life Gift & Trap Cubes
      ctx.font = '15px sans-serif';
      for (const pu of powerUps) {
        draw3DBox(
          ctx,
          pu.x,
          pu.y,
          pu.size,
          pu.size,
          5,
          pu.isTrap ? 'rgba(69, 10, 10, 0.94)' : 'rgba(15, 23, 42, 0.92)',
          pu.color,
          pu.color,
          pu.color,
          2,
        );
        ctx.fillText(
          pu.label,
          Math.round(pu.x + pu.size / 2),
          Math.round(pu.y + pu.size / 2 + 1),
        );
      }

      // 3D Extruded Breakable Obstacles with >=12px crisp text
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const obs of obstacles) {
        const obsY =
          obs.kind === 'air' ? obs.y + Math.sin(obs.bobPhase) * 4 : obs.y;
        const isGround = obs.kind === 'ground';
        const frontFill = obs.hitFlash > 0
          ? '#ffffff'
          : obs.armored
            ? '#7f1d1d'
            : isGround
              ? '#dc2626'
              : '#9333ea';
        const topFill = obs.armored ? '#facc15' : isGround ? '#f87171' : '#c084fc';
        const sideFill = obs.armored ? '#450a0a' : isGround ? '#991b1b' : '#6b21a8';
        const borderFill = obs.armored ? '#facc15' : '#fecaca';
        draw3DBox(
          ctx,
          obs.x,
          obsY,
          obs.width,
          obs.height,
          7,
          frontFill,
          topFill,
          sideFill,
          borderFill,
          obs.armored ? 2.5 : 2,
        );

        if (obs.armored) {
          ctx.fillStyle = '#facc15';
          for (let sx = obs.x + 8; sx < obs.x + obs.width - 8; sx += 16) {
            ctx.fillRect(sx, obsY - 4, 6, 4);
          }
        }

        const labelX = Math.round(obs.x + obs.width / 2);
        const labelY = Math.round(obsY + obs.height / 2);
        const pillW = Math.min(obs.width - 4, Math.max(40, obs.label.length * 8 + 10));
        drawRoundedPill(
          ctx,
          labelX - pillW / 2,
          labelY - 9,
          pillW,
          18,
          5,
          'rgba(2, 6, 23, 0.78)',
        );
        ctx.fillStyle = obs.hitFlash > 0 ? '#0f172a' : obs.armored ? '#fef08a' : '#ffffff';
        ctx.fillText(obs.label, labelX, labelY, pillW - 6);

        if (obs.hp < obs.maxHp) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.fillRect(obs.x + 5, obsY + obs.height - 5, obs.width - 10, 3);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(
            obs.x + 5,
            obsY + obs.height - 5,
            ((obs.width - 10) * obs.hp) / obs.maxHp,
            3,
          );
        }
      }

      // 3D Shaded Meteors (world trajectories & falling rocks; warning pills drawn unoccluded after HUD)
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const m of meteors) {
        if (m.warningTimer > 0) {
          ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(m.warnX, 46);
          ctx.lineTo(m.targetLandX, groundY);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(m.x - 5, m.y - 5, m.radius * 0.42, 0, Math.PI * 2);
          ctx.fill();

          const pillW = Math.max(60, m.label.length * 8 + 14);
          const mx = Math.round(m.x);
          const my = Math.round(m.y - m.radius - 14);
          drawRoundedPill(ctx, mx - pillW / 2, my - 10, pillW, 20, 6, 'rgba(15, 23, 42, 0.9)', '#fb923c', 1);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(m.label, mx, my);
        }
      }

      // 3D Boss with Personality
      if (boss.active) {
        const shieldX = boss.x - 42;
        for (const sb of boss.shield) {
          if (sb.hp <= 0) continue;
          const sy = boss.y + sb.offsetY;
          draw3DBox(
            ctx,
            shieldX,
            sy,
            sb.width,
            sb.height,
            6,
            sb.hp >= 2 ? '#0ea5e9' : '#38bdf8',
            '#7dd3fc',
            '#0369a1',
            '#e0f2fe',
            2,
          );
        }

        draw3DBox(
          ctx,
          boss.x,
          boss.y,
          boss.width,
          boss.height,
          12,
          boss.hitFlash > 0 ? '#ffffff' : boss.personality.frontColor,
          boss.personality.topColor,
          boss.personality.sideColor,
          boss.personality.borderColor,
          3,
        );

        if (boss.tier >= 3) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(boss.x + 18, boss.y - 8, 12, 8);
          ctx.fillRect(boss.x + 37, boss.y - 12, 12, 12);
          ctx.fillRect(boss.x + 56, boss.y - 8, 12, 8);
        }

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(boss.x + 14, boss.y + 20, 14, 12);
        ctx.fillRect(boss.x + 54, boss.y + 20, 14, 12);
        ctx.fillStyle = boss.personality.eyeColor;
        ctx.fillRect(boss.x + 18, boss.y + 24, 6, 6);
        ctx.fillRect(boss.x + 58, boss.y + 24, 6, 6);

        const bossTitle = `${boss.personality.name} MK-${boss.tier} (${boss.hp}/${boss.maxHp})`;
        ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
        const titleW = Math.max(150, Math.ceil(ctx.measureText(bossTitle).width) + 20);
        const bxCenter = Math.round(boss.x + boss.width / 2);
        drawRoundedPill(
          ctx,
          bxCenter - titleW / 2,
          Math.round(boss.y - 30),
          titleW,
          20,
          6,
          'rgba(15, 23, 42, 0.92)',
          boss.personality.borderColor,
          1,
        );
        ctx.fillStyle = '#ffffff';
        ctx.fillText(bossTitle, bxCenter, Math.round(boss.y - 20));

        const barW = 114;
        const barX = Math.round(bxCenter - barW / 2);
        const barY = Math.round(boss.y - 44);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.fillRect(barX, barY, barW, 10);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(barX, barY, (boss.hp / boss.maxHp) * barW, 10);
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(barX, barY, barW, 10);
      }

      // Player shots (Demolition Bolts get bright amber ring during Overdrive)
      for (const shot of playerShots) {
        if (shot.explosiveSplash && shot.explosiveSplash > 0) {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(shot.x, shot.y, shot.radius + 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = shot.color;
        ctx.beginPath();
        ctx.arc(shot.x, shot.y, shot.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Auto-aim reticle for keyboard-only targeting
      if (phase === 'playing' && !shatterTransition.active) {
        const lock = findKeyboardTarget(
          dino.x + dino.width + 6,
          dino.y + dino.height * 0.42,
        );
        if (lock) {
          ctx.strokeStyle = lock.isThreat
            ? 'rgba(248, 113, 113, 0.9)'
            : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = lock.isThreat ? 2.2 : 1.6;
          ctx.beginPath();
          ctx.arc(lock.x, lock.y, 12, 0, Math.PI * 2);
          ctx.moveTo(lock.x - 16, lock.y);
          ctx.lineTo(lock.x - 7, lock.y);
          ctx.moveTo(lock.x + 7, lock.y);
          ctx.lineTo(lock.x + 16, lock.y);
          ctx.moveTo(lock.x, lock.y - 16);
          ctx.lineTo(lock.x, lock.y - 7);
          ctx.moveTo(lock.x, lock.y + 7);
          ctx.lineTo(lock.x, lock.y + 16);
          ctx.stroke();
        }
      }

      // Boss shots rendered as crisp 12px capsule pills
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const bs of bossShots) {
        const pillW = labelPillWidthCache.get(bs.label) ?? 58;
        const pillH = 24;
        drawRoundedPill(
          ctx,
          Math.round(bs.x - pillW / 2),
          Math.round(bs.y - pillH / 2),
          pillW,
          pillH,
          12,
          '#1e1b4b',
          bs.color,
          2,
        );
        ctx.fillStyle = '#ffffff';
        ctx.fillText(bs.label, Math.round(bs.x), Math.round(bs.y));
      }

      // Wrecking Ball Demolition Power-Up
      if (wreckingBall.active) {
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(wreckingBall.x, wreckingBall.y, wreckingBall.radius + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(wreckingBall.x, wreckingBall.y, wreckingBall.radius - 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        const c = Math.cos(wreckingBall.rot) * (wreckingBall.radius - 3);
        const s = Math.sin(wreckingBall.rot) * (wreckingBall.radius - 3);
        ctx.beginPath();
        ctx.moveTo(wreckingBall.x - c, wreckingBall.y - s);
        ctx.lineTo(wreckingBall.x + c, wreckingBall.y + s);
        ctx.moveTo(wreckingBall.x + s, wreckingBall.y - c);
        ctx.lineTo(wreckingBall.x - s, wreckingBall.y + c);
        ctx.stroke();
      }

      drawDino();

      // Angular Shards (zero ctx.save/restore per shard)
      for (const sh of shards) {
        ctx.globalAlpha = Math.max(0, sh.life / sh.maxLife);
        const cos = Math.cos(sh.rot);
        const sin = Math.sin(sh.rot);
        ctx.beginPath();
        for (let pi = 0; pi < sh.points.length; pi++) {
          const pt = sh.points[pi];
          const wx = sh.x + pt.x * cos - pt.y * sin;
          const wy = sh.y + pt.x * sin + pt.y * cos;
          if (pi === 0) ctx.moveTo(wx, wy);
          else ctx.lineTo(wx, wy);
        }
        ctx.closePath();
        ctx.fillStyle = sh.sideColor;
        ctx.fill();
        ctx.strokeStyle = sh.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const ft of floatingTexts) {
        ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
      }
      ctx.globalAlpha = 1;

      // Gentle Overdrive edge border pulse inside world pass (<= 2Hz smooth wave)
      if (takssirTimer > 0) {
        const borderAlpha = 0.35 + 0.25 * Math.sin(elapsed * 5);
        ctx.strokeStyle = `rgba(249, 115, 22, ${borderAlpha})`;
        ctx.lineWidth = 6;
        ctx.strokeRect(3, 3, viewportW - 6, viewportH - 6);
      }

      // Close world transform BEFORE drawing unshaken HUD!
      ctx.restore();

      // Unshaken Top-Left HUD
      const compactTopOffset = viewportW < 700 ? 48 : 0;
      const hudX = 14;
      const hudY = 12 + compactTopOffset;
      const hudW =
        viewportW < 700
          ? Math.min(440, viewportW - 28)
          : Math.min(440, Math.max(360, viewportW - 278));
      const hudH = 104;

      drawRoundedPill(
        ctx,
        hudX,
        hudY,
        hudW,
        hudH,
        10,
        'rgba(15, 23, 42, 0.92)',
        takssirTimer > 0 ? 'rgba(249, 115, 22, 0.85)' : 'rgba(56, 189, 248, 0.55)',
        1.5,
      );

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `LVL ${level} (${getDifficultyName(level)}) • SCORE ${score}${combo > 1 ? ` x${combo}` : ''}`,
        hudX + 12,
        hudY + 17,
        hudW - 24,
      );

      // Vector Hearts + Best + Bricks
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('VIES:', hudX + 12, hudY + 37);
      for (let hi = 0; hi < MAX_LIVES; hi++) {
        drawVectorHeart(
          ctx,
          hudX + 54 + hi * 14,
          hudY + 37,
          10,
          hi < dino.lives,
        );
      }
      ctx.fillStyle = '#cbd5e1';
      const bricksLabel = hudW < 380 ? 'BRIQ' : 'BRIQUES';
      ctx.fillText(
        `BEST ${Math.max(bestScore, score)} • ${bricksLabel} ${stats.total}`,
        hudX + 104,
        hudY + 37,
        hudW - 116,
      );

      // Level Goal Progress Bar inside HUD
      const goalX = hudX + 12;
      const goalY = hudY + 49;
      const goalW = hudW - 24;
      const goalH = 18;
      const goalRatio = boss.active
        ? Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)))
        : Math.min(1, levelBricksBroken / Math.max(1, levelBrickGoal));
      const shownBroken = Math.min(levelBricksBroken, levelBrickGoal);
      const goalLabel = boss.active
        ? `OBJECTIF: VAINCRE BOSS (${boss.hp}/${boss.maxHp} HP)`
        : isBossLevel(level) && !bossDefeatedThisLevel
          ? `OBJECTIF: ${shownBroken} / ${levelBrickGoal} BRIQUES (+BOSS)`
          : `OBJECTIF: ${shownBroken} / ${levelBrickGoal} BRIQUES`;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.fillRect(goalX, goalY, goalW, goalH);
      ctx.fillStyle = boss.active ? '#e11d48' : '#06b6d4';
      ctx.fillRect(goalX, goalY, Math.round(goalW * goalRatio), goalH);
      ctx.strokeStyle = boss.active ? '#fbbf24' : 'rgba(52, 211, 153, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(goalX, goalY, goalW, goalH);

      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#020617';
      ctx.fillText(goalLabel, Math.round(goalX + goalW / 2) + 1, goalY + 10, goalW - 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(goalLabel, Math.round(goalX + goalW / 2), goalY + 9, goalW - 8);

      // TAKSSIR Overdrive Gauge + Dash Ready Pill inside HUD
      const barLabel =
        takssirTimer > 0
          ? `OVERDRIVE ${takssirTimer.toFixed(1)}s`
          : `TAKSSIR ${Math.round(takssirMeter)}%`;
      const barRatio =
        takssirTimer > 0 ? takssirTimer / OVERDRIVE_DURATION : takssirMeter / 100;
      const gaugeX = hudX + 12;
      const gaugeY = hudY + 75;
      const gaugeW = Math.max(110, hudW - 154);
      const gaugeH = 16;

      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
      ctx.fillStyle = takssirTimer > 0 ? '#f97316' : '#facc15';
      ctx.fillRect(gaugeX, gaugeY, Math.round(gaugeW * Math.min(1, barRatio)), gaugeH);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(gaugeX, gaugeY, gaugeW, gaugeH);

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(barLabel, Math.round(gaugeX + gaugeW / 2), gaugeY + 8, gaugeW - 6);

      const dashLabel =
        dashCooldown <= 0 ? 'DASH PRÊT [Shift]' : `DASH ${dashCooldown.toFixed(1)}s`;
      const dashX = gaugeX + gaugeW + 8;
      const dashW = hudW - (dashX - hudX) - 10;
      drawRoundedPill(
        ctx,
        dashX,
        gaugeY - 1,
        dashW,
        18,
        5,
        dashCooldown <= 0 ? 'rgba(250, 204, 21, 0.18)' : 'rgba(51, 65, 85, 0.6)',
        dashCooldown <= 0 ? '#facc15' : 'rgba(148, 163, 184, 0.35)',
        1,
      );
      ctx.fillStyle = dashCooldown <= 0 ? '#facc15' : '#94a3b8';
      ctx.fillText(dashLabel, Math.round(dashX + dashW / 2), gaugeY + 8, dashW - 6);

      // Left-aligned Active Power-Up Badges below HUD inside dark pills
      ctx.textAlign = 'left';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      let badgeX = 14;
      const badgeY = hudY + hudH + 10;
      const drawHudBadge = (text: string, color: string) => {
        const bw = Math.max(96, Math.ceil(ctx.measureText(text).width) + 18);
        if (badgeX + bw > viewportW - 14) return;
        drawRoundedPill(ctx, badgeX, badgeY, bw, 22, 6, 'rgba(15, 23, 42, 0.9)', color, 1.2);
        ctx.fillStyle = color;
        ctx.fillText(text, badgeX + 9, badgeY + 11);
        badgeX += bw + 8;
      };

      if (dino.hasShield) drawHudBadge('🛡️ BOUCLIER', '#38bdf8');
      if (dino.tripleTimer > 0) drawHudBadge(`⚡ TRIPLE ${Math.ceil(dino.tripleTimer)}s`, '#facc15');
      if (dino.pierceTimer > 0) drawHudBadge(`🔥 LASER ${Math.ceil(dino.pierceTimer)}s`, '#f97316');
      if (wreckingBall.active) drawHudBadge(`🔨 BOULE ${Math.ceil(wreckingBall.timer)}s`, '#fbbf24');
      if (dino.jammedTimer > 0) drawHudBadge(`☣️ RALENTI ${Math.ceil(dino.jammedTimer)}s`, '#c084fc');

      // Meteor Warning Pills drawn AFTER HUD and clamped clear of HUD & top-right controls
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px ui-monospace, SFMono-Regular, Menlo, monospace';
      for (const m of meteors) {
        if (m.warningTimer <= 0) continue;
        const warnText = `⚠️ ${m.label}`;
        const pillW = Math.max(96, warnText.length * 8 + 18);
        const wx = Math.round(
          Math.max(pillW / 2 + 12, Math.min(viewportW - pillW / 2 - 12, m.warnX - 16)),
        );
        const overlapsLeftHud = wx - pillW / 2 < hudX + hudW + 14;
        const overlapsRightControls = wx + pillW / 2 > viewportW - 255;
        let warnPillY = 18;
        if (overlapsLeftHud) {
          warnPillY = hudY + hudH + 14;
        } else if (overlapsRightControls) {
          warnPillY = 58;
        }
        drawRoundedPill(
          ctx,
          wx - pillW / 2,
          warnPillY,
          pillW,
          22,
          6,
          'rgba(15, 23, 42, 0.94)',
          '#facc15',
          1.5,
        );
        ctx.fillStyle = '#facc15';
        ctx.fillText(warnText, wx, warnPillY + 11);
      }

      // Crisp Banner inside dark pill
      ctx.textAlign = 'center';
      if (bannerTimer > 0) {
        ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
        const bw = Math.min(
          viewportW - 28,
          Math.max(240, Math.ceil(ctx.measureText(bannerText).width) + 32),
        );
        const by = badgeY + 34;
        drawRoundedPill(
          ctx,
          Math.round(viewportW / 2 - bw / 2),
          by - 15,
          bw,
          30,
          9,
          'rgba(15, 23, 42, 0.92)',
          '#facc15',
          1.5,
        );
        ctx.fillStyle = '#facc15';
        ctx.fillText(bannerText, Math.round(viewportW / 2), by, bw - 20);
      }

      // Bottom Controls Hint on desktop screens only
      if (viewportW > 900) {
        const hintText =
          '↑/W: Saut | ↓/S: Crouch/Slam | Shift/E: Smash Dash | Espace/Clic: Tir | B: Boss | Échap: Quitter';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(hintText, Math.round(viewportW / 2), viewportH - 18, viewportW - 24);
      }

      // R2: Screen-Shatter Level Transition Overlay
      if (shatterTransition.active) {
        const t = shatterTransition.elapsed;
        const dur = shatterTransition.duration;
        const crackDur = shatterTransition.crackDuration;

        if (prefersReducedMotion) {
          const alpha = Math.max(0, 1 - t / dur);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.drawImage(snapshotCanvas, 0, 0, viewportW, viewportH);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (const crack of shatterTransition.cracks) {
            ctx.moveTo(crack.points[0].x, crack.points[0].y);
            for (let pi = 1; pi < crack.points.length; pi++) {
              ctx.lineTo(crack.points[pi].x, crack.points[pi].y);
            }
          }
          ctx.stroke();
          ctx.restore();
        } else if (t <= crackDur) {
          ctx.drawImage(snapshotCanvas, 0, 0, viewportW, viewportH);
          const crackProgress = Math.min(1, t / crackDur);

          if (t < 0.06) {
            ctx.fillStyle = `rgba(255, 255, 255, ${0.42 * (1 - t / 0.06)})`;
            ctx.fillRect(0, 0, viewportW, viewportH);
          }

          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (const crack of shatterTransition.cracks) {
            const segTotal = crack.points.length - 1;
            const exactSeg = crackProgress * segTotal;
            const fullSegs = Math.floor(exactSeg);
            const frac = exactSeg - fullSegs;
            ctx.moveTo(crack.points[0].x, crack.points[0].y);
            for (let s = 1; s <= fullSegs && s < crack.points.length; s++) {
              ctx.lineTo(crack.points[s].x, crack.points[s].y);
            }
            if (fullSegs < segTotal) {
              const pA = crack.points[fullSegs];
              const pB = crack.points[fullSegs + 1];
              ctx.lineTo(
                pA.x + (pB.x - pA.x) * frac,
                pA.y + (pB.y - pA.y) * frac,
              );
            }
          }
          ctx.stroke();
        } else {
          const fallT = t - crackDur;
          const fadeAlpha = Math.max(0, 1 - fallT / (dur - crackDur));
          for (const sh of shatterTransition.shards) {
            const sx = sh.cx + sh.vx * fallT;
            const sy = sh.cy + sh.vy * fallT + 0.5 * 980 * fallT * fallT;
            const rot = sh.vRot * fallT;

            ctx.save();
            ctx.globalAlpha = fadeAlpha;
            ctx.translate(sx, sy);
            ctx.rotate(rot);
            ctx.beginPath();
            ctx.moveTo(sh.polyLocal[0].x, sh.polyLocal[0].y);
            for (let pi = 1; pi < sh.polyLocal.length; pi++) {
              ctx.lineTo(sh.polyLocal[pi].x, sh.polyLocal[pi].y);
            }
            ctx.closePath();
            ctx.clip();
            ctx.drawImage(snapshotCanvas, -sh.cx, -sh.cy, viewportW, viewportH);
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          }
          ctx.globalAlpha = 1;
        }
      }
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
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onCanvasPointerDown);
      touchActionsRef.current = null;
      snapshotCanvas.width = 0;
      snapshotCanvas.height = 0;
      soundRef.current?.dispose();
      soundRef.current = null;
    };
  }, [character, handleExit, runId]);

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

  if (!started) {
    return (
      <div className="casse-site-select-overlay">
        <div className="casse-site-select-card">
          <span
            className="casse-site-badge casse-site-badge--victory"
            style={{ alignSelf: 'center' }}
          >
            🦖 Nuit de l&apos;Info 2026 • Casse-Site
          </span>
          <h1 className="casse-site-select-title">
            {museumPlayerName
              ? `Bienvenue ${museumPlayerName} dans Dino Breaker`
              : 'Bienvenue dans Dino Breaker'}
          </h1>
          <p className="casse-site-select-sub">
            Casse les briques du web, esquive les obstacles, déclenche le mode
            Takssir et affronte le Boss de chaque niveau !
          </p>
          <button
            type="button"
            className="casse-site-btn casse-site-btn--primary"
            style={{ fontSize: '1.15rem', minHeight: '52px' }}
            onClick={() => setStarted(true)}
            autoFocus
          >
            ▶ START
          </button>
        </div>
      </div>
    );
  }

  if (!character) {
    return (
      <div className="casse-site-select-overlay">
        <div className="casse-site-select-card">
          <h1 className="casse-site-select-title">Choisis ton personnage</h1>
          <p className="casse-site-select-sub">
            Homme ou Femme — choisis ton style avant de lancer la partie :
          </p>
          <div className="casse-site-select-grid">
            <button
              type="button"
              className="casse-site-char-btn"
              onClick={() => setCharacter('homme')}
              autoFocus
            >
              <span className="casse-site-char-emoji">🦖😷</span>
              <span className="casse-site-char-name">Homme</span>
              <span className="casse-site-char-desc">
                Équipé d&apos;un masque cyber sur le visage
              </span>
            </button>
            <button
              type="button"
              className="casse-site-char-btn"
              onClick={() => setCharacter('femme')}
            >
              <span className="casse-site-char-emoji">🦖🎀</span>
              <span className="casse-site-char-name">Femme</span>
              <span className="casse-site-char-desc">
                Équipée d&apos;un bandeau ninja sur la tête
              </span>
            </button>
          </div>
          <button
            type="button"
            className="casse-site-btn casse-site-btn--secondary"
            onClick={() => setStarted(false)}
          >
            ← Retour
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="casse-site-screen">
      <canvas
        ref={canvasRef}
        tabIndex={-1}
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
          ⌂ Accueil
        </button>
      </div>

      <div className="casse-site-touch-controls" aria-label="Contrôles tactiles">
        <div className="casse-site-touch-group">
          <button
            type="button"
            className="casse-site-touch-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              touchActionsRef.current?.jump();
            }}
          >
            <span>⬆️</span>
            <span>Saut</span>
          </button>
          <button
            type="button"
            className="casse-site-touch-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              touchActionsRef.current?.setCrouch(true);
            }}
            onPointerUp={() => touchActionsRef.current?.setCrouch(false)}
            onPointerCancel={() => touchActionsRef.current?.setCrouch(false)}
            onPointerLeave={() => touchActionsRef.current?.setCrouch(false)}
          >
            <span>⬇️</span>
            <span>Slam</span>
          </button>
        </div>
        <div className="casse-site-touch-group">
          <button
            type="button"
            className="casse-site-touch-btn casse-site-touch-btn--dash"
            onPointerDown={(e) => {
              e.preventDefault();
              touchActionsRef.current?.dash();
            }}
          >
            <span>⚡</span>
            <span>Dash</span>
          </button>
          <button
            type="button"
            className="casse-site-touch-btn casse-site-touch-btn--fire"
            onPointerDown={(e) => {
              e.preventDefault();
              touchActionsRef.current?.shoot();
            }}
          >
            <span>🔥</span>
            <span>Tir</span>
          </button>
        </div>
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
                Accueil
              </button>
              <button
                type="button"
                className="casse-site-btn casse-site-btn--secondary"
                onClick={handleChangeCharacter}
              >
                Changer de perso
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
