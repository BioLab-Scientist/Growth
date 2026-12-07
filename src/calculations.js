const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

const numberFormat1 = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const numberFormat2 = new Intl.NumberFormat('ru-RU', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const integerFormat = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 0,
});

function fmt(value, digits = 1) {
  if (!Number.isFinite(value)) return 'н/д';
  if (digits === 0) return integerFormat.format(value);
  if (digits === 2) return numberFormat2.format(value);
  return numberFormat1.format(value);
}

function fmtSigned(value, digits = 1) {
  if (!Number.isFinite(value)) return 'н/д';
  const rounded = Math.abs(value) < 0.05 ? 0 : value;
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${fmt(Math.abs(rounded), digits)}`;
}

function parseNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (!value) return null;
  const normalized = String(value).trim().replace(',', '.');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

const POPULATION = {
  male: { mean: 177.0, sd: 7.1, label: 'мальчик' },
  female: { mean: 164.0, sd: 6.4, label: 'девочка' },
};

const HEIGHT_MEDIANS = {
  male: [
    [3, 96.1], [4, 103.3], [5, 110.0], [6, 116.0], [7, 121.7],
    [8, 127.3], [9, 132.6], [10, 137.8], [11, 143.1], [12, 149.1],
    [13, 156.0], [14, 163.2], [15, 169.0], [16, 172.9], [17, 175.2],
    [18, 176.7], [19, 177.4], [20, 177.8],
  ],
  female: [
    [3, 95.1], [4, 102.7], [5, 109.4], [6, 115.5], [7, 121.1],
    [8, 126.8], [9, 132.5], [10, 138.6], [11, 145.0], [12, 151.2],
    [13, 156.4], [14, 159.8], [15, 161.7], [16, 162.5], [17, 163.0],
    [18, 163.2], [19, 163.4], [20, 163.6],
  ],
};

const HEIGHT_SDS = {
  male: [
    [3, 4.6], [5, 4.9], [7, 5.3], [9, 5.8], [11, 6.2],
    [13, 7.0], [15, 7.2], [17, 6.9], [20, 6.8],
  ],
  female: [
    [3, 4.5], [5, 4.8], [7, 5.2], [9, 5.8], [11, 6.2],
    [13, 6.4], [15, 6.2], [17, 6.0], [20, 5.9],
  ],
};

function interpolateTable(table, age) {
  if (age <= table[0][0]) return table[0][1];
  if (age >= table[table.length - 1][0]) return table[table.length - 1][1];
  for (let i = 0; i < table.length - 1; i += 1) {
    const [ageA, valueA] = table[i];
    const [ageB, valueB] = table[i + 1];
    if (age >= ageA && age <= ageB) {
      const t = (age - ageA) / (ageB - ageA);
      return valueA + (valueB - valueA) * t;
    }
  }
  return table[table.length - 1][1];
}

function heightAtAge(age, sex) {
  return interpolateTable(HEIGHT_MEDIANS[sex], age);
}

function heightSdAtAge(age, sex) {
  return interpolateTable(HEIGHT_SDS[sex], age);
}

function attainedFraction(age, sex) {
  return clamp(heightAtAge(clamp(age, 3, 20), sex) / POPULATION[sex].mean, 0.3, 1);
}

const BP_TABLE = {
  male: [
    [5, 65.5], [6, 69.5], [7, 72.2], [8, 74.8], [9, 77.0],
    [10, 78.0], [11, 80.0], [12, 84.0], [13, 88.5], [14, 92.0],
    [15, 95.0], [16, 97.3], [17, 99.0], [18, 99.8], [19, 100.0],
  ],
  female: [
    [5, 69.0], [6, 73.0], [7, 76.0], [8, 79.0], [9, 82.0],
    [10, 84.4], [11, 88.4], [12, 92.5], [13, 95.5], [14, 97.5],
    [15, 99.1], [16, 99.8], [17, 100.0], [18, 100.0], [19, 100.0],
  ],
};

const EPIPHYSIS_STATES = {
  open: {
    label: 'Полностью открыты',
    factor: 1,
    caption: 'Открытая зона роста: хондроциты делятся и обеспечивают линейный рост кости.',
  },
  ossification: {
    label: 'Начало оссификации',
    factor: 0.68,
    caption: 'Оссификация началась: часть хрящевой пластинки замещается костной тканью, темп роста снижается.',
  },
  closed75: {
    label: 'Закрыты на 75%',
    factor: 0.25,
    caption: 'При частичном закрытии пластинки в модели остаётся 25% потенциала.',
  },
  synostosis: {
    label: 'Полный синостоз',
    factor: 0,
    caption: 'Полный синостоз: эпифиз и диафиз соединены костью, естественный линейный рост завершён.',
  },
};

const FAMILY_DEFAULTS = {
  pgf: 176,
  pgm: 163,
  mgf: 176,
  mgm: 163,
  greatGrandfathers: 176,
  greatGrandmothers: 163,
};

function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M${points[0][0]} ${points[0][1]}`;
  let d = `M${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const current = points[i];
    const next = points[i + 1];
    const midX = (current[0] + next[0]) / 2;
    const midY = (current[1] + next[1]) / 2;
    d += ` Q${current[0].toFixed(2)} ${current[1].toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = points[points.length - 1];
  d += ` L${last[0].toFixed(2)} ${last[1].toFixed(2)}`;
  return d;
}

function normalPdf(x, mean, sd) {
  return Math.exp(-0.5 * ((x - mean) / sd) ** 2) / (sd * Math.sqrt(2 * Math.PI));
}

function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const absolute = Math.abs(x);
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * absolute);
  const y = 1 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absolute * absolute);
  return sign * y;
}

