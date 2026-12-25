'use client';
// WA Kritisk infrastruktur › Salgsmuligheter: de politiske sakene om forsvar, energi og samferdsel fra WA Public Affairs, avgrenset
// på serveren (/api/kritisk/radar). Samme saker, kort og saksprofil. Ingen KI-kjøring og ingen automatisk kontakt.
import { useState } from 'react';
import { Metode } from '@/components/Metode';
import { Seksjon, Segment } from '../../felles';
import { useHusk } from '../../husk';
import { MedRadar, type RSak, type RTilstand } from '../pa/overvaking/radar/felles';
import { SakKort, SaksProfil, settProfilAdresse } from '../pa/kunder/KunderSalg';

type Omrade = 'forsvar' | 'energi' | 'samferdsel';
type KSak = RSak & { omrade?: Omrade };
const OMRADER: [Omrade, string][] = [['forsvar', 'Forsvar'], ['energi', 'Energi'], ['samferdsel', 'Samferdsel']];
type Tilstand = Omit<RTilstand, 'saker'> & { saker: KSak[] } & { nokler?: Record<string, string> };
const REKKE = ['høy', 'middels', 'lav'];
const FORST = 5;

export function PolitiskeSaker({ id }: { id?: string }) {
  return <MedRadar>{(r) => <Saker r={r as unknown as Tilstand} id={id} />}</MedRadar>;
}
function Saker({ r, id }: { r: Tilstand; id?: string }) {
  // Settes før kortene tegnes, så lenkene går til selskapsprofilen her og ikke i WA Public Affairs
  settProfilAdresse((o) => (r.nokler?.[o] ? `#kunder/profil/${r.nokler[o]}` : undefined));
  const [bareSalg, setBareSalg] = useHusk('kf/salg:bare', false);
  const [omrade, setOmrade] = useHusk<Omrade | ''>('kf/salg:omrade', '');
  const [vist, setVist] = useState(FORST);
  if (id) return <SaksProfil id={id} r={r as unknown as RTilstand} side="salg" />;
  const harKandidat = (s: RSak) => s.salg && s.selskaper.some((x) => !x.kunde && x.status !== 'uavklart');
  const gode = r.saker.filter((s) => s.tittelGod);
  const alle = gode.filter((s) => !omrade || s.omrade === omrade).sort((a, b) => Number(harKandidat(b)) - Number(harKandidat(a)) || REKKE.indexOf(a.prioritet) - REKKE.indexOf(b.prioritet) || (b.dato || '').localeCompare(a.dato || ''));
  const salg = alle.filter(harKandidat).length;
  const liste = bareSalg ? alle.filter(harKandidat) : alle;
  return (
    <Seksjon tittel="Politiske saker">
      <div className="lokale-filtre">
        <Segment etikett="Område" verdi={omrade} sett={(v) => { setOmrade(v); setVist(FORST); }} valg={[{ id: '' as const, navn: `Alle (${gode.length})` }, ...OMRADER.map(([o, navn]) => ({ id: o, navn: `${navn} (${gode.filter((s) => s.omrade === o).length})` }))]} />
        <label className="liten-tekst ks-avkrysning"><input type="checkbox" checked={bareSalg} onChange={(e) => { setBareSalg(e.target.checked); setVist(FORST); }} /> Vis bare vurderte salgsmuligheter</label>
        <span className="dempet liten-tekst">{alle.length} {alle.length === 1 ? 'sak' : 'saker'}. {salg ? `${salg} er vurdert som salgsmulighet.` : 'Ingen er vurdert som salgsmulighet nå.'}</span>
      </div>
      {liste.length ? <ul className="ks-saker">{liste.slice(0, vist).map((s) => <SakKort key={s.id} s={s} side="salg" visBehov={harKandidat(s)} r={r as unknown as RTilstand} />)}</ul>
        : <p className="tomt">Ingen saker med disse valgene.</p>}
      {vist < liste.length && <button className="knapp knapp-lys vis-flere" onClick={() => setVist(vist + 10)}>Vis flere ({liste.length - vist} igjen)</button>}
      <Metode tittel="Om sakene">
        <p>Sakene og vurderingene er de samme som i WA Public Affairs. Saker om energi og samferdsel er med når området er hovedsektoren og teksten nevner et av temaene i dette dashbordet. Saker om forsvar er med når de hovedsakelig gjelder forsvar og sikkerhet, eller når et forsvarsselskap i registeret er dokumentert eller sannsynlig berørt.</p>
        <p>En salgsmulighet krever en vurdert konsekvens for en konkret virksomhet og et behov WA kan dekke. Øvrige saker vises for oppfølging. Ingen kontaktes automatisk.</p>
      </Metode>
    </Seksjon>
  );
}
