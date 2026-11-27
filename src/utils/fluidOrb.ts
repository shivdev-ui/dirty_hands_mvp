export type OrbPalette = 'cool' | 'amber' | 'emerald';

export const ORB_PALETTES: Record<OrbPalette, number[][]> = {
  cool: [
    [59, 130, 246],   // Electric Cobalt #3B82F6
    [99, 102, 241],   // Periwinkle #6366F1
    [56, 189, 248],   // Aqua #38BDF8
    [168, 85, 247],   // Violet #A855F7
  ],
  amber: [
    [245, 158, 11],   // Amber #F59E0B
    [251, 146, 60],   // Coral Orange #FB923C
    [253, 224, 71],   // Luminous Gold #FDE047
    [234, 88, 12],    // Deep Molten #EA580C
  ],
  emerald: [
    [16, 185, 129],   // Emerald #10B981
    [52, 211, 153],   // Soft Mint #34D399
    [45, 212, 191],   // Aqua Teal #2DD4BF
    [5, 150, 105],    // Deep Jade #059669
  ],
};

export class FluidOrb {
  public canvas: HTMLCanvasElement | null = null;
  public ctx: CanvasRenderingContext2D | null = null;
  public targetPalette: OrbPalette;
  public currentColors: number[][];
  public energy: number;
  public targetEnergy: number;
  public phase: number;
  public useRealMic: boolean;

  constructor(
    canvas: HTMLCanvasElement | null,
    options: { palette?: OrbPalette; energy?: number; phase?: number; useRealMic?: boolean } = {}
  ) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
    this.targetPalette = options.palette || 'cool';
    this.currentColors = ORB_PALETTES[this.targetPalette].map((c) => [...c]);
    this.energy = options.energy ?? 0.25;
    this.targetEnergy = this.energy;
    this.phase = options.phase || Math.random() * 10;
    this.useRealMic = !!options.useRealMic;
  }

  setCanvas(canvas: HTMLCanvasElement | null) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext('2d') : null;
  }

  setMode(paletteName: OrbPalette, energy?: number) {
    if (ORB_PALETTES[paletteName]) this.targetPalette = paletteName;
    if (typeof energy === 'number') this.targetEnergy = energy;
  }

  render(timeSec: number, micLevel: number = 0, isLight: boolean = false) {
    if (!this.ctx || !this.canvas) return;
    if (this.canvas.offsetParent === null) return;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const cx = w / 2;
    const cy = h / 2;

    const target = ORB_PALETTES[this.targetPalette];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 3; j++) {
        this.currentColors[i][j] += (target[i][j] - this.currentColors[i][j]) * 0.065;
      }
    }

    const liveMicBoost = this.useRealMic ? micLevel * 1.15 : 0;
    const desiredEnergy = Math.min(1.2, this.targetEnergy + liveMicBoost);
    this.energy += (desiredEnergy - this.energy) * 0.09;

    const t = timeSec * (0.75 + this.energy * 0.9) + this.phase;
    const speechWave =
      Math.sin(t * 2.3) * 0.45 +
      Math.sin(t * 4.1 + 1.2) * 0.35 +
      Math.cos(t * 1.6) * 0.2;

    ctx.clearRect(0, 0, w, h);

    const baseRadius = w * 0.36;
    const radius = baseRadius * (1 + speechWave * 0.055 * this.energy);

    const c0 = this.currentColors[0].map(Math.round);
    const c1 = this.currentColors[1].map(Math.round);
    const c2 = this.currentColors[2].map(Math.round);
    const c3 = this.currentColors[3].map(Math.round);

    const haloGrad = ctx.createRadialGradient(cx, cy, radius * 0.55, cx, cy, w * 0.5);
    haloGrad.addColorStop(0, `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${0.38 + this.energy * 0.22})`);
    haloGrad.addColorStop(0.55, `rgba(${c0[0]}, ${c0[1]}, ${c0[2]}, ${0.14 + this.energy * 0.1})`);
    haloGrad.addColorStop(1, isLight ? 'rgba(248, 250, 252, 0)' : 'rgba(6, 7, 10, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.5, 0, Math.PI * 2);
    ctx.fill();

    if (this.energy > 0.38) {
      const rippleProgress = (timeSec * 0.65 + this.phase) % 1;
      const rippleR = radius + rippleProgress * (w * 0.14);
      const rippleAlpha = (1 - rippleProgress) * 0.34 * Math.min(1, this.energy);
      ctx.beginPath();
      ctx.arc(cx, cy, rippleR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${c2[0]}, ${c2[1]}, ${c2[2]}, ${rippleAlpha})`;
      ctx.lineWidth = Math.max(1.5, w * 0.012);
      ctx.stroke();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = isLight
      ? `rgb(${Math.round(230 - c1[0] * 0.15)}, ${Math.round(230 - c1[1] * 0.15)}, ${Math.round(238 - c1[2] * 0.1)})`
      : `rgb(${Math.round(c1[0] * 0.25)}, ${Math.round(c1[1] * 0.25)}, ${Math.round(c1[2] * 0.35)})`;
    ctx.fillRect(0, 0, w, h);

    const orbitR = radius * (0.44 + this.energy * 0.12);
    const blobs = [
      { col: c0, ang: t * 0.9, rad: radius * 1.05, alpha: 0.92 },
      { col: c2, ang: -t * 1.15 + 2.1, rad: radius * 0.95, alpha: 0.9 },
      { col: c3, ang: t * 0.72 + 4.2, rad: radius * 1.0, alpha: 0.85 },
      { col: c1, ang: -t * 0.85 + 5.1, rad: radius * 0.85, alpha: 0.8 },
    ];

    ctx.globalCompositeOperation = 'screen';
    for (const b of blobs) {
      const bx = cx + Math.cos(b.ang) * orbitR;
      const by = cy + Math.sin(b.ang * 1.1) * orbitR;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, b.rad);
      g.addColorStop(0, `rgba(${b.col[0]}, ${b.col[1]}, ${b.col[2]}, ${b.alpha})`);
      g.addColorStop(0.65, `rgba(${b.col[0]}, ${b.col[1]}, ${b.col[2]}, ${b.alpha * 0.35})`);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }

    const specGrad = ctx.createRadialGradient(
      cx - radius * 0.28,
      cy - radius * 0.3,
      radius * 0.05,
      cx - radius * 0.15,
      cy - radius * 0.15,
      radius * 0.9
    );
    specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
    specGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.12)');
    specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = specGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = Math.max(1, w * 0.008);
    ctx.stroke();
  }
}
