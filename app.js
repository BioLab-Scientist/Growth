/* ============================================================
   Рост человека — Vanilla JS application
   All calculations are educational approximations.
   ============================================================ */
'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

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
  if (!Number.isFinite(value)) return '—';
  if (digits === 0) return integerFormat.format(value);
  if (digits === 2) return numberFormat2.format(value);
  return numberFormat1.format(value);
}

function fmtSigned(value, digits = 1) {
  if (!Number.isFinite(value)) return '—';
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

function numberFrom(id) {
  const element = document.getElementById(id);
  return element ? parseNumber(element.value) : null;
}

function debounce(fn, wait = 120) {
  let timer = null;
  return (...args) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), wait);
  };
}

function checkedValue(name) {
  const input = document.querySelector(`input[name="${name}"]:checked`);
  return input ? input.value : null;
}

function getNumberInRange(element, min, max) {
  const value = parseNumber(element.value);
  return value !== null && value >= min && value <= max ? value : null;
}

function setStatusChip(element, text, tone = '') {
  if (!element) return;
  element.className = `status-chip${tone ? ` ${tone}` : ''}`;
  element.textContent = text;
}

function showToast(message) {
  const toast = $('#toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

function setLocalStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    /* Storage can be unavailable in private mode. */
  }
}

function getLocalStorage(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    return fallback;
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch (execError) {
      copied = false;
    }
    area.remove();
    return copied;
  }
}

/* ============================================================
   Reference data
   ============================================================ */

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
    label: 'Открыты на 100%',
    chip: 'зоны роста открыты',
    tone: 'status-chip-teal',
    factor: 1,
    short: 'потенциал 100%',
    caption: 'Открытая зона роста: хондроциты делятся и обеспечивают линейный рост кости.',
  },
  ossification: {
    label: 'Начало оссификации',
    chip: 'начало оссификации',
    tone: 'status-chip-teal',
    factor: 0.68,
    short: 'потенциал 68%',
    caption: 'Оссификация началась: часть хрящевой пластинки замещается костной тканью, темп роста снижается.',
  },
  closed75: {
    label: 'Закрыты на 75%',
    chip: 'зоны роста закрыты на 75%',
    tone: 'status-chip-warn',
    factor: 0.25,
    short: 'потенциал 25%',
    caption: 'Большая часть пластинки уже утратила ростовую активность; остаточный потенциал ограничен.',
  },
  synostosis: {
    label: 'Полный синостоз',
    chip: 'полный синостоз',
    tone: 'status-chip-muted',
    factor: 0,
    short: 'потенциал 0%',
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

/* ============================================================
   SVG path helpers and probability
   ============================================================ */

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

function probabilityBetween(low, high, mean, sd) {
  return clamp(normalCdf(high, mean, sd) - normalCdf(low, mean, sd), 0, 1);
}

/* ============================================================
   Tabs, theme, dialogs and navigation
   ============================================================ */

const AppState = {
  activeTab: 'calc',
  lastGrowth: null,
  mythAnswers: {},
};

const THEME_KEY = 'rost_theme_v1';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#061722' : '#082b45');
  const button = $('#themeToggle');
  if (button) {
    button.setAttribute('aria-label', theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
    button.setAttribute('title', theme === 'dark' ? 'Светлая тема' : 'Тёмная тема');
  }
}

function initTheme() {
  const saved = getLocalStorage(THEME_KEY);
  applyTheme(saved === 'dark' ? 'dark' : 'light');
  const button = $('#themeToggle');
  if (!button) return;
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setLocalStorage(THEME_KEY, next);
  });
}

function activateTab(tab, options = {}) {
  if (!['calc', 'clinician', 'child', 'tech'].includes(tab)) return;
  AppState.activeTab = tab;
  $$('.tab-panel').forEach((panel) => {
    const isActive = panel.id === `panel-${tab}`;
    panel.hidden = !isActive;
    panel.classList.toggle('is-active', isActive);
  });
  $$('.tab-button').forEach((button) => {
    const isActive = button.dataset.tab === tab;
    button.classList.toggle('is-active', isActive);
    button.setAttribute('aria-selected', String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });
  $$('.nav-link').forEach((button) => {
    button.classList.toggle('is-active', button.dataset.tabTarget === tab);
  });
  if (options.scroll) {
    const workspace = $('#workspace');
    if (workspace) workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function initTabs() {
  $$('.tab-button').forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.tab));
    button.addEventListener('keydown', (event) => {
      const tabs = $$('.tab-button');
      const index = tabs.indexOf(button);
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex !== null) {
        event.preventDefault();
        tabs[nextIndex].focus();
        activateTab(tabs[nextIndex].dataset.tab);
      }
    });
  });

  $$('[data-tab-target]').forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.tabTarget, { scroll: true }));
  });

  $$('[data-open-tab]').forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.openTab, { scroll: true }));
  });

  const showMethodology = () => {
    activateTab('tech');
    const details = $('#modelDetails');
    if (details) details.open = true;
    const target = $('#methodology');
    if (target) {
      window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
  };

  $$('[data-scroll-to]').forEach((button) => {
    button.addEventListener('click', () => {
      const targetId = button.dataset.scrollTo;
      if (targetId === 'methodology') {
        showMethodology();
        return;
      }
      const target = document.getElementById(targetId);
      if (target) {
        window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
      }
    });
  });

  $$('[data-model-link]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      showMethodology();
      if (window.history && history.replaceState) {
        history.replaceState(null, '', '#methodology');
      }
    });
  });

  const applyHash = (hash, scroll = false) => {
    if (['calc', 'clinician', 'child', 'tech'].includes(hash)) {
      activateTab(hash);
    } else if (hash === 'methodology') {
      activateTab('tech');
      const details = $('#modelDetails');
      if (details) details.open = true;
      if (scroll) {
        const target = document.getElementById('methodology');
        if (target) {
          window.setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
        }
      }
    }
  };

  applyHash(window.location.hash.replace('#', ''));
  window.addEventListener('hashchange', () => {
    applyHash(window.location.hash.replace('#', ''), true);
  });
}

function closeDialog(id) {
  const dialog = document.getElementById(id);
  if (dialog && dialog.open) dialog.close();
}

function initDialogs() {
  $$('[data-close-dialog]').forEach((button) => {
    button.addEventListener('click', () => closeDialog(button.dataset.closeDialog));
  });

  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
}

/* ============================================================
   Form utilities
   ============================================================ */

function markInvalid(input, invalid) {
  if (!input) return;
  input.classList.toggle('is-invalid', Boolean(invalid));
}

function validateRequiredFields(checks, showMessage = false) {
  let firstInvalid = null;
  let valid = true;
  checks.forEach(({ id, min, max }) => {
    const input = document.getElementById(id);
    if (!input) return;
    const value = parseNumber(input.value);
    const invalid = value === null || value < min || value > max;
    markInvalid(input, invalid);
    if (invalid) {
      valid = false;
      if (!firstInvalid) firstInvalid = input;
    }
  });
  if (!valid && showMessage) {
    showToast('Проверьте выделенные поля и диапазоны значений.');
    if (firstInvalid) firstInvalid.focus();
  }
  return valid;
}

/* ============================================================
   01. Growth calculator
   ============================================================ */

const GROWTH_DEFAULTS = {
  sex: 'male',
  age: '12',
  height: '149',
  weight: '40',
  mother: '165',
  father: '178',
  epiphysis: 'open',
};

function optionalFamilyValue(selector, fallback) {
  const input = document.querySelector(selector);
  if (!input) return fallback;
  const value = parseNumber(input.value);
  return value && value >= 100 && value <= 230 ? value : fallback;
}

