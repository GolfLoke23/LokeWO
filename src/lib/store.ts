import { Data, emptyProfile, Profile, Table, Workout } from './types';

export interface Store { load(): Promise<Data>; save(t: Table, row: any): Promise<void>; remove(t: Table, id: string): Promise<void>; saveProfile(p: Profile): Promise<void> }

const mem: Record<string, string> = {};
export const kv = {
  get(k: string): any { try { const v = localStorage.getItem(k) ?? mem[k]; return v ? JSON.parse(v) : null } catch { return mem[k] ? JSON.parse(mem[k]) : null } },
  set(k: string, v: any) { const s = JSON.stringify(v); mem[k] = s; try { localStorage.setItem(k, s) } catch { throw new Error('Webbläsaren blockerar lagring eller så är den full. Ändringen finns bara tills du stänger sidan.') } },
  del(k: string) { delete mem[k]; try { localStorage.removeItem(k) } catch {} },
};

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16)));

const KEY = 'fos.data.v1';
export const readLocal = (): Data => ({ profile: { ...emptyProfile }, workouts: [], plans: [], goals: [], ...(kv.get(KEY) || {}) });
export const localStore: Store = {
  async load() { return readLocal() },
  async save(t, row) { const d: any = readLocal(); const i = d[t].findIndex((r: any) => r.id === row.id); i < 0 ? d[t].push(row) : (d[t][i] = row); kv.set(KEY, d) },
  async remove(t, id) { const d: any = readLocal(); d[t] = d[t].filter((r: any) => r.id !== id); if (t === 'workouts') d.plans.forEach((p: any) => p.workout_id === id && (p.workout_id = null)); kv.set(KEY, d) },
  async saveProfile(profile) { kv.set(KEY, { ...readLocal(), profile }) },
};

/* ---------- Supabase (REST, no SDK) ---------- */
export type Config = { url: string; key: string };
declare const __SB_URL__: string, __SB_KEY__: string;
export const builtInConfig = !!(__SB_URL__ && __SB_KEY__);
export const getConfig = (): Config | null => builtInConfig ? { url: __SB_URL__, key: __SB_KEY__ } : kv.get('fos.sb');
export type Session = { access_token: string; refresh_token: string; expires_at: number; user: { id: string; email: string } };

const SV = [['invalid login', 'Fel e-post eller lösenord.'], ['not confirmed', 'Bekräfta din e-post först. Kolla mejlen.'], ['rate limit', 'För många försök. Vänta en stund.'], ['security purposes', 'Vänta en minut och försök igen.'], ['should be different', 'Välj ett annat lösenord än det gamla.'], ['password should', 'Lösenordet är för svagt. Använd minst 8 tecken.']];
async function parse(r: Response) {
  const text = await r.text(); let body: any = null; try { body = text ? JSON.parse(text) : null } catch {}
  if (!r.ok) { const m = body?.msg || body?.error_description || body?.message || `Serverfel ${r.status}`; throw new Error(SV.find(([k]) => m.toLowerCase().includes(k))?.[1] || m) }
  return body;
}
async function net(url: string, init: RequestInit) { try { return await fetch(url, init) } catch { throw new Error('Kunde inte nå servern. Kontrollera uppkopplingen.') } }

