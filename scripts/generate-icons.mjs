import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(PROJECT_ROOT, 'assets', 'animations');

// Matches PALETTE in scripts/generate-icons.mjs
const PALETTE = {
  topStart: '#7DD3FC',
  topEnd: '#38BDF8',
  bottomStart: '#38BDF8',
  bottomEnd: '#6366F1',
  pulseRing: '#38BDF8',
};

const CANVAS = 512;
const CENTER = CANVAS / 2;
const SCALE = CANVAS / 1024; // 0.5 — maps 1024x1024 logo coordinates to 512x512
const FPS = 60;
const TOTAL_FRAMES = 96; // 1.6s smooth seamless loop

// Exact same two-piece Shiori bookmark paths as scripts/generate-icons.mjs
const TOP_FOLD_PATH =
  'M 396 264 L 628 264 Q 688 264 688 324 L 688 368 Q 688 392 665 400 L 359 504 Q 336 512 336 488 L 336 324 Q 336 264 396 264 Z';

const BOTTOM_RIBBON_PATH =
  'M 359 560 L 665 456 Q 688 448 688 472 L 688 732 Q 688 760 664 745 L 536 661 Q 512 646 488 661 L 360 745 Q 336 760 336 732 L 336 592 Q 336 568 359 560 Z';

function round(n) {
  return Math.round(n * 1000) / 1000;
}

function hexToRgb01(hex) {
  const clean = hex.replace('#', '');
  const int = parseInt(clean, 16);
  return [
    round(((int >> 16) & 255) / 255),
    round(((int >> 8) & 255) / 255),
    round((int & 255) / 255),
  ];
}

/**
 * Converts an SVG path containing M, L, Q, Z commands into a Lottie Bezier shape.
 * Quadratic Beziers Q(P0, C, P2) are converted exactly to cubic tangents:
 *   outTangent(P0) = (2/3) * (C - P0)
 *   inTangent(P2)  = (2/3) * (C - P2)
 */
function svgPathToLottieShape(d, scale = SCALE) {
  const tokens = d.match(/[MLQZ]|-?\d*\.?\d+/g);
  if (!tokens) throw new Error('Invalid SVG path');

  const v = [];
  const i = [];
  const o = [];

  let idx = 0;
  let cmd = '';
  let curr = [0, 0];

  const readNum = () => parseFloat(tokens[idx++]) * scale;
  const approxEq = (a, b) => Math.abs(a[0] - b[0]) < 0.01 && Math.abs(a[1] - b[1]) < 0.01;

  while (idx < tokens.length) {
    if (/^[MLQZ]$/.test(tokens[idx])) {
      cmd = tokens[idx++];
      if (cmd === 'Z') break;
    }

    if (cmd === 'M') {
      const x = readNum();
      const y = readNum();
      curr = [round(x), round(y)];
      v.push(curr);
      i.push([0, 0]);
      o.push([0, 0]);
      cmd = 'L';
    } else if (cmd === 'L') {
      const x = readNum();
      const y = readNum();
      const next = [round(x), round(y)];
      if (v.length > 0 && approxEq(next, v[0])) {
        curr = next;
      } else {
        v.push(next);
        i.push([0, 0]);
        o.push([0, 0]);
        curr = next;
      }
    } else if (cmd === 'Q') {
      const cx = readNum();
      const cy = readNum();
      const x = readNum();
      const y = readNum();
      const next = [round(x), round(y)];

      const outTangent = [round((2 / 3) * (cx - curr[0])), round((2 / 3) * (cy - curr[1]))];
      const inTangent = [round((2 / 3) * (cx - next[0])), round((2 / 3) * (cy - next[1]))];

      // Set outgoing tangent on previous vertex
      o[v.length - 1] = outTangent;

      if (v.length > 0 && approxEq(next, v[0])) {
        // Closing curve wraps cleanly onto vertex 0
        i[0] = inTangent;
      } else {
        v.push(next);
        i.push(inTangent);
        o.push([0, 0]);
      }
      curr = next;
    }
  }

  return { c: true, v, i, o };
}