function readGrowthData() {
  const requiredValid = validateRequiredFields([
    { id: 'patientAge', min: 3, max: 25 },
    { id: 'patientHeight', min: 70, max: 230 },
    { id: 'patientWeight', min: 10, max: 200 },
    { id: 'motherHeight', min: 120, max: 220 },
    { id: 'fatherHeight', min: 120, max: 230 },
  ]);
  if (!requiredValid) return null;

  const sex = checkedValue('patientSex') || 'male';
  const age = numberFrom('patientAge');
  const height = numberFrom('patientHeight');
  const weight = numberFrom('patientWeight');
  const mother = numberFrom('motherHeight');
  const father = numberFrom('fatherHeight');
  const epiphysis = checkedValue('epiphysis') || 'open';

  if ([age, height, weight, mother, father].some((value) => value === null)) return null;

  const population = POPULATION[sex];
  const sexOffset = sex === 'male' ? 13 : -13;

  const parentTarget = (father + mother + sexOffset) / 2;
  const paternalLineTarget = (optionalFamilyValue('[data-family="pgf"]', FAMILY_DEFAULTS.pgf)
    + optionalFamilyValue('[data-family="pgm"]', FAMILY_DEFAULTS.pgm)
    + sexOffset) / 2;
  const maternalLineTarget = (optionalFamilyValue('[data-family="mgf"]', FAMILY_DEFAULTS.mgf)
    + optionalFamilyValue('[data-family="mgm"]', FAMILY_DEFAULTS.mgm)
    + sexOffset) / 2;
  const grandparentTarget = (paternalLineTarget + maternalLineTarget) / 2;

  const extendedValues = [
    optionalFamilyValue('#greatGrandfathers', FAMILY_DEFAULTS.greatGrandfathers),
    optionalFamilyValue('#greatGrandmothers', FAMILY_DEFAULTS.greatGrandmothers),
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

  const autoFields = [
    '[data-family="pgf"]', '[data-family="pgm"]', '[data-family="mgf"]', '[data-family="mgm"]',
    '#greatGrandfathers', '#greatGrandmothers',
  ].filter((selector) => {
    const input = document.querySelector(selector);
    return !input || !input.value;
  }).length;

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
    return 'Полный синостоз: остаточный естественный рост принят за 0 см, прогноз фиксирует текущий рост.';
  }
  if (result.age > 18) {
    return 'Возраст старше 18 лет выходит за пределы типичного педиатрического окна: трактуйте прогноз как условную оценку.';
  }
  if (result.age < 8) {
    return 'В младшем возрасте неопределённость выше: один прогноз не заменяет серию измерений и оценку скорости роста.';
  }
  if (result.state.factor < 1) {
    return `Остаточный потенциал снижен состоянием зон роста (${result.state.label.toLowerCase()}).`;
  }
  if (result.autoFields > 0) {
    return 'Часть семейных полей заменена популяционными средними — это расширяет реальную неопределённость.';
  }
  return 'Прогноз объединяет семейный ориентир, текущую траекторию и состояние зон роста.';
}

function renderGrowth(result) {
  if (!result) return;
  AppState.lastGrowth = result;

  $('#predictedHeight').textContent = fmt(result.finalHeight);
  $('#confidenceRange').textContent = `± ${fmt(result.ci)} см`;
  $('#remainingGrowth').innerHTML = `+${fmt(result.residual)} <small>см</small>`;
  $('#geneticTarget').innerHTML = `${fmt(result.geneticTarget)} <small>см</small>`;
  $('#bmiValue').textContent = fmt(result.bmi);
  $('#attainedPercent').textContent = `${fmt(result.attainedPercent, 0)}%`;
  $('#attainedBar').style.width = `${clamp(result.attainedPercent, 0, 100)}%`;
  $('#calcNote').textContent = growthInterpretation(result);
  setStatusChip($('#stateChip'), result.state.chip, result.state.tone);
  $('#epiphysisCaption').textContent = result.state.caption;

  const bmiHint = $('#bmiHint');
  if (bmiHint) bmiHint.textContent = `ИМТ: ${fmt(result.bmi)}`;

  renderGrowthChart(result);
  renderGrowthBreakdown(result);

  if ($('#heroHeight')) $('#heroHeight').textContent = fmt(result.finalHeight);
  if ($('#heroCi')) $('#heroCi').textContent = `± ${fmt(result.ci)} см`;
  if ($('#heroAge')) $('#heroAge').innerHTML = `${fmt(result.age)} <small>лет</small>`;
  if ($('#heroPotential')) $('#heroPotential').innerHTML = `+${fmt(result.residual)} <small>см</small>`;
  if ($('#heroZones')) {
    const zoneShort = result.state.factor === 0
      ? 'закрыты'
      : result.state.factor === 1
        ? 'открыты'
        : result.state.factor >= 0.6
          ? 'оссификация'
          : 'закрываются';
    $('#heroZones').textContent = zoneShort;
  }
  if ($('#heroChartTarget')) $('#heroChartTarget').textContent = `TARGET ${fmt(result.finalHeight)}`;
}

function updateGrowth(showMessage = false) {
  const result = readGrowthData();
  if (!result) {
    if (showMessage) {
      showToast('Заполните обязательные поля корректными значениями.');
    }
    return null;
  }
  renderGrowth(result);
  return result;
}

function loadGrowthDemo() {
  const form = $('#growthForm');
  if (!form) return;
  const male = form.querySelector('input[name="patientSex"][value="male"]');
  const open = form.querySelector('input[name="epiphysis"][value="open"]');
  if (male) male.checked = true;
  if (open) open.checked = true;
  $('#patientAge').value = GROWTH_DEFAULTS.age;
  $('#patientHeight').value = GROWTH_DEFAULTS.height;
  $('#patientWeight').value = GROWTH_DEFAULTS.weight;
  $('#motherHeight').value = GROWTH_DEFAULTS.mother;
  $('#fatherHeight').value = GROWTH_DEFAULTS.father;
  $$('#growthForm [data-family]').forEach((input) => { input.value = ''; });
  $('#greatGrandfathers').value = '';
  $('#greatGrandmothers').value = '';
  $$('#growthForm .input').forEach((input) => input.classList.remove('is-invalid'));
  updateGrowth(true);
  showToast('Загружен демонстрационный профиль.');
}

function fillFamilyAverages() {
  $$('#growthForm [data-family]').forEach((input) => {
    const key = input.dataset.family;
    input.value = FAMILY_DEFAULTS[key] || '';
  });
  updateGrowth(true);
  showToast('В поля подставлены популяционные средние.');
}

/* ============================================================
   Growth trajectory chart
   ============================================================ */

function chartAxis(width, height, margins, yTicks, xTicks) {
  let grid = '';
  yTicks.forEach((tick) => {
    const y = margins.top + ((210 - tick) / 140) * (height - margins.top - margins.bottom);
    grid += `<line x1="${margins.left}" y1="${y}" x2="${width - margins.right}" y2="${y}" class="chart-grid-line"/>`;
    grid += `<text x="${margins.left - 8}" y="${y + 2.5}" text-anchor="end" class="chart-axis-label">${tick}</text>`;
  });
  xTicks.forEach((tick) => {
    const x = margins.left + ((tick - 3) / 17) * (width - margins.left - margins.right);
    grid += `<line x1="${x}" y1="${margins.top}" x2="${x}" y2="${height - margins.bottom}" class="chart-grid-line" opacity=".55"/>`;
    grid += `<text x="${x}" y="${height - margins.bottom + 13}" text-anchor="middle" class="chart-axis-label">${tick}</text>`;
  });
  grid += `<text x="${margins.left - 8}" y="${margins.top - 4}" text-anchor="end" class="chart-axis-title">см</text>`;
  grid += `<text x="${width - margins.right}" y="${height - 5}" text-anchor="end" class="chart-axis-title">возраст, лет</text>`;
  return grid;
}

