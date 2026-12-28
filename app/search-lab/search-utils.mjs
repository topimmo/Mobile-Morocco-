const ARABIC_DIACRITICS = /[\\u064B-\\u065F\\u0670\\u06D6-\\u06ED]/g;

export function normalizeArabic(value = "") {
  return String(value)
    .normalize("NFKC")
    .replace(/\\u0640/g, "")
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ی/g, "ي")
    .replace(/ک/g, "ك")
    .trim();
}

export function normalizeFrench(value = "") {
  return String(value)
    .normalize("NFD")
    .replace(/[\\u0300-\\u036f]/g, "")
    .toLocaleLowerCase("fr")
    .trim();
}

// One normalized representation lets Arabic and French queries match the same indexed text.
export function normalizeSearchText(value = "") {
  return normalizeFrench(normalizeArabic(value)).replace(/\\s+/g, " ").trim();
}

const CITY_IDS = new Set(["casablanca", "rabat", "marrakech", "tanger", "fes", "agadir"]);
const CATEGORIES = new Set(["phone", "computer", "computer_part", "spare_part", "gaming"]);

function quoteFilterValue(value) {
  return JSON.stringify(String(value));
}

export function buildCatalogFilters({ cityId, category, minPrice, maxPrice } = {}) {
  const filters = [];
  if (cityId && CITY_IDS.has(cityId)) filters.push(`city_id = ${quoteFilterValue(cityId)}`);
  if (category && CATEGORIES.has(category)) filters.push(`category = ${quoteFilterValue(category)}`);
  if (Number.isFinite(minPrice) && minPrice >= 0) filters.push(`price >= ${Math.floor(minPrice)}`);
  if (Number.isFinite(maxPrice) && maxPrice >= 0) filters.push(`price <= ${Math.floor(maxPrice)}`);
  return filters.length ? filters.join(" AND ") : undefined;
}