function posKeyframe(t, x, y, easing) {
  const kf = { t, s: [round(x), round(y), 0] };
  if (easing) {
    kf.o = { x: easing.ox, y: easing.oy };
    kf.i = { x: easing.ix, y: easing.iy };
    kf.to = [0, 0, 0];
    kf.ti = [0, 0, 0];
  }
  return kf;
}

function scaleKeyframe(t, s, easing) {
  const kf = { t, s: [s, s, 100] };
  if (easing) {
    kf.o = { x: [easing.ox, easing.ox, easing.ox], y: [easing.oy, easing.oy, easing.oy] };
    kf.i = { x: [easing.ix, easing.ix, easing.ix], y: [easing.iy, easing.iy, easing.iy] };
  }
  return kf;
}

function scalarKeyframe(t, val, easing) {
  const kf = { t, s: [val] };
  if (easing) {
    kf.o = { x: [easing.ox], y: [easing.oy] };
    kf.i = { x: [easing.ix], y: [easing.iy] };
  }
  return kf;
}

const EASE_SNAP_IN = { ox: 0.42, oy: 0.0, ix: 0.16, iy: 1.0 }; // Crisp magnetic pull
const EASE_SETTLE = { ox: 0.33, oy: 0.0, ix: 0.2, iy: 1.0 };
const EASE_HOLD = { ox: 0.5, oy: 0.0, ix: 0.5, iy: 1.0 };
const EASE_PART = { ox: 0.45, oy: 0.0, ix: 0.25, iy: 1.0 };
const EASE_OUT = { ox: 0.16, oy: 0.84, ix: 0.44, iy: 1.0 };

function buildFillShape({ name, monochromeColor, gradStartHex, gradEndHex, startPt, endPt }) {
  if (monochromeColor) {
    const [r, g, b] = hexToRgb01(monochromeColor);
    return {
      ty: 'fl',
      nm: name,
      c: { a: 0, k: [r, g, b, 1] },
      o: { a: 0, k: 100 },
      r: 1,
      bm: 0,
      hd: false,
    };
  }

  const [r1, g1, b1] = hexToRgb01(gradStartHex);
  const [r2, g2, b2] = hexToRgb01(gradEndHex);
  return {
    ty: 'gf',
    nm: name,
    o: { a: 0, k: 100 },
    r: 1,
    bm: 0,
    g: {
      p: 2,
      k: { a: 0, k: [0, r1, g1, b1, 1, r2, g2, b2] },
    },
    s: { a: 0, k: startPt },
    e: { a: 0, k: endPt },
    t: 1,
    hd: false,
  };
}

function buildPieceLayer({
  ind,
  name,
  svgPath,
  separatedOffset,
  fusedOffset,
  fillConfig,
}) {
  const [sepX, sepY] = separatedOffset;
  const [fusX, fusY] = fusedOffset;

  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: name,
    sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          scalarKeyframe(0, 85, EASE_SNAP_IN),
          scalarKeyframe(26, 100, EASE_HOLD),
          scalarKeyframe(54, 100, EASE_PART),
          scalarKeyframe(84, 85, EASE_HOLD),
          scalarKeyframe(TOTAL_FRAMES, 85),
        ],
      },
      r: { a: 0, k: 0 },
      p: {
        a: 1,
        k: [
          // Hover slightly apart -> magnetically glide & fuse along seam -> hold -> separate smoothly
          posKeyframe(0, CENTER + sepX, CENTER + sepY, EASE_SNAP_IN),
          posKeyframe(26, CENTER + fusX, CENTER + fusY, EASE_HOLD),
          posKeyframe(54, CENTER + fusX, CENTER + fusY, EASE_PART),
          posKeyframe(84, CENTER + sepX, CENTER + sepY, EASE_HOLD),
          posKeyframe(TOTAL_FRAMES, CENTER + sepX, CENTER + sepY),
        ],
      },
      a: { a: 0, k: [CENTER, CENTER, 0] },
      s: {
        a: 1,
        k: [
          scaleKeyframe(0, 95, EASE_SNAP_IN),
          scaleKeyframe(26, 104, EASE_SETTLE), // Subtle impact pulse on fusion
          scaleKeyframe(36, 100, EASE_HOLD),
          scaleKeyframe(54, 100, EASE_PART),
          scaleKeyframe(84, 95, EASE_HOLD),
          scaleKeyframe(TOTAL_FRAMES, 95),
        ],
      },
    },
    ao: 0,
    shapes: [
      {
        ty: 'gr',
        nm: `${name} Group`,
        np: 2,
        cix: 2,
        bm: 0,
        hd: false,
        it: [
          {
            ty: 'sh',
            nm: 'Path',
            ind: 0,
            d: 1,
            ks: { a: 0, k: svgPathToLottieShape(svgPath) },
            hd: false,
          },
          buildFillShape(fillConfig),
          {
            ty: 'tr',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
            sk: { a: 0, k: 0 },
            sa: { a: 0, k: 0 },
            nm: 'Transform',
          },
        ],
      },
    ],
    ip: 0,
    op: TOTAL_FRAMES,
    st: 0,
    bm: 0,
  };
}