function renderGrowthChart(result) {
  const container = $('#growthChart');
  if (!container) return;
  const width = 620;
  const height = 260;
  const margins = { top: 14, right: 16, bottom: 28, left: 38 };
  const xScale = (age) => margins.left + ((age - 3) / 17) * (width - margins.left - margins.right);
  const yScale = (cm) => margins.top + ((210 - cm) / 140) * (height - margins.top - margins.bottom);

  const referenceAges = [];
  for (let age = 3; age <= 20; age += 0.5) referenceAges.push(age);
  const p3 = referenceAges.map((age) => [xScale(age), yScale(heightAtAge(age, result.sex) - (1.88 * heightSdAtAge(age, result.sex)))]);
  const p50 = referenceAges.map((age) => [xScale(age), yScale(heightAtAge(age, result.sex))]);
  const p97 = referenceAges.map((age) => [xScale(age), yScale(heightAtAge(age, result.sex) + (1.88 * heightSdAtAge(age, result.sex)))]);

  const chartAge = clamp(result.age, 3, 20);
  const startFraction = attainedFraction(chartAge, result.sex);
  const projection = [];
  const upperBand = [];
  const lowerBand = [];
  for (let age = chartAge; age <= 20.001; age += 0.5) {
    const fraction = attainedFraction(age, result.sex);
    const ratio = clamp((fraction - startFraction) / Math.max(0.001, 1 - startFraction), 0, 1);
    const trajectory = result.height + ((result.finalHeight - result.height) * ratio);
    const band = result.ci * ratio;
    projection.push([xScale(age), yScale(trajectory)]);
    upperBand.push([xScale(age), yScale(trajectory + band)]);
    lowerBand.push([xScale(age), yScale(trajectory - band)]);
  }
  if (!projection.length) projection.push([xScale(chartAge), yScale(result.finalHeight)]);

  const bandPolygon = upperBand.concat([...lowerBand].reverse());
  const bandPath = bandPolygon.map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join(' ') + ' Z';
  const grid = chartAxis(width, height, margins, [80, 100, 120, 140, 160, 180, 200], [3, 6, 9, 12, 15, 18, 20]);

  container.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" tabindex="0" aria-describedby="chartHint" aria-label="Кривая роста пациента: текущий рост ${fmt(result.height)} см, прогноз ${fmt(result.finalHeight)} см. Наведите курсор или используйте стрелки, чтобы измерить значения по возрасту.">
      ${grid}
      <path d="${smoothPath(p3)}" class="chart-ref-line" stroke-dasharray="3 4" opacity=".34"/>
      <path d="${smoothPath(p97)}" class="chart-ref-line" stroke-dasharray="3 4" opacity=".34"/>
      <path d="${smoothPath(p50)}" class="chart-ref-median"/>
      <path d="${bandPath}" class="chart-band"/>
      <line x1="${xScale(chartAge)}" y1="${yScale(result.height)}" x2="${xScale(20)}" y2="${yScale(result.finalHeight)}" class="chart-target-line"/>
      <path d="${smoothPath(projection)}" class="chart-projection"/>
      <circle cx="${xScale(chartAge)}" cy="${yScale(result.height)}" r="4.2" class="chart-current-dot"/>
      <circle cx="${xScale(20)}" cy="${yScale(result.finalHeight)}" r="4.2" class="chart-projection-dot"/>
      <text x="${xScale(chartAge) + 7}" y="${yScale(result.height) - 8}" class="chart-target-label">сейчас</text>
      <text x="${xScale(20) - 5}" y="${yScale(result.finalHeight) - 10}" text-anchor="end" class="chart-target-label">${fmt(result.finalHeight)} см</text>
      <rect class="chart-hover-area" x="${margins.left}" y="${margins.top}" width="${width - margins.left - margins.right}" height="${height - margins.top - margins.bottom}"/>
      <g class="chart-measure" aria-hidden="true">
        <line class="chart-measure-line" y1="${margins.top}" y2="${height - margins.bottom}"/>
        <circle class="chart-measure-dot chart-measure-dot-ref" r="3.4"/>
        <circle class="chart-measure-dot chart-measure-dot-forecast" r="4"/>
      </g>
    </svg>
    <div class="chart-measure-tip" id="growthChartTip" aria-hidden="true"></div>`;

  const svg = container.querySelector('.chart-svg');
  const measure = container.querySelector('.chart-measure');
  const measureLine = container.querySelector('.chart-measure-line');
  const dotRef = container.querySelector('.chart-measure-dot-ref');
  const dotForecast = container.querySelector('.chart-measure-dot-forecast');
  const tip = container.querySelector('.chart-measure-tip');
  const readout = $('#chartReadout');
  if (!svg || !measure || !measureLine || !dotRef || !dotForecast || !tip) return;

  const plotLeft = margins.left;
  const plotRight = width - margins.right;
  let lastAge = chartAge;

  const ageFromX = (x) => clamp(3 + ((x - plotLeft) / (plotRight - plotLeft)) * 17, 3, 20);

  function valuesAt(age) {
    const ref = heightAtAge(age, result.sex);
    const sd = heightSdAtAge(age, result.sex);
    let forecast = null;
    let band = null;
    if (age >= chartAge - 0.001) {
      const fraction = attainedFraction(age, result.sex);
      const ratio = clamp((fraction - startFraction) / Math.max(0.001, 1 - startFraction), 0, 1);
      forecast = result.height + ((result.finalHeight - result.height) * ratio);
      band = result.ci * ratio;
    }
    return {
      age,
      ref,
      p3: ref - (1.88 * sd),
      p97: ref + (1.88 * sd),
      forecast,
      band,
    };
  }

  function hideMeasure() {
    measure.classList.remove('is-active');
    tip.classList.remove('is-active');
    tip.setAttribute('aria-hidden', 'true');
  }

  function showMeasure(age, clientX, clientY) {
    const safeAge = clamp(age, 3, 20);
    lastAge = safeAge;
    const values = valuesAt(safeAge);
    const x = xScale(safeAge);

    measure.classList.add('is-active');
    measureLine.setAttribute('x1', x);
    measureLine.setAttribute('x2', x);
    dotRef.setAttribute('cx', x);
    dotRef.setAttribute('cy', yScale(values.ref));
    if (values.forecast === null) {
      dotForecast.style.display = 'none';
    } else {
      dotForecast.style.display = '';
      dotForecast.setAttribute('cx', x);
      dotForecast.setAttribute('cy', yScale(values.forecast));
    }

    const forecastRow = values.forecast === null
      ? `<div class="chart-tip-row is-muted"><i class="dot dot-teal"></i><span>прогноз доступен с ${fmt(chartAge)} лет</span></div>`
      : `<div class="chart-tip-row"><i class="dot dot-teal"></i><span>прогноз</span><b>${fmt(values.forecast)} ± ${fmt(values.band)} см</b></div>`;

    tip.innerHTML = `<span class="chart-tip-age">${fmt(safeAge)} лет</span>`
      + forecastRow
      + `<div class="chart-tip-row"><i class="dot dot-blue"></i><span>P50</span><b>${fmt(values.ref)} см</b></div>`
      + `<div class="chart-tip-row"><i class="dot dot-dashed"></i><span>P3–P97</span><b>${fmt(values.p3)}–${fmt(values.p97)} см</b></div>`;
    tip.classList.add('is-active');
    tip.setAttribute('aria-hidden', 'true');

    const ctm = svg.getScreenCTM();
    const rect = container.getBoundingClientRect();
    let anchorX = clientX;
    let anchorY = clientY;
    if (!Number.isFinite(anchorX) || !Number.isFinite(anchorY)) {
      if (!ctm) return;
      const point = svg.createSVGPoint();
      point.x = x;
      point.y = yScale(values.forecast === null ? values.ref : values.forecast);
      const screen = point.matrixTransform(ctm);
      anchorX = screen.x;
      anchorY = screen.y;
    }

    const relativeX = anchorX - rect.left;
    const relativeY = anchorY - rect.top;
    tip.style.left = '0px';
    tip.style.top = '0px';
    const tipWidth = tip.offsetWidth;
    const tipHeight = tip.offsetHeight;
    const half = tipWidth / 2;
    const clampedX = clamp(relativeX, half + 8, rect.width - half - 8);
    tip.classList.toggle('is-below', relativeY < tipHeight + 18);
    tip.style.left = `${clampedX}px`;
    tip.style.top = `${relativeY}px`;

    if (readout) {
      const forecastPhrase = values.forecast === null
        ? 'прогноз недоступен'
        : `прогноз ${fmt(values.forecast)} плюс-минус ${fmt(values.band)} сантиметра`;
      readout.textContent = `${fmt(safeAge)} лет: ${forecastPhrase}, медиана ${fmt(values.ref)} сантиметра, диапазон ${fmt(values.p3)}–${fmt(values.p97)}.`;
    }
  }

  const pointFromEvent = (event) => {
    const ctm = svg.getScreenCTM();
    if (!ctm || typeof svg.createSVGPoint !== 'function') return null;
    const point = svg.createSVGPoint();
    point.x = event.clientX;
    point.y = event.clientY;
    return point.matrixTransform(ctm.inverse());
  };

  svg.addEventListener('pointermove', (event) => {
    const point = pointFromEvent(event);
    if (!point) return;
    if (point.x < plotLeft - 1 || point.x > plotRight + 1) {
      hideMeasure();
      return;
    }
    showMeasure(ageFromX(point.x), event.clientX, event.clientY);
  });

  svg.addEventListener('pointerdown', (event) => {
    const point = pointFromEvent(event);
    if (!point || point.x < plotLeft - 1 || point.x > plotRight + 1) return;
    showMeasure(ageFromX(point.x), event.clientX, event.clientY);
  });

  svg.addEventListener('pointerleave', hideMeasure);
  svg.addEventListener('blur', hideMeasure);

  svg.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 0.1 : 0.5;
    let next = lastAge;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') next += step;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') next -= step;
    else if (event.key === 'Home') next = 3;
    else if (event.key === 'End') next = 20;
    else if (event.key === 'Escape') {
      hideMeasure();
      return;
    } else {
      return;
    }
    event.preventDefault();
    showMeasure(clamp(next, 3, 20));
  });

  svg.addEventListener('focus', () => {
    showMeasure(lastAge);
  });

  container.setAttribute('aria-label', `Кривая роста: сейчас ${fmt(result.height)} см, прогноз ${fmt(result.finalHeight)} см, интервал ± ${fmt(result.ci)} см. Наведите курсор или используйте стрелки, чтобы измерить значения по возрасту.`);
}

function renderGrowthBreakdown(result) {
  const list = $('#breakdownList');
  if (!list) return;
  const cmScale = (value) => clamp(((value - 100) / 110) * 100, 4, 100);
  const rows = [
    {
      name: 'Семейный ориентир',
      detail: 'Таннер + 3 колена',
      value: `${fmt(result.geneticTarget)} см`,
      width: cmScale(result.geneticTarget),
    },
    {
      name: 'Проекция по возрасту',
      detail: 'текущий рост + кривая',
      value: `${fmt(result.heightProjection)} см`,
      width: cmScale(result.heightProjection),
    },
    {
      name: 'Эпифизарные зоны',
      detail: result.state.label.toLowerCase(),
      value: `×${fmt(result.state.factor, 2)}`,
      width: clamp(result.state.factor * 100, 0, 100),
    },
  ];
  list.innerHTML = rows.map((row) => `
    <div class="breakdown-row">
      <div class="breakdown-name">${row.name}<small>${row.detail}</small></div>
      <span class="breakdown-meter"><i style="width:${row.width}%"></i></span>
      <span class="breakdown-value">${row.value}</span>
    </div>`).join('');
}

function copyGrowthResult() {
  if (!AppState.lastGrowth) {
    const result = updateGrowth(true);
    if (!result) return;
  }
  const result = AppState.lastGrowth;
  const text = [
    'Рост человека — ориентировочный прогноз роста',
    `Пол: ${result.sex === 'male' ? 'мальчик' : 'девочка'}; возраст: ${fmt(result.age)} лет; рост: ${fmt(result.height)} см.`,
    `Прогноз: ${fmt(result.finalHeight)} ± ${fmt(result.ci)} см.`,
    `Остаточный потенциал: +${fmt(result.residual)} см.`,
    `Генетический ориентир: ${fmt(result.geneticTarget)} см.`,
    `Состояние зон роста: ${result.state.label}.`,
    'Прототип СППВР. Не заменяет очную консультацию врача-эндокринолога.',
  ].join('\n');
  copyText(text).then((copied) => {
    showToast(copied ? 'Результат скопирован в буфер обмена.' : 'Не удалось скопировать автоматически.');
  });
}

function initGrowthCalculator() {
  const form = $('#growthForm');
  if (!form) return;
  const recalc = debounce(() => updateGrowth(false), 130);
  form.addEventListener('input', recalc);
  form.addEventListener('change', () => updateGrowth(false));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateGrowth(true);
  });
  const demo = $('#loadDemoBtn');
  if (demo) demo.addEventListener('click', loadGrowthDemo);
  const fill = $('#fillAveragesBtn');
  if (fill) fill.addEventListener('click', fillFamilyAverages);
  const copy = $('#copyResultBtn');
  if (copy) copy.addEventListener('click', copyGrowthResult);
  updateGrowth(false);
}

/* ============================================================
   02. Bayley–Pinneau clinician assistant
   ============================================================ */

function bpBasePercent(sex, boneAge) {
  return interpolateTable(BP_TABLE[sex], boneAge);
}

function maturationProfile(delta) {
  if (delta > 1) {
    return {
      type: 'accelerated',
      label: 'ускоренное созревание',
      tone: 'status-chip-warn',
      adjustment: Math.min(4, 1.5 * (delta - 1)),
      table: 'ускоренные',
      detail: 'Костный возраст опережает паспортный более чем на 1 год.',
    };
  }
  if (delta < -1) {
    return {
      type: 'delayed',
      label: 'замедленное созревание',
      tone: 'status-chip-blue',
      adjustment: -Math.min(4, 1.5 * (Math.abs(delta) - 1)),
      table: 'замедленные',
      detail: 'Костный возраст отстаёт от паспортного более чем на 1 год.',
    };
  }
  return {
    type: 'normal',
    label: 'нормальное созревание',
    tone: 'status-chip-teal',
    adjustment: 0,
    table: 'средние',
    detail: 'Костный возраст в пределах ±1 года от паспортного.',
  };
}

function readClinicianData() {
  const valid = validateRequiredFields([
    { id: 'clinicianAge', min: 3, max: 25 },
    { id: 'boneAge', min: 5, max: 19 },
    { id: 'clinicianHeight', min: 70, max: 230 },
  ]);
  if (!valid) return null;
  const sex = checkedValue('clinicianSex') || 'male';
  const age = numberFrom('clinicianAge');
  const boneAge = numberFrom('boneAge');
  const height = numberFrom('clinicianHeight');
  if ([age, boneAge, height].some((value) => value === null)) return null;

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

function renderClinician(result) {
  if (!result) return;
  AppState.lastClinician = result;

  $('#bpPrediction').textContent = fmt(result.prediction);
  $('#bpRange').textContent = `± ${fmt(result.ci)} см`;
  $('#bpRemaining').textContent = `+${fmt(result.remaining)} см`;
  $('#gaugeValue').textContent = `${fmt(result.adjustedPercent)}%`;
  const gauge = $('#gaugeProgress');
  if (gauge) gauge.style.strokeDasharray = `${clamp(result.adjustedPercent, 0, 100)} ${100 - clamp(result.adjustedPercent, 0, 100)}`;
  setStatusChip($('#maturationChip'), result.profile.label, result.profile.tone);
  $('#maturityDetail').textContent = `${result.profile.detail} Δ = ${fmtSigned(result.delta)} года.`;
  $('#bpBoneAge').innerHTML = `${fmt(result.boneAge)} <small>лет</small>`;
  $('#bpDelta').innerHTML = `${fmtSigned(result.delta)} <small>года</small>`;
  $('#bpTableType').textContent = result.profile.table;

  const note = result.profile.type === 'normal'
    ? 'Костный возраст в пределах ±1 года от паспортного — применяется средняя таблица без дополнительной поправки темпа.'
    : `Костный возраст ${result.profile.type === 'accelerated' ? 'опережает паспортный' : 'отстаёт от паспортного'} на ${fmt(Math.abs(result.delta))} года. Применена поправка ${fmtSigned(result.profile.adjustment)} п.п. к табличному проценту.`;
  $('#bpNote').textContent = note;

  $('#manualPrediction').textContent = `${fmt(result.manualPrediction)} см`;
  $('#digitalPrediction').textContent = `${fmt(result.prediction)} см`;
  const barWidth = (value) => clamp(((value - 140) / 55) * 100, 22, 100);
  $('#manualBar').style.width = `${barWidth(result.manualPrediction)}%`;
  $('#digitalBar').style.width = `${barWidth(result.prediction)}%`;

  const absoluteError = Math.abs(result.arithmeticError);
  if (absoluteError < 0.05) {
    $('#errorReduction').textContent = 'Арифметическое расхождение практически отсутствует';
    $('#errorPercent').textContent = '0,0% · округление не изменило результат';
  } else {
    $('#errorReduction').textContent = `Арифметическая погрешность снижена на ${fmt(absoluteError)} см`;
    $('#errorPercent').textContent = `${fmt((absoluteError / result.prediction) * 100, 2)}% от прогноза · ${result.arithmeticError > 0 ? 'ручное округление вверх' : 'ручное округление вниз'}`;
  }

  renderBpTable(result);
  renderBpChart(result);
}

function updateClinician(showMessage = false) {
  const result = readClinicianData();
  if (!result) {
    if (showMessage) showToast('Проверьте паспортный и костный возраст, а также рост.');
    return null;
  }
  renderClinician(result);
  return result;
}

function renderBpTable(result) {
  const body = $('#bpTableBody');
  if (!body) return;
  const center = clamp(Math.round(result.boneAge), 5, 19);
  const rows = [];
  for (let age = Math.max(5, center - 2); age <= Math.min(19, center + 2); age += 1) {
    const base = bpBasePercent(result.sex, age);
    const finalPercent = clamp(base + result.profile.adjustment, 35, 100);
    rows.push(`
      <tr class="${age === center ? 'is-current' : ''}">
        <td>${fmt(age, 0)} лет</td>
        <td>${fmt(base)}%</td>
        <td>${fmtSigned(result.profile.adjustment)} п.п.</td>
        <td>${fmt(finalPercent)}%</td>
      </tr>`);
  }
  body.innerHTML = rows.join('');
}

function renderBpChart(result) {
  const container = $('#bpChart');
  if (!container) return;
  const width = 620;
  const height = 190;
  const margins = { top: 14, right: 14, bottom: 28, left: 34 };
  const xScale = (boneAge) => margins.left + ((boneAge - 5) / 14) * (width - margins.left - margins.right);
  const yScale = (percent) => margins.top + ((100 - percent) / 40) * (height - margins.top - margins.bottom);

  let grid = '';
  [60, 70, 80, 90, 100].forEach((tick) => {
    const y = yScale(tick);
    grid += `<line x1="${margins.left}" y1="${y}" x2="${width - margins.right}" y2="${y}" class="chart-grid-line"/>`;
    grid += `<text x="${margins.left - 7}" y="${y + 2.5}" text-anchor="end" class="chart-axis-label">${tick}%</text>`;
  });
  [5, 8, 11, 14, 17, 19].forEach((tick) => {
    grid += `<text x="${xScale(tick)}" y="${height - margins.bottom + 13}" text-anchor="middle" class="chart-axis-label">${tick}</text>`;
  });
  grid += `<text x="${width - margins.right}" y="${height - 5}" text-anchor="end" class="chart-axis-title">костный возраст, лет</text>`;

  const points = [];
  for (let age = 5; age <= 19; age += 0.5) {
    points.push([xScale(age), yScale(bpBasePercent(result.sex, age))]);
  }
  const markerX = xScale(result.boneAge);
  const markerY = yScale(result.adjustedPercent);

  container.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Достигнутая взрослая высота ${fmt(result.adjustedPercent)} процентов при костном возрасте ${fmt(result.boneAge)} лет">
      ${grid}
      <path d="${smoothPath(points)}" class="chart-ref-median" stroke="var(--teal)" opacity=".75"/>
      <line x1="${markerX}" y1="${margins.top}" x2="${markerX}" y2="${height - margins.bottom}" stroke="var(--teal)" stroke-width=".9" stroke-dasharray="2 4" opacity=".45"/>
      <line x1="${margins.left}" y1="${markerY}" x2="${markerX}" y2="${markerY}" stroke="var(--teal)" stroke-width=".9" stroke-dasharray="2 4" opacity=".3"/>
      <circle cx="${markerX}" cy="${markerY}" r="4.4" class="chart-projection-dot"/>
      <text x="${markerX + 7}" y="${markerY - 8}" class="chart-target-label">${fmt(result.adjustedPercent)}%</text>
    </svg>`;
}

