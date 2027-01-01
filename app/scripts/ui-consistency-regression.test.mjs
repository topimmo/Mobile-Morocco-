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
  assert.ok(home.includes('hidden w-full grid-cols-[1.12fr_1fr] grid-rows-2 gap-4 lg:grid'));
  assert.match(home, /La place de marché tech marocaine/);
  assert.match(home, /Réparez mieux\./);
  assert.match(home, /PIÈCES & COMPOSANTS/);
  assert.doesNotMatch(home, /Pensée pour le Maroc/);
  assert.ok(home.indexOf('<AdBanner placement="homepage" showFallback />') > home.indexOf('>Catégories<'));
  assert.ok(banner.includes('if (!showFallback) return null'));
  assert.ok(banner.includes('Espace annonceur'));
  assert.ok(sidebar.includes('Espace annonceur disponible'));
  assert.ok(sidebar.includes('to="/advertise"'));
});

// Scale-readiness contract checks (shared CDN cache, Dublin region, fallback)
test('shared homepage endpoint caches public reads on CDN and leaves ads uncached', () => {
  const api = read('../api/public-home.ts');
  assert.match(api, /s-maxage=30, stale-while-revalidate=120/);
  assert.match(api, /Vercel-CDN-Cache-Control/);
  assert.match(api, /Prefer: 'count=exact'/);
  assert.doesNotMatch(api, /getActiveBanner|ad_campaigns/);
  assert.match(api, /if \(items\.error \|\| services\.error \|\| stores\.error\)/);
});

test('homepage tries shared API first and keeps direct Supabase fallback', () => {
  const home = read('../src/components/pages/HomePage.tsx');
  assert.match(home, /fetch\('\/api\/public-home'/);
  assert.match(home, /\(await fetchViaSharedApi\(\)\) \|\| \(await fetchDirectFromSupabase\(\)\)/);
  assert.match(home, /contentType\.includes\('application\/json'\)/);
});

test('serverless functions run in Dublin next to Supabase eu-west-1 and health endpoint is uncached', () => {
  const config = JSON.parse(read('../vercel.json'));
  assert.deepEqual(config.functions?.['api/*.ts']?.regions, ['dub1']);
  const health = read('../api/health.ts');
  assert.match(health, /'Cache-Control', 'no-store'/);
  assert.match(health, /status\(ok \? 200 : 503\)/);
});

test('registration is a single-page LTR French form with direct account creation and legal links', () => {
  const reg = read('../src/components/pages/RegisterPage.tsx');
  assert.match(reg, /dir="ltr" lang="fr"/);
  assert.doesNotMatch(reg, /setStep\(|step === 2/);
  assert.match(reg, /registerAccount\(/);
  assert.match(reg, /to="\/terms" target="_blank"/);
  assert.match(reg, /to="\/privacy" target="_blank"/);
});
