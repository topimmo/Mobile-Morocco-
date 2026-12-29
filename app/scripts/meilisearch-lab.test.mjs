import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { normalizeArabic, normalizeFrench, normalizeSearchText, buildCatalogFilters } from "../search-lab/search-utils.mjs";
import { catalogFixtures } from "../search-lab/catalog-fixtures.mjs";

test("Arabic normalization removes diacritics and tatweel and normalizes Alef variants", () => {
  assert.equal(normalizeArabic("إِبْرَاهِيمـ"), "ابراهيم");
  assert.equal(normalizeArabic("آيفون"), "ايفون");
});

test("Arabic normalization handles Persian Yeh and Kaf without folding distinct Arabic letters", () => {
  assert.equal(normalizeArabic("كیف"), "كيف");
  assert.equal(normalizeArabic("مدرسة"), "مدرسة");
});

test("French normalization matches accented and unaccented query spellings", () => {
  assert.equal(normalizeFrench("Écran d’occasion"), "ecran d’occasion");
  assert.equal(normalizeFrench("TÉLÉPHONE"), "telephone");
});

test("combined search normalization is applied to mixed Arabic and French queries", () => {
  assert.equal(normalizeSearchText("إِبْرَاهِيمـ ÉCRAN"), "ابراهيم ecran");
});

test("fixture records contain searchable normalized Arabic and French text", () => {
  const record = catalogFixtures.find(item => item.id === "mm-part-002");
  const normalized = normalizeSearchText([
    record.title_ar, record.title_fr, record.brand, record.model,
    record.city_ar, record.city_fr, record.description_ar, record.description_fr,
  ].filter(Boolean).join(" "));
  assert.ok(normalized.includes("ecran"));
  assert.ok(normalized.includes("قطعة"));
  assert.ok(!normalized.includes("é"));
});

test("catalog filters accept only known city/category values and numeric MAD bounds", () => {
  assert.equal(
    buildCatalogFilters({ cityId: "casablanca", category: "phone", minPrice: 1000, maxPrice: 5000 }),
    'city_id = "casablanca" AND category = "phone" AND price >= 1000 AND price <= 5000'
  );
  assert.equal(buildCatalogFilters({ cityId: 'casablanca" OR price > 0', minPrice: -1, maxPrice: Number.NaN }), undefined);
  assert.equal(buildCatalogFilters({ cityId: "rabat", maxPrice: 0 }), 'city_id = "rabat" AND price <= 0');
});


test("Meilisearch lab entry points are valid Node.js modules", () => {
  for (const file of ["server.mjs", "seed.mjs"]) {
    const path = new URL(`../search-lab/${file}`, import.meta.url);
    const result = spawnSync(process.execPath, ["--check", path.pathname], { encoding: "utf8" });
    assert.equal(result.status, 0, `${file} syntax check failed: ${result.stderr || result.stdout}`);
  }
});
