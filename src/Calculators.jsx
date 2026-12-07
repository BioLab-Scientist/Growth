import { useId, useState } from 'react';
import {
  bpBasePercent, clamp, EPIPHYSIS_STATES, FAMILY_DEFAULTS, fmt, fmtSigned, growthInterpretation,
  normalCdf, parseNumber, percentileLabel, POPULATION, predictChild, predictClinician, predictGrowth,
} from './calculations.js';
import { BoneAgeChart, DistributionChart, GrowthChart } from './Charts.jsx';

const personFields = {
  age: { label: 'Возраст, лет', min: 3, max: 25 },
  height: { label: 'Текущий рост, см', min: 70, max: 230 },
  weight: { label: 'Вес, кг', min: 10, max: 200 },
  boneAge: { label: 'Костный возраст, лет', min: 5, max: 19 },
};

const parents = {
  mother: { label: 'Мать, см', min: 120, max: 220 },
  father: { label: 'Отец, см', min: 120, max: 230 },
};

const grandparents = {
  pgf: { label: 'Дедушка по отцу, см', min: 120, max: 220 },
  pgm: { label: 'Бабушка по отцу, см', min: 120, max: 210 },
  mgf: { label: 'Дедушка по матери, см', min: 120, max: 220 },
  mgm: { label: 'Бабушка по матери, см', min: 120, max: 210 },
};

const extendedFamily = {
  greatGrandfathers: { label: 'Средний рост прадедушек, см', min: 120, max: 220 },
  greatGrandmothers: { label: 'Средний рост прабабушек, см', min: 120, max: 210 },
};

const sexOptions = { male: 'Мальчик', female: 'Девочка' };
const epiphysisOptions = Object.fromEntries(
  Object.entries(EPIPHYSIS_STATES).map(([id, state]) => [id, state.label]),
);
const growthDefaults = { sex: 'male', age: '12', height: '149', weight: '40', mother: '165', father: '178', epiphysis: 'open' };
const clinicianDefaults = { sex: 'male', age: '12', boneAge: '12.4', height: '149' };
const childDefaults = { mother: '165', father: '180' };
const cm = (value) => `${fmt(value)} см`;

function useCalculator(defaults, fields, calculate) {
  const [values, setValues] = useState(defaults);
  const parsed = { ...values };
  const invalid = Object.entries(fields).filter(([name, { min, max }]) => {
    const value = parseNumber(values[name]);
    parsed[name] = value;
    return value === null || value < min || value > max;
  }).map(([name]) => name);

  return {
    values,
    setValues,
    invalid,
    onChange: (event) => {
      const { name, value } = event.target;
      setValues((previous) => ({ ...previous, [name]: value }));
    },
    result: invalid.length === 0 ? calculate(parsed) : null,
  };
}

function NumberFields({ fields, form, optional = false }) {
  const groupId = useId();
  return (
    <div className="fields">
      {Object.entries(fields).map(([name, { label, min, max }]) => {
        const invalid = form.invalid.includes(name);
        const id = `${groupId}-${name}`;
        return (
          <div className="number-field" key={name}>
            <label htmlFor={id}>{label}</label>
            <input id={id} name={name} type="number" inputMode="decimal" step="0.1" min={min} max={max}
              placeholder={optional ? String(FAMILY_DEFAULTS[name]) : undefined} required={!optional}
              value={form.values[name] ?? ''} onChange={form.onChange} aria-invalid={invalid || undefined}
              aria-describedby={invalid ? `${id}-error` : undefined} />
            {invalid && <small className="error" id={`${id}-error`}>Введите число от {min} до {max}.</small>}
          </div>
        );
      })}
    </div>
  );
}

