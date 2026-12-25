import React, { useState } from 'react';
import { ALL, DESC, LIB } from './lib/exercises';

export function Picker({ recent, chosen, add, done }: { recent: string[]; chosen: string[]; add: (name: string) => void; done: () => void }) {
  const [q, setQ] = useState(''), [group, setGroup] = useState(recent.length ? 'Senaste' : 'Bröst'), [info, setInfo] = useState('');
  const term = q.trim().toLowerCase(), has = chosen.map(c => c.toLowerCase());
  const seen = new Set<string>();
  const list = (term ? ALL.filter(e => e.name.toLowerCase().includes(term)) : group === 'Senaste' ? recent.map(name => ALL.find(e => e.name.toLowerCase() === name.toLowerCase()) || { name, gear: 'Egen', group: '' }) : ALL.filter(e => e.group === group)).filter(e => !seen.has(e.name) && !!seen.add(e.name));
  return <div className="picker">
    <div className="row"><input type="search" placeholder="Sök övning" aria-label="Sök övning" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.preventDefault()} /><button type="button" className="btn" onClick={done}>Klar</button></div>
    {!term && <div className="chips">{[...(recent.length ? ['Senaste'] : []), ...Object.keys(LIB)].map(g => <button type="button" key={g} className={g === group ? 'on' : ''} onClick={() => setGroup(g)}>{g}</button>)}</div>}
    <ul className="list">{list.map(e => { const on = has.includes(e.name.toLowerCase()), desc = DESC[e.name.toLowerCase()]; return <li key={e.name}>
      <div className="row"><button type="button" className="pick" disabled={on} onClick={() => add(e.name)}><span><b>{e.name}</b><small>{e.gear}</small></span><em>{on ? '✓ Tillagd' : '+ Lägg till'}</em></button>
        {desc && <button type="button" className="icon" aria-label={'Om ' + e.name} aria-expanded={info === e.name} onClick={() => setInfo(info === e.name ? '' : e.name)}>i</button>}</div>
      {info === e.name && <p className="note">{desc}</p>}</li> })}</ul>
    {term && !ALL.some(e => e.name.toLowerCase() === term) && <button type="button" className="btn ghost block" onClick={() => { add(q.trim().slice(0, 80)); setQ('') }}>Lägg till egen övning ”{q.trim()}”</button>}
  </div>;
}
