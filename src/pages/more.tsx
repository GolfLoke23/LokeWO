import React from 'react';
import type { App } from '../app';
import { Icon, Head } from '../ui';

const ITEMS: [string, string, string, string][] = [
  ['cal', 'cal', 'Kalender', 'Planera pass och dagar'],
  ['goals', 'goal', 'Mål', 'Vecko-, månads- och årsmål'],
  ['badges', 'trophy', 'Prestationer', 'Märken och månadens utmaning'],
  ['compete', 'trophy', 'Tävla', 'Jämför träningsdagar med laget'],
  ['coach', 'coach', 'Coach', 'Råd och förslag på nästa vecka'],
  ['profile', 'me', 'Profil och inställningar', 'Konto, notiser, utseende och din data'],
];
export function More({ app }: { app: App }) {
  return <>
    <Head eyebrow="Meny" strong="Mer." soft="Allt annat finns här." />
    <div className="menu">{ITEMS.map(([id, icon, title, sub]) => <button key={id} onClick={() => app.go(id)}><Icon n={icon} s={24} /><span><b>{title}</b><small>{sub}</small></span><Icon n="right" /></button>)}</div>
  </>;
}