function normalCdf(x, mean, sd) {
  return 0.5 * (1 + erf((x - mean) / (sd * Math.sqrt(2))));
}

function familyHeight(value, fallback) {
  const height = parseNumber(value);
  return height !== null && height >= 100 && height <= 230 ? height : fallback;
}

function predictGrowth({ sex, age, height, weight, mother, father, epiphysis, ...family }) {
  const population = POPULATION[sex];
  const sexOffset = sex === 'male' ? 13 : -13;

  const parentTarget = (father + mother + sexOffset) / 2;
  const paternalLineTarget = (familyHeight(family.pgf, FAMILY_DEFAULTS.pgf)
    + familyHeight(family.pgm, FAMILY_DEFAULTS.pgm)
    + sexOffset) / 2;
  const maternalLineTarget = (familyHeight(family.mgf, FAMILY_DEFAULTS.mgf)
    + familyHeight(family.mgm, FAMILY_DEFAULTS.mgm)
    + sexOffset) / 2;
  const grandparentTarget = (paternalLineTarget + maternalLineTarget) / 2;

  const extendedValues = [
    familyHeight(family.greatGrandfathers, FAMILY_DEFAULTS.greatGrandfathers),
    familyHeight(family.greatGrandmothers, FAMILY_DEFAULTS.greatGrandmothers),
  ];
  const extendedTarget = average(extendedValues);

  const familyTarget = (0.7 * parentTarget) + (0.2 * grandparentTarget) + (0.1 * extendedTarget);
  const geneticTarget = population.mean + ((familyTarget - population.mean) * 0.95);

  const currentAttainment = attainedFraction(age, sex);
  const ageMedian = heightAtAge(age, sex);
  const ageSd = heightSdAtAge(age, sex);
  const heightZ = clamp((height - ageMedian) / ageSd, -2.6, 2.6);
  const heightByAttainment = clamp(
    height / currentAttainment,
    population.mean - (2.8 * population.sd),
    population.mean + (2.8 * population.sd),
  );
  const heightByZ = population.mean + (heightZ * population.sd * 0.78);
  const heightProjection = clamp(
    (0.6 * heightByAttainment) + (0.4 * heightByZ),
    population.mean - (2.8 * population.sd),
    population.mean + (2.8 * population.sd),
  );

  const rawFinal = (0.55 * geneticTarget) + (0.45 * heightProjection);
  const state = EPIPHYSIS_STATES[epiphysis] || EPIPHYSIS_STATES.open;

  const baseResidual = Math.max(0, rawFinal - height);
  const residual = state.factor === 0
    ? 0
    : Math.max(0, baseResidual * state.factor);
  const finalHeight = height + residual;
  const attainedPercent = clamp((height / finalHeight) * 100, 0, 100);
  const bmi = weight / ((height / 100) ** 2);

  let uncertainty = 2.0
    + clamp((18 - age) * 0.22, 0, 3.0)
    + 0.35
    + (epiphysis === 'open' ? 0.4 : 0.55);
  if (age < 6) uncertainty += 0.5;
  if (age > 18) uncertainty += 0.45;
  if (state.factor === 0) uncertainty = 0.5;
  uncertainty = clamp(Math.round(uncertainty * 10) / 10, 1.0, 7.5);

  const autoFields = Object.keys(FAMILY_DEFAULTS).filter((key) => !family[key]).length;

  return {
    sex,
    age,
    height,
    weight,
    bmi,
    mother,
    father,
    epiphysis,
    state,
    parentTarget,
    grandparentTarget,
    extendedTarget,
    familyTarget,
    geneticTarget,
    currentAttainment,
    heightProjection,
    rawFinal,
    finalHeight,
    residual,
    attainedPercent,
    ci: uncertainty,
    autoFields,
  };
}

function growthInterpretation(result) {
  if (result.state.factor === 0) {
    return 'При полном синостозе модель принимает остаток роста за 0 см.';
  }
  if (result.age > 18) {
    return 'После 18 лет прогноз по этой модели условен.';
  }
  if (result.age < 8) {
    return 'До 8 лет модель даёт более широкий интервал.';
  }
  if (result.state.factor < 1) {
    return `Остаточный потенциал снижен состоянием зон роста (${result.state.label.toLowerCase()}).`;
  }
  if (result.autoFields > 0) {
    return 'Для пустых полей родословной модель использует средние значения.';
  }
  return 'Прогноз объединяет семейный ориентир, текущую траекторию и состояние зон роста.';
}