function buildFusionPulseLayer(ind, ringHex) {
  const [r, g, b] = hexToRgb01(ringHex);
  return {
    ddd: 0,
    ind,
    ty: 4,
    nm: 'Fusion Pulse',
    sr: 1,
    ks: {
      o: {
        a: 1,
        k: [
          scalarKeyframe(0, 0, EASE_HOLD),
          scalarKeyframe(23, 0, EASE_OUT),
          scalarKeyframe(27, 45, EASE_OUT),
          scalarKeyframe(54, 0, EASE_HOLD),
          scalarKeyframe(TOTAL_FRAMES, 0),
        ],
      },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [CENTER, CENTER, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: {
        a: 1,
        k: [
          scaleKeyframe(0, 45, EASE_HOLD),
          scaleKeyframe(24, 48, EASE_OUT),
          scaleKeyframe(54, 138, EASE_HOLD),
          scaleKeyframe(TOTAL_FRAMES, 138),
        ],
      },
    },
    ao: 0,
    shapes: [
      {
        ty: 'gr',
        nm: 'Pulse Ring Group',
        np: 2,
        cix: 2,
        bm: 0,
        hd: false,
        it: [
          {
            ty: 'el',
            nm: 'Ellipse',
            d: 1,
            p: { a: 0, k: [0, 0] },
            s: { a: 0, k: [240, 240] },
            hd: false,
          },
          {
            ty: 'st',
            nm: 'Stroke',
            c: { a: 0, k: [r, g, b, 1] },
            o: { a: 0, k: 100 },
            w: { a: 0, k: 8 },
            lc: 2,
            lj: 2,
            ml: 4,
            bm: 0,
            hd: false,
          },
          {
            ty: 'tr',
            p: { a: 0, k: [0, 0] },
            a: { a: 0, k: [0, 0] },
            s: { a: 0, k: [100, 100] },
            r: { a: 0, k: 0 },
            o: { a: 0, k: 100 },
            sk: { a: 0, k: 0 },
            sa: { a: 0, k: 0 },
            nm: 'Transform',
          },
        ],
      },
    ],
    ip: 0,
    op: TOTAL_FRAMES,
    st: 0,
    bm: 0,
  };
}

function buildLottie({ name, monochromeColor = null }) {
  // Gap in 512x512 canvas is 28px vertically; +14.5 / -14.5 fuses the diagonal seam cleanly
  const topLayer = buildPieceLayer({
    ind: 1,
    name: 'Top Fold',
    svgPath: TOP_FOLD_PATH,
    separatedOffset: [-8, -22],
    fusedOffset: [0, 14.5],
    fillConfig: {
      name: 'Top Fill',
      monochromeColor,
      gradStartHex: PALETTE.topStart,
      gradEndHex: PALETTE.topEnd,
      startPt: [168, 132],
      endPt: [344, 256],
    },
  });

  const bottomLayer = buildPieceLayer({
    ind: 2,
    name: 'Bottom Ribbon',
    svgPath: BOTTOM_RIBBON_PATH,
    separatedOffset: [8, 22],
    fusedOffset: [0, -14.5],
    fillConfig: {
      name: 'Bottom Fill',
      monochromeColor,
      gradStartHex: PALETTE.bottomStart,
      gradEndHex: PALETTE.bottomEnd,
      startPt: [168, 228],
      endPt: [344, 380],
    },
  });

  const pulseLayer = buildFusionPulseLayer(3, monochromeColor || PALETTE.pulseRing);

  return {
    v: '5.9.6',
    fr: FPS,
    ip: 0,
    op: TOTAL_FRAMES,
    w: CANVAS,
    h: CANVAS,
    nm: name,
    ddd: 0,
    assets: [],
    layers: [topLayer, bottomLayer, pulseLayer],
  };
}

function buildAnimatedSvg({ monochromeColor = null }) {
  const defs = monochromeColor
    ? ''
    : `
  <defs>
    <linearGradient id="topGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${PALETTE.topStart}" />
      <stop offset="100%" stop-color="${PALETTE.topEnd}" />
    </linearGradient>
    <linearGradient id="bottomGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${PALETTE.bottomStart}" />
      <stop offset="100%" stop-color="${PALETTE.bottomEnd}" />
    </linearGradient>
  </defs>`;

  const topFill = monochromeColor || 'url(#topGrad)';
  const bottomFill = monochromeColor || 'url(#bottomGrad)';
  const ringStroke = monochromeColor || PALETTE.pulseRing;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 1024 1024">${defs}
  <style>
    .top { transform-origin: 512px 512px; animation: fuseTop 1.6s cubic-bezier(0.42, 0, 0.16, 1) infinite; }
    .bottom { transform-origin: 512px 512px; animation: fuseBottom 1.6s cubic-bezier(0.42, 0, 0.16, 1) infinite; }
    .pulse { transform-origin: 512px 512px; animation: fusePulse 1.6s ease-out infinite; }
    @keyframes fuseTop {
      0%, 88%, 100% { transform: translate(-16px, -44px) scale(0.95); opacity: 0.85; }
      27% { transform: translate(0px, 29px) scale(1.04); opacity: 1; }
      37%, 56% { transform: translate(0px, 29px) scale(1); opacity: 1; }
    }
    @keyframes fuseBottom {
      0%, 88%, 100% { transform: translate(16px, 44px) scale(0.95); opacity: 0.85; }
      27% { transform: translate(0px, -29px) scale(1.04); opacity: 1; }
      37%, 56% { transform: translate(0px, -29px) scale(1); opacity: 1; }
    }
    @keyframes fusePulse {
      0%, 24% { transform: scale(0.48); opacity: 0; }
      28% { opacity: 0.45; }
      56%, 100% { transform: scale(1.38); opacity: 0; }
    }
  </style>
  <circle class="pulse" cx="512" cy="512" r="240" fill="none" stroke="${ringStroke}" stroke-width="14" />
  <path class="bottom" d="${BOTTOM_RIBBON_PATH}" fill="${bottomFill}" />
  <path class="top" d="${TOP_FOLD_PATH}" fill="${topFill}" />
</svg>
`;
}

const TARGETS = [
  { file: 'shiori-loader.json', data: buildLottie({ name: 'Shiori Loader' }) },
  {
    file: 'shiori-loader-mono-light.json',
    data: buildLottie({ name: 'Shiori Loader Mono Light', monochromeColor: '#FFFFFF' }),
  },
  {
    file: 'shiori-loader-mono-dark.json',
    data: buildLottie({ name: 'Shiori Loader Mono Dark', monochromeColor: '#111827' }),
  },
];

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });

  for (const target of TARGETS) {
    const outPath = path.join(OUT_DIR, target.file);
    await fs.writeFile(outPath, JSON.stringify(target.data), 'utf8');
    console.log(`Generated assets/animations/${target.file}`);
  }

  // Also write an animated SVG preview you can open directly in any browser
  await fs.writeFile(
    path.join(OUT_DIR, 'shiori-loader.svg'),
    buildAnimatedSvg({ monochromeColor: null }),
    'utf8'
  );
  console.log('Generated assets/animations/shiori-loader.svg');

  console.log('\nDone! All Shiori loader animations saved to assets/animations/.');
}

main().catch((err) => {
  console.error('Loader animation generation failed:', err);
  process.exit(1);
});