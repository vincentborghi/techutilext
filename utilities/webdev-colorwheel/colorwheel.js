// Interactive Color Wheel & Palette utility for web developers.

const STORAGE_PALETTE_KEY = "webdev_saved_palette";
const SCALE_STEPS = [
  { name: 50, l: 96 },
  { name: 100, l: 91 },
  { name: 200, l: 82 },
  { name: 300, l: 71 },
  { name: 400, l: 60 },
  { name: 500, l: 50 },
  { name: 600, l: 42 },
  { name: 700, l: 34 },
  { name: 800, l: 26 },
  { name: 900, l: 18 },
  { name: 950, l: 11 }
];

const state = {
  h: 25,
  s: 95,
  l: 53,
  a: 1,
  compareHex: "#ffffff",
  savedPalette: []
};

const wheelCanvas = document.getElementById("color-wheel");
const wheelCtx = wheelCanvas.getContext("2d");
const wheelCursor = document.getElementById("wheel-cursor");
const lightnessSlider = document.getElementById("lightness-slider");
const lightnessVal = document.getElementById("lightness-val");
const alphaSlider = document.getElementById("alpha-slider");
const alphaVal = document.getElementById("alpha-val");
const hslReadout = document.getElementById("hsl-readout");
const currentSwatch = document.getElementById("current-swatch");
const colorInput = document.getElementById("color-input");
const formatsList = document.getElementById("formats-list");
const contrastGrid = document.getElementById("contrast-grid");
const comparePicker = document.getElementById("compare-color-picker");
const compareHexInput = document.getElementById("compare-color-hex");
const swapColorsBtn = document.getElementById("swap-colors-btn");
const harmoniesGrid = document.getElementById("harmonies-grid");
const scaleStrip = document.getElementById("scale-strip");
const savedPaletteEl = document.getElementById("saved-palette");
const eyedropperBtn = document.getElementById("eyedropper-btn");
const randomBtn = document.getElementById("random-btn");
const saveColorBtn = document.getElementById("save-color-btn");
const copyScaleCssBtn = document.getElementById("copy-scale-css-btn");
const copyPaletteCssBtn = document.getElementById("copy-palette-css-btn");
const clearPaletteBtn = document.getElementById("clear-palette-btn");
const toastEl = document.getElementById("toast");

let toastTimer = null;
let isDraggingWheel = false;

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

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(`Copied: ${text}`);
  } catch (_err) {
    showToast("Copy failed");
  }
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hslToRgb(h, s, l) {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const ll = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ll - 1)) * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = ll - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hh < 60) {
    r1 = c;
    g1 = x;
  } else if (hh < 120) {
    r1 = x;
    g1 = c;
  } else if (hh < 180) {
    g1 = c;
    b1 = x;
  } else if (hh < 240) {
    g1 = x;
    b1 = c;
  } else if (hh < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  };
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }

  return {
    h: Math.round((h + 360) % 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

function rgbToHsv(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  const s = max === 0 ? 0 : d / max;
  const v = max;

  if (d !== 0) {
    if (max === rn) {
      h = 60 * (((gn - bn) / d) % 6);
    } else if (max === gn) {
      h = 60 * ((bn - rn) / d + 2);
    } else {
      h = 60 * ((rn - gn) / d + 4);
    }
  }

  return {
    h: Math.round((h + 360) % 360),
    s: Math.round(s * 100),
    v: Math.round(v * 100)
  };
}

function toHexByte(n) {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
}

function rgbToHex(r, g, b, a = 1) {
  const base = `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`;
  if (a < 1) {
    return `${base}${toHexByte(a * 255)}`;
  }
  return base;
}

function hexToRgb(hex) {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{3,8}$/.test(clean)) {
    return null;
  }
  if (clean.length === 3 || clean.length === 4) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    const a = clean.length === 4 ? parseInt(clean[3] + clean[3], 16) / 255 : 1;
    return { r, g, b, a };
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }
  return null;
}

