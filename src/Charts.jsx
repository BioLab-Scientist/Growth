import { useState } from 'react';
import {
  attainedFraction, bpBasePercent, clamp, fmt, heightAtAge, heightSdAtAge, normalPdf, POPULATION, smoothPath,
} from './calculations.js';

const width = 620;
const left = 43;
const right = 601;
const top = 23;

function samples(start, end, step) {
  const values = [];
  for (let value = start; value < end; value += step) values.push(value);
  return [...values, end];
}

function ChartAxes({ bottom, label, x, y, xTicks, yTicks = [], yLabel = '', gridX = false }) {
  return (
    <g className="axis" aria-hidden="true">
      {yLabel && <text x={left} y={12}>{yLabel}</text>}
      {yTicks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} />
          <text x={left - 8} y={y(tick)} dy=".32em" textAnchor="end">{tick}</text>
        </g>
      ))}
      <line x1={left} x2={right} y1={bottom} y2={bottom} />
      {xTicks.map((tick) => (
        <g key={tick}>
          {gridX && <line x1={x(tick)} x2={x(tick)} y1={top} y2={bottom} />}
          <text x={x(tick)} y={bottom + 19} textAnchor="middle">{tick}</text>
        </g>
      ))}
      <text x={right} y={bottom + 37} textAnchor="end">{label}</text>
    </g>
  );
}

function GrowthLegend({ hasProjection }) {
  return (
    <ul className="legend" aria-label="Обозначения">
      {hasProjection && <li><i className="legend-line forecast" />Прогноз</li>}
      <li><i className="legend-line reference" />Медиана (P50)</li>
      <li><i className="legend-line bounds" />P3–P97</li>
    </ul>
  );
}

export function GrowthChart({ result }) {
  const [pickedAge, setPickedAge] = useState(null);
  const [lastAge, setLastAge] = useState(result.age);
  const { age, sex, height, finalHeight, ci } = result;
  const maxAge = age > 20 ? 25 : 20;
  const bottom = 205;
  const x = (value) => left + (value - 3) / (maxAge - 3) * (right - left);
  const low = Math.min(70, Math.floor((height - 5) / 20) * 20);
  const high = Math.max(210, Math.ceil((finalHeight + ci + 5) / 20) * 20);
  const y = (value) => bottom - (value - low) / (high - low) * (bottom - top);
  const startFraction = attainedFraction(age, sex);
  const endFraction = attainedFraction(20, sex);
  const hasProjection = age < 20;

  function valuesAt(value) {
    const reference = value <= 20 ? heightAtAge(value, sex) : null;
    const spread = reference === null ? null : 1.88 * heightSdAtAge(value, sex);
    const ratio = endFraction > startFraction
      ? clamp((attainedFraction(value, sex) - startFraction) / (endFraction - startFraction), 0, 1)
      : clamp((value - age) / Math.max(0.001, 20 - age), 0, 1);
    return {
      reference,
      spread,
      forecast: hasProjection && value >= age ? height + (finalHeight - height) * ratio : null,
      uncertainty: ci * ratio,
    };
  }

  const references = samples(3, 20, 0.5).map((value) => {
    const { reference, spread } = valuesAt(value);
    return { x: x(value), reference, spread };
  });
  const projection = hasProjection ? samples(age, 20, 0.25).map((value) => ({ x: x(value), ...valuesAt(value) })) : [];
  const picked = pickedAge === null ? null : valuesAt(pickedAge);
  const band = [
    ...projection.map((point) => [point.x, y(point.forecast + point.uncertainty)]),
    ...[...projection].reverse().map((point) => [point.x, y(point.forecast - point.uncertainty)]),
  ].map(([px, py]) => `${px},${py}`).join(' ');

  function selectAge(value) {
    const next = clamp(value, 3, maxAge);
    setLastAge(next);
    setPickedAge(next);
  }

  function pointerMeasure(event) {
    const svg = event.currentTarget;
    const matrix = svg.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    if (point.x < left || point.x > right) {
      setPickedAge(null);
      return;
    }
    const value = 3 + (point.x - left) / (right - left) * (maxAge - 3);
    selectAge(Math.round(value * 10) / 10);
  }

  function keyMeasure(event) {
    const step = event.shiftKey ? 0.1 : 0.5;
    const targets = {
      ArrowLeft: lastAge - step, ArrowDown: lastAge - step,
      ArrowRight: lastAge + step, ArrowUp: lastAge + step,
      Home: 3, End: maxAge,
    };
    if (event.key === 'Escape') {
      setPickedAge(null);
    } else if (targets[event.key] !== undefined) {
      event.preventDefault();
      selectAge(targets[event.key]);
    }
  }

  return (
    <>
      <svg className="chart growth-chart" viewBox={`0 0 ${width} 245`} role="img" tabIndex={0}
        aria-label={`Кривая роста. Текущий рост ${fmt(height)} см, прогноз ${fmt(finalHeight)} см.`}
        aria-describedby="growth-chart-hint" onPointerDown={pointerMeasure} onPointerMove={pointerMeasure}
        onPointerLeave={() => setPickedAge(null)} onBlur={() => setPickedAge(null)}
        onFocus={() => selectAge(lastAge)} onKeyDown={keyMeasure}>
        <ChartAxes bottom={bottom} label="Возраст, лет" yLabel="Рост, см" x={x} y={y}
          xTicks={[3, 6, 9, 12, 15, 18, 20, ...(maxAge > 20 ? [25] : [])]}
          yTicks={samples(Math.ceil(low / 20) * 20, Math.floor(high / 20) * 20, 20)} />
        <path className="reference bounds" d={smoothPath(references.map((point) => [point.x, y(point.reference - point.spread)]))} />
        <path className="reference bounds" d={smoothPath(references.map((point) => [point.x, y(point.reference + point.spread)]))} />
        <path className="reference" d={smoothPath(references.map((point) => [point.x, y(point.reference)]))} />
        {hasProjection && <>
          <polygon points={band} className="forecast-band" />
          <path className="forecast" d={smoothPath(projection.map((point) => [point.x, y(point.forecast)]))} />
          <circle className="forecast-end" cx={x(20)} cy={y(finalHeight)} r={4} />
          <text className="chart-value" x={x(20) - 7} y={y(finalHeight) - 9} textAnchor="end">{fmt(finalHeight)} см</text>
        </>}
        <circle className="forecast-point" cx={x(age)} cy={y(height)} r={5} />
        {picked && <g aria-hidden="true">
          <line className="measure" x1={x(pickedAge)} x2={x(pickedAge)} y1={top} y2={bottom} />
          {picked.reference !== null && <circle className="reference-point" cx={x(pickedAge)} cy={y(picked.reference)} r={4} />}
          {picked.forecast !== null && <circle className="forecast-point" cx={x(pickedAge)} cy={y(picked.forecast)} r={4} />}
        </g>}
      </svg>
      <GrowthLegend hasProjection={hasProjection} />
      {!hasProjection && <p className="muted">В 20 лет и старше отмечаем на графике только текущий рост.</p>}
      <p className="chart-readout" id="growth-chart-hint">
        Наведите курсор, коснитесь графика или используйте клавиши ← и →.
      </p>
      <div className="measurement" aria-live="polite">
        {picked && <>
          <strong>Возраст {fmt(pickedAge)} лет</strong>
          <span>{picked.forecast === null ? 'Здесь нет прогноза' : `Прогноз ${fmt(picked.forecast)} ± ${fmt(picked.uncertainty)} см`}</span>
          {picked.reference !== null && <>
            <span>P50 {fmt(picked.reference)} см</span>
            <span>P3–P97 {fmt(picked.reference - picked.spread)}–{fmt(picked.reference + picked.spread)} см</span>
          </>}
        </>}
      </div>
    </>
  );
}

