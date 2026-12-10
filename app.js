const ids = ["premium", "base", "strike", "days", "fee"];
const els = {};
ids.forEach((id) => (els[id] = document.getElementById(id)));

ids.forEach(function (id) {
  els[id].addEventListener("input", function () {
    const converted = toEnglishDigits(els[id].value);
    if (converted !== els[id].value) {
      els[id].value = converted;
    }
  });
});

function calc() {
  const anyFilled = ids.some((id) => els[id].value !== "");
  document.getElementById("statsGrid").classList.toggle("empty", !anyFilled);
  document.getElementById("emptyHint").classList.toggle("show", !anyFilled);

  if (!anyFilled) {
    [
      "s_recv",
      "s_paid",
      "s_intr",
      "s_profitR",
      "s_cap",
      "s_profitP",
      "s_noexec",
    ].forEach(function (id) {
      const el = document.getElementById(id);
      el.textContent = "-";
      el.className = "v mono";
    });
    const noteEl = document.getElementById("s_intr_note");
    noteEl.textContent = "";
    noteEl.classList.remove("warn");
    document.getElementById("verdict").className = "verdict neutral";
    document.getElementById("bigMonthly").textContent = "0.00%";
    document.getElementById("chartCard").hidden = true;
    return;
  }

  const premium = parseFloat(els.premium.value) || 0;
  const base = parseFloat(els.base.value) || 0;
  const strike = parseFloat(els.strike.value) || 0;
  const days = parseFloat(els.days.value) || 0;
  const fee = parseFloat(els.fee.value) || 0;

  const r = computeCoveredCall({ premium, base, strike, days, fee });
  const received = r.received;
  const paid = r.paid;
  const intrinsic = r.intrinsic;
  const profitRial = r.profitRial;
  const capital = r.capital;
  const profitPct = r.profitPct;
  const profitMonth = r.monthlyPct;
  const noExec = r.noExecPct;

  document.getElementById("s_recv").textContent = fmt(received, 2);
  document.getElementById("s_paid").textContent = fmt(paid, 2);
  const intrinsicShown = intrinsic > 0 ? intrinsic : 0;
  const intrEl = document.getElementById("s_intr");
  intrEl.textContent = fmt(intrinsicShown, 2);
  intrEl.className = "v mono" + (intrinsic > 0 ? " intr-pos" : "");
  const noteEl = document.getElementById("s_intr_note");
  noteEl.textContent = intrinsic > 0 ? "" : "ارزش ذاتی ندارد";
  noteEl.classList.toggle("warn", intrinsic <= 0);
  const profitREl = document.getElementById("s_profitR");
  profitREl.textContent = fmt(profitRial, 2);
  profitREl.className = "v mono " + (profitRial >= 0 ? "pos" : "neg");
  document.getElementById("s_cap").textContent = fmt(capital, 2);
  const profitPEl = document.getElementById("s_profitP");
  profitPEl.textContent = fmt(profitPct * 100, 2) + "%";
  profitPEl.className = "v mono " + (profitPct >= 0 ? "pos" : "neg");
  document.getElementById("s_noexec").textContent = fmt(noExec * 100, 2) + "%";

  const verdictBox = document.getElementById("verdict");
  const big = document.getElementById("bigMonthly");
  // const sub = ... removed

  const monthlyPctVal = profitMonth * 100;
  big.textContent =
    (isFinite(monthlyPctVal) ? fmt(monthlyPctVal, 2) : "—") + "%";

  const isGood = isFinite(monthlyPctVal) && monthlyPctVal >= 0;
  const hasData = isFinite(monthlyPctVal);
  verdictBox.className =
    "verdict " + (!hasData ? "neutral" : isGood ? "good" : "bad");
  // sub row removed

  drawChart({ premium, base, strike, fee });

  big.classList.remove("pulse");
  void big.offsetWidth;
  big.classList.add("pulse");
}

