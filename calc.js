// Pure covered-call calculations — no DOM access, usable in browser and Node.
function fmt(n, decimals) {
  if (!isFinite(n)) return "—";
  var neg = n < 0;
  n = Math.abs(n);
  var fixed = n.toFixed(decimals);
  var parts = fixed.split(".");
  var intPart = parts[0];
  var withCommas = "";
  for (var i = 0; i < intPart.length; i++) {
    if (i > 0 && (intPart.length - i) % 3 === 0) {
      withCommas += ",";
    }
    withCommas += intPart[i];
  }
  var result = withCommas + (parts[1] ? "." + parts[1] : "");
  return (neg ? "-" : "") + result;
}

function toEnglishDigits(str) {
  const fa = "۰۱۲۳۴۵۶۷۸۹";
  const ar = "٠١٢٣٤٥٦٧٨٩";
  return str.replace(/[۰-۹٠-٩]/g, function (ch) {
    let idx = fa.indexOf(ch);
    if (idx === -1) idx = ar.indexOf(ch);
    return idx === -1 ? ch : String(idx);
  });
}

// Covered-call return for one share, all amounts in the same currency.
// premium: option premium received; base: underlying price paid;
// strike: exercise price; days: days to expiry; fee: commission in percent.
// monthlyPct / noExecPct are fractions (0.05 = 5%); NaN where division by zero.
function computeCoveredCall({ premium, base, strike, days, fee }) {
  const received = premium + strike;
  const paid = base * (1 + fee / 100);
  const intrinsic = base - strike;
  const profitRial = received - paid;
  const capital = paid - premium;
  const profitPct = capital !== 0 ? profitRial / capital : NaN;
  const monthlyPct = days !== 0 ? (profitPct / days) * 30 : NaN;
  const noExecPct = capital !== 0 ? premium / capital : NaN;
  return {
    received,
    paid,
    intrinsic,
    profitRial,
    capital,
    profitPct,
    monthlyPct,
    noExecPct,
  };
}

// Payoff at expiry for underlying price sT (same formula as computeCoveredCall).
function payoffAtExpiry({ premium, base, strike, fee }, sT) {
  return premium + Math.min(sT, strike) - base * (1 + fee / 100);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { computeCoveredCall, payoffAtExpiry, fmt, toEnglishDigits };
}
