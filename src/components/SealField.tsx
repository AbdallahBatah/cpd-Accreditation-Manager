'use client';

import { useEffect, useRef, useState } from 'react';

const SCALLOPS = 22; // the same number of scallops as the company seal
const OUTER = SCALLOPS * 8;
const RING = SCALLOPS * 5;

type Dot = {
  x: number; y: number; vx: number; vy: number;
  tx: number; ty: number; // resting place, in seal radii from the centre
  turn: number; // ring rotation direction
  size: number; red: boolean; star: boolean; wait: number;
};

/** The CPD letters and the line through them, measured from the logo file. */
function letterDots() {
  const letters = [
    { ch: 'C', from: -0.454, to: -0.17, split: -0.316 },
    { ch: 'P', from: -0.114, to: 0.119, split: 0 },
    { ch: 'D', from: 0.179, to: 0.451, split: 0.31 },
  ];
  const line = [[-0.495, 0.19], [-0.38, 0.095], [-0.26, 0.045], [-0.13, 0.03], [-0.01, 0.055], [0.1, 0.06], [0.2, 0.04], [0.3, -0.015], [0.39, -0.1]];
  const lineY = (x: number) => {
    for (let i = 1; i < line.length; i++) {
      const [x0, y0] = line[i - 1], [x1, y1] = line[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return line[line.length - 1][1];
  };
  const out: { x: number; y: number; red: boolean }[] = [];
  const size = 200;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return out;
  const top = -0.144, height = 0.307, step = 0.0205;
  for (const l of letters) {
    g.clearRect(0, 0, size, size);
    g.font = '900 200px Arial, Helvetica, sans-serif';
    const m = g.measureText(l.ch);
    const w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft;
    const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    g.save();
    g.scale(size / w, size / h);
    g.fillText(l.ch, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
    g.restore();
    const px = g.getImageData(0, 0, size, size).data;
    for (let x = l.from + step / 2; x < l.to; x += step) {
      for (let y = top + step / 2; y < top + height; y += step) {
        const ix = Math.floor(((x - l.from) / (l.to - l.from)) * size);
        const iy = Math.floor(((y - top) / height) * size);
        if (px[(iy * size + ix) * 4 + 3] > 120 && Math.abs(y - lineY(x)) > 0.03) out.push({ x, y, red: x > l.split });
      }
    }
  }
  for (let x = -0.495; x <= 0.39; x += 0.013) out.push({ x, y: lineY(x), red: false });
  return out;
}

function drawStar(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.4 : r;
    g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.closePath();
}

/** Drawing one small picture many times is far cheaper than filling one path made of a thousand circles. */
function dotPicture(colour: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  if (g) { g.fillStyle = colour; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill(); }
  return c;
}

/** `onNavy` draws the same seal in white and light red, for dark backgrounds. */
export function SealField({ pauseLabel, playLabel, onNavy = false }: { pauseLabel: string; playLabel: string; onNavy?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(false);
  const wakeRef = useRef<() => void>(() => {});
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const slot = host?.querySelector<HTMLElement>('[data-seal-slot]');
    const g = canvas?.getContext('2d');
    if (!canvas || !host || !slot || !g) return;
    const NAVY = onNavy ? '#ffffff' : '#1a205f', RED = onNavy ? '#ff7a7d' : '#b30f16';

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const copy = host.querySelector<HTMLElement>('[data-hero-copy]');
    const quiet = { l: 0, r: 0, t: 0, b: 0 }; // no drifting dots behind the text
    let W = 0, H = 0, cx = 0, cy = 0, R = 0;
    let frame = 0, last = 0, clock = 0, spin = 0, visible = true;
    const mouse = { x: -9999, y: -9999 };

    const seal: Dot[] = [];
    const add = (tx: number, ty: number, o: Partial<Dot>) =>
      seal.push({ x: 0, y: 0, vx: 0, vy: 0, tx, ty, turn: 0, size: 1.4, red: false, star: false, wait: Math.random() * 0.9, ...o });
    const polar = (n: number, radius: (a: number) => number, shift: number, o: Partial<Dot>) => {
      for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + ((i + shift) / n) * Math.PI * 2;
        add(Math.cos(a) * radius(a + Math.PI / 2), Math.sin(a) * radius(a + Math.PI / 2), o);
      }
    };
    polar(OUTER, (a) => 0.97 + 0.03 * Math.cos(SCALLOPS * a), 0, { turn: 1, size: 1.2 });
    polar(RING, (a) => 0.9 + 0.03 * Math.cos(SCALLOPS * a), 0, { turn: 1, size: 2, red: true });
    polar(RING, () => 0.83, 0.5, { turn: 1, size: 1.7, red: true });
    polar(RING, () => 0.765, 0, { turn: 1, size: 1.5, red: true });
    polar(120, () => 0.695, 0, { size: 0.9 });
    const starSpots = [[-0.356, -0.335], [-0.19, -0.415], [0, -0.457], [0.187, -0.415], [0.355, -0.335]];
    for (const [x, y] of starSpots) {
      add(x, y, { star: true });
      add(x, y < -0.44 ? 0.418 : -y - 0.028, { star: true });
    }
    for (const d of letterDots()) add(d.x, d.y, { red: d.red, size: 1.75 });

    const pictures = [dotPicture(NAVY), dotPicture(RED)];
    let field: Dot[] = [];
    const inQuiet = (d: Dot) => d.x > quiet.l && d.x < quiet.r && d.y > quiet.t && d.y < quiet.b;
    const inSeal = (d: Dot) => Math.hypot(d.x - cx, d.y - cy) < R;
    const scatter = (d: Dot) => {
      for (let i = 0; i < 20; i++) { d.x = Math.random() * W; d.y = Math.random() * H; if (!inQuiet(d)) return; }
    };

    const measure = (first: boolean) => {
      const box = host.getBoundingClientRect(), s = slot.getBoundingClientRect();
      const ox = cx, oy = cy, oR = R || 1;
      W = box.width; H = box.height;
      cx = s.left - box.left + s.width / 2;
      cy = s.top - box.top + s.height / 2;
      R = Math.min(s.width, s.height) / 2;
      const c = copy?.getBoundingClientRect();
      if (c) Object.assign(quiet, { l: c.left - box.left - 14, r: c.right - box.left + 14, t: c.top - box.top - 14, b: c.bottom - box.top + 14 });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      const wanted = Math.min(85, Math.round((W * H) / 13000));
      while (field.length < wanted) {
        const speed = 7 + Math.random() * 9, a = Math.random() * Math.PI * 2;
        const d: Dot = { x: 0, y: 0, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, tx: 0, ty: 0, turn: 0, size: 1.6 + Math.random() * 1.2, red: Math.random() < 0.35, star: false, wait: 0 };
        scatter(d); field.push(d);
      }
      field = field.slice(0, wanted);
      for (const d of seal) {
        if (still) { d.x = cx + d.tx * R; d.y = cy + d.ty * R; }
        else if (first) scatter(d);
        else { d.x = cx + ((d.x - ox) / oR) * R; d.y = cy + ((d.y - oy) / oR) * R; }
      }
    };

    const step = (dt: number) => {
      clock += dt; spin += dt * 0.022;
      const cos = Math.cos(spin), sin = Math.sin(spin);
      const damp = Math.pow(0.0025, dt), reach = Math.max(60, R * 0.36);
      for (const d of seal) {
        if (clock < d.wait) continue;
        const ux = d.turn ? d.tx * cos - d.ty * sin : d.tx;
        const uy = d.turn ? d.tx * sin + d.ty * cos : d.ty;
        let ax = (cx + ux * R - d.x) * 26, ay = (cy + uy * R - d.y) * 26;
        const mx = d.x - mouse.x, my = d.y - mouse.y, m = Math.hypot(mx, my);
        if (m < reach && m > 0.1) { const f = (1 - m / reach) * 2600; ax += (mx / m) * f; ay += (my / m) * f; }
        d.vx = (d.vx + ax * dt) * damp; d.vy = (d.vy + ay * dt) * damp;
        d.x += d.vx * dt; d.y += d.vy * dt;
      }
      for (const d of field) {
        d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.x < -20) d.x = W + 20; else if (d.x > W + 20) d.x = -20;
        if (d.y < -20) d.y = H + 20; else if (d.y > H + 20) d.y = -20;
      }
    };

    const hidden = (d: Dot) => inSeal(d) || inQuiet(d);

    const draw = () => {
      const seen = field.filter((d) => !hidden(d));
      g.clearRect(0, 0, W, H);
      const small = Math.min(1, R / 250);

      g.lineWidth = 0.8;
      const far = 118;
      const link = (a: Dot, bx: number, by: number, strength: number, colour: string) => {
        const q = Math.hypot(a.x - bx, a.y - by);
        if (q > far) return;
        g.globalAlpha = (1 - q / far) * strength; g.strokeStyle = colour;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(bx, by); g.stroke();
      };
      for (let i = 0; i < seen.length; i++) {
        const a = seen[i];
        for (let j = i + 1; j < seen.length; j++) link(a, seen[j].x, seen[j].y, 0.3, a.red && seen[j].red ? RED : NAVY);
        for (let j = 0; j < OUTER; j += 4) link(a, seal[j].x, seal[j].y, 0.35, NAVY);
        link(a, mouse.x, mouse.y, 0.6, RED);
      }

      let joined = 0;
      const mesh = (path: () => void, colour: string, alpha: number) => {
        g.globalAlpha = alpha; g.strokeStyle = colour; joined = 0; g.beginPath(); path(); g.stroke();
      };
      const near = R * 0.16;
      const join = (a: Dot, b: Dot) => { if (Math.hypot(a.x - b.x, a.y - b.y) < near) {
        g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
        if (++joined % 40 === 0) { g.stroke(); g.beginPath(); } // short paths draw much faster than one long one
      } };
      mesh(() => { for (let i = 0; i < OUTER; i++) join(seal[i], seal[(i + 1) % OUTER]); }, NAVY, 0.55);
      mesh(() => {
        for (let row = 0; row < 2; row++) {
          const s = OUTER + row * RING, n = s + RING;
          for (let i = 0; i < RING; i++) {
            join(seal[s + i], seal[n + i]);
            join(seal[s + i], seal[n + ((i + (row ? 1 : RING - 1)) % RING)]);
          }
        }
        for (const s of [OUTER, OUTER + 2 * RING]) for (let i = 0; i < RING; i++) join(seal[s + i], seal[s + ((i + 1) % RING)]);
      }, RED, 0.5);

      const dot = (d: Dot, r: number) => g.drawImage(pictures[d.red ? 1 : 0], d.x - r, d.y - r, r * 2, r * 2);
      g.globalAlpha = 1; g.fillStyle = NAVY;
      for (const d of seal) {
        // While the seal gathers, nothing may pass over the words.
        if (inQuiet(d) && !inSeal(d)) continue;
        if (d.star) { g.beginPath(); drawStar(g, d.x, d.y, R * 0.066); g.fill(); }
        else dot(d, d.size * small + 0.25);
      }
      g.globalAlpha = 0.6;
      for (const d of seen) dot(d, d.size);
      g.globalAlpha = 1;
    };

    // A device that cannot keep up gets the finished seal, standing still.
    const settle = () => {
      const cos = Math.cos(spin), sin = Math.sin(spin);
      for (const d of seal) {
        d.x = cx + (d.turn ? d.tx * cos - d.ty * sin : d.tx) * R;
        d.y = cy + (d.turn ? d.tx * sin + d.ty * cos : d.ty) * R;
        d.vx = d.vy = 0;
      }
      draw();
    };
    let slow = 0; // milliseconds spent on late frames

    const tick = (now: number) => {
      frame = 0;
      const gap = now - (last || now), dt = Math.min(gap / 1000, 0.033);
      last = now;
      slow = gap > 90 ? slow + gap : Math.max(0, slow - gap);
      if (slow > 1500) { slow = 0; settle(); pausedRef.current = true; setPaused(true); return; }
      step(dt); draw(); wake();
    };
    const wake = () => {
      if (frame || still || pausedRef.current || !visible || document.hidden) return;
      frame = requestAnimationFrame(tick);
    };
    wakeRef.current = () => { last = 0; wake(); };

    const move = (e: PointerEvent) => { const b = host.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; };
    const leave = () => { mouse.x = mouse.y = -9999; };
    const burst = (e: PointerEvent) => {
      if ((e.target as Element).closest('a,button,input')) return;
      move(e);
      if (Math.hypot(mouse.x - cx, mouse.y - cy) > R || still) return;
      for (const d of seal) { const a = Math.random() * 7, v = 300 + Math.random() * 900; d.vx += Math.cos(a) * v; d.vy += Math.sin(a) * v; }
      if (e.pointerType !== 'mouse') leave();
    };
    const resize = new ResizeObserver(() => { measure(false); draw(); });
    const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wakeRef.current(); });
    const shown = () => wakeRef.current();

    measure(true); draw(); wake();
    resize.observe(host); watch.observe(host);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', leave);
    host.addEventListener('pointerdown', burst);
    document.addEventListener('visibilitychange', shown);
    return () => {
      cancelAnimationFrame(frame); resize.disconnect(); watch.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('pointerdown', burst);
      document.removeEventListener('visibilitychange', shown);
    };
  }, [onNavy]);

  return (
    <>
      <canvas ref={canvasRef} className="seal-canvas" aria-hidden="true" />
      <button
        type="button" className="seal-pause"
        onClick={() => { pausedRef.current = !paused; setPaused(!paused); wakeRef.current(); }}
      >
        {paused ? playLabel : pauseLabel}
      </button>
    </>
  );
}