function parseColorString(str) {
  const s = str.trim();
  if (s.startsWith("#") || /^[0-9a-fA-F]{3,8}$/.test(s)) {
    const rgb = hexToRgb(s);
    if (!rgb) {
      return null;
    }
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    return { ...hsl, a: rgb.a };
  }

  const rgbMatch = s.match(
    /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
  );
  if (rgbMatch) {
    const r = clamp(Number(rgbMatch[1]), 0, 255);
    const g = clamp(Number(rgbMatch[2]), 0, 255);
    const b = clamp(Number(rgbMatch[3]), 0, 255);
    let a = 1;
    if (rgbMatch[4]) {
      a = rgbMatch[4].endsWith("%")
        ? clamp(parseFloat(rgbMatch[4]) / 100, 0, 1)
        : clamp(parseFloat(rgbMatch[4]), 0, 1);
    }
    const hsl = rgbToHsl(r, g, b);
    return { ...hsl, a };
  }

  const hslMatch = s.match(
    /^hsla?\(\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(\d+(?:\.\d+)?)%?\s*[, ]\s*(\d+(?:\.\d+)?)%?(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i
  );
  if (hslMatch) {
    const h = ((Number(hslMatch[1]) % 360) + 360) % 360;
    const sat = clamp(Number(hslMatch[2]), 0, 100);
    const lig = clamp(Number(hslMatch[3]), 0, 100);
    let a = 1;
    if (hslMatch[4]) {
      a = hslMatch[4].endsWith("%")
        ? clamp(parseFloat(hslMatch[4]) / 100, 0, 1)
        : clamp(parseFloat(hslMatch[4]), 0, 1);
    }
    return { h: Math.round(h), s: Math.round(sat), l: Math.round(lig), a };
  }

  return null;
}

function relativeLuminance(r, g, b) {
  const toLinear = (c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(rgb1, rgb2) {
  const l1 = relativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = relativeLuminance(rgb2.r, rgb2.g, rgb2.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function drawWheel() {
  const size = wheelCanvas.width;
  const radius = size / 2;
  const imgData = wheelCtx.createImageData(size, size);
  const data = imgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius;
      const dy = y - radius;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const idx = (y * size + x) * 4;

      if (dist > radius) {
        data[idx + 3] = 0;
        continue;
      }

      const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
      const sat = (dist / radius) * 100;
      const rgb = hslToRgb(angle, sat, state.l);

      data[idx] = rgb.r;
      data[idx + 1] = rgb.g;
      data[idx + 2] = rgb.b;
      data[idx + 3] = 255;
    }
  }

  wheelCtx.putImageData(imgData, 0, 0);
}

function updateWheelCursor() {
  const size = wheelCanvas.width;
  const radius = size / 2;
  const rad = (state.h * Math.PI) / 180;
  const dist = (state.s / 100) * radius;
  const x = radius + Math.cos(rad) * dist;
  const y = radius + Math.sin(rad) * dist;
  wheelCursor.style.left = `${x}px`;
  wheelCursor.style.top = `${y}px`;
}

function pickFromWheelEvent(evt) {
  const rect = wheelCanvas.getBoundingClientRect();
  const radius = rect.width / 2;
  const dx = evt.clientX - rect.left - radius;
  const dy = evt.clientY - rect.top - radius;
  const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
  const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;

  state.h = Math.round(angle);
  state.s = Math.round((dist / radius) * 100);
  renderAll(false);
}

function renderFormats(rgb) {
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b, state.a);
  const alphaRounded = Number(state.a.toFixed(2));
  const rgbStr =
    state.a < 1
      ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alphaRounded})`
      : `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  const hslStr =
    state.a < 1
      ? `hsla(${state.h}, ${state.s}%, ${state.l}%, ${alphaRounded})`
      : `hsl(${state.h}, ${state.s}%, ${state.l}%)`;
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
  const hsvStr = `hsv(${hsv.h}, ${hsv.s}%, ${hsv.v}%)`;
  const cssVarStr = `--color-accent: ${hex};`;

  const entries = [
    { label: "HEX", value: hex },
    { label: "RGB", value: rgbStr },
    { label: "HSL", value: hslStr },
    { label: "HSV", value: hsvStr },
    { label: "CSS Var", value: cssVarStr }
  ];

  formatsList.textContent = "";
  for (const entry of entries) {
    const row = document.createElement("div");
    row.className = "format-row";

    const name = document.createElement("span");
    name.className = "format-name";
    name.textContent = entry.label;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "format-value-btn";
    btn.textContent = entry.value;
    btn.title = `Copy ${entry.value}`;
    btn.addEventListener("click", () => copyText(entry.value));

    row.appendChild(name);
    row.appendChild(btn);
    formatsList.appendChild(row);
  }
}

function makeContrastBox(title, fgRgb, bgRgb) {
  const ratio = contrastRatio(fgRgb, bgRgb);
  const fgHex = rgbToHex(fgRgb.r, fgRgb.g, fgRgb.b);
  const bgHex = rgbToHex(bgRgb.r, bgRgb.g, bgRgb.b);

  const box = document.createElement("div");
  box.className = "contrast-box";

  const sample = document.createElement("div");
  sample.className = "contrast-sample";
  sample.style.color = fgHex;
  sample.style.backgroundColor = bgHex;
  sample.textContent = title;

  const small = document.createElement("small");
  small.textContent = "Aa Bb 123 - Sample text";
  sample.appendChild(small);

  const meta = document.createElement("div");
  meta.className = "contrast-meta";

  const ratioEl = document.createElement("div");
  ratioEl.className = "contrast-ratio";
  ratioEl.textContent = `Ratio: ${ratio.toFixed(2)} : 1`;

  const badges = document.createElement("div");
  badges.className = "wcag-badges";

  const checks = [
    { label: "AA Large", pass: ratio >= 3.0 },
    { label: "AA", pass: ratio >= 4.5 },
    { label: "AAA", pass: ratio >= 7.0 }
  ];

  for (const chk of checks) {
    const b = document.createElement("span");
    b.className = `wcag-badge ${chk.pass ? "wcag-pass" : "wcag-fail"}`;
    b.textContent = `${chk.label} ${chk.pass ? "PASS" : "FAIL"}`;
    badges.appendChild(b);
  }

  meta.appendChild(ratioEl);
  meta.appendChild(badges);
  box.appendChild(sample);
  box.appendChild(meta);
  return box;
}

function renderContrast(rgb) {
  const compareRgb = hexToRgb(state.compareHex) || { r: 255, g: 255, b: 255 };
  const white = { r: 255, g: 255, b: 255 };
  const black = { r: 0, g: 0, b: 0 };

  contrastGrid.textContent = "";
  contrastGrid.appendChild(
    makeContrastBox(`Text on ${state.compareHex}`, rgb, compareRgb)
  );
  contrastGrid.appendChild(makeContrastBox("White on color", white, rgb));
  contrastGrid.appendChild(makeContrastBox("Black on color", black, rgb));
}

function createSwatchChip(h, s, l) {
  const rgb = hslToRgb(h, s, l);
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b);

  const chip = document.createElement("div");
  chip.className = "swatch-chip";
  chip.title = `${hex} (Click to copy, Shift+click to load)`;

  const colorDiv = document.createElement("div");
  colorDiv.className = "swatch-color";
  colorDiv.style.backgroundColor = hex;

  const hexDiv = document.createElement("div");
  hexDiv.className = "swatch-hex";
  hexDiv.textContent = hex;

  chip.addEventListener("click", (evt) => {
    if (evt.shiftKey) {
      state.h = Math.round(((h % 360) + 360) % 360);
      state.s = Math.round(s);
      state.l = Math.round(l);
      renderAll(true);
    } else {
      copyText(hex);
    }
  });

  chip.appendChild(colorDiv);
  chip.appendChild(hexDiv);
  return chip;
}

