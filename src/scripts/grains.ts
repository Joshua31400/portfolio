// Le champ de grains : une seule population de points qui se réorganise d'une scène à l'autre.
// Chaque scène est ancrée à un emplacement [data-scene] de la page. Le défilement pilote le trajet.
type Dot = { x: number; y: number; r: number; c: string; move?: (time: number) => [number, number] };
type Slot = { el: HTMLElement; kind: string; x: number; y: number; w: number; h: number; dots: Dot[] };

const BLUE = '#2f4bff';
const VIOLET = '#7b4dff';
const LILAC = '#b9b2ff';

let logo: HTMLImageElement | undefined;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const shuffle = <T>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp = (t: number) => Math.min(1, Math.max(0, t));

/** Dessine une forme hors écran puis la convertit en trame de points. */
function halftone(w: number, h: number, count: number, draw: (g: CanvasRenderingContext2D) => void): Dot[] {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w);
  cv.height = Math.ceil(h);
  const g = cv.getContext('2d', { willReadFrequently: true })!;
  draw(g);
  const px = g.getImageData(0, 0, cv.width, cv.height).data;
  let area = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 127) area++;
  const step = Math.max(3.2, Math.sqrt(area / count));
  const dots: Dot[] = [];
  for (let row = 0, y = step / 2; y < h; y += step, row++) {
    for (let x = (row % 2 ? step : step / 2); x < w; x += step) {
      const i = (Math.floor(y) * cv.width + Math.floor(x)) * 4;
      if (px[i + 3] > 127) {
        const hex = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => Math.min(255, Math.round(v / 24) * 24).toString(16).padStart(2, '0')).join('');
        dots.push({ x, y, r: step * 0.37, c: hex });
      }
    }
  }
  return dots;
}

function disc(cx: number, cy: number, radius: number, gap: number, c: string): Dot[] {
  const n = Math.max(1, Math.floor((radius / gap) ** 2));
  return Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996;
    const d = gap * Math.sqrt(i + 0.5);
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: gap * 0.6, c };
  });
}

/** Un lien réseau : ses grains circulent d'un bout à l'autre, comme des paquets. */
function link(ax: number, ay: number, bx: number, by: number, n: number, r: number, c: string, bend = (rnd() - 0.5) * 0.25): Dot[] {
  const mx = (ax + bx) / 2 - (by - ay) * bend;
  const my = (ay + by) / 2 + (bx - ax) * bend;
  const len = Math.hypot(bx - ax, by - ay);
  const speed = 14 / Math.max(len, 1);
  return Array.from({ length: n }, (_, i) => {
    const t0 = i / n;
    const at = (t: number): [number, number] => {
      const u = 1 - t;
      return [u * u * ax + 2 * u * t * mx + t * t * bx, u * u * ay + 2 * u * t * my + t * t * by];
    };
    const [x, y] = at(t0);
    return { x, y, r, c, move: (time: number) => at((t0 + time * speed) % 1) };
  });
}