export function BoneAgeChart({ result }) {
  const bottom = 170;
  const low = Math.min(60, Math.floor(result.adjustedPercent / 10) * 10);
  const x = (age) => left + (age - 5) / 14 * (right - left);
  const y = (percent) => bottom - (percent - low) / (100 - low) * (bottom - top);
  const points = samples(5, 19, 0.5).map((age) => [x(age), y(bpBasePercent(result.sex, age))]);
  const markerX = x(result.boneAge);
  const markerY = y(result.adjustedPercent);
  return (
    <svg className="chart" viewBox={`0 0 ${width} 210`} role="img"
      aria-label={`Доля взрослого роста ${fmt(result.adjustedPercent)}% при костном возрасте ${fmt(result.boneAge)} лет.`}>
      <ChartAxes bottom={bottom} label="Костный возраст, лет" yLabel="Доля, %" x={x} y={y}
        xTicks={[5, 8, 11, 14, 17, 19]} yTicks={samples(low, 100, 10)} />
      <path className="reference" d={smoothPath(points)} />
      <line className="measure" x1={markerX} x2={markerX} y1={markerY} y2={bottom} />
      <circle className="forecast-point" cx={markerX} cy={markerY} r={5} />
      <text className="chart-value" x={markerX} y={markerY - 9} textAnchor="middle">{fmt(result.adjustedPercent)}%</text>
    </svg>
  );
}

export function DistributionChart({ result }) {
  const bottom = 180;
  const series = [
    { id: 'boy', label: 'Мальчик', mean: result.boyPrediction, sd: POPULATION.male.sd * 0.93 },
    { id: 'girl', label: 'Девочка', mean: result.girlPrediction, sd: POPULATION.female.sd * 0.93 },
  ];
  const min = Math.min(140, Math.floor((result.girlPrediction - 19) / 10) * 10);
  const max = Math.max(210, Math.ceil((result.boyPrediction + 21) / 10) * 10);
  const density = Math.max(...series.map(({ mean, sd }) => normalPdf(mean, mean, sd))) * 1.16;
  const x = (value) => left + (value - min) / (max - min) * (right - left);
  const y = (value) => bottom - value / density * (bottom - top);
  return (
    <>
      <svg className="chart" viewBox={`0 0 ${width} 220`} role="img"
        aria-label={`Распределение прогноза. Мальчик ${fmt(result.boyPrediction)} см, девочка ${fmt(result.girlPrediction)} см.`}>
        <ChartAxes bottom={bottom} label="Рост, см" yLabel="Плотность вероятности" x={x}
          xTicks={samples(min, max, max - min > 80 ? 20 : 10)} gridX />
        {series.map(({ id, mean, sd }) => {
          const points = samples(min, max, 0.35).map((value) => [x(value), y(normalPdf(value, mean, sd))]);
          const path = smoothPath(points);
          return <g key={id} className={id}>
            <path className="distribution-area" d={`${path} L${right} ${bottom} L${left} ${bottom} Z`} />
            <path className="distribution-line" d={path} />
            <line className="measure" x1={x(mean)} x2={x(mean)} y1={y(normalPdf(mean, mean, sd))} y2={bottom} />
            <text className="chart-value" x={x(mean)} y={y(normalPdf(mean, mean, sd)) - 8} textAnchor="middle">{fmt(mean)}</text>
          </g>;
        })}
      </svg>
      <ul className="legend" aria-label="Обозначения">
        {series.map(({ id, label }) => <li className={id} key={id}><i className="legend-line distribution-line" />{label}</li>)}
      </ul>
    </>
  );
}