function renderHarmonies() {
  const groups = [
    { name: "Complementary", offsets: [0, 180] },
    { name: "Analogous", offsets: [-30, 0, 30] },
    { name: "Triadic", offsets: [0, 120, 240] },
    { name: "Split-Complementary", offsets: [0, 150, 210] },
    { name: "Tetradic (Square)", offsets: [0, 90, 180, 270] }
  ];

  harmoniesGrid.textContent = "";
  for (const grp of groups) {
    const card = document.createElement("div");
    card.className = "harmony-group";

    const title = document.createElement("div");
    title.className = "harmony-title";
    title.textContent = grp.name;

    const row = document.createElement("div");
    row.className = "harmony-swatches";
    for (const off of grp.offsets) {
      row.appendChild(createSwatchChip(state.h + off, state.s, state.l));
    }

    card.appendChild(title);
    card.appendChild(row);
    harmoniesGrid.appendChild(card);
  }
}

function getScaleColors() {
  return SCALE_STEPS.map((step) => {
    const rgb = hslToRgb(state.h, state.s, step.l);
    return { name: step.name, hex: rgbToHex(rgb.r, rgb.g, rgb.b), l: step.l };
  });
}

function renderScale() {
  const colors = getScaleColors();
  scaleStrip.textContent = "";

  for (const item of colors) {
    const el = document.createElement("div");
    el.className = "scale-step";
    el.title = `Step ${item.name}: ${item.hex} (Click to copy, Shift+click to load)`;

    const colorDiv = document.createElement("div");
    colorDiv.className = "scale-color";
    colorDiv.style.backgroundColor = item.hex;

    const meta = document.createElement("div");
    meta.className = "scale-meta";

    const num = document.createElement("span");
    num.className = "scale-num";
    num.textContent = String(item.name);

    const hex = document.createElement("span");
    hex.className = "scale-hex";
    hex.textContent = item.hex;

    meta.appendChild(num);
    meta.appendChild(hex);
    el.appendChild(colorDiv);
    el.appendChild(meta);

    el.addEventListener("click", (evt) => {
      if (evt.shiftKey) {
        state.l = item.l;
        renderAll(true);
      } else {
        copyText(item.hex);
      }
    });

    scaleStrip.appendChild(el);
  }
}

