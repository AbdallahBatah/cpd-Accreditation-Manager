'use client';

import { type PointerEvent, useRef, useState } from 'react';

/** Draws a signature with a finger, a pen or the mouse. Typing the name is always enough by itself. */
export function SignPad({ name, label, clear }: { name: string; label: string; clear: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), down = useRef(false); const [value, set] = useState('');
  const at = (e: PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) * (700 / r.width), (e.clientY - r.top) * (240 / r.height)] as const; };
  const pen = () => { const c = canvas.current!.getContext('2d')!; c.lineWidth = 4; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#141848'; return c; };
  return <div className="field"><span className="label" id={`${name}-l`}>{label}</span><canvas ref={canvas} width={700} height={240} className="sign-pad" role="img" aria-labelledby={`${name}-l`}
    onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); down.current = true; const c = pen(), [x, y] = at(e); c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.1, y); c.stroke(); }} onPointerMove={(e) => { if (!down.current) return; const c = pen(); c.lineTo(...at(e)); c.stroke(); }} onPointerUp={() => { if (down.current) set(canvas.current!.toDataURL('image/png')); down.current = false; }} onPointerCancel={() => { down.current = false; }} />
    <input type="hidden" name={name} value={value} />{value && <button type="button" className="link-btn" onClick={() => { canvas.current!.getContext('2d')!.clearRect(0, 0, 700, 240); set(''); }}>{clear}</button>}</div>;
}