export function supabase(cfg: Config) {
  const base = cfg.url.replace(/\/+$/, '');
  let session: Session | null = kv.get('fos.session');
  const keep = (s: any) => { session = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at ?? Date.now() / 1000 + (s.expires_in ?? 3600), user: s.user }; kv.set('fos.session', session); return session };
  const auth = (path: string, body?: any, method = 'POST', token?: string) => net(`${base}/auth/v1/${path}`, { method, headers: { apikey: cfg.key, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(parse);
  let refreshing: Promise<any> | null = null;
  async function token() {
    if (!session) throw new Error('Utloggad');
    if (session.expires_at - Date.now() / 1000 < 60) {
      refreshing ??= auth('token?grant_type=refresh_token', { refresh_token: session.refresh_token }).then(keep).finally(() => (refreshing = null));
      await refreshing;
    }
    return session!.access_token;
  }
  const rest = async (path: string, init: RequestInit = {}) => parse(await net(`${base}/rest/v1/${path}`, { ...init, headers: { apikey: cfg.key, Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json', ...(init.headers || {}) } }));
  async function all(path: string) { const out: any[] = []; for (let from = 0; ; from += 1000) { const page = await rest(`${path}&limit=1000&offset=${from}`); out.push(...page); if (page.length < 1000) return out } }
  const num = (v: any) => (v == null ? null : Number(v));

  const store: Store = {
    async load() {
      const [p, w, plans, goals] = await Promise.all([
        all('profiles?select=*'),
        all('workouts?select=*,workout_exercises(name,position,exercise_sets(reps,weight,position))&order=date.desc,id'),
        all('plans?select=*&order=date,time,id'), all('goals?select=*&order=start_date,id'),
      ]);
      const pos = (a: any, b: any) => a.position - b.position;
      const workouts: Workout[] = w.map(({ workout_exercises, user_id, created_at, ...x }) => ({ ...x, distance_km: num(x.distance_km), exercises: (workout_exercises || []).sort(pos).map((e: any) => ({ name: e.name, sets: e.exercise_sets.sort(pos).map((s: any) => ({ reps: s.reps, weight: num(s.weight) })) })) }));
      const strip = ({ user_id, created_at, ...x }: any) => x;
      return { profile: p[0] ? { ...emptyProfile, ...strip(p[0]) } : { ...emptyProfile }, workouts, plans: plans.map(strip).map((p: any) => ({ ...p, time: p.time?.slice(0, 5) ?? null, end_time: p.end_time?.slice(0, 5) ?? null })), goals: goals.map(g => ({ ...strip(g), start_value: +g.start_value, target: +g.target, current_value: +g.current_value })) };
    },
    async save(t, row) {
      if (t === 'workouts') await rest('rpc/save_workout', { method: 'POST', body: JSON.stringify({ w: row }) });
      else await rest(t, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
    },
    async remove(t, id) { await rest(`${t}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' }) },
    async saveProfile(p) { await rest('profiles?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ ...p, user_id: session!.user.id }) }) },
  };

  return {
    store, token,
    url: base, key: cfg.key,
    async rpc(name: string) { return rest('rpc/' + name, { method: 'POST', body: '{}' }) },
    async feed(): Promise<string | null> { return (await rest('calendar_feeds?select=token'))[0]?.token ?? null },
    createFeed: async () => { await rest('calendar_feeds', { method: 'POST', body: JSON.stringify({ user_id: session!.user.id }) }) },
    deleteFeed: async () => { await rest(`calendar_feeds?user_id=eq.${session!.user.id}`, { method: 'DELETE' }) },
    async team(): Promise<{ code: string } | null> { return (await rest(`team_members?select=code&user_id=eq.${session!.user.id}`))[0] ?? null },
    async joinTeam(name: string, code: string, challenge: number) { await rest('team_members?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ user_id: session!.user.id, name, code, challenge }) }) },
    leaveTeam: async () => { await rest(`team_members?user_id=eq.${session!.user.id}`, { method: 'DELETE' }) },
    push: {
      get: async (endpoint: string) => (await rest(`push_subs?select=*&endpoint=eq.${encodeURIComponent(endpoint)}`))[0] ?? null,
      save: async (row: any) => { await rest('push_subs?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ ...row, user_id: session!.user.id }) }) },
      patch: async (endpoint: string, o: any) => { await rest(`push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'PATCH', body: JSON.stringify(o) }) },
      del: async (endpoint: string) => { await rest(`push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE' }) },
    },
    get session() { return session },
    async signIn(email: string, password: string) { keep(await auth('token?grant_type=password', { email, password })) },
    async signUp(email: string, password: string) { const r = await auth(`signup?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email, password }); if (r.access_token) { keep(r); return true } if ((r.identities ?? r.user?.identities)?.length === 0) throw new Error('Det finns redan ett konto med den e-posten. Logga in, eller välj Glömt?'); return false },
    async recover(email: string) { await auth(`recover?redirect_to=${encodeURIComponent(location.origin + location.pathname)}`, { email }) },
    async setPassword(password: string) { await auth('user', { password }, 'PUT', await token()) },
    async fromHash(hash: string) { const q = new URLSearchParams(hash.slice(1)); const a = q.get('access_token'); if (!a) return q.get('error_description'); const user = await auth('user', undefined, 'GET', a); keep({ access_token: a, refresh_token: q.get('refresh_token'), expires_in: +(q.get('expires_in') || 3600), user }); return q.get('type') === 'recovery' ? 'recovery' : null },
    async signOut() { try { await auth('logout', undefined, 'POST', await token()) } catch {} session = null; kv.del('fos.session') },
  };
}
export type Cloud = ReturnType<typeof supabase>;