function RadioFields({ name, options, form }) {
  return (
    <div className={`radio-fields ${name === 'epiphysis' ? 'epiphysis-fields' : ''}`}>
      {Object.entries(options).map(([value, label]) => (
        <label key={value}>
          <input type="radio" name={name} value={value}
            checked={form.values[name] === value} onChange={form.onChange} />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

function Stats({ rows }) {
  return <dl className="stats">{rows.map(([label, value]) => (
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
  ))}</dl>;
}

function ResultValue({ value }) {
  return <p className="result-value">{fmt(value)} <span>см</span></p>;
}

function InvalidResult() {
  return <p className="invalid-result" role="status">Исправьте отмеченные поля, чтобы увидеть прогноз.</p>;
}

function CalculatorForm({ children, label }) {
  return <form className="calculator-form" aria-label={label} noValidate onSubmit={(event) => event.preventDefault()}>{children}</form>;
}

export function GrowthPanel({ onMethodology }) {
  const form = useCalculator(growthDefaults, { age: personFields.age, height: personFields.height, weight: personFields.weight, ...parents }, predictGrowth);
  const [notice, setNotice] = useState('');
  const { result } = form;

  async function copyResult() {
    const text = [
      'Ориентировочный прогноз роста',
      `Возраст ${fmt(result.age)} лет, текущий рост ${cm(result.height)}.`,
      `Прогноз ${fmt(result.finalHeight)} ± ${cm(result.ci)}.`,
      `Остаток роста ${cm(result.residual)}.`,
      `Семейный ориентир ${cm(result.geneticTarget)}.`,
      `Зоны роста: ${result.state.label.toLowerCase()}.`,
      'Образовательный прототип. Для диагностики и лечения обратитесь к врачу-эндокринологу.',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Результат скопирован.');
    } catch {
      setNotice('Браузер не разрешил скопировать результат.');
    }
  }

  return (
    <>
      <div className="module-heading">
        <h2>Клинический калькулятор</h2>
        <button type="button" className="secondary-button" onClick={() => {
          form.setValues(growthDefaults);
          setNotice('Данные примера подставлены.');
        }}>Загрузить пример</button>
      </div>
      <div className="calculator-layout">
        <CalculatorForm label="Данные для прогноза роста">
          <fieldset>
            <legend>Данные пациента</legend>
            <div role="group" aria-label="Пол"><RadioFields name="sex" options={sexOptions} form={form} /></div>
            <NumberFields fields={{ age: personFields.age, height: personFields.height, weight: personFields.weight }} form={form} />
          </fieldset>
          <fieldset>
            <legend>Рост в семье</legend>
            <NumberFields fields={parents} form={form} />
            <details className="form-details" open>
              <summary>Бабушки и дедушки</summary>
              <p className="muted">Если поле пустое, берём указанное среднее.</p>
              <NumberFields fields={grandparents} form={form} optional />
              <button type="button" className="text-button" onClick={() => {
                const averages = Object.fromEntries(Object.keys(grandparents).map((name) => [name, String(FAMILY_DEFAULTS[name])]));
                form.setValues({ ...form.values, ...averages });
                setNotice('Подставлены средние значения.');
              }}>Заполнить средними</button>
            </details>
            <details className="form-details">
              <summary>Прабабушки и прадедушки</summary>
              <NumberFields fields={extendedFamily} form={form} optional />
            </details>
          </fieldset>
          <fieldset>
            <legend>Зоны роста</legend>
            <RadioFields name="epiphysis" options={epiphysisOptions} form={form} />
            <p className="muted">{EPIPHYSIS_STATES[form.values.epiphysis].caption}</p>
          </fieldset>
        </CalculatorForm>

        <div className="results">
          {result ? (
            <>
              <section className="result-sheet" aria-label="Результат прогноза">
                <div className="result-summary" aria-live="polite">
                  <h3>Прогноз конечного роста</h3>
                  <div className="result-line">
                    <ResultValue value={result.finalHeight} />
                    <p className="range">± {cm(result.ci)}</p>
                  </div>
                  <Stats rows={[
                    ['Остаток роста', cm(result.residual)],
                    ['Семейный ориентир', cm(result.geneticTarget)],
                    ['ИМТ', fmt(result.bmi)],
                  ]} />
                </div>
                <div className="chart-section">
                  <h3>Кривая роста</h3>
                  <GrowthChart key={`${result.sex}-${result.age}`} result={result} />
                </div>
              </section>
              <section className="result-detail">
                <h3>Из чего складывается прогноз</h3>
                <Stats rows={[
                  ['Проекция по возрасту', cm(result.heightProjection)],
                  ['Коэффициент зон роста', `×${fmt(result.state.factor, 2)}`],
                  ['Доля достигнутого роста', `${fmt(result.attainedPercent, 0)}%`],
                ]} />
                <p className="muted">{growthInterpretation(result)}</p>
                <div className="button-row">
                  <button type="button" className="primary-button" onClick={copyResult}>Скопировать результат</button>
                  <a href="#methodology" onClick={onMethodology}>Методика и ограничения</a>
                </div>
              </section>
            </>
          ) : <InvalidResult />}
          <p className="notice" role="status">{notice}</p>
        </div>
      </div>
    </>
  );
}

function BoneAgeTable({ result }) {
  const center = clamp(Math.round(result.boneAge), 5, 19);
  const first = Math.max(5, center - 2);
  const last = Math.min(19, center + 2);
  const ages = Array.from({ length: last - first + 1 }, (_, index) => first + index);
  return (
    <details className="result-detail">
      <summary>Табличные коэффициенты</summary>
      <div className="table-scroll">
        <table>
          <thead><tr><th>Возраст</th><th>Базовый %</th><th>Поправка</th><th>Итоговый %</th></tr></thead>
          <tbody>{ages.map((age) => {
            const base = bpBasePercent(result.sex, age);
            return <tr key={age} className={age === center ? 'current-row' : undefined}>
              <th scope="row">{age} лет</th><td>{fmt(base)}%</td>
              <td>{fmtSigned(result.profile.adjustment)} п.п.</td>
              <td>{fmt(clamp(base + result.profile.adjustment, 35, 100))}%</td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    </details>
  );
}

export function ClinicianPanel() {
  const fields = { age: { ...personFields.age, label: 'Паспортный возраст, лет' }, boneAge: personFields.boneAge, height: personFields.height };
  const form = useCalculator(clinicianDefaults, fields, predictClinician);
  const { result } = form;

  return (
    <>
      <div className="module-heading"><h2>Ассистент врача (Бейли–Пино)</h2></div>
      <div className="calculator-layout">
        <CalculatorForm label="Данные для модели Бейли–Пино">
          <fieldset>
            <legend>Возраст и рост</legend>
            <div role="group" aria-label="Пол"><RadioFields name="sex" options={sexOptions} form={form} /></div>
            <NumberFields fields={fields} form={form} />
            <p className="muted">Введите костный возраст по заключению специалиста.</p>
          </fieldset>
        </CalculatorForm>
        <div className="results">{result ? (
          <>
            <section className="result-sheet">
              <div className="result-summary" aria-live="polite">
                <h3>Прогноз по костному возрасту</h3>
                <div className="result-line"><ResultValue value={result.prediction} /><p className="range">± {cm(result.ci)}</p></div>
                <Stats rows={[
                  ['Остаток роста', cm(result.remaining)],
                  ['Доля достигнутого роста', `${fmt(result.adjustedPercent)}%`],
                  ['Разница возрастов', `${fmtSigned(result.delta)} г.`],
                ]} />
                <p>{result.profile.detail} Табличные коэффициенты: {result.profile.table}. Поправка {fmtSigned(result.profile.adjustment)} п.п.</p>
              </div>
              <div className="chart-section">
                <h3>Доля взрослого роста по костному возрасту</h3>
                <BoneAgeChart result={result} />
                <p className="muted">Кривая показывает базовые значения. Точка учитывает поправку.</p>
              </div>
            </section>
            <section className="result-detail">
              <h3>Расчёт с округлением и без него</h3>
              <Stats rows={[
                ['С округлением', cm(result.manualPrediction)],
                ['По введённым данным', cm(result.prediction)],
                ['Разница', cm(Math.abs(result.arithmeticError))],
                ['Доля от прогноза', `${fmt(Math.abs(result.arithmeticError) / result.prediction * 100, 2)}%`],
              ]} />
              <p className="muted">Для сравнения модель округляет костный возраст до года, а рост до 0,5 см.</p>
            </section>
            <BoneAgeTable result={result} />
          </>
        ) : <InvalidResult />}</div>
      </div>
    </>
  );
}

function ChildResult({ label, prediction, interval, percentile, parentTarget, shift }) {
  return (
    <div className="child-result">
      <h3>{label}</h3>
      <ResultValue value={prediction} />
      <p className="range">{fmt(prediction - interval)}–{cm(prediction + interval)}</p>
      <p className="muted">Интервал модели (80%), {percentileLabel(percentile)}</p>
      <Stats rows={[
        ['Ориентир по родителям', cm(parentTarget)],
        ['Поправка к семейному ориентиру', `${fmtSigned(shift)} см`],
      ]} />
    </div>
  );
}

export function ChildPanel() {
  const form = useCalculator(childDefaults, parents, predictChild);
  const { result } = form;
  return (
    <>
      <div className="module-heading"><h2>Прогноз роста будущего ребёнка</h2></div>
      <div className="calculator-layout">
        <CalculatorForm label="Рост родственников">
          <fieldset>
            <legend>Родители</legend>
            <NumberFields fields={parents} form={form} />
          </fieldset>
          <fieldset>
            <legend>Бабушки и дедушки</legend>
            <p className="muted">Если поле пустое, берём указанное среднее.</p>
            <NumberFields fields={grandparents} form={form} optional />
          </fieldset>
        </CalculatorForm>
        <div className="results">{result ? (
          <section className="result-sheet">
            <div className="child-results result-summary" aria-live="polite">
              <ChildResult label="Мальчик" prediction={result.boyPrediction} interval={result.boyCi}
                percentile={result.boyPercentile} parentTarget={result.parentBoy} shift={result.boyShift} />
              <ChildResult label="Девочка" prediction={result.girlPrediction} interval={result.girlCi}
                percentile={result.girlPercentile} parentTarget={result.parentGirl} shift={result.girlShift} />
            </div>
            <div className="chart-section">
              <h3>Распределение прогноза</h3>
              <DistributionChart result={result} />
              <Stats rows={[
                ['Мальчик выше 180 см', `${fmt((1 - normalCdf(180, result.boyPrediction, POPULATION.male.sd)) * 100, 0)}%`],
                ['Девочка выше 170 см', `${fmt((1 - normalCdf(170, result.girlPrediction, POPULATION.female.sd)) * 100, 0)}%`],
                ['Разница прогнозов', cm(result.boyPrediction - result.girlPrediction)],
              ]} />
              <p className="muted">До поправки к среднему по популяции семейный ориентир для мальчика составляет {cm(result.familyBoy)}.</p>
            </div>
          </section>
        ) : <InvalidResult />}</div>
      </div>
    </>
  );
}