function initClinicianCalculator() {
  const form = $('#clinicianForm');
  if (!form) return;
  const recalc = debounce(() => updateClinician(false), 130);
  form.addEventListener('input', recalc);
  form.addEventListener('change', () => updateClinician(false));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateClinician(true);
  });
  const toggle = $('#toggleTableBtn');
  const wrap = $('#bpTableWrap');
  if (toggle && wrap) {
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      wrap.hidden = expanded;
      toggle.textContent = expanded ? 'Показать таблицу' : 'Скрыть таблицу';
    });
  }
  updateClinician(false);
}

/* ============================================================
   03. Future child prediction
   ============================================================ */

function tannerTarget(father, mother, sex) {
  return (father + mother + (sex === 'male' ? 13 : -13)) / 2;
}

function childFamilyValue(selector, fallback) {
  const input = document.querySelector(selector);
  if (!input) return fallback;
  const value = parseNumber(input.value);
  return value && value >= 100 && value <= 230 ? value : fallback;
}

function readChildData() {
  const valid = validateRequiredFields([
    { id: 'childMother', min: 120, max: 220 },
    { id: 'childFather', min: 120, max: 230 },
  ]);
  if (!valid) return null;
  const mother = numberFrom('childMother');
  const father = numberFrom('childFather');
  if (mother === null || father === null) return null;

  const pgf = childFamilyValue('[data-child-family="pgf"]', FAMILY_DEFAULTS.pgf);
  const pgm = childFamilyValue('[data-child-family="pgm"]', FAMILY_DEFAULTS.pgm);
  const mgf = childFamilyValue('[data-child-family="mgf"]', FAMILY_DEFAULTS.mgf);
  const mgm = childFamilyValue('[data-child-family="mgm"]', FAMILY_DEFAULTS.mgm);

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

function renderChild(result) {
  if (!result) return;
  AppState.lastChild = result;

  $('#boyPrediction').textContent = fmt(result.boyPrediction);
  $('#girlPrediction').textContent = fmt(result.girlPrediction);
  $('#boyRange').textContent = `80% интервал: ${fmt(result.boyPrediction - result.boyCi)}–${fmt(result.boyPrediction + result.boyCi)} см`;
  $('#girlRange').textContent = `80% интервал: ${fmt(result.girlPrediction - result.girlCi)}–${fmt(result.girlPrediction + result.girlCi)} см`;
  $('#boyPercentile').textContent = percentileLabel(result.boyPercentile);
  $('#girlPercentile').textContent = percentileLabel(result.girlPercentile);
  $('#boyTanner').textContent = `${fmt(result.parentBoy)} см`;
  $('#girlTanner').textContent = `${fmt(result.parentGirl)} см`;
  $('#boyRegression').textContent = fmtSigned(result.boyPrediction - result.parentBoy) + ' см';
  $('#girlRegression').textContent = fmtSigned(result.girlPrediction - result.parentGirl) + ' см';

  $('#boyRaw').textContent = `${fmt(result.familyBoy)} см`;
  $('#boyShift').textContent = `${fmt(result.boyPrediction)} см`;
  $('#boyShiftDelta').textContent = `${fmtSigned(result.boyShift)} см`;
  $('#boyMeanLegend').textContent = fmt(result.boyPrediction);
  $('#girlMeanLegend').textContent = fmt(result.girlPrediction);

  renderDistributionChart(result);
  renderProbabilityNotes(result);
}

function renderProbabilityNotes(result) {
  const container = $('#probabilityNotes');
  if (!container) return;
  const boySd = POPULATION.male.sd;
  const girlSd = POPULATION.female.sd;
  const boyOver180 = (1 - normalCdf(180, result.boyPrediction, boySd)) * 100;
  const girlOver170 = (1 - normalCdf(170, result.girlPrediction, girlSd)) * 100;
  const difference = result.boyPrediction - result.girlPrediction;
  const notes = [
    { label: 'Мальчик выше 180 см', value: `${fmt(boyOver180, 0)}%` },
    { label: 'Девочка выше 170 см', value: `${fmt(girlOver170, 0)}%` },
    { label: 'Разница прогнозов', value: `${fmt(difference)} см` },
  ];
  container.innerHTML = notes.map((note) => `<div class="probability-note"><span>${note.label}</span><strong>${note.value}</strong></div>`).join('');
}

function renderDistributionChart(result) {
  const container = $('#distributionChart');
  if (!container) return;
  const width = 640;
  const height = 245;
  const margins = { top: 20, right: 16, bottom: 30, left: 34 };
  const xMin = 142;
  const xMax = 202;
  const plotWidth = width - margins.left - margins.right;
  const plotHeight = height - margins.top - margins.bottom;
  const boySd = POPULATION.male.sd * 0.93;
  const girlSd = POPULATION.female.sd * 0.93;
  const maxDensity = Math.max(normalPdf(result.boyPrediction, result.boyPrediction, boySd), normalPdf(result.girlPrediction, result.girlPrediction, girlSd)) * 1.12;
  const xScale = (cm) => margins.left + ((cm - xMin) / (xMax - xMin)) * plotWidth;
  const yScale = (density) => margins.top + plotHeight - (density / maxDensity) * plotHeight;
  const baseline = margins.top + plotHeight;

  let grid = '';
  [142, 152, 162, 172, 182, 192, 202].forEach((tick) => {
    grid += `<line x1="${xScale(tick)}" y1="${margins.top}" x2="${xScale(tick)}" y2="${baseline}" class="chart-grid-line" opacity=".6"/>`;
    grid += `<text x="${xScale(tick)}" y="${height - 10}" text-anchor="middle" class="chart-axis-label">${tick}</text>`;
  });
  grid += `<text x="${width - margins.right}" y="${height - 1}" text-anchor="end" class="chart-axis-title">рост, см</text>`;

  function curveData(mean, sd) {
    const points = [];
    for (let cm = xMin; cm <= xMax; cm += 0.35) {
      points.push([xScale(cm), yScale(normalPdf(cm, mean, sd))]);
    }
    return points;
  }

  function areaPath(points) {
    if (!points.length) return '';
    return `M${points[0][0].toFixed(2)} ${baseline.toFixed(2)} L${points.map((point) => `${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join(' L')} L${points[points.length - 1][0].toFixed(2)} ${baseline.toFixed(2)} Z`;
  }

  const boyCurve = curveData(result.boyPrediction, boySd);
  const girlCurve = curveData(result.girlPrediction, girlSd);

  container.innerHTML = `
    <svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Нормальное распределение прогноза роста: мальчик ${fmt(result.boyPrediction)} см, девочка ${fmt(result.girlPrediction)} см">
      <defs>
        <linearGradient id="boyArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--blue)" stop-opacity=".25"/>
          <stop offset="100%" stop-color="var(--blue)" stop-opacity=".01"/>
        </linearGradient>
        <linearGradient id="girlArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--rose)" stop-opacity=".22"/>
          <stop offset="100%" stop-color="var(--rose)" stop-opacity=".01"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${areaPath(boyCurve)}" fill="url(#boyArea)"/>
      <path d="${areaPath(girlCurve)}" fill="url(#girlArea)"/>
      <path d="${smoothPath(boyCurve)}" fill="none" stroke="var(--blue)" stroke-width="2.2" stroke-linecap="round"/>
      <path d="${smoothPath(girlCurve)}" fill="none" stroke="var(--rose)" stroke-width="2.2" stroke-linecap="round"/>
      <line x1="${xScale(result.boyPrediction)}" y1="${margins.top}" x2="${xScale(result.boyPrediction)}" y2="${baseline}" stroke="var(--blue)" stroke-width=".9" stroke-dasharray="2 4" opacity=".55"/>
      <line x1="${xScale(result.girlPrediction)}" y1="${margins.top}" x2="${xScale(result.girlPrediction)}" y2="${baseline}" stroke="var(--rose)" stroke-width=".9" stroke-dasharray="2 4" opacity=".55"/>
      <circle cx="${xScale(result.boyPrediction)}" cy="${yScale(normalPdf(result.boyPrediction, result.boyPrediction, boySd))}" r="4" fill="var(--surface)" stroke="var(--blue)" stroke-width="2"/>
      <circle cx="${xScale(result.girlPrediction)}" cy="${yScale(normalPdf(result.girlPrediction, result.girlPrediction, girlSd))}" r="4" fill="var(--surface)" stroke="var(--rose)" stroke-width="2"/>
      <text x="${xScale(result.boyPrediction) + 6}" y="${margins.top + 4}" class="chart-target-label" style="fill:var(--blue)">${fmt(result.boyPrediction)}</text>
      <text x="${xScale(result.girlPrediction) + 6}" y="${margins.top + 15}" class="chart-target-label" style="fill:var(--rose)">${fmt(result.girlPrediction)}</text>
    </svg>`;
}

function updateChild(showMessage = false) {
  const result = readChildData();
  if (!result) {
    if (showMessage) showToast('Введите корректный рост матери и отца.');
    return null;
  }
  renderChild(result);
  return result;
}

function initChildCalculator() {
  const form = $('#childForm');
  if (!form) return;
  const recalc = debounce(() => updateChild(false), 130);
  form.addEventListener('input', recalc);
  form.addEventListener('change', () => updateChild(false));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateChild(true);
  });
  updateChild(false);
}

/* ============================================================
   04. Technology catalog
   ============================================================ */

const TECH_STATUS = {
  now: { label: 'Доступно сейчас', dot: 'now' },
  trial: { label: 'Клинические исследования', dot: 'trial' },
  horizon: { label: 'Перспективная разработка', dot: 'horizon' },
};

const TECH_ICONS = {
  syringe: '<path d="M14 4l6 6M17 7l-9 9M8 16l-3 1 1-3 8.5-8.5M13.5 20.5l7-7M5 4l3 3M3 6l3-3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  clock: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3.5 2.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  target: '<circle cx="12" cy="12" r="8" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="4.2" stroke="currentColor" stroke-width="1.7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4H6Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M6 9h4M14 9h4" stroke="currentColor" stroke-width="1.7"/>',
  molecule: '<circle cx="6" cy="8" r="2.2" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="5.5" r="2.2" stroke="currentColor" stroke-width="1.6"/><circle cx="16" cy="17" r="2.2" stroke="currentColor" stroke-width="1.6"/><path d="m8 7 7-1M7 10l7.5 5.5M16.5 7.7 16 14.7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  chip: '<rect x="6" y="6" width="12" height="12" rx="3" stroke="currentColor" stroke-width="1.7"/><path d="M9 9h6v6H9zM9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  dna: '<path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M9 6h6M9 18h6M9.5 10h5M9.5 14h5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity=".7"/>',
  printer: '<path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 14h10v7H7z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M17.5 11h.1" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
};

const TECHNOLOGIES = [
  {
    id: 'rhgh',
    title: 'Рекомбинантный соматотропин',
    short: 'Заместительная терапия подтверждённого дефицита гормона роста: ежедневные инъекции, доказанное влияние на линейный рост.',
    category: 'now',
    horizon: '1985 → сейчас',
    status: 'Клинический стандарт',
    trl: 9,
    icon: 'syringe',
    accent: 'teal',
    tags: ['rhGH', 'GHD', 'SGA'],
    mechanism: 'Связывается с рецептором GH, стимулирует выработку ИФР-1 и пролиферацию хондроцитов в эпифизарной пластинке.',
    evidence: 'Более 35 лет клинического применения. Эффективность зависит от диагноза, возраста начала, дозы и приверженности терапии.',
    limits: 'Не показан здоровым детям для косметического увеличения роста. Возможны отёки, повышение внутричерепного давления, нарушения углеводного обмена; нужен врачебный мониторинг.',
    ethics: 'Только по медицинским показаниям, после подтверждения диагноза и обсуждения пользы и рисков.',
  },
  {
    id: 'long-gh',
    title: 'Длительно действующий гормон роста',
    short: 'Недельные формы соматотропина: меньше инъекций при сопоставимой эффективности у детей с дефицитом GH.',
    category: 'now',
    horizon: '2019 → сейчас',
    status: 'Одобрено в ряде стран',
    trl: 9,
    icon: 'clock',
    accent: 'blue',
    tags: ['weekly GH', 'adherence'],
    mechanism: 'Модифицированная молекула GH или депо-платформа поддерживает уровень препарата в течение недели.',
    evidence: 'Регистрационные исследования показали не inferiority недельных форм по скорости роста; долгосрочные данные продолжают накапливаться.',
    limits: 'Не отменяет необходимость диагноза и мониторинга. Стоимость выше ежедневных препаратов; долгосрочный профиль безопасности уточняется.',
    ethics: 'Удобство не должно превращать лечение в «улучшение» здорового ребёнка.',
  },
  {
    id: 'vosoritide',
    title: 'Восоритид: таргет FGFR3',
    short: 'Аналог CNP для детей с ахондроплазией и открытыми зонами роста: частично снимает торможение роста хряща.',
    category: 'now',
    horizon: '2021 → сейчас',
    status: 'Одобрено для ахондроплазии',
    trl: 9,
    icon: 'target',
    accent: 'teal',
    tags: ['CNP', 'FGFR3', 'achondroplasia'],
    mechanism: 'Подавляет избыточный сигналинг FGFR3 через путь натрийуретического пептида C, восстанавливая пролиферацию хондроцитов.',
    evidence: 'РКИ показало увеличение скорости роста примерно на 1,5–1,6 см/год в первый год; долгосрочные исходы и безопасность продолжают изучаться.',
    limits: 'Не «лечит» ахондроплазию полностью. Требуются открытые зоны роста, ежедневные инъекции, высокая стоимость и наблюдение специалистов.',
    ethics: 'Таргетная терапия по подтверждённому диагнозу, а не универсальный способ увеличить рост.',
  },
  {
    id: 'magnetic-rods',
    title: 'Магнитные стержни дистракции',
    short: 'Управляемое удлинение конечности при значимой разнице длины или ортопедических показаниях — без внешней рамы.',
    category: 'now',
    horizon: '2000-е → сейчас',
    status: 'Хирургический метод',
    trl: 9,
    icon: 'magnet',
    accent: 'warn',
    tags: ['osteogenesis', 'limb lengthening'],
    mechanism: 'После остеотомии кость постепенно удлиняется магнитным приводом; в промежутке формируется новая костная ткань.',
    evidence: 'Широко применяется в ортопедии при разнице длины конечностей, ахондроплазии и деформациях. Эффект зависит от протокола и реабилитации.',
    limits: 'Инвазивно: возможны инфекции, контрактуры, боль, потеря коррекции и повторные операции. Это не косметическая процедура без показаний.',
    ethics: 'Решение принимает мультидисциплинарная команда с учётом функции, боли и ожиданий пациента.',
  },
  {
    id: 'fgfr3-inhibitors',
    title: 'Ингибиторы FGFR3 нового поколения',
    short: 'Малые молекулы и антитела, нацеленные на избыточную активность FGFR3 при ахондроплазии и родственных дисплазиях.',
    category: 'trial',
    horizon: 'ближайшие 5 лет',
    status: 'Клинические исследования',
    trl: 5,
    icon: 'molecule',
    accent: 'violet',
    tags: ['small molecule', 'FGFR3'],
    mechanism: 'Блокируют тирозинкиназную активность рецептора FGFR3, стремясь восстановить нормальную пролиферацию хондроцитов.',
    evidence: 'Доклинические модели и ранние фазы клинических исследований; данных по конечному росту и безопасности у детей пока недостаточно.',
    limits: 'Селективность, влияние на другие FGFR-пути, риск нежелательных эффектов при длительном подавлении сигналинга.',
    ethics: 'Доступ только в рамках протокола исследования с независимым контролем безопасности.',
  },
  {
    id: 'ai-growth-twin',
    title: 'AI-двойник роста',
    short: 'Цифровой профиль ребёнка: серийные измерения, костный возраст, гормоны и объяснимый прогноз с интервалами.',
    category: 'trial',
    horizon: 'ближайшие 5 лет',
    status: 'Пилоты и валидация',
    trl: 6,
    icon: 'chip',
    accent: 'blue',
    tags: ['machine learning', 'clinical decision support'],
    mechanism: 'Модели машинного обучения учатся на продольных когортах и объединяют ауксометрию, костный возраст, лабораторные данные и семейный анамнез.',
    evidence: 'Ретроспективные модели показывают точность, сопоставимую с классическими методами, но требуют внешней валидации и контроля смещений.',
    limits: 'Риск переобучения и bias, приватность, ответственность врача, отсутствие регуляторного статуса у большинства продуктов.',
    ethics: 'Прозрачность модели, объяснимость и запрет на автоматические решения без клинициста.',
  },
  {
    id: 'crispr-shox-fgfr3',
    title: 'CRISPR-терапия SHOX и FGFR3',
    short: 'Редактирование генов как гипотетическая таргетная коррекция моногенных причин низкорослости — пока за пределами рутины.',
    category: 'horizon',
    horizon: '5–10 лет',
    status: 'Доклинические / ранние платформы',
    trl: 3,
    icon: 'dna',
    accent: 'violet',
    tags: ['CRISPR', 'SHOX', 'FGFR3'],
    mechanism: 'CRISPR-Cas системы могут менять последовательность или регуляцию гена в соматических клетках; ключевой барьер — доставка в хрящ и контроль редактирования.',
    evidence: 'Есть доклинические работы и ранние клинические программы для отдельных заболеваний, но не для «универсального» увеличения роста.',
    limits: 'Нецелевые эффекты, мозаицизм, иммунный ответ, доставка, долгосрочная безопасность и регуляторные требования.',
    ethics: 'Соматическое редактирование требует строгих протоколов. Редактирование эмбрионов и зародышевой линии недопустимо.',
  },
  {
    id: 'bioprinting',
    title: '3D-биопринтинг зон роста',
    short: 'Печать хрящевой ткани из iPSC с зональной архитектурой, приближенной к эпифизарной пластинке.',
    category: 'horizon',
    horizon: '10+ лет',
    status: 'Экспериментально',
    trl: 2,
    icon: 'printer',
    accent: 'rose',
    tags: ['iPSC', 'bioprinting', 'cartilage'],
    mechanism: 'Послойное создание хрящевой ткани и имплантация в дефект; цель — воспроизвести зоны покоя, пролиферации и гипертрофии.',
    evidence: 'Пока животные модели и тканевая инженерия. Полностью воспроизвести сложную биологию зоны роста не удалось.',
    limits: 'Васкуляризация, контроль дифференцировки, онкогенный риск iPSC, масштабирование, стоимость и регуляторика.',
    ethics: 'Особый контроль безопасности, информированное согласие и независимая экспертиза.',
  },
];

function pluralTechnologies(count) {
  if (count % 10 === 1 && count % 100 !== 11) return 'технология';
  if ([2, 3, 4].includes(count % 10) && ![12, 13, 14].includes(count % 100)) return 'технологии';
  return 'технологий';
}

function techIcon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${TECH_ICONS[name] || TECH_ICONS.molecule}</svg>`;
}

function renderTechGrid(filter = 'all') {
  const grid = $('#techGrid');
  if (!grid) return;
  const items = filter === 'all' ? TECHNOLOGIES : TECHNOLOGIES.filter((tech) => tech.category === filter);
  grid.innerHTML = items.map((tech) => {
    const status = TECH_STATUS[tech.category];
    return `
      <article class="tech-card" data-tech-id="${tech.id}" tabindex="0" role="button">
        <div class="tech-card-top">
          <span class="tech-icon is-${tech.accent}">${techIcon(tech.icon)}</span>
          <span class="tech-horizon">${tech.horizon}</span>
        </div>
        <h3>${tech.title}</h3>
        <p>${tech.short}</p>
        <div class="tech-tags">${tech.tags.map((tag) => `<span class="tech-tag">${tag}</span>`).join('')}</div>
        <div class="tech-status"><span class="status-dot ${status.dot}"></span>${status.label}</div>
        <span class="tech-card-open">Открыть профиль
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </article>`;
  }).join('');
  const count = $('#techCount');
  if (count) count.textContent = `${items.length} ${pluralTechnologies(items.length)}`;
}

function openTechDialog(id) {
  const tech = TECHNOLOGIES.find((item) => item.id === id);
  if (!tech) return;
  const dialog = $('#techDialog');
  if (!dialog) return;
  const status = TECH_STATUS[tech.category];
  $('#techDialogKicker').textContent = `${tech.horizon} · TRL ${tech.trl}`;
  $('#techDialogTitle').textContent = tech.title;
  $('#techDialogSubtitle').textContent = tech.short;
  $('#techDialogBody').innerHTML = `
    <div class="tech-dialog-hero">
      <span class="tech-icon is-${tech.accent}">${techIcon(tech.icon)}</span>
      <div class="tech-dialog-meta">
        <span class="mini-tag">${status.label}</span>
        <span class="mini-tag mini-tag-teal">TRL ${tech.trl} / 9</span>
        ${tech.tags.map((tag) => `<span class="mini-tag">${tag}</span>`).join('')}
      </div>
    </div>
    <div class="tech-detail-grid">
      <div class="tech-detail-block"><span>Механизм</span><p>${tech.mechanism}</p></div>
      <div class="tech-detail-block"><span>Доказательная база</span><p>${tech.evidence}</p></div>
      <div class="tech-detail-block"><span>Ограничения</span><p>${tech.limits}</p></div>
      <div class="tech-detail-block"><span>Этическая рамка</span><p>${tech.ethics}</p></div>
    </div>
    <div class="tech-dialog-note">TRL — уровень готовности технологии (1–9). Высокий TRL не означает, что метод подходит здоровому ребёнку: показания и безопасность определяет врач.</div>`;
  if (typeof dialog.showModal === 'function') dialog.showModal();
}

function initTechnologyCatalog() {
  $$('.chip[data-tech-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      $$('.chip[data-tech-filter]').forEach((item) => item.classList.remove('is-active'));
      chip.classList.add('is-active');
      renderTechGrid(chip.dataset.techFilter);
    });
  });

  const grid = $('#techGrid');
  if (grid) {
    grid.addEventListener('click', (event) => {
      const card = event.target.closest('[data-tech-id]');
      if (card) openTechDialog(card.dataset.techId);
    });
    grid.addEventListener('keydown', (event) => {
      const card = event.target.closest('[data-tech-id]');
      if (card && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault();
        openTechDialog(card.dataset.techId);
      }
    });
  }
  renderTechGrid('all');
}

