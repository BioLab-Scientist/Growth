import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ChildPanel, ClinicianPanel, GrowthPanel } from './Calculators.jsx';
import { TechnologyPanel } from './Technology.jsx';
import { Calculator, Stethoscope, Baby, Microscope } from 'lucide-react';
import './styles.css';

const tabs = [
  { id: 'calc', icon: Calculator, label: 'Калькулятор' },
  { id: 'clinician', icon: Stethoscope, label: 'Ассистент врача' },
  { id: 'child', icon: Baby, label: 'Будущий ребёнок' },
  { id: 'tech', icon: Microscope, label: 'Технологии' },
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
  const [active, setActive] = useState(() => tabFromHash(readHash()) ?? 'calc');
  const [methodRequest, setMethodRequest] = useState(() => Number(readHash() === 'methodology'));
  const tabRefs = useRef({});

  useEffect(() => {
    const theme = readTheme();
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#101f21' : '#f5f8f7';
  }, []);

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
      <main className="shell" id="top">
        <div id="workspace" tabIndex={-1}>
          <div className="tabs" role="tablist" aria-label="Модули">
            {tabs.map(({ id, label, icon: Icon }, index) => (
              <button key={id} type="button" role="tab" id={`tab-${id}`}
                ref={(button) => { tabRefs.current[id] = button; }}
                aria-selected={active === id} aria-controls={`panel-${id}`} tabIndex={active === id ? 0 : -1}
                onClick={() => setActive(id)} onKeyDown={(event) => handleTabKey(event, index)}>
                <Icon size={17} aria-hidden="true" />{label}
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
