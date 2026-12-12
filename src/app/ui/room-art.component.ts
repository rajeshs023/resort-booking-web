import { Component, computed, input } from '@angular/core';

export type Palette = 'dusk' | 'lagoon' | 'dawn' | 'mint';

interface Colors {
  sky: [string, string, string, string];
  glow: string;
  sea: [string, string];
  land: string;
}

const PALETTES: Record<Palette, Colors> = {
  dusk: { sky: ['#0b1424', '#173a52', '#3f7d86', '#f1c9a2'], glow: '#ffd9a8', sea: ['#2a6670', '#0f2f40'], land: '#0b1c2c' },
  lagoon: { sky: ['#0d2233', '#1b5f6b', '#68bfae', '#e6f0d8'], glow: '#f6f2c8', sea: ['#2f8f8a', '#0f3d4a'], land: '#0a2a33' },
  dawn: { sky: ['#1a2a44', '#506d8a', '#c9a59b', '#f8dcbc'], glow: '#fff0d2', sea: ['#6f8aa0', '#26405c'], land: '#152238' },
  mint: { sky: ['#09192a', '#0f4a55', '#1fb893', '#d3f9e7'], glow: '#e9fff4', sea: ['#1a8f84', '#0a3040'], land: '#07202b' }
};
const ORDER: Palette[] = ['dusk', 'lagoon', 'dawn', 'mint'];
const INK = '#0e1726';

let counter = 0;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/**
 * Designed artwork for a room, used until a photo URL is set in the admin screen. Each room gets its
 * own sky, sun position and coastline, drawn through a window, an arch, a pair of arches or an open pool
 * pavilion depending on the room type.
 */
