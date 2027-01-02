// Shared helpers for the push endpoints. The underscore keeps this file from becoming a route.
import webpush from 'web-push';

export const TEXT = {
  remind: ['Dags att träna 💪', 'Inget loggat idag än. Ett kort pass räknas också.'],
  streak: ['Din vecka är tom 🔥', 'Träna före söndag kväll så håller du serien vid liv.'],
  rest: ['Pausen är slut 💪', 'Dags för nästa set.'],
  test: ['Notiser fungerar ✅', 'Så här ser en notis från Level Up ut.'],
};
export function setup() {
  const { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject = 'https://lokewo.vercel.app' } = process.env;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv); return true;
}
export function payload(it) {
  if (it.kind === 'plan') return { title: 'Snart dags för ' + String(it.title || 'ditt pass').slice(0, 60), body: it.time ? `Planerat kl ${it.time}. Lycka till!` : 'Lycka till!', tag: 'plan', url: './#home' };
  const [title, body] = TEXT[it.kind] || TEXT.test;
  return { title, body, tag: it.kind === 'rest' ? 'rest' : it.kind, url: it.kind === 'rest' ? './#train' : './#home' };
}
/** Returns 'ok', 'gone' (subscription expired) or 'fail'. */
export async function send(sub, data) {
  try { await webpush.sendNotification(sub, JSON.stringify(data), { TTL: 3600, urgency: 'high' }); return 'ok' }
  catch (e) { return e?.statusCode === 404 || e?.statusCode === 410 ? 'gone' : 'fail' }
}
