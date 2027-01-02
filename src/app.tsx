import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Cloud, getConfig, localStore, supabase } from './lib/store';
import { Data, emptyProfile, Plan, Table, Workout } from './lib/types';
import { Icon } from './ui';
import { Dashboard } from './pages/dashboard';
import { Training, WorkoutEditor } from './pages/training';
import { Analytics, Calendar } from './pages/analytics';
import { Goals, Coach } from './pages/goals';
import { Profile, Auth } from './pages/profile';
import { Compete } from './pages/compete';
import { More } from './pages/more';
import { RestBar } from './rest';
import { initRest } from './push';
import { Summary, Welcome } from './muscles';
import { Badges } from './pages/badges';

export type App = {
  data: Data; cloud: Cloud | null;
  save: (t: Table, row: any) => Promise<void>; remove: (t: Table, id: string) => Promise<void>;
  saveProfile: (p: Data['profile']) => Promise<void>; reload: () => Promise<void>;
  edit: (w?: Partial<Workout>, plan?: Plan) => void; go: (p: string) => void; toast: (m: string) => void; summarize: (w: Workout, before: Workout[]) => void;
};
const NAV: [string, string, string][] = [['home', 'home', 'Översikt'], ['train', 'train', 'Träning'], ['stats', 'stats', 'Statistik'], ['menu', 'more', 'Mer']];
const SUB = ['cal', 'goals', 'badges', 'compete', 'coach', 'profile'];
const PAGES: any = { more: More, home: Dashboard, train: Training, stats: Analytics, cal: Calendar, goals: Goals, badges: Badges, coach: Coach, compete: Compete, profile: Profile };
const pageFromHash = () => { const h = location.hash.slice(1); return h in PAGES ? h : 'home' };

const Scene = () => <svg className="scene" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
  <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" className="s0" /><stop offset=".62" className="s1" /><stop offset="1" className="s2" /></linearGradient>
    <radialGradient id="sun"><stop offset="0" className="g0" /><stop offset="1" className="g1" /></radialGradient></defs>
  <rect width="1440" height="900" fill="url(#sky)" /><circle cx="1080" cy="470" r="430" fill="url(#sun)" />
  <path className="m1" d="M0 560L150 450 250 500 420 340 560 470 700 420 860 540 1010 400 1130 480 1290 370 1440 470V900H0z" />
  <path className="m2" d="M0 640L180 520 330 610 470 540 650 660 820 600 990 670 1180 560 1320 620 1440 570V900H0z" />
  <path className="m3" d="M0 690C200 640 330 700 520 725S900 700 1100 730s260-20 340-35V900H0z" />
  {[...Array(46)].map((_, i) => { const x = (i * 97) % 1440, h = 26 + ((i * 37) % 44), y = 760 + ((i * 53) % 90); return <path key={i} className="m4" d={`M${x} ${y - h}l${h / 4} ${h}h${-h / 2}z`} /> })}
  <rect className="m4" y="830" width="1440" height="70" />
  {[0, 1, 2, 3, 4, 5].map(i => <rect key={i} className="mist" x={760 - i * 26} y={752 + i * 13} width={250 + i * 50} height="1.5" />)}</svg>;

function Root() {
  const cfg = getConfig();
  const cloud = useMemo(() => (cfg?.url ? supabase(cfg) : null), [cfg?.url, cfg?.key]);
  const [signedIn, setSigned] = useState(!!cloud?.session), [recovery, setRecovery] = useState(false), [authMsg, setAuthMsg] = useState('');
  const [data, setData] = useState<Data | null>(null), [error, setError] = useState('');
  const [page, setPage] = useState(pageFromHash), [editor, setEditor] = useState<{ w?: Partial<Workout>; plan?: Plan } | null>(null), [summary, setSummary] = useState<{ w: Workout; before: Workout[] } | null>(null), [msg, setMsg] = useState('');
  const store = cloud ? cloud.store : localStore;
  const toast = useCallback((m: string) => { setMsg(m); setTimeout(() => setMsg(''), 4000) }, []);
  const reload = useCallback(async () => { setError(''); try { setData(await store.load()) } catch (e: any) { if (cloud && !cloud.session) setSigned(false); setError(e.message) } }, [store]);

  useEffect(() => {
    const h = location.hash;
    if (cloud && /access_token=|error_description=/.test(h)) { history.replaceState(null, '', location.pathname); cloud.fromHash(h).then(r => { if (r === 'recovery') setRecovery(true); else if (r) setAuthMsg(r); setSigned(!!cloud.session) }).catch(e => setAuthMsg(e.message)) }
    const f = () => setPage(pageFromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => { if (!cloud || signedIn) reload(); else setData(null) }, [signedIn, reload]);
  useEffect(() => (cloud && signedIn ? initRest(cloud) : undefined), [signedIn]);

  const go = (p: string) => { setPage(p); try { history.replaceState(null, '', '#' + p) } catch {} scrollTo(0, 0) };
  const theme = data?.profile.theme || 'dusk';
  const shell = (c: React.ReactNode) => <div data-theme={theme}><Scene />{c}{msg && <div className="toast" role="status">{msg}</div>}</div>;

  if (cloud && (!signedIn || recovery)) return shell(<Auth cloud={cloud} recovery={recovery} initial={authMsg} done={() => { setRecovery(false); setSigned(true) }} />);
  if (!data) return shell(<div className="center">{error ? <div className="card authcard"><h2>Kunde inte hämta din data</h2><p className="error">{error}</p><button className="btn" onClick={reload}>Försök igen</button>{cloud && <button className="btn ghost" onClick={async () => { await cloud.signOut(); setSigned(false) }}>Logga ut</button>}</div> : <div className="loader"><i /><p>Hämtar din träning…</p></div>}</div>);

  const guard = async (fn: () => Promise<void>) => { try { await fn() } catch (e: any) { toast(e.message); throw e } finally { try { setData(await store.load()) } catch {} } };
  const app: App = {
    data, cloud, reload, go, toast, summarize: (w, before) => setSummary({ w, before }),
    save: (t, row) => guard(() => store.save(t, row)),
    remove: (t, id) => guard(() => store.remove(t, id)).then(() => toast('Borttaget')),
    saveProfile: p => guard(() => store.saveProfile({ ...emptyProfile, ...p })),
    edit: (w, plan) => setEditor({ w, plan }),
  };
  const Page = PAGES[page] || Dashboard;
  const initials = data.profile.name.trim().split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase() || 'JAG';
  return shell(<>
    <nav className="rail"><button className="avatar" onClick={() => go('profile')} aria-label="Ditt konto">{initials}</button>
      {NAV.map(([icon, id, label]) => <button key={id} className={page === id || (id === 'more' && SUB.includes(page)) ? 'on' : ''} onClick={() => go(id)} aria-label={label}><Icon n={icon} /><span>{label}</span></button>)}</nav>
    <main key={page}>{!cloud && <button className="banner" onClick={() => go('profile')}>Sparas bara på den här enheten</button>}{SUB.includes(page) && <button className="link backlink" onClick={() => go('more')}>‹ Mer</button>}<Page app={app} /></main>
    <RestBar />
    <Welcome app={app} />
    <button className="fab" onClick={() => app.edit()} aria-label="Logga pass"><Icon n="plus" s={26} /></button>
    {summary && <Summary w={summary.w} before={summary.before} goals={data.goals} close={() => setSummary(null)} />}
    {editor && <WorkoutEditor app={app} initial={editor.w} plan={editor.plan} close={() => setEditor(null)} />}
  </>);
}
createRoot(document.getElementById('root')!).render(<Root />);