/* ============================================================
   Myth detector
   ============================================================ */

const MYTHS = [
  {
    id: 'pullup',
    statement: 'Турник и растяжка увеличивают длину костей у подростка.',
    answer: 'myth',
    verdict: 'Это миф',
    explanation: 'Растяжка и вис улучшают осанку, гибкость и мышечный тонус, но не удлиняют кости. После закрытия зон роста линейный рост невозможен; до закрытия длина кости определяется генетикой, гормонами и питанием, а не силой тяги.',
  },
  {
    id: 'sleep',
    statement: 'В глубоком дельта-сне возникает один из основных пиков секреции гормона роста.',
    answer: 'fact',
    verdict: 'Это научно обоснованно',
    explanation: 'СТГ секретируется пульсами, и значительная часть суточной секреции связана со сном, особенно с медленноволновой фазой. Хроническое недосыпание может неблагоприятно влиять на рост и обмен веществ, но сам по себе сон не гарантирует дополнительных сантиметров.',
  },
  {
    id: 'supplements',
    statement: 'БАДы «для роста» гарантированно добавляют сантиметры даже без дефицита нутриентов.',
    answer: 'myth',
    verdict: 'Это миф',
    explanation: 'Нет убедительных данных, что добавки у здоровых детей с нормальным питанием увеличивают конечный рост. Лечить нужно подтверждённый дефицит (например, железа или витамина D), а не назначать «средство для роста» всем подряд.',
  },
  {
    id: 'after18',
    statement: 'После 18 лет интенсивными тренировками можно существенно увеличить рост костей.',
    answer: 'myth',
    verdict: 'Это миф',
    explanation: 'После полного синостоза эпифизарных пластинок длинные кости больше не удлиняются. Коррекция осанки может изменить визуальную высоту на доли сантиметра, но это не рост кости. Хирургическое удлинение — отдельная инвазивная процедура с показаниями и рисками.',
  },
  {
    id: 'genetics',
    statement: 'Наследственность объясняет большую часть межиндивидуальной вариации роста.',
    answer: 'fact',
    verdict: 'Это научно обоснованно',
    explanation: 'Оценки наследуемости роста обычно лежат примерно в диапазоне 60–80%. Это не означает «всё предопределено»: питание, сон, болезни и гормональные факторы тоже влияют на реализацию генетического потенциала.',
  },
];

