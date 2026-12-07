import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChildPanel, ClinicianPanel, GrowthPanel } from './Calculators.jsx';
import { TechnologyPanel } from './Technology.jsx';
import './styles.css';

const tabs = [
  { id: 'calc', label: 'Калькулятор' },
  { id: 'clinician', label: 'Ассистент врача' },
  { id: 'child', label: 'Будущий ребёнок' },
  { id: 'tech', label: 'Технологии' },
];

const themeKey = 'rost_theme_v1';

function readTheme() {
  try {
    return JSON.parse(localStorage.getItem(themeKey)) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function readHash() {
  return location.hash.slice(1);
}

function tabFromHash(hash) {
  return hash === 'methodology' ? 'tech' : tabs.find(({ id }) => id === hash)?.id;
}

function App() {
  const [theme, setTheme] = useState(readTheme);
  const [active, setActive] = useState(() => tabFromHash(readHash()) ?? 'calc');
  const [methodRequest, setMethodRequest] = useState(() => Number(readHash() === 'methodology'));
  const tabRefs = useRef({});
  const dark = theme === 'dark';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = dark ? '#151e19' : '#f4f3ec';
    try {
      localStorage.setItem(themeKey, JSON.stringify(theme));
    } catch {
      // The selected theme still applies when storage is unavailable.
    }
  }, [theme, dark]);

  useEffect(() => {
    function onHashChange() {
      const hash = readHash();
      const next = tabFromHash(hash);
      if (next) setActive(next);
      if (hash === 'methodology') setMethodRequest((request) => request + 1);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function openMethodology(event) {
    event.preventDefault();
    history.replaceState(null, '', '#methodology');
    setActive('tech');
    setMethodRequest((request) => request + 1);
  }

  function handleTabKey(event, index) {
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const id = tabs[next].id;
    setActive(id);
    tabRefs.current[id].focus();
  }

  return (
    <>
      <a className="skip-link" href="#workspace">Перейти к модулям</a>
      <header className="site-header">
        <div className="shell header-inner">
          <a className="brand" href="#top">
            <svg viewBox="0 0 28 28" width="28" height="28" fill="none" aria-hidden="true">
              <path d="M5 5v18h18M8 19l5-6 4 2 6-8M18 7h5v5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Рост человека
          </a>
          <div className="header-actions">
            <a href="#methodology" onClick={openMethodology}>Методика</a>
            <button type="button" className="theme-button" onClick={() => setTheme(dark ? 'light' : 'dark')}>
              {dark ? 'Светлая тема' : 'Тёмная тема'}
            </button>
          </div>
        </div>
      </header>

      <main className="shell" id="top">
        <div className="intro">
          <h1>Прогноз роста</h1>
          <p>Оценка конечного роста по возрасту, текущим измерениям и росту родственников.</p>
        </div>

        <div id="workspace" tabIndex={-1}>
          <div className="tabs" role="tablist" aria-label="Модули">
            {tabs.map(({ id, label }, index) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`}
                ref={(button) => { tabRefs.current[id] = button; }}
                aria-selected={active === id} aria-controls={`panel-${id}`} tabIndex={active === id ? 0 : -1}
                onClick={() => setActive(id)} onKeyDown={(event) => handleTabKey(event, index)}>
                {label}
              </button>
            ))}
          </div>
          <section id="panel-calc" role="tabpanel" aria-labelledby="tab-calc" hidden={active !== 'calc'}>
            <GrowthPanel onMethodology={openMethodology} />
          </section>
          <section id="panel-clinician" role="tabpanel" aria-labelledby="tab-clinician" hidden={active !== 'clinician'}>
            <ClinicianPanel />
          </section>
          <section id="panel-child" role="tabpanel" aria-labelledby="tab-child" hidden={active !== 'child'}>
            <ChildPanel />
          </section>
          <section id="panel-tech" role="tabpanel" aria-labelledby="tab-tech" hidden={active !== 'tech'}>
            <TechnologyPanel methodRequest={methodRequest} />
          </section>
        </div>
        <footer className="footer">
          Образовательный прототип. Для диагностики и лечения обратитесь к врачу-эндокринологу.
        </footer>
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
