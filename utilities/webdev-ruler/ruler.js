// CSS Length Ruler utility script.

const UNIT_DEFAULTS = {
  px: { min: 50, max: 1000, step: 50, custom: 224 },
  em: { min: 2, max: 60, step: 2, custom: 14 },
  rem: { min: 2, max: 60, step: 2, custom: 14 },
  ex: { min: 5, max: 100, step: 5, custom: 28 },
  ch: { min: 5, max: 100, step: 5, custom: 32 },
  pt: { min: 25, max: 750, step: 25, custom: 168 },
  mm: { min: 10, max: 250, step: 10, custom: 60 },
  cm: { min: 1, max: 25, step: 1, custom: 6 },
  vw: { min: 5, max: 100, step: 5, custom: 25 }
};

const MAX_BARS = 120;

const unitSelect = document.getElementById("unit-select");
const customValueInput = document.getElementById("custom-value");
const customUnitLabel = document.getElementById("custom-unit-label");
const baseFontInput = document.getElementById("base-font-size");
const scaleMinInput = document.getElementById("scale-min");
const scaleMaxInput = document.getElementById("scale-max");
const scaleStepInput = document.getElementById("scale-step");
const resetScaleBtn = document.getElementById("reset-scale-btn");

const measureStage = document.getElementById("measure-stage");
const customBar = document.getElementById("custom-bar");
const customBarLabel = document.getElementById("custom-bar-label");
const customBarPx = document.getElementById("custom-bar-px");
const customComputed = document.getElementById("custom-computed");
const copyCustomBtn = document.getElementById("copy-custom-btn");
const scaleTitle = document.getElementById("scale-title");
const barsContainer = document.getElementById("bars-container");
const viewportInfo = document.getElementById("viewport-info");
const toastEl = document.getElementById("toast");

let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add("visible");
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("visible");
  }, 1600);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied: ${text}`);
  } catch (_err) {
    showToast("Copy failed");
  }
}

function formatNumber(num) {
  if (Number.isInteger(num)) {
    return String(num);
  }
  return Number(num.toFixed(3)).toString();
}

function updateViewportInfo() {
  const dpr = window.devicePixelRatio || 1;
  viewportInfo.textContent = `viewport ${window.innerWidth} x ${window.innerHeight} px, DPR ${dpr}`;
}

function applyBaseFontSize() {
  const px = Math.max(6, Math.min(72, Number(baseFontInput.value) || 16));
  measureStage.style.fontSize = `${px}px`;
}

function updateCustomBar() {
  const unit = unitSelect.value;
  const rawVal = Number(customValueInput.value);
  const val = Number.isFinite(rawVal) && rawVal >= 0 ? rawVal : 0;
  const cssValue = `${formatNumber(val)}${unit}`;

  customUnitLabel.textContent = unit;
  customBar.style.width = cssValue;
  customBarLabel.textContent = cssValue;

  const computedPx = customBar.getBoundingClientRect().width;
  const pxText = `${computedPx.toFixed(1)} px`;

  customComputed.textContent =
    unit === "px" ? `width: ${cssValue};` : `${cssValue} = ${pxText}`;
  customBarPx.textContent =
    computedPx < 60
      ? `${cssValue} (${pxText})`
      : unit === "px"
        ? ""
        : `= ${pxText}`;
}

function renderScaleBars() {
  const unit = unitSelect.value;
  const minVal = Math.max(0, Number(scaleMinInput.value) || 0);
  const maxVal = Math.max(minVal, Number(scaleMaxInput.value) || minVal);
  let stepVal = Number(scaleStepInput.value);
  if (!Number.isFinite(stepVal) || stepVal <= 0) {
    stepVal = UNIT_DEFAULTS[unit].step;
  }

  scaleTitle.textContent = `Reference Scale: ${formatNumber(minVal)}${unit} to ${formatNumber(
    maxVal
  )}${unit} (step ${formatNumber(stepVal)}${unit})`;

  const fragment = document.createDocumentFragment();
  const rows = [];

  let count = 0;
  for (
    let val = minVal;
    val <= maxVal + stepVal * 0.0001 && count < MAX_BARS;
    val += stepVal, count++
  ) {
    const cleanVal = Math.round(val * 10000) / 10000;
    const cssValue = `${formatNumber(cleanVal)}${unit}`;

    const row = document.createElement("div");
    row.className = "bar-row";

    const bar = document.createElement("div");
    bar.className = "ruler-bar";
    bar.style.width = cssValue;
    bar.title = `Click to copy ${cssValue}`;

    const label = document.createElement("span");
    label.className = "bar-inner-label";
    label.textContent = cssValue;
    bar.appendChild(label);

    const note = document.createElement("span");
    note.className = "bar-px-note";

    bar.addEventListener("click", () => {
      copyToClipboard(cssValue);
    });

    row.appendChild(bar);
    row.appendChild(note);
    fragment.appendChild(row);
    rows.push({ bar, note, cssValue });
  }

  barsContainer.textContent = "";
  barsContainer.appendChild(fragment);

  // Measure rendered pixel width for every bar after layout.
  for (const item of rows) {
    const px = item.bar.getBoundingClientRect().width;
    if (unit === "px") {
      item.note.textContent = px < 52 ? item.cssValue : "";
    } else {
      item.note.textContent =
        px < 52 ? `${item.cssValue} (${px.toFixed(1)} px)` : `${px.toFixed(1)} px`;
    }
  }
}

function applyDefaultsForUnit(unit) {
  const cfg = UNIT_DEFAULTS[unit] || UNIT_DEFAULTS.px;
  scaleMinInput.value = cfg.min;
  scaleMaxInput.value = cfg.max;
  scaleStepInput.value = cfg.step;
  customValueInput.value = cfg.custom;
}

function refreshAll() {
  applyBaseFontSize();
  updateCustomBar();
  renderScaleBars();
}

unitSelect.addEventListener("change", () => {
  applyDefaultsForUnit(unitSelect.value);
  refreshAll();
});

customValueInput.addEventListener("input", updateCustomBar);
baseFontInput.addEventListener("input", refreshAll);
scaleMinInput.addEventListener("input", renderScaleBars);
scaleMaxInput.addEventListener("input", renderScaleBars);
scaleStepInput.addEventListener("input", renderScaleBars);

resetScaleBtn.addEventListener("click", () => {
  applyDefaultsForUnit(unitSelect.value);
  refreshAll();
});

customBar.addEventListener("click", () => {
  const unit = unitSelect.value;
  const val = Number(customValueInput.value) || 0;
  copyToClipboard(`${formatNumber(val)}${unit}`);
});

copyCustomBtn.addEventListener("click", () => {
  const unit = unitSelect.value;
  const val = Number(customValueInput.value) || 0;
  copyToClipboard(`width: ${formatNumber(val)}${unit};`);
});

window.addEventListener("resize", () => {
  updateViewportInfo();
  if (unitSelect.value === "vw") {
    refreshAll();
  }
});

// Initialize with default px scale (50px to 1000px, step 50px).
updateViewportInfo();
applyDefaultsForUnit("px");
refreshAll();