function renderMyths() {
  const grid = $('#mythGrid');
  if (!grid) return;
  grid.innerHTML = MYTHS.map((myth, index) => {
    const answered = AppState.mythAnswers[myth.id];
    const isCorrect = answered === myth.answer;
    const cardClass = answered ? (isCorrect ? 'is-correct' : 'is-wrong') : '';
    const options = `
      <button class="myth-option ${answered === 'myth' ? (myth.answer === 'myth' ? 'is-correct' : 'is-wrong') : ''}" type="button" data-myth-id="${myth.id}" data-answer="myth" ${answered ? 'disabled' : ''}>Миф</button>
      <button class="myth-option ${answered === 'fact' ? (myth.answer === 'fact' ? 'is-correct' : 'is-wrong') : ''}" type="button" data-myth-id="${myth.id}" data-answer="fact" ${answered ? 'disabled' : ''}>Факт</button>`;
    const feedback = answered
      ? `<div class="myth-feedback"><strong>${myth.verdict}</strong>${myth.explanation}</div>`
      : '';
    return `
      <article class="myth-card ${cardClass}">
        <span class="myth-number">${String(index + 1).padStart(2, '0')}</span>
        <p class="myth-statement">${myth.statement}</p>
        <div class="myth-options">${options}</div>
        ${feedback}
      </article>`;
  }).join('');

  const correct = MYTHS.filter((myth) => AppState.mythAnswers[myth.id] === myth.answer).length;
  const score = $('#mythScore');
  if (score) score.textContent = `${correct} / ${MYTHS.length}`;
}

function initMyths() {
  renderMyths();
  const grid = $('#mythGrid');
  if (grid) {
    grid.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-myth-id]');
      if (!button) return;
      const id = button.dataset.mythId;
      if (AppState.mythAnswers[id]) return;
      AppState.mythAnswers[id] = button.dataset.answer;
      renderMyths();
    });
  }
  const reset = $('#mythReset');
  if (reset) {
    reset.addEventListener('click', () => {
      AppState.mythAnswers = {};
      renderMyths();
      showToast('Детектор мифов сброшен.');
    });
  }
}

/* ============================================================
   Boot
   ============================================================ */

function initApp() {
  initTheme();
  initTabs();
  initDialogs();
  initGrowthCalculator();
  initClinicianCalculator();
  initChildCalculator();
  initTechnologyCatalog();
  initMyths();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
