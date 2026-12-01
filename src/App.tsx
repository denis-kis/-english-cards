import { useEffect, useState } from 'react';
import { BrowserRouter, MemoryRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { ensureSeeded } from './db/seed';
import { applySettingsToDocument, useSettings } from './store/settings';
import { IconLearn, IconSettings, IconStats, IconToday, IconVocab } from './components/Icons';
import { ToastHost } from './components/ui';
import { TodayPage } from './features/today/TodayPage';
import { LearnPage } from './features/review/LearnPage';
import { SessionPage } from './features/review/SessionPage';
import { PlacementPage } from './features/placement/PlacementPage';
import { PairsPage } from './features/pairs/PairsPage';
import { VocabPage } from './features/vocab/VocabPage';
import { CardEditPage } from './features/vocab/CardEditPage';
import { ImportPage } from './features/import/ImportPage';
import { StatsPage } from './features/stats/StatsPage';
import { SettingsPage } from './features/settings/SettingsPage';
import { BackupPage } from './features/settings/BackupPage';
import { GuidePage } from './features/settings/GuidePage';

function TabBar() {
  const loc = useLocation();
  if (/^\/(session|placement|pairs)/.test(loc.pathname)) return null;
  const tabs = [
    { to: '/', label: 'Dnes', icon: <IconToday /> },
    { to: '/learn', label: 'Učenie', icon: <IconLearn /> },
    { to: '/vocab', label: 'Slovíčka', icon: <IconVocab /> },
    { to: '/stats', label: 'Štatistiky', icon: <IconStats /> },
    { to: '/settings', label: 'Nastavenia', icon: <IconSettings /> },
  ];
  return (
    <nav className="tabbar" aria-label="Hlavná navigácia">
      {tabs.map(t => (
        <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
          {t.icon}<span>{t.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

// Hosted previews (artifact build) cannot use real URLs, so routing stays in memory there.
declare const __HASH_ROUTER__: boolean;

function UpdatePrompt() {
  const { needRefresh: [needRefresh, setNeedRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status" style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      <span>Nová verzia aplikácie</span>
      <button type="button" className="btn sm primary" onClick={() => updateServiceWorker(true)}>Aktualizovať</button>
      <button type="button" className="btn sm" style={{ color: 'inherit' }} onClick={() => setNeedRefresh(false)}>Neskôr</button>
    </div>
  );
}

export function App() {
  const { settings, loaded, load } = useSettings();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    (async () => {
      try { await load(); await ensureSeeded(); setReady(true); }
      catch (e) { setError((e as Error).message); }
    })();
  }, [load]);
  useEffect(() => { if (loaded) applySettingsToDocument(settings); }, [settings, loaded]);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const fn = () => applySettingsToDocument(useSettings.getState().settings);
    mq?.addEventListener?.('change', fn);
    return () => mq?.removeEventListener?.('change', fn);
  }, []);

  if (error) return <div className="page"><div className="notice danger">Chyba pri spustení: {error}</div></div>;
  if (!ready) return <div className="page"><div className="empty">Pripravujem kartičky…</div></div>;
  const Router = __HASH_ROUTER__ ? MemoryRouter : BrowserRouter;
  return (
    <Router basename={__HASH_ROUTER__ ? undefined : import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <div className="app">
        <Routes>
          <Route path="/" element={<TodayPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/session" element={<SessionPage />} />
          <Route path="/placement" element={<PlacementPage />} />
          <Route path="/pairs" element={<PairsPage />} />
          <Route path="/vocab" element={<VocabPage />} />
          <Route path="/vocab/new" element={<CardEditPage />} />
          <Route path="/vocab/:id" element={<CardEditPage />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/backup" element={<BackupPage />} />
          <Route path="/settings/guide" element={<GuidePage />} />
          <Route path="*" element={<TodayPage />} />
        </Routes>
        <TabBar />
        <ToastHost />
        <UpdatePrompt />
      </div>
    </Router>
  );
}