// Covered-call payoff at expiry vs underlying price, as an inline SVG.
// profit(S_T) = premium + min(S_T, strike) - base*(1+fee/100).
function drawChart({ premium, base, strike, fee }) {
  const card = document.getElementById("chartCard");
  const svg = document.getElementById("payoffChart");
  if (!base || base <= 0) {
    card.hidden = true;
    svg.innerHTML = "";
    return;
  }
  card.hidden = false;

  const W = 360,
    H = 190,
    L = 46,
    R = 10,
    T = 16,
    B = 28;
  const xMin = Math.max(0, 0.5 * base);
  const xMax = Math.max(1.5 * base, strike * 1.15);
  const payoff = (s) => premium + Math.min(s, strike) - base * (1 + fee / 100);
  const yAtMin = payoff(xMin);
  const yAtMax = payoff(xMax);
  let yLo = Math.min(yAtMin, yAtMax, 0),
    yHi = Math.max(yAtMin, yAtMax, 0);
  const pad = Math.max((yHi - yLo) * 0.12, 1);
  yLo -= pad;
  yHi += pad;
  const X = (s) => L + ((s - xMin) / (xMax - xMin)) * (W - L - R);
  const Y = (v) => T + ((yHi - v) / (yHi - yLo)) * (H - T - B);

  const pts = [[xMin, yAtMin]];
  if (strike > xMin && strike < xMax) pts.push([strike, payoff(strike)]);
  pts.push([xMax, yAtMax]);
  const line = pts
    .map(([s, v]) => X(s).toFixed(1) + "," + Y(v).toFixed(1))
    .join(" ");

  const be = base * (1 + fee / 100) - premium; // break-even price
  let s = "";
  // axes
  s +=
    '<line class="ch-axis" x1="' +
    L +
    '" y1="' +
    T +
    '" x2="' +
    L +
    '" y2="' +
    (H - B) +
    '"/>';
  s +=
    '<line class="ch-axis" x1="' +
    L +
    '" y1="' +
    (H - B) +
    '" x2="' +
    (W - R) +
    '" y2="' +
    (H - B) +
    '"/>';
  // zero-profit line
  if (0 > yLo && 0 < yHi) {
    s +=
      '<line class="ch-zero" x1="' +
      L +
      '" y1="' +
      Y(0).toFixed(1) +
      '" x2="' +
      (W - R) +
      '" y2="' +
      Y(0).toFixed(1) +
      '"/>';
  }
  // strike vertical
  if (strike > xMin && strike < xMax) {
    s +=
      '<line class="ch-strike" x1="' +
      X(strike).toFixed(1) +
      '" y1="' +
      T +
      '" x2="' +
      X(strike).toFixed(1) +
      '" y2="' +
      (H - B) +
      '"/>';
    s +=
      '<text class="ch-label" x="' +
      Math.min(X(strike) + 4, W - 70).toFixed(1) +
      '" y="' +
      (T + 9) +
      '">اعمال ' +
      fmt(strike, 0) +
      "</text>";
  }
  // payoff polyline
  s += '<polyline class="ch-payoff" points="' + line + '"/>';
  // current base price dot
  s +=
    '<circle class="ch-dot-base" cx="' +
    X(base).toFixed(1) +
    '" cy="' +
    Y(payoff(base)).toFixed(1) +
    '" r="4"/>';
  s +=
    '<text class="ch-label" x="' +
    Math.min(X(base) + 6, W - 80).toFixed(1) +
    '" y="' +
    Math.max(Y(payoff(base)) - 7, T + 9).toFixed(1) +
    '">قیمت پایه ' +
    fmt(base, 0) +
    "</text>";
  // break-even dot
  if (be >= xMin && be <= xMax) {
    s +=
      '<circle class="ch-dot-be" cx="' +
      X(be).toFixed(1) +
      '" cy="' +
      Y(0).toFixed(1) +
      '" r="4"/>';
    s +=
      '<text class="ch-label" x="' +
      Math.max(X(be) - 74, L).toFixed(1) +
      '" y="' +
      Math.min(Y(0) + 16, H - B - 2).toFixed(1) +
      '">سر به سر ' +
      fmt(be, 0) +
      "</text>";
  }
  // axis labels
  s +=
    '<text class="ch-label" x="' +
    (W - R) +
    '" y="' +
    (H - 8) +
    '" text-anchor="end">قیمت سهم در سررسید</text>';
  s +=
    '<text class="ch-label" x="' +
    (L - 4) +
    '" y="' +
    (T - 5) +
    '" text-anchor="end">سود / زیان</text>';
  s +=
    '<text class="ch-value" x="' +
    L +
    '" y="' +
    (H - 8) +
    '">' +
    fmt(xMin, 0) +
    "</text>";
  s +=
    '<text class="ch-value" x="' +
    (W - R) +
    '" y="' +
    (H - 8) +
    '" text-anchor="end">' +
    fmt(xMax, 0) +
    "</text>";
  svg.innerHTML = s;
}

ids.forEach((id) => els[id].addEventListener("input", calc));

const themes = {
  dark: {
    bg: "#05080c",
    panel: "rgba(10, 20, 26, 0.78)",
    panel2: "rgba(14, 28, 36, 0.92)",
    line: "rgba(45, 212, 191, 0.14)",
    green: "#34d399",
    greenSoft: "rgba(52, 211, 153, 0.16)",
    red: "#f87171",
    redSoft: "rgba(248, 113, 113, 0.14)",
    text: "#e8f5f3",
    sub: "rgba(232,245,243,0.52)",
  },
  light: {
    bg: "#f0fdfa",
    panel: "rgba(255, 255, 255, 0.82)",
    panel2: "rgba(255, 255, 255, 0.95)",
    line: "rgba(13, 148, 136, 0.14)",
    green: "#0d9488",
    greenSoft: "rgba(13, 148, 136, 0.12)",
    red: "#e11d48",
    redSoft: "rgba(225, 29, 72, 0.1)",
    text: "#134e4a",
    sub: "rgba(19,78,74,0.55)",
  },
};
const themeIcon = { dark: "🌙", light: "☀️" };
let currentTheme = "dark";
let currentColor = "neutral";

