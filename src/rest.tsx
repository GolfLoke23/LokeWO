import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Rest timer between sets. Lives outside React state so it survives the editor closing. */
let end = 0; const subs = new Set<() => void>(); const ping = () => subs.forEach(f => f());
export const restSecs = () => { try { const v = localStorage.getItem('fos.rest'); return v === null ? 90 : Math.max(0, Number(v) || 0) } catch { return 90 } };
export const setRestSecs = (n: number) => { try { localStorage.setItem('fos.rest', String(n)) } catch {} };
export const startRest = () => { const s = restSecs(); if (!s) return; end = Date.now() + s * 1000; ping(); window.dispatchEvent(new CustomEvent('fos-rest', { detail: { seconds: s } })) };
const stop = () => { end = 0; ping(); window.dispatchEvent(new CustomEvent('fos-rest-stop')) };

function beep() {
  try { navigator.vibrate?.([250, 120, 250]) } catch {}
  try { const C = (window as any).AudioContext || (window as any).webkitAudioContext, c = new C(), o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(c.currentTime + 0.45) } catch {}
}
export function RestBar() {
  const [, tick] = useState(0);
  useEffect(() => { const f = () => tick(x => x + 1); subs.add(f); const t = setInterval(() => { if (end) f() }, 250); return () => { subs.delete(f); clearInterval(t) } }, []);
  const left = end ? Math.max(0, Math.ceil((end - Date.now()) / 1000)) : -1;
  const over = end && left === 0;
  useEffect(() => { if (!over) return; beep(); const t = setTimeout(() => { if (end && Date.now() >= end) { end = 0; ping() } }, 4000); return () => clearTimeout(t) }, [over]);
  if (left < 0) return null;
  return createPortal(<div className="restbar" role="timer" aria-live="off">
    <b>{over ? 'Dags för nästa set!' : `Vila ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</b>
    <span><button type="button" className="btn ghost" onClick={() => { end = Math.max(Date.now(), end) + 15000; ping() }}>+15 s</button><button type="button" className="icon" aria-label="Stäng vilotimern" onClick={stop}>✕</button></span>
  </div>, document.body);
}
