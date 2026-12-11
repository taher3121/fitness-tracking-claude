import { test } from "node:test";
import assert from "node:assert/strict";
import { formatMoney, minorDigits, parseMoney } from "../money.js";

test("minorDigits follows the currency", () => {
  assert.equal(minorDigits("USD"), 2);
  assert.equal(minorDigits("JPY"), 0);
  assert.equal(minorDigits("BHD"), 3);
  assert.equal(minorDigits("NOT-A-CURRENCY"), 2);
});

test("formatMoney converts minor units", () => {
  assert.equal(formatMoney(4999, "USD", "en-US"), "$49.99");
  assert.equal(formatMoney(0, "USD", "en-US"), "$0.00");
  assert.equal(formatMoney(4999, "JPY", "en-US"), "¥4,999");
  assert.equal(formatMoney(null, "USD"), "—");
});

test("parseMoney reads typed amounts into minor units", () => {
  assert.equal(parseMoney("49.99", "USD"), 4999);
  assert.equal(parseMoney("1,250.5", "USD"), 125050);
  assert.equal(parseMoney("0.1", "USD"), 10);
  assert.equal(parseMoney("19.999", "USD"), null);
  assert.equal(parseMoney("-5", "USD"), null);
  assert.equal(parseMoney("abc", "USD"), null);
  assert.equal(parseMoney("4999", "JPY"), 4999);
  assert.equal(parseMoney("49.5", "JPY"), null);
});