const shapes: Record<string, (w: number, h: number, n: number) => Dot[]> = {
  network(w, h, n) {
    const u = Math.min(w, h);
    const gap = u / 112;
    const nodes = [
      [0.5, 0.46, 0.13, BLUE], [0.2, 0.2, 0.068, VIOLET], [0.79, 0.16, 0.082, VIOLET], [0.86, 0.56, 0.058, BLUE],
      [0.64, 0.84, 0.076, VIOLET], [0.21, 0.72, 0.064, BLUE], [0.5, 0.06, 0.03, LILAC], [0.97, 0.33, 0.026, LILAC],
      [0.95, 0.8, 0.032, LILAC], [0.4, 0.95, 0.028, LILAC], [0.05, 0.9, 0.024, LILAC], [0.04, 0.44, 0.03, LILAC], [0.05, 0.06, 0.024, LILAC],
    ] as [number, number, number, string][];
    const edges = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 6], [2, 7], [2, 6], [3, 8], [3, 7], [4, 8], [4, 9], [5, 10], [5, 11], [1, 12], [1, 11], [5, 9]];
    const p = nodes.map(([x, y, r, c]) => ({ x: x * w, y: y * h, r: r * u, c }));
    const dots = p.flatMap((q) => disc(q.x, q.y, q.r, gap, q.c));
    const total = edges.reduce((s, [a, b]) => s + Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y), 0);
    const left = Math.max(300, n - dots.length);
    for (const [a, b] of edges) {
      const len = Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
      dots.push(...link(p[a].x, p[a].y, p[b].x, p[b].y, Math.round(Math.min(len / (gap * 1.5), (left * len) / total)), gap * 0.42, LILAC));
    }
    return dots;
  },

  flag(w, h, n) {
    const amp = h * 0.07;
    const dots = halftone(w, h, n, (g) => {
      ['#000091', '#c9cbe0', '#e1000f'].forEach((c, i) => {
        g.fillStyle = c;
        g.fillRect((i * w) / 3, amp, w / 3 + 1, h - amp * 2);
      });
    });
    for (const d of dots) {
      const { x, y } = d;
      d.move = (time) => [x, y + Math.sin((x / w) * 7 - time * 1.6) * amp * (0.25 + (0.75 * x) / w)];
    }
    return dots;
  },

  // Logo de la DSI-RH, échantillonné depuis l'image fournie. Le drapeau prend le relais si elle manque.
  dsirh(w, h, n) {
    if (!logo?.naturalWidth) return shapes.flag(w, h, n);
    return halftone(w, h, n * 1.05, (g) => g.drawImage(logo!, 0, 0, w, h));
  },

  parking(w, h, n) {
    return halftone(w, h, n, (g) => {
      const cols = Math.max(4, Math.round(w / 118));
      const bw = w / cols;
      const bh = h * 0.42;
      const free = new Set([Math.floor(cols * 0.3), cols + Math.floor(cols * 0.72)]);
      for (let row = 0; row < 2; row++) {
        const top = row ? h - bh : 0;
        g.fillStyle = '#6f82d6';
        for (let i = 0; i <= cols; i++) g.fillRect(Math.min(w - 5, Math.max(0, i * bw - 2.5)), top, 5, bh);
        for (let i = 0; i < cols; i++) {
          const cx = (i + 0.5) * bw;
          const cy = top + bh / 2;
          if (free.has(row * cols + i)) {
            const r = Math.min(bw * 0.32, bh * 0.28);
            g.fillStyle = '#f0ab9b';
            g.beginPath();
            g.arc(cx, cy - r * 0.35, r, Math.PI * 0.85, Math.PI * 2.15);
            g.lineTo(cx, cy + r * 1.35);
            g.closePath();
            g.fill();
            g.globalCompositeOperation = 'destination-out';
            g.beginPath();
            g.arc(cx, cy - r * 0.35, r * 0.42, 0, 7);
            g.fill();
            g.globalCompositeOperation = 'source-over';
          } else {
            const cw = bw * 0.56;
            const ch = bh * 0.78;
            g.fillStyle = (i * 7 + row * 3) % 4 === 0 ? '#ffffff' : '#a9b6f5';
            g.beginPath();
            g.roundRect(cx - cw / 2, cy - ch / 2, cw, ch, cw * 0.28);
            g.fill();
            g.globalCompositeOperation = 'destination-out';
            g.fillRect(cx - cw * 0.36, cy - ch * 0.24, cw * 0.72, ch * 0.13);
            g.fillRect(cx - cw * 0.36, cy + ch * 0.24, cw * 0.72, ch * 0.09);
            g.globalCompositeOperation = 'source-over';
          }
        }
      }
    });
  },

  // Redessin du logo A LA CASA, dans le repère de l'image d'origine.
  house(w, h, n) {
    return halftone(w, h, n, (g) => {
      const k = Math.min(w / 330, h / 356);
      g.translate((w - 326 * k) / 2, (h - 356 * k) / 2);
      g.scale(k, k);
      g.translate(-1016, -189);
      const poly = (...p: number[]) => {
        g.beginPath();
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
        g.closePath();
        g.fill();
      };
      const ring = (x: number, y: number, outer: number, inner: number) => {
        const p = new Path2D();
        p.arc(x, y, outer, 0, Math.PI * 2);
        p.closePath();
        p.moveTo(x + inner, y);
        p.arc(x, y, inner, 0, Math.PI * 2);
        g.fill(p, 'evenodd');
      };
      g.fillStyle = '#fc6736';
      g.fillRect(1070, 190, 36, 347);
      g.fillRect(1070, 501, 161, 36);
      poly(1126, 190, 1189, 190, 1291, 380, 1241, 374, 1157, 218, 1062, 394, 1016, 394);
      ring(1256, 457, 85, 51);
      g.globalCompositeOperation = 'destination-out';
      g.fillRect(1231, 488, 53, 60);
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#ffffff';
      ring(1250, 453, 21, 9);
      g.fillRect(1244, 470, 12, 64);
      g.fillRect(1254, 502, 14, 11);
      g.fillRect(1254, 522, 14, 11);
    });
  },

  // Deux machines, une liaison : la dernière scène, à côté du contact.
  link(w, h, n) {
    const r = Math.min(h * 0.4, w * 0.16);
    const gap = Math.max(3.4, r / 17);
    const dots = [...disc(r, h / 2, r, gap, BLUE), ...disc(w - r, h / 2, r, gap, VIOLET)];
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      const y = h / 2 + (i - (rows - 1) / 2) * gap * 2.6;
      dots.push(...link(r * 2, y, w - r * 2, y, Math.round((w - r * 4) / (gap * 2)), gap * 0.5, i % 2 ? VIOLET : LILAC, (i - (rows - 1) / 2) * 0.05));
    }
    return dots.slice(0, n);
  },
};

