import { useEffect, memo } from 'react';

interface SEOProps {
  title?: string;
  description?: string;
  canonical?: string;
  image?: string;
  type?: 'website' | 'article' | 'product' | 'local_business';
  noindex?: boolean;
  structuredData?: object;
  keywords?: string;
  author?: string;
  locale?: string;
}

const BASE_URL = 'https://www.mobilemorocco.com';
const DEFAULT_TITLE = 'Mobile Morocco — Marketplace des téléphones et de la tech au Maroc';
const DEFAULT_DESCRIPTION = 'Achetez et vendez smartphones, ordinateurs, accessoires et pièces détachées au Maroc. Trouvez des boutiques et des services de réparation près de chez vous.';
const SITE_NAME = 'Mobile Morocco';

export function SEO({
  title,
  description = DEFAULT_DESCRIPTION,
  canonical,
  image,
  type = 'website',
  noindex = false,
  structuredData,
  keywords = 'téléphones au Maroc, smartphones, iPhone, Samsung, Xiaomi, ordinateurs, accessoires, pièces détachées, réparation mobile',
  author = SITE_NAME,
  locale = 'fr_MA',
}: SEOProps) {
  const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;
  const canonicalPath = canonical || (typeof window !== 'undefined' ? window.location.pathname : '/');
  const canonicalUrl = /^https?:\/\//i.test(canonicalPath)
    ? canonicalPath
    : `${BASE_URL}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`;
  const imageUrl = image ? (image.startsWith('http') ? image : `${BASE_URL}${image.startsWith('/') ? image : `/${image}`}`) : '';

  useEffect(() => {
    document.title = fullTitle;

    const setMetaTag = (name: string, content: string, isProperty = false) => {
      const attr = isProperty ? 'property' : 'name';
      let element = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attr, name);
        document.head.appendChild(element);
      }
      element.content = content;
    };

    setMetaTag('description', description);
    setMetaTag('keywords', keywords);
    setMetaTag('author', author);
    setMetaTag('robots', noindex ? 'noindex, nofollow' : 'index, follow');
    setMetaTag('googlebot', noindex ? 'noindex, nofollow' : 'index, follow');
    const previousReferrer = document.querySelector('meta[name="referrer"]') as HTMLMetaElement | null;
    const previousReferrerContent = previousReferrer?.content;
    if (noindex) setMetaTag('referrer', 'no-referrer');

    setMetaTag('og:type', type === 'local_business' ? 'business.business' : type, true);
    setMetaTag('og:title', fullTitle, true);
    setMetaTag('og:description', description, true);
    if (imageUrl) {
      setMetaTag('og:image', imageUrl, true);
      setMetaTag('og:image:width', '1200', true);
      setMetaTag('og:image:height', '630', true);
      setMetaTag('og:image:alt', fullTitle, true);
    } else {
      document.querySelector('meta[property="og:image"]')?.remove();
      document.querySelector('meta[property="og:image:width"]')?.remove();
      document.querySelector('meta[property="og:image:height"]')?.remove();
      document.querySelector('meta[property="og:image:alt"]')?.remove();
    }
    setMetaTag('og:site_name', SITE_NAME, true);
    setMetaTag('og:url', canonicalUrl, true);
    setMetaTag('og:locale', locale, true);
    setMetaTag('og:locale:alternate', locale === 'ar_MA' ? 'fr_MA' : 'ar_MA', true);

    setMetaTag('twitter:card', 'summary_large_image');
    setMetaTag('twitter:title', fullTitle);
    setMetaTag('twitter:description', description);
    if (imageUrl) setMetaTag('twitter:image', imageUrl);
    else document.querySelector('meta[name="twitter:image"]')?.remove();

    let canonicalElement = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalElement) {
      canonicalElement = document.createElement('link');
      canonicalElement.rel = 'canonical';
      document.head.appendChild(canonicalElement);
    }
    canonicalElement.href = canonicalUrl;

    const previousSchema = document.querySelector('script[data-seo-structured]');
    previousSchema?.remove();
    if (structuredData) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-seo-structured', 'true');
      script.textContent = JSON.stringify(structuredData);
      document.head.appendChild(script);
    }

    return () => {
      document.querySelector('script[data-seo-structured]')?.remove();
      if (noindex) {
        if (previousReferrer) previousReferrer.content = previousReferrerContent || '';
        else document.querySelector('meta[name="referrer"]')?.remove();
      }
    };
  }, [fullTitle, description, keywords, author, noindex, type, imageUrl, locale, canonicalUrl, structuredData]);

  return null;
}

export function generateProductSchema(product: {
  name: string;
  description: string;
  image?: string;
  price: number;
  currency?: string;
  condition?: 'NewCondition' | 'UsedCondition' | 'RefurbishedCondition';
  seller?: string;
  sku?: string;
  brand?: string;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    image: product.image || undefined,
    sku: product.sku || undefined,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    offers: {
      '@type': 'Offer',
      price: product.price,
      priceCurrency: product.currency || 'MAD',
      itemCondition: product.condition ? `https://schema.org/${product.condition}` : undefined,
      seller: product.seller ? { '@type': 'Organization', name: product.seller } : undefined,
    },
  };
}

export function generateLocalBusinessSchema(business: {
  name: string;
  description: string;
  image?: string;
  address: { street?: string; city: string; region?: string; country?: string };
  phone?: string;
  priceRange?: string;
  rating?: number;
  reviewCount?: number;
  lat?: number;
  lng?: number;
}) {
  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${BASE_URL}/#${business.name.toLowerCase().replace(/\s+/g, '-')}`,
    name: business.name,
    description: business.description,
    image: business.image,
    telephone: business.phone,
    priceRange: business.priceRange,
    address: {
      '@type': 'PostalAddress',
      streetAddress: business.address.street,
      addressLocality: business.address.city,
      addressRegion: business.address.region,
      addressCountry: business.address.country || 'MA',
    },
    geo: business.lat != null && business.lng != null
      ? { '@type': 'GeoCoordinates', latitude: business.lat, longitude: business.lng }
      : undefined,
    aggregateRating: business.rating && business.reviewCount
      ? { '@type': 'AggregateRating', ratingValue: business.rating, reviewCount: business.reviewCount }
      : undefined,
  };
}

export function generateWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_NAME,
    url: BASE_URL,
    description: DEFAULT_DESCRIPTION,
    inLanguage: ['ar-MA', 'fr-MA', 'en'],
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${BASE_URL}/search?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function generateBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: /^https?:\/\//i.test(item.url) ? item.url : `${BASE_URL}${item.url.startsWith('/') ? item.url : `/${item.url}`}`,
    })),
  };
}

export default memo(SEO);
