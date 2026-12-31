import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('default language is French LTR and unused i18next runtime is not bundled from entry', () => {
  const context = read('../src/contexts/LanguageContext.tsx');
  assert.match(context, /\? saved : 'fr';/);
  assert.doesNotMatch(context, /\? saved : 'ar';/);
  assert.doesNotMatch(read('../src/main.tsx'), /import ["']\.\/lib\/i18n["']/);
  assert.doesNotMatch(read('../vite.config.ts'), /i18next/);
});

test('featured listing card uses readable dark title on light card and honors priceText', () => {
  const featured = read('../src/components/cards/FeaturedListingCard.tsx');
  assert.match(featured, /bg-white/);
  assert.match(featured, /text-\[#17212B\]/);
  assert.doesNotMatch(featured, /<h3[^>]*text-white/);
  assert.match(featured, /listing\.priceText \|\|/);
  assert.match(read('../src/components/pages/HomePage.tsx'), /priceText: item\.price_text \|\| \(item\.price == null \? 'Prix sur demande' : null\)/);
  assert.match(read('../src/components/pages/HomePage.tsx'), /price,price_text,condition/);
});

test('battery specs only append health suffix to numeric percentages', () => {
  const category = read('../src/components/pages/CategoryPage.tsx');
  assert.match(category, /const batteryMatch = /);
  assert.ok(category.includes('batteryMatch && Number(batteryMatch[1]) <= 100'));
  assert.ok(category.includes('`${batteryMatch[1]}% santé batterie`'));
  assert.doesNotMatch(category, /batteryHealth\}% santé batterie/);
});

test('interactive chrome labels and loading main landmark are present', () => {
  const header = read('../src/components/layout/Header.tsx');
  assert.match(header, /aria-label="Rechercher produits, services"/);
  assert.match(header, /dir="ltr" lang="fr"/);
  assert.match(read('../src/components/pages/CategoryPage.tsx'), /aria-label="Rechercher dans cette catégorie"/);
  assert.match(read('../src/components/pages/LoginPage.tsx'), /aria-label=\{showPassword \? 'Masquer le mot de passe'/);
  assert.match(read('../src/App.tsx'), /<Suspense fallback=\{<main /);
});

test('pnpm lockfile and explicit Vercel package-manager commands stay aligned', () => {
  const config = JSON.parse(read('../vercel.json'));
  const pkg = JSON.parse(read('../package.json'));
  assert.equal(pkg.packageManager, 'pnpm@10.16.1');
  assert.equal(config.installCommand, 'pnpm install --frozen-lockfile');
  assert.equal(config.buildCommand, 'pnpm run build');
});


test('homepage keeps the hero compact on mobile and exposes real advertiser inventory without fake campaigns', () => {
  const home = read('../src/components/pages/HomePage.tsx');
  const banner = read('../src/components/common/BannerSlot.tsx');
  const sidebar = read('../src/components/ads/SidebarAd.tsx');
  assert.match(home, /<AdBanner placement="homepage" showFallback \/>/);
  assert.ok(home.includes('hidden w-full max-w-[680px] md:block xl:max-w-[760px]'));
  assert.match(home, /to="\/phones" className="group relative min-h-\[330px\]/);
  assert.match(home, /PIÈCES & COMPOSANTS/);
  assert.ok(home.includes('gap-8 px-4 py-9 md:grid-cols-[1.08fr_.92fr] md:gap-12 md:py-16'));
  assert.ok(banner.includes('if (!showFallback) return null'));
  assert.ok(banner.includes('Espace annonceur'));
  assert.ok(sidebar.includes('Espace annonceur disponible'));
  assert.ok(sidebar.includes('to="/advertise"'));
});
