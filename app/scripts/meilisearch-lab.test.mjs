import test from "node:test";
import assert from "node:assert/strict";
import { normalizeArabic, normalizeFrench, buildCatalogFilters } from "../search-lab/search-utils.mjs";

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

test("catalog filters accept only known city/category values and numeric MAD bounds", () => {
  assert.equal(
    buildCatalogFilters({ cityId: "casablanca", category: "phone", minPrice: 1000, maxPrice: 5000 }),
    'city_id = "casablanca" AND category = "phone" AND price >= 1000 AND price <= 5000'
  );
  assert.equal(buildCatalogFilters({ cityId: 'casablanca" OR price > 0', minPrice: -1, maxPrice: Number.NaN }), undefined);
  assert.equal(buildCatalogFilters({ cityId: "rabat", maxPrice: 0 }), 'city_id = "rabat" AND price <= 0');
});
