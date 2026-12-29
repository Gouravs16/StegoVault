import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar, type PageId } from './components/Navbar';
import {
  loadSettings,
  resetSettings,
  saveSettings,
  type AppSettings,
} from './lib/settings';
import { AboutPage } from './pages/AboutPage';
import { DecodePage } from './pages/DecodePage';
import { EncodePage } from './pages/EncodePage';
import { FileStegoPage } from './pages/FileStegoPage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const handleResetSettings = () => {
    setSettings(resetSettings());
  };

  return (
    <div className="vault-grid-bg flex min-h-screen flex-col bg-[#080c12] text-[#e6edf6]">
      <Navbar currentPage={currentPage} onNavigate={setCurrentPage} />

      <main className="flex-1">
        {currentPage === 'home' && <HomePage onNavigate={setCurrentPage} />}
        {currentPage === 'encode' && <EncodePage settings={settings} />}
        {currentPage === 'decode' && (
          <DecodePage onNavigate={setCurrentPage} settings={settings} />
        )}
        {currentPage === 'files' && <FileStegoPage settings={settings} />}
        {currentPage === 'history' && (
          <HistoryPage settings={settings} onUpdateSettings={setSettings} />
        )}
        {currentPage === 'about' && (
          <AboutPage
            settings={settings}
            onUpdateSettings={setSettings}
            onResetSettings={handleResetSettings}
          />
        )}
      </main>

      <Footer onNavigate={setCurrentPage} />
    </div>
  );
}