function renderSavedPalette() {
  savedPaletteEl.textContent = "";
  if (!state.savedPalette.length) {
    const empty = document.createElement("span");
    empty.className = "empty-palette";
    empty.textContent = 'No saved colors yet. Click "Save to palette" to store swatches.';
    savedPaletteEl.appendChild(empty);
    return;
  }

  for (const hex of state.savedPalette) {
    const item = document.createElement("div");
    item.className = "saved-item";

    const dot = document.createElement("div");
    dot.className = "saved-dot";
    dot.style.backgroundColor = hex;
    dot.title = `Load ${hex}`;
    dot.addEventListener("click", () => {
      const parsed = parseColorString(hex);
      if (parsed) {
        state.h = parsed.h;
        state.s = parsed.s;
        state.l = parsed.l;
        state.a = parsed.a;
        renderAll(true);
      }
    });

    const code = document.createElement("span");
    code.className = "saved-code";
    code.textContent = hex;
    code.title = `Copy ${hex}`;
    code.addEventListener("click", () => copyText(hex));

    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "saved-remove";
    rm.textContent = "x";
    rm.title = `Remove ${hex}`;
    rm.addEventListener("click", async () => {
      state.savedPalette = state.savedPalette.filter((c) => c !== hex);
      await savePaletteToStorage();
      renderSavedPalette();
    });

    item.appendChild(dot);
    item.appendChild(code);
    item.appendChild(rm);
    savedPaletteEl.appendChild(item);
  }
}

async function savePaletteToStorage() {
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({
      [STORAGE_PALETTE_KEY]: state.savedPalette
    });
  }
}

async function loadPaletteFromStorage() {
  if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
    const data = await chrome.storage.local.get(STORAGE_PALETTE_KEY);
    if (Array.isArray(data[STORAGE_PALETTE_KEY])) {
      state.savedPalette = data[STORAGE_PALETTE_KEY];
    }
  }
  renderSavedPalette();
}

