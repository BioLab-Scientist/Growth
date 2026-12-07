import { useEffect, useRef, useState } from 'react';
import { MYTHS, TECHNOLOGIES } from './catalog.js';

const filters = [
  ['all', 'Все'],
  ['now', 'В клинической практике'],
  ['trial', 'Клинические исследования'],
  ['horizon', 'Экспериментальные'],
];

const sources = [
  ['Бейли и Пино. Таблицы прогноза взрослого роста по костному возрасту (1952)', 'https://pubmed.ncbi.nlm.nih.gov/14918032/'],
  ['Таннер и соавторы. Прогноз взрослого роста с учётом роста родителей (1975)', 'https://pmc.ncbi.nlm.nih.gov/articles/pmid/164838/'],
  ['ВОЗ. Стандарты роста детей по возрасту', 'https://www.who.int/tools/child-growth-standards'],
  ['Грейлих и Пайл. Атлас костного возраста кисти и запястья', 'https://www.ncbi.nlm.nih.gov/nlmcatalog/71860'],
  ['Саварирайан и соавторы. Исследование восоритида при ахондроплазии (2020)', 'https://pubmed.ncbi.nlm.nih.gov/32891212/'],
];

function TechnologyDialog({ technology, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => {
      if (element.open) element.close();
    };
  }, []);

  return (
    <dialog ref={dialog} className="technology-dialog" aria-labelledby="technology-title"
      onClose={onClose} onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id="technology-title">{technology.title}</h2>
          <button type="button" className="secondary-button" onClick={() => dialog.current.close()} autoFocus>Закрыть</button>
        </div>
        <p>{technology.short}</p>
        <p className="muted">{technology.status}. Уровень готовности по оценке каталога: {technology.trl} из 9.</p>
        <p className="muted">{technology.tags.join(", ")}</p>
        <dl className="technology-details">
          <div><dt>Механизм</dt><dd>{technology.mechanism}</dd></div>
          <div><dt>Данные исследований</dt><dd>{technology.evidence}</dd></div>
          <div><dt>Ограничения</dt><dd>{technology.limits}</dd></div>
          <div><dt>Этика</dt><dd>{technology.ethics}</dd></div>
        </dl>
      </div>
    </dialog>
  );
}

function MythQuiz() {
  const [answers, setAnswers] = useState({});
  const correct = MYTHS.filter(({ id, answer }) => answers[id] === answer).length;

  return (
    <section className="text-section" aria-labelledby="myths-heading">
      <div className="section-heading">
        <h2 id="myths-heading">Мифы о росте</h2>
        <div className="button-row">
          <span role="status">{correct} из {MYTHS.length} верно</span>
          <button type="button" className="secondary-button" onClick={() => setAnswers({})}>Сбросить ответы</button>
        </div>
      </div>
      <ol className="myth-list">
        {MYTHS.map(({ id, statement, answer, verdict, explanation }) => (
          <li key={id}>
            <p>{statement}</p>
            <div className="button-row" role="group" aria-label={statement}>
              {[['myth', 'Миф'], ['fact', 'Факт']].map(([value, label]) => (
                <button key={value} type="button" className="secondary-button"
                  aria-pressed={answers[id] === value} aria-disabled={Boolean(answers[id])}
                  onClick={() => setAnswers((previous) => previous[id] ? previous : { ...previous, [id]: value })}>{label}</button>
              ))}
            </div>
            <div className="myth-feedback" aria-live="polite">
              {answers[id] && <p><strong>{answers[id] === answer ? 'Верно.' : 'Неверно.'} {verdict}.</strong> {explanation}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Methodology({ request }) {
  const section = useRef(null);
  const model = useRef(null);

  useEffect(() => {
    if (!request) return;
    model.current.open = true;
    section.current.focus({ preventScroll: true });
    section.current.scrollIntoView({ block: 'start' });
  }, [request]);

  return (
    <section className="text-section methodology" id="methodology" tabIndex={-1} ref={section} aria-labelledby="methodology-heading">
      <h2 id="methodology-heading">Методика и ограничения</h2>
      <details ref={model} open>
        <summary>Как устроены расчёты</summary>
        <p>Клинический калькулятор определяет семейный ориентир по росту родителей (70%), бабушек и дедушек (20%) и прародителей (10%). Модель объединяет его с оценкой по возрасту и текущему росту. Остаток роста зависит от выбранного состояния зон роста.</p>
        <p>Ассистент врача интерполирует долю взрослого роста по костному возрасту. При расхождении больше года модель добавляет или вычитает 1,5 процентного пункта за каждый следующий год. Максимальная поправка составляет 4 процентных пункта. Эти коэффициенты служат для демонстрации метода Бейли–Пино.</p>
        <p>Для будущего ребёнка модель складывает рост отца и матери, прибавляет 13 см для мальчика или вычитает 13 см для девочки, затем делит результат на два. После учёта роста бабушек и дедушек (20%) модель применяет регрессию к среднему с коэффициентом 0,88.</p>
      </details>
      <details>
        <summary>Границы применимости</summary>
        <p>Модели предназначены для обучения. Для оценки дефицита гормона роста, нарушений полового созревания и синдромальных форм низкорослости нужна очная диагностика.</p>
        <p>В расчёте нет поправок на сопутствующие заболевания, лечение, питание, стадию полового созревания и индивидуальную скорость роста.</p>
      </details>
      <details>
        <summary>Интервалы прогноза</summary>
        <p>Интервал показывает неопределённость внутри модели. Калькулятор расширяет его для младших детей. Значения для будущего ребёнка показывают условный 80% диапазон.</p>
      </details>
      <details>
        <summary>Источники</summary>
        <ul className="source-list">
          {sources.map(([label, url]) => <li key={url}><a href={url}>{label}</a></li>)}
        </ul>
      </details>
    </section>
  );
}

export function TechnologyPanel({ methodRequest }) {
  const [filter, setFilter] = useState('all');
  const [technology, setTechnology] = useState(null);
  const items = filter === 'all' ? TECHNOLOGIES : TECHNOLOGIES.filter(({ category }) => category === filter);

  return (
    <>
      <div className="module-heading"><h2>Биотехнологии роста</h2></div>
      <div className="button-row filters" role="group" aria-label="Стадия разработки">
        {filters.map(([id, label]) => (
          <button key={id} type="button" className="secondary-button" aria-pressed={filter === id}
            onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      <div className="catalog">
        {items.map((item) => (
          <article key={item.id}>
            <span className="technology-status">{item.status}</span>
            <h3><button type="button" className="text-button" aria-haspopup="dialog"
              onClick={() => setTechnology(item)}>{item.title}</button></h3>
            <p>{item.short}</p>
          </article>
        ))}
      </div>
      <MythQuiz />
      <Methodology request={methodRequest} />
      {technology && <TechnologyDialog technology={technology} onClose={() => setTechnology(null)} />}
    </>
  );
}