function bpBasePercent(sex, boneAge) {
  return interpolateTable(BP_TABLE[sex], boneAge);
}

function maturationProfile(delta) {
  if (delta > 1) {
    return {
      adjustment: Math.min(4, 1.5 * (delta - 1)),
      table: 'ускоренные',
      detail: 'Костный возраст опережает паспортный более чем на 1 год.',
    };
  }
  if (delta < -1) {
    return {
      adjustment: -Math.min(4, 1.5 * (Math.abs(delta) - 1)),
      table: 'замедленные',
      detail: 'Костный возраст отстаёт от паспортного более чем на 1 год.',
    };
  }
  return {
    adjustment: 0,
    table: 'средние',
    detail: 'Костный возраст в пределах ±1 года от паспортного.',
  };
}

function predictClinician({ sex, age, boneAge, height }) {
  const delta = boneAge - age;
  const profile = maturationProfile(delta);
  const basePercent = bpBasePercent(sex, boneAge);
  const adjustedPercent = clamp(basePercent + profile.adjustment, 35, 100);
  const prediction = height / (adjustedPercent / 100);
  const remaining = prediction - height;

  const manualBoneAge = clamp(Math.round(boneAge), 5, 19);
  const manualBase = bpBasePercent(sex, manualBoneAge);
  const manualPercent = clamp(manualBase + profile.adjustment, 35, 100);
  const roundedHeight = Math.round(height * 2) / 2;
  const manualPrediction = roundedHeight / (manualPercent / 100);
  const arithmeticError = manualPrediction - prediction;

  const ci = clamp(
    2.6
      + (clamp((18 - age) * 0.16, 0, 2.2))
      + (Math.abs(delta) > 2 ? 0.5 : 0)
      + (age < 8 ? 0.5 : 0),
    2.5,
    6.0,
  );

  return {
    sex,
    age,
    boneAge,
    height,
    delta,
    profile,
    basePercent,
    adjustedPercent,
    prediction,
    remaining,
    manualBoneAge,
    manualPercent,
    manualPrediction,
    arithmeticError,
    ci,
    roundedHeight,
  };
}

function tannerTarget(father, mother, sex) {
  return (father + mother + (sex === 'male' ? 13 : -13)) / 2;
}

function predictChild({ mother, father, ...family }) {
  const pgf = familyHeight(family.pgf, FAMILY_DEFAULTS.pgf);
  const pgm = familyHeight(family.pgm, FAMILY_DEFAULTS.pgm);
  const mgf = familyHeight(family.mgf, FAMILY_DEFAULTS.mgf);
  const mgm = familyHeight(family.mgm, FAMILY_DEFAULTS.mgm);

  const parentBoy = tannerTarget(father, mother, 'male');
  const parentGirl = tannerTarget(father, mother, 'female');
  const paternalBoy = tannerTarget(pgf, pgm, 'male');
  const paternalGirl = tannerTarget(pgf, pgm, 'female');
  const maternalBoy = tannerTarget(mgf, mgm, 'male');
  const maternalGirl = tannerTarget(mgf, mgm, 'female');

  const grandBoy = (paternalBoy + maternalBoy) / 2;
  const grandGirl = (paternalGirl + maternalGirl) / 2;

  const familyBoy = (0.8 * parentBoy) + (0.2 * grandBoy);
  const familyGirl = (0.8 * parentGirl) + (0.2 * grandGirl);
  const popBoy = POPULATION.male;
  const popGirl = POPULATION.female;
  const regression = 0.88;
  const boyPrediction = popBoy.mean + ((familyBoy - popBoy.mean) * regression);
  const girlPrediction = popGirl.mean + ((familyGirl - popGirl.mean) * regression);
  const boyCi = 5.8;
  const girlCi = 5.2;

  return {
    mother,
    father,
    pgf,
    pgm,
    mgf,
    mgm,
    parentBoy,
    parentGirl,
    grandBoy,
    grandGirl,
    familyBoy,
    familyGirl,
    boyPrediction,
    girlPrediction,
    boyCi,
    girlCi,
    boyPercentile: normalCdf(boyPrediction, popBoy.mean, popBoy.sd) * 100,
    girlPercentile: normalCdf(girlPrediction, popGirl.mean, popGirl.sd) * 100,
    boyShift: boyPrediction - familyBoy,
    girlShift: girlPrediction - familyGirl,
  };
}

function percentileLabel(percentile) {
  return `P${Math.round(clamp(percentile, 1, 99))}`;
}

export {
  attainedFraction, bpBasePercent, clamp, EPIPHYSIS_STATES, FAMILY_DEFAULTS, fmt, fmtSigned,
  growthInterpretation, heightAtAge, heightSdAtAge, normalCdf, normalPdf, parseNumber,
  percentileLabel, POPULATION, predictChild, predictClinician, predictGrowth, smoothPath,
};
