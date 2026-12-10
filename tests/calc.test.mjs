import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { computeCoveredCall, fmt, toEnglishDigits } = require("../calc.js");

const close = (actual, expected, eps = 1e-9) => {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `expected ${actual} to be close to ${expected}`,
  );
};

test("normal profitable covered call", () => {
  const r = computeCoveredCall({
    premium: 100,
    base: 1000,
    strike: 1100,
    days: 30,
    fee: 0.5,
  });
  assert.equal(r.received, 1200);
  close(r.paid, 1005); // 1000 * 1.005 is 1004.9999999999999 in float math
  assert.equal(r.intrinsic, -100); // base - strike; shown clamped to 0 in the UI
  close(r.profitRial, 195);
  close(r.capital, 905);
  close(r.profitPct, 195 / 905);
  close(r.monthlyPct, 195 / 905); // 30 days -> monthly = profitPct
  close(r.noExecPct, 100 / 905);
});

test("loss case: base well above strike + premium", () => {
  const r = computeCoveredCall({
    premium: 50,
    base: 2000,
    strike: 1500,
    days: 30,
    fee: 0,
  });
  assert.equal(r.received, 1550);
  assert.equal(r.paid, 2000);
  assert.equal(r.profitRial, -450);
  assert.equal(r.capital, 1950);
  assert.ok(r.profitPct < 0);
  close(r.profitPct, -450 / 1950);
});

test("days 0 -> monthlyPct NaN", () => {
  const r = computeCoveredCall({
    premium: 100,
    base: 1000,
    strike: 1100,
    days: 0,
    fee: 0.5,
  });
  assert.ok(Number.isNaN(r.monthlyPct));
  assert.ok(!Number.isNaN(r.profitPct));
});

test("capital 0 -> profitPct and noExecPct NaN", () => {
  const r = computeCoveredCall({
    premium: 100,
    base: 100,
    strike: 0,
    days: 30,
    fee: 0,
  });
  assert.equal(r.paid, 100);
  assert.equal(r.capital, 0);
  assert.ok(Number.isNaN(r.profitPct));
  assert.ok(Number.isNaN(r.monthlyPct));
  assert.ok(Number.isNaN(r.noExecPct));
});

test("intrinsic value when base > strike", () => {
  const r = computeCoveredCall({
    premium: 100,
    base: 1200,
    strike: 1000,
    days: 30,
    fee: 0,
  });
  assert.equal(r.intrinsic, 200);
});

test("fmt formats with thousands separators and NaN guard", () => {
  assert.equal(fmt(1234567.89, 2), "1,234,567.89");
  assert.equal(fmt(-50, 2), "-50.00");
  assert.equal(fmt(NaN, 2), "—");
  assert.equal(fmt(Infinity, 2), "—");
});

test("toEnglishDigits converts Persian and Arabic digits", () => {
  assert.equal(toEnglishDigits("۱۲۳۴۵"), "12345");
  assert.equal(toEnglishDigits("١٢٣"), "123");
  assert.equal(toEnglishDigits("۱۰۰ تومان"), "100 تومان");
});