function renderAll(redrawWheel) {
  const rgb = hslToRgb(state.h, state.s, state.l);
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b, state.a);

  if (redrawWheel) {
    drawWheel();
  }
  updateWheelCursor();

  lightnessSlider.value = String(state.l);
  lightnessVal.textContent = `${state.l}%`;
  alphaSlider.value = String(Math.round(state.a * 100));
  alphaVal.textContent = `${Math.round(state.a * 100)}%`;
  hslReadout.textContent = `H:${state.h} S:${state.s}% L:${state.l}%`;

  const previewCss =
    state.a < 1
      ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Number(state.a.toFixed(2))})`
      : hex;
  currentSwatch.style.setProperty("--preview-color", previewCss);

  if (document.activeElement !== colorInput) {
    colorInput.value = hex;
  }

  renderFormats(rgb);
  renderContrast(rgb);
  renderHarmonies();
  renderScale();
}

wheelCanvas.addEventListener("pointerdown", (evt) => {
  isDraggingWheel = true;
  wheelCanvas.setPointerCapture(evt.pointerId);
  pickFromWheelEvent(evt);
});

wheelCanvas.addEventListener("pointermove", (evt) => {
  if (!isDraggingWheel) {
    return;
  }
  pickFromWheelEvent(evt);
});

wheelCanvas.addEventListener("pointerup", () => {
  isDraggingWheel = false;
});

lightnessSlider.addEventListener("input", () => {
  state.l = Number(lightnessSlider.value);
  renderAll(true);
});

alphaSlider.addEventListener("input", () => {
  state.a = Number(alphaSlider.value) / 100;
  renderAll(false);
});

colorInput.addEventListener("input", () => {
  const parsed = parseColorString(colorInput.value);
  if (!parsed) {
    return;
  }
  state.h = parsed.h;
  state.s = parsed.s;
  state.l = parsed.l;
  state.a = parsed.a;
  renderAll(true);
});

comparePicker.addEventListener("input", () => {
  state.compareHex = comparePicker.value.toLowerCase();
  compareHexInput.value = state.compareHex;
  renderContrast(hslToRgb(state.h, state.s, state.l));
});

compareHexInput.addEventListener("input", () => {
  const rgb = hexToRgb(compareHexInput.value);
  if (!rgb) {
    return;
  }
  state.compareHex = rgbToHex(rgb.r, rgb.g, rgb.b);
  comparePicker.value = state.compareHex;
  renderContrast(hslToRgb(state.h, state.s, state.l));
});

swapColorsBtn.addEventListener("click", () => {
  const currentRgb = hslToRgb(state.h, state.s, state.l);
  const oldCurrentHex = rgbToHex(currentRgb.r, currentRgb.g, currentRgb.b);
  const parsedCompare = parseColorString(state.compareHex);
  if (parsedCompare) {
    state.h = parsedCompare.h;
    state.s = parsedCompare.s;
    state.l = parsedCompare.l;
    state.a = 1;
  }
  state.compareHex = oldCurrentHex;
  comparePicker.value = oldCurrentHex;
  compareHexInput.value = oldCurrentHex;
  renderAll(true);
});

randomBtn.addEventListener("click", () => {
  state.h = Math.floor(Math.random() * 360);
  state.s = 45 + Math.floor(Math.random() * 50);
  state.l = 35 + Math.floor(Math.random() * 35);
  state.a = 1;
  renderAll(true);
});

saveColorBtn.addEventListener("click", async () => {
  const rgb = hslToRgb(state.h, state.s, state.l);
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b, state.a);
  if (!state.savedPalette.includes(hex)) {
    state.savedPalette.unshift(hex);
    if (state.savedPalette.length > 32) {
      state.savedPalette.pop();
    }
    await savePaletteToStorage();
    renderSavedPalette();
    showToast(`Saved ${hex}`);
  } else {
    showToast(`${hex} already in palette`);
  }
});

copyScaleCssBtn.addEventListener("click", () => {
  const vars = getScaleColors()
    .map((c) => `  --color-${c.name}: ${c.hex};`)
    .join("\n");
  copyText(`:root {\n${vars}\n}`);
});

copyPaletteCssBtn.addEventListener("click", () => {
  if (!state.savedPalette.length) {
    showToast("Palette is empty");
    return;
  }
  const vars = state.savedPalette
    .map((hex, i) => `  --palette-${i + 1}: ${hex};`)
    .join("\n");
  copyText(`:root {\n${vars}\n}`);
});

clearPaletteBtn.addEventListener("click", async () => {
  state.savedPalette = [];
  await savePaletteToStorage();
  renderSavedPalette();
  showToast("Palette cleared");
});

if (typeof window.EyeDropper === "function") {
  eyedropperBtn.hidden = false;
  eyedropperBtn.addEventListener("click", async () => {
    try {
      const eyeDropper = new window.EyeDropper();
      const result = await eyeDropper.open();
      if (result && result.sRGBHex) {
        const parsed = parseColorString(result.sRGBHex);
        if (parsed) {
          state.h = parsed.h;
          state.s = parsed.s;
          state.l = parsed.l;
          state.a = 1;
          renderAll(true);
          showToast(`Picked ${result.sRGBHex}`);
        }
      }
    } catch (_err) {
      // User cancelled eyedropper.
    }
  });
}

renderAll(true);
loadPaletteFromStorage();