function hexToRgba(hex, alpha) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return "rgba(" + r + "," + g + "," + b + "," + alpha + ")";
}

function applyTheme(name) {
  const t = themes[name];
  if (!t) return;
  currentTheme = name;
  const root = document.documentElement.style;
  root.setProperty("--bg", t.bg);
  root.setProperty("--panel", t.panel);
  root.setProperty("--panel-2", t.panel2);
  root.setProperty("--line", t.line);
  root.setProperty("--green", t.green);
  root.setProperty("--green-soft", t.greenSoft);
  root.setProperty("--red", t.red);
  root.setProperty("--red-soft", t.redSoft);
  // Body text always comes from the theme only, never from the accent choice.
  root.setProperty("--text", t.text);
  root.setProperty("--sub", t.sub);
  try {
    localStorage.setItem("optioncalc-theme", name);
  } catch (e) {}
  document.getElementById("themeToggle").textContent = themeIcon[name];

  if (name === "light") {
    document.body.style.background =
      "radial-gradient(ellipse 90% 50% at 50% -15%, rgba(45,212,191,0.12) 0%, transparent 55%), #f0fdfa";
  } else {
    document.body.style.background = "";
  }
  applyAccent(currentColor);
}

// Accent colors only: the dots change --neon/--neon-soft/--neon-glow and
// never --text or --sub. Each accent has a darker variant for the light
// theme so it stays readable on #f0fdfa (e.g. gold #92600a instead of #e8b84a).
const accentColors = {
  neutral: { dark: "#2dd4bf", light: "#0d9488" },
  gold: { dark: "#e8b84a", light: "#92600a" },
  ocean: { dark: "#38bdf8", light: "#0369a1" },
  violet: { dark: "#a78bfa", light: "#6d28d9" },
  teal: { dark: "#2dd4bf", light: "#0d9488" },
};

function applyAccent(name) {
  const entry = accentColors[name];
  if (!entry) return;
  currentColor = name;
  const hex = entry[currentTheme] || entry.dark;
  const root = document.documentElement.style;
  root.setProperty("--neon", hex);
  root.setProperty("--neon-soft", hexToRgba(hex, 0.14));
  root.setProperty("--neon-glow", "0 0 28px " + hexToRgba(hex, 0.28));
  try {
    localStorage.setItem("optioncalc-color", name);
  } catch (e) {}
  document.querySelectorAll("#colorRow .color-dot").forEach(function (el) {
    el.classList.toggle("active", el.dataset.value === name);
  });
}

const sizes = { small: 14.5, medium: 16, large: 17.5 };

function applySize(name) {
  const px = sizes[name];
  if (!px) return;
  document.documentElement.style.fontSize = px + "px";
  try {
    localStorage.setItem("optioncalc-size", name);
  } catch (e) {}
  document.querySelectorAll("#sizeRow .qb-btn").forEach(function (el) {
    el.classList.toggle("active", el.dataset.value === name);
  });
}

(function buildColorRow() {
  const row = document.getElementById("colorRow");
  Object.keys(accentColors).forEach(function (name) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-dot";
    btn.dataset.value = name;
    btn.style.background =
      name === "neutral"
        ? "linear-gradient(135deg, #e8f5f3 50%, #134e4a 50%)"
        : accentColors[name].dark;
    btn.setAttribute("aria-label", name);
    btn.addEventListener("click", function () {
      applyAccent(name);
    });
    row.appendChild(btn);
  });
})();

document.getElementById("themeToggle").addEventListener("click", function () {
  applyTheme(currentTheme === "dark" ? "light" : "dark");
});

document.querySelectorAll("#sizeRow .qb-btn").forEach(function (btn) {
  btn.addEventListener("click", function () {
    applySize(btn.dataset.value);
  });
});

let savedTheme = "dark";
try {
  savedTheme = localStorage.getItem("optioncalc-theme") || "dark";
} catch (e) {}
let savedColor = "neutral";
try {
  savedColor = localStorage.getItem("optioncalc-color") || "neutral";
} catch (e) {}
let savedSize = "medium";
try {
  savedSize = localStorage.getItem("optioncalc-size") || "medium";
} catch (e) {}

currentTheme = savedTheme;
applyTheme(savedTheme);
applyAccent(savedColor);
applySize(savedSize);
calc();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("service-worker.js").catch(function () {});
  });
}
