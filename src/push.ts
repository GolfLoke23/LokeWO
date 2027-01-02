import type { Cloud } from './lib/store';

/** Public half of the VAPID key pair (safe in the browser). The private half lives only in Vercel. */
export const VAPID = 'BILFG-OMZzmRhEpigXhJpDaLsIfu36miK8g04M0sWDYBPD-T5WxEA20B4Pcr3nhwAYHLxPca71MxSBTiapyTrEI';
const key = (s: string) => { const r = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)) };

export function pushEnv() {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  return { ios, standalone, ok, needInstall: ios && !standalone };
}
export async function currentSub(): Promise<PushSubscription | null> {
  try { const reg = await navigator.serviceWorker.ready; return await reg.pushManager.getSubscription() } catch { return null }
}
export async function subscribe(): Promise<PushSubscription> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Du sa nej till notiser. Ändra det i telefonens inställningar för Level Up.');
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(VAPID) });
}
export async function call(cloud: Cloud, body: any) {
  const r = await fetch('/api/rest', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await cloud.token()) }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(r.status === 404 ? 'Notiserna är inte påslagna på den här enheten.' : r.status === 501 ? 'Notiser är inte färdigkonfigurerade på servern.' : 'Servern svarade ' + r.status);
}
/** While signed in: ask the server for a "rest is over" notification whenever the rest timer starts. */
export function initRest(cloud: Cloud) {
  let id = '';
  const start = async (e: any) => {
    try {
      if (Notification.permission !== 'granted') return;
      const sub = await currentSub(); if (!sub) return;
      id = String(Date.now()); await call(cloud, { endpoint: sub.endpoint, seconds: e.detail?.seconds || 90, id });
    } catch {}
  };
  const stop = async () => { try { if (!id) return; id = ''; const sub = await currentSub(); if (sub) await cloud.push.patch(sub.endpoint, { rest_id: null }) } catch {} };
  addEventListener('fos-rest', start); addEventListener('fos-rest-stop', stop);
  return () => { removeEventListener('fos-rest', start); removeEventListener('fos-rest-stop', stop) };
}