@Component({
  selector: 'app-room-art',
  standalone: true,
  template: `
    <svg [attr.viewBox]="'0 0 ' + w() + ' ' + h()" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient [attr.id]="uid + 'sky'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" [attr.y2]="g().hz">
          <stop offset="0" [attr.stop-color]="c().sky[0]" />
          <stop offset="0.38" [attr.stop-color]="c().sky[1]" />
          <stop offset="0.72" [attr.stop-color]="c().sky[2]" />
          <stop offset="1" [attr.stop-color]="c().sky[3]" />
        </linearGradient>
        <linearGradient [attr.id]="uid + 'sea'" gradientUnits="userSpaceOnUse" x1="0" [attr.y1]="g().hz" x2="0" [attr.y2]="h()">
          <stop offset="0" [attr.stop-color]="c().sea[0]" />
          <stop offset="1" [attr.stop-color]="c().sea[1]" />
        </linearGradient>
        <linearGradient [attr.id]="uid + 'wall'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="600">
          <stop offset="0" stop-color="#0b1320" />
          <stop offset="1" stop-color="#1d3856" />
        </linearGradient>
        <radialGradient [attr.id]="uid + 'sun'">
          <stop offset="0" stop-color="#fffbef" />
          <stop offset="0.55" [attr.stop-color]="c().glow" />
          <stop offset="1" [attr.stop-color]="c().glow" stop-opacity="0" />
        </radialGradient>
        <linearGradient [attr.id]="uid + 'pool'" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="c().sea[0]" stop-opacity="0.95" />
          <stop offset="1" stop-color="#0c3340" />
        </linearGradient>
      </defs>

      <rect [attr.width]="w()" [attr.height]="h()" [attr.fill]="'url(#' + uid + 'sky)'" />
      <circle [attr.cx]="g().sunX" [attr.cy]="g().sunY" r="150" [attr.fill]="'url(#' + uid + 'sun)'" opacity="0.5" />
      <circle [attr.cx]="g().sunX" [attr.cy]="g().sunY" [attr.r]="g().sunR" [attr.fill]="'url(#' + uid + 'sun)'" />

      <path [attr.d]="g().headlands" [attr.fill]="c().land" opacity="0.92" />
      <rect [attr.y]="g().hz" [attr.width]="w()" [attr.height]="h() - g().hz" [attr.fill]="'url(#' + uid + 'sea)'" />
      @for (s of g().sparkle; track $index) {
        <rect [attr.x]="s.x" [attr.y]="s.y" [attr.width]="s.w" height="2" rx="1" fill="#fff" [attr.opacity]="s.o" />
      }
      @for (r of g().reflection; track $index) {
        <rect [attr.x]="g().sunX - r.w / 2" [attr.y]="r.y" [attr.width]="r.w" height="4" rx="2" [attr.fill]="c().glow" [attr.opacity]="r.o" />
      }

      @switch (type()) {
        @case ('STANDARD') {
          <path fill-rule="evenodd" [attr.fill]="wall" d="M0 0H800V600H0ZM140 70H660V430H140Z" />
          <rect x="396" y="70" width="8" height="360" [attr.fill]="ink" />
          <rect x="96" y="430" width="608" height="26" rx="3" fill="#1b2d47" />
          <rect x="96" y="430" width="608" height="3" fill="#2b4262" />
          <rect x="176" y="398" width="42" height="32" rx="3" fill="#243651" />
          <path d="M197 398C178 362 172 338 166 314C196 328 210 358 197 398ZM197 398C204 366 220 346 240 332C238 362 224 386 197 398ZM197 398C186 372 182 360 176 346C198 356 202 376 197 398Z" fill="#23866c" />
        }
        @case ('DELUXE') {
          <path fill-rule="evenodd" [attr.fill]="wall" d="M0 0H800V600H0ZM190 450V250A210 210 0 0 1 610 250V450Z" />
          <rect x="170" y="394" width="460" height="9" rx="3" [attr.fill]="ink" />
          @for (x of balusters; track x) { <rect [attr.x]="x" y="403" width="6" height="52" [attr.fill]="ink" /> }
          <rect x="170" y="452" width="460" height="12" [attr.fill]="ink" />
          <path d="M110 600V506a10 10 0 0 1 10-10h40a10 10 0 0 1 10 10V600Z" fill="#1b2d47" />
          <path d="M140 496C120 452 114 424 108 396C142 412 156 446 140 496ZM140 496C148 456 166 434 188 420C186 452 170 480 140 496Z" fill="#23866c" />
        }
        @case ('SUITE') {
          <path fill-rule="evenodd" [attr.fill]="wall" d="M0 0H800V600H0ZM90 450V240A145 145 0 0 1 380 240V450ZM420 450V240A145 145 0 0 1 710 240V450Z" />
          <rect x="110" y="470" width="580" height="74" rx="20" fill="#1c2f4b" />
          <rect x="132" y="426" width="536" height="64" rx="24" fill="#243a5c" />
          <rect x="396" y="440" width="8" height="46" fill="#1c2f4b" />
          <rect x="136" y="544" width="10" height="26" fill="#2b4262" />
          <rect x="654" y="544" width="10" height="26" fill="#2b4262" />
          <rect x="132" y="474" width="536" height="3" fill="#2f4a70" />
        }
        @default {
          <rect [attr.y]="g().poolTop - 14" [attr.width]="w()" [attr.height]="h() - g().poolTop + 14" fill="#10213a" />
          <path [attr.d]="g().pool" [attr.fill]="'url(#' + uid + 'pool)'" />
          @for (r of g().poolReflection; track $index) {
            <rect [attr.x]="g().sunX - r.w / 2" [attr.y]="r.y" [attr.width]="r.w" height="4" rx="2" [attr.fill]="c().glow" [attr.opacity]="r.o" />
          }
          <path [attr.d]="g().coping" fill="none" stroke="#efe6d6" stroke-width="3" stroke-linecap="round" />
          <path [attr.d]="g().loungers" fill="#1d3150" />
          @for (p of g().palms; track $index) {
            <path [attr.d]="p.trunk" fill="none" [attr.stroke]="ink" [attr.stroke-width]="p.t" stroke-linecap="round" />
            <g [attr.transform]="'translate(' + p.cx + ' ' + p.cy + ') scale(' + p.s + ')'">
              @for (a of frondAngles; track a) {
                <path d="M0 0C30 -34 78 -34 112 -2C80 -16 40 -14 0 0Z" [attr.transform]="'rotate(' + a + ')'" [attr.fill]="ink" />
              }
            </g>
          }
        }
      }
    </svg>
  `,
  styles: [':host { display: block; overflow: hidden; } svg { width: 100%; height: 100%; display: block; }']
})
export class RoomArtComponent {
  readonly type = input<string>('STANDARD');
  readonly seed = input<string>('');
  readonly palette = input<Palette | null>(null);
  /** A 2:1 scene for hero and side panels. Only the villa pavilion is drawn this way. */
  readonly wide = input(false);

  protected readonly uid = `ra${counter++}-`;
  protected readonly ink = INK;
  protected readonly frondAngles = [-172, -142, -112, -78, -44, -12, 22];
  protected get wall(): string {
    return `url(#${this.uid}wall)`;
  }
  protected readonly balusters = [196, 226, 256, 286, 316, 346, 376, 406, 436, 466, 496, 526, 556, 586];