const canvas = document.querySelector<HTMLCanvasElement>('#grains');
const ctx = canvas?.getContext('2d');
if (canvas && ctx) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const els = [...document.querySelectorAll<HTMLElement>('[data-scene]')];
  let slots: Slot[] = [];
  let traits: { delay: number; dx: number; dy: number }[] = [];
  let vw = 0, vh = 0, max = 0, count = 0;
  let pointer = { x: -999, y: -999 };

  function layout() {
    const w = document.documentElement.clientWidth;
    const resized = w !== vw;
    vw = w;
    vh = innerHeight;
    max = document.documentElement.scrollHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas!.width = vw * dpr;
    canvas!.height = vh * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    count = vw < 760 ? 1300 : 3000;
    if (resized) {
      seed = 7;
      traits = Array.from({ length: count }, () => ({ delay: rnd(), dx: (rnd() - 0.5) * 2, dy: (rnd() - 0.5) * 2 }));
    }
    slots = els.map((el, i) => {
      const b = el.getBoundingClientRect();
      const old = slots[i];
      const same = old && old.w === b.width && old.h === b.height;
      const kind = el.dataset.scene!;
      return { el, kind, x: b.left, y: b.top + scrollY, w: b.width, h: b.height, dots: same ? old.dots : shuffle(shapes[kind](b.width, b.height, count)) };
    });
  }

  function draw(ms: number) {
    const time = reduced.matches ? 0 : ms / 1000;
    const top = scrollY;
    const v = top + vh / 2;
    ctx!.clearRect(0, 0, vw, vh);

    // Quelle paire de scènes, et où en est-on du trajet ?
    let i = 0;
    let t = 0;
    for (let k = 0; k < slots.length - 1; k++) {
      const a = slots[k];
      const b = slots[k + 1];
      const end = Math.min(b.y + b.h / 2 - vh * 0.2, max - vh / 2 - 2);
      const start = Math.max(a.y + a.h / 2 + vh * 0.12, end - vh * (vw < 760 ? 0.6 : 0.7));
      if (v >= start) {
        i = k;
        t = clamp((v - start) / Math.max(1, end - start));
      }
    }
    if (reduced.matches) t = Math.round(t);
    const A = slots[i];
    const B = slots[Math.min(i + 1, slots.length - 1)];
    const shown = (s: Slot) => s.y - top < vh && s.y + s.h - top > 0;
    if ((t === 0 && !shown(A)) || (t === 1 && !shown(B))) return;

    const groups = new Map<string, number[]>();
    for (let n = 0; n < count; n++) {
      const tr = traits[n];
      const a = A.dots[n % A.dots.length];
      const b = B.dots[n % B.dots.length];
      // Les doublons ne se dessinent que pendant le trajet
      if ((t === 0 && n >= A.dots.length) || (t === 1 && n >= B.dots.length)) continue;
      const p = smooth(clamp(t * 1.5 - tr.delay * 0.5));
      const [ax, ay] = a.move ? a.move(time) : [a.x, a.y];
      const [bx, by] = b.move ? b.move(time) : [b.x, b.y];
      const fly = Math.sin(Math.PI * p);
      let x = (A.x + ax) * (1 - p) + (B.x + bx) * p + fly * tr.dx * vw * 0.22;
      let y = (A.y + ay) * (1 - p) + (B.y + by) * p - top + fly * tr.dy * vh * 0.16;
      if (y < -20 || y > vh + 20) continue;
      const dx = x - pointer.x;
      const dy = y - pointer.y;
      const d = dx * dx + dy * dy;
      if (d < 8100 && d > 0.01) {
        const f = (1 - Math.sqrt(d) / 90) ** 2 * 26;
        const l = Math.sqrt(d);
        x += (dx / l) * f;
        y += (dy / l) * f;
      }
      const r = (a.r * (1 - p) + b.r * p) * (1 - fly * 0.35);
      const key = (p < 0.5 ? a.c : b.c) + (fly > 0.55 ? 2 : fly > 0.1 ? 1 : 0);
      let list = groups.get(key);
      if (!list) groups.set(key, (list = []));
      list.push(x, y, r);
    }
    for (const [key, list] of groups) {
      ctx!.globalAlpha = (vw < 760 ? [1, 0.55, 0.25] : [1, 0.7, 0.42])[Number(key.slice(-1))];
      ctx!.fillStyle = key.slice(0, 7);
      ctx!.beginPath();
      for (let k = 0; k < list.length; k += 3) {
        ctx!.moveTo(list[k] + list[k + 2], list[k + 1]);
        ctx!.arc(list[k], list[k + 1], list[k + 2], 0, 6.2832);
      }
      ctx!.fill();
    }
    ctx!.globalAlpha = 1;
  }

  const loop = (ms: number) => {
    draw(ms);
    if (!reduced.matches) requestAnimationFrame(loop);
  };
  const refresh = () => {
    layout();
    if (reduced.matches) draw(0);
  };

  layout();
  requestAnimationFrame(loop);
  new ResizeObserver(refresh).observe(document.body);
  addEventListener('resize', refresh);
  document.fonts.ready.then(refresh);
  const source = document.querySelector<HTMLElement>('[data-src]')?.dataset.src;
  if (source) {
    logo = new Image();
    logo.onload = () => {
      slots = slots.map((s) => (s.kind === 'dsirh' ? { ...s, w: 0 } : s)); // force le recalcul de cette scène
      refresh();
    };
    logo.src = source;
  }
  addEventListener('scroll', () => reduced.matches && draw(0), { passive: true });
  reduced.addEventListener('change', () => requestAnimationFrame(loop));
  if (matchMedia('(hover: hover)').matches) {
    addEventListener('pointermove', (e) => (pointer = { x: e.clientX, y: e.clientY }), { passive: true });
    document.documentElement.addEventListener('pointerleave', () => (pointer = { x: -999, y: -999 }));
  }
}
