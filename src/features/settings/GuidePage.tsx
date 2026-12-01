import { useNavigate } from 'react-router-dom';
import { IconBack } from '../../components/Icons';

export function GuidePage() {
  const nav = useNavigate();
  return (
    <main className="page doc">
      <header className="page-header">
        <button type="button" className="btn icon" aria-label="Späť" onClick={() => nav(-1)}><IconBack /></button>
        <h1 style={{ fontSize: '1.2rem' }}>Návod</h1><span />
      </header>
      <section className="card stack">
        <h2>Inštalácia na iPhone</h2>
        <ol>
          <li>Otvorte adresu aplikácie v <strong>Safari</strong> (iné prehliadače na iPhone inštaláciu nepodporujú).</li>
          <li>Ťuknite na tlačidlo <strong>Zdieľať</strong> (štvorec so šípkou nahor v spodnej lište).</li>
          <li>Vyberte <strong>Pridať na plochu</strong> a potvrďte <strong>Pridať</strong>.</li>
          <li>Aplikáciu otvárajte z ikony na ploche – beží v celoobrazovkovom režime a funguje aj offline.</li>
        </ol>
        <p className="small muted">Pri prvom spustení z plochy nechajte aplikáciu chvíľu otvorenú, aby sa uložila do offline pamäte.</p>
      </section>
      <section className="card stack">
        <h2>Výslovnosť offline</h2>
        <p className="small">Na iPhone: <strong>Nastavenia → Prístupnosť → Hovorený obsah → Hlasy → Angličtina</strong>. Stiahnite hlas pre Spojené kráľovstvo (napr. Daniel) a USA (napr. Samantha) vo vylepšenej kvalite.</p>
      </section>
      <section className="card stack">
        <h2>Ako sa učiť</h2>
        <ul>
          <li>Najprv si urobte <strong>vstupný test</strong> – slová, ktoré poznáte, sa nebudú učiť odznova.</li>
          <li>Každý deň otvorte <strong>Dnes</strong> a dokončite tréning (≈ 15 minút).</li>
          <li>V <strong>Nastavenia → Spôsob odpovede</strong> si vyberte, či chcete odpoveď písať, vyberať zo 4 možností, striedať, alebo len odkryť.</li>
          <li>Na rýchle opakovanie skúste <strong>Dvojice</strong> (Učenie → Precvičovanie → Dvojice): počúvate anglické slovo a ťuknete na jeho preklad, alebo naopak.</li>
          <li>Pri písaní môžete odpoveď <strong>nadiktovať</strong> tlačidlom mikrofónu alebo mikrofónom na klávesnici iPhonu.</li>
          <li>Hodnoťte poctivo: <strong>Neviem</strong> – nevybavili ste si odpoveď; <strong>Ťažké</strong> – vybavili s námahou; <strong>Dobre</strong> – bez problémov; <strong>Ľahké</strong> – okamžite.</li>
          <li>Nové slová z lekcií Duolinga alebo ChatGPT pridajte cez <strong>Import</strong> (návod v CHATGPT_IMPORT.md).</li>
          <li>Raz za týždeň si urobte <strong>zálohu</strong>.</li>
        </ul>
      </section>
      <section className="card stack">
        <h2>Klávesové skratky (Mac)</h2>
        <p className="small"><span className="kbd">Medzerník</span> odkryť odpoveď · <span className="kbd">1</span>–<span className="kbd">4</span> hodnotenie</p>
      </section>
    </main>
  );
}
