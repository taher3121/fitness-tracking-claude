// Run with: node --test client/lib/__tests__/
import { test } from "node:test";
import assert from "node:assert/strict";
import { isValidSlug, slugError, slugify, SLUG_MAX } from "../slug.js";

test("slugify makes URL-safe slugs from gym names", () => {
  assert.equal(slugify("Iron Temple"), "iron-temple");
  assert.equal(slugify("  Café   Fitness!! "), "cafe-fitness");
  assert.equal(slugify("Gold's Gym & Spa"), "gold-s-gym-and-spa");
  assert.equal(slugify("24/7 Fitness"), "24-7-fitness");
  assert.equal(slugify("---Hello---World---"), "hello-world");
  assert.equal(slugify("!!!"), "");
  assert.equal(slugify(undefined), "");
});

test("slugify caps length without leaving a trailing hyphen", () => {
  const slug = slugify("a".repeat(39) + " bbbb");
  assert.ok(slug.length <= SLUG_MAX);
  assert.ok(!slug.endsWith("-"));
  assert.equal(slug, "a".repeat(39));
});

test("slugError accepts valid slugs", () => {
  for (const s of ["abc", "iron-temple", "gym-24", "a1b2c3", "x".repeat(40)]) {
    assert.equal(slugError(s), null, s);
    assert.ok(isValidSlug(s));
  }
});

test("slugError rejects bad slugs with a reason", () => {
  for (const s of [
    "",
    "ab",
    "x".repeat(41),
    "-gym",
    "gym-",
    "my--gym",
    "My-Gym",
    "my_gym",
    "gym!",
    "admin",
    "g",
    "settings",
    "new",
    "api",
  ]) {
    assert.equal(typeof slugError(s), "string", s);
    assert.ok(!isValidSlug(s));
  }
});