  protected readonly w = computed(() => (this.wide() ? 1600 : 800));
  protected readonly h = computed(() => (this.wide() ? 800 : 600));

  protected readonly c = computed<Colors>(() => {
    const forced = this.palette();
    const key = forced ?? ORDER[hash(this.type() + this.seed()) % ORDER.length];
    return PALETTES[key];
  });

  protected readonly g = computed(() => {
    const W = this.w();
    const H = this.h();
    const sx = W / 800;
    const sy = H / 600;
    const hv = hash('s' + this.seed() + this.type());
    const pick = (shift: number): number => ((hv >>> shift) & 0xff) / 255;
    const villa = this.type() === 'VILLA' || this.type() === '';
    const hz = Math.round((villa ? 300 + pick(0) * 24 : 332 + pick(0) * 28) * sy);
    const sunX = Math.round((250 + pick(8) * 300) * sx);
    const sunY = hz - Math.round((58 + pick(16) * 36) * sy);
    const sunR = 34 + Math.round(pick(24) * 14);

    const hs = 0.8 + pick(4) * 0.55;
    const headlands =
      `M0 ${hz} C${90 * sx} ${hz - 26 * hs * sy} ${170 * sx} ${hz - 32 * hs * sy} ${262 * sx} ${hz - 10 * sy} ` +
      `S${380 * sx} ${hz} ${440 * sx} ${hz}Z M${W} ${hz} C${W - 60 * sx} ${hz - 20 * hs * sy} ${W - 112 * sx} ${hz - 24 * sy} ${W - 190 * sx} ${hz}Z`;

    const sparkle = Array.from({ length: 7 }, (_, i) => ({
      x: Math.round((70 + pick(i * 3) * 560) * sx),
      y: hz + 16 + i * Math.round(22 * sy),
      w: Math.round((40 + pick(i * 3 + 1) * 120) * sx),
      o: 0.1 + (i % 3) * 0.04
    }));
    const reflection = Array.from({ length: 6 }, (_, i) => ({
      y: hz + 10 + i * 16,
      w: Math.max(14, 76 - i * 12),
      o: 0.6 - i * 0.08
    }));

    // Villa pavilion geometry, expressed in the same coordinate space as the canvas.
    const poolTop = Math.round(470 * sy);
    const roofEdgeL = Math.round(112 * sy);
    const roofEdgeR = Math.round(62 * sy);
    const roof = `0,0 ${W},0 ${W},${roofEdgeR} 0,${roofEdgeL}`;
    const colL = Math.round(64 * sx);
    const colR = W - Math.round(78 * sx);
    const px1 = Math.round(60 * sx);
    const px2 = W - Math.round(60 * sx);
    const pool = `M${px1} ${poolTop}H${px2}L${W - 10 * sx} ${H}H${10 * sx}Z`;
    const coping = `M${px1} ${poolTop}H${px2}`;
    const poolReflection = Array.from({ length: 5 }, (_, i) => ({
      y: poolTop + 14 + i * Math.round(20 * sy),
      w: Math.max(18, 110 - i * 18),
      o: 0.5 - i * 0.08
    }));
    const loungers =
      `M${24 * sx} ${H}L${72 * sx} ${H - 40 * sy}H${160 * sx}L${128 * sx} ${H}Z ` +
      `M${W - 24 * sx} ${H}L${W - 72 * sx} ${H - 40 * sy}H${W - 160 * sx}L${W - 128 * sx} ${H}Z`;

    const palm = (bx: number, by: number, rise: number, lean: number, scale: number) => ({
      trunk: `M${bx} ${by}C${bx + 14 * scale} ${by - rise * 0.4} ${bx + lean * 0.3} ${by - rise * 0.75} ${bx + lean} ${by - rise}`,
      cx: bx + lean,
      cy: by - rise,
      s: scale,
      t: 9 * scale
    });
    const palms = [
      palm(W - Math.round(110 * sx), poolTop, Math.round(300 * sy), -46, 1.25),
      palm(W - Math.round(190 * sx), poolTop + 6, Math.round(210 * sy), 30, 0.85)
    ];

    return { palms, hz, sunX, sunY, sunR, headlands, sparkle, reflection, poolTop, roof, roofEdgeL, roofEdgeR, colL, colR, pool, coping, poolReflection, loungers };
  });
}
