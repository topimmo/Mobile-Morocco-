import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, ChevronRight, Star, MapPin, Wrench, Store,
  Smartphone, Settings, Package, Monitor, Cpu, HardDrive, Gamepad2,
  ArrowRight, Shield, Clock, Zap, ShieldCheck
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PublicLayout } from '@/components/layout';
import { ListingCard, FeaturedListingCard, StoreCard, RepairShopCard, type ListingCardData, type StoreCardData } from '@/components/cards';
import { supabase } from '@/lib/supabase/client';
import { apiCache } from '@/lib/cache';
import { AdBanner, SidebarAd, FooterAd } from '@/components/ads';
import { SEO, generateWebsiteSchema } from '@/components/SEO';
import { FeedbackWidget } from '@/components/FeedbackWidget';
import { getPublicListingImageUrl } from "@/lib/publicListingImages";

const categories = [
  { name: 'Smartphones', icon: Smartphone, path: '/phones', color: 'from-blue-500/20 to-blue-600/10', itemType: 'phone', featuredOnly: false, image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=640&q=68', imageAlt: 'Smartphone moderne' },
  { name: 'Pièces Téléphones', icon: Settings, path: '/phone-parts', color: 'from-purple-500/20 to-purple-600/10', itemType: 'spare_part', featuredOnly: false, image: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=640&q=68', imageAlt: 'Composants électroniques et pièces de téléphone' },
  { name: 'Ordinateurs', icon: Monitor, path: '/computers', color: 'from-green-500/20 to-green-600/10', itemType: 'computer', featuredOnly: false, image: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=640&q=68', imageAlt: 'Ordinateur portable' },
  { name: 'Gaming & jeux vidéo', icon: Gamepad2, path: '/gaming', color: 'from-violet-500/20 to-violet-600/10', itemType: 'gaming', featuredOnly: false, image: 'https://images.unsplash.com/photo-1593305841991-05c297ba4575?auto=format&fit=crop&w=640&q=68', imageAlt: 'Équipement de jeu vidéo' },
  { name: 'Pièces Ordinateurs', icon: Cpu, path: '/computer-parts', color: 'from-cyan-500/20 to-cyan-600/10', itemType: 'computer_part', featuredOnly: false, image: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=640&q=68', imageAlt: 'Composants informatiques' },
  { name: 'Accessoires et équipements', icon: HardDrive, path: '/equipment', color: 'from-orange-500/20 to-orange-600/10', itemType: 'equipment', featuredOnly: false, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=640&q=68', imageAlt: 'Accessoires électroniques' },
  { name: 'Réparation', icon: Wrench, path: '/repair-shops', color: 'from-red-500/20 to-red-600/10', itemType: 'service', featuredOnly: false, image: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=640&q=68', imageAlt: 'Technicien en réparation électronique' },
];

const communityCards = [
  { title: 'Vendeurs', description: 'Publiez vos produits et touchez des milliers d\'acheteurs.', icon: Store, color: 'bg-green-500/15 text-green-400', link: '/register' },
  { title: 'Techniciens', description: 'Proposez vos services de réparation et trouvez des clients.', icon: Wrench, color: 'bg-blue-500/15 text-blue-400', link: '/register' },
  { title: 'Ateliers de réparation', description: 'Présentez votre atelier et accueillez de nouveaux clients.', icon: Wrench, color: 'bg-purple-500/15 text-purple-400', link: '/register' },
  { title: 'Annonceurs', description: 'Atteignez votre audience avec des publicités ciblées.', icon: Zap, color: 'bg-orange-500/15 text-orange-400', link: '/register' },
  { title: 'Visiteurs', description: 'Explorez les annonces, comparez les appareils et contactez les vendeurs.', icon: Smartphone, color: 'bg-cyan-500/15 text-cyan-400', link: '/register' },
];

type FeaturedRepairShop = {
  id: string;
  name: string;
  description: string;
  location: string;
  address: string;
  phone: string | null;
  image: string | null;
  specialties: string[];
  directoryOwnerConfirmed: boolean;
  directoryUnconfirmed: boolean;
  directoryNotice: string | null;
  latitude: number | null;
  longitude: number | null;
};

const stagger = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
};
const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: 'easeOut' } },
};

export function HomePage() {
  const navigate = useNavigate();
  const [featuredListings, setFeaturedListings] = useState<ListingCardData[]>([]);
  const [featuredRepairShops, setFeaturedRepairShops] = useState<FeaturedRepairShop[]>([]);
  const [topStores, setTopStores] = useState<StoreCardData[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [platformStats, setPlatformStats] = useState({ listings: 0, stores: 0, services: 0 });
  const [searchScope, setSearchScope] = useState<'annonces' | 'boutiques' | 'ateliers'>('annonces');

  useEffect(() => {
    let active = true;

    const applyResults = (itemsResult: any, servicesResult: any, storesResult: any, categoryCountsResult: any) => {
      const countableCategories = categories.filter(category => !category.featuredOnly && category.itemType !== 'service');
      if (itemsResult.error) console.error('Homepage products load failed:', itemsResult.error);
      if (servicesResult.error) console.error('Homepage services load failed:', servicesResult.error);
      if (storesResult.error) console.error('Homepage stores load failed:', storesResult.error);

      const realPhotoItems = (itemsResult.data || []).map(item => ({ ...item, realPhoto: getPublicListingImageUrl(item.images) })).filter(item => item.realPhoto).slice(0, 6);
      setFeaturedListings(realPhotoItems.map(item => ({
        id: item.id,
        title: item.title_fr || item.title_ar,
        price: item.price ?? 0,
        priceText: item.price_text || (item.price == null ? 'Prix sur demande' : null),
        condition: item.condition === 'new' ? 'Neuf' : item.condition === 'refurbished' ? 'Reconditionné' : 'Occasion',
        image: item.realPhoto,
        location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
        phone: item.phone || item.store?.phone || null,
        seller: item.store?.name_fr || item.store?.name_ar || 'Vendeur',
        sellerType: item.store?.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
        views: item.view_count || 0,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
      })));
      setFeaturedRepairShops((servicesResult.data || []).slice(0, 3).map(shop => {
        const images = [...(shop.images || [])].sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
        const confirmed = shop.directory_verification_status === 'owner_confirmed';
        return {
          id: shop.id,
          name: shop.name_fr || shop.name_ar || 'Atelier de réparation',
          description: shop.description_fr || shop.description_ar || '',
          location: [shop.city?.name_fr, shop.neighborhood?.name].filter(Boolean).join(' · ') || 'Maroc',
          address: shop.address_fr || '',
          phone: confirmed ? shop.phone : null,
          image: images.find(image => image.image_url)?.image_url || null,
          specialties: shop.specialties || [],
          directoryOwnerConfirmed: confirmed,
          directoryUnconfirmed: shop.directory_verification_status === 'public_source_unconfirmed',
          directoryNotice: shop.directory_notice || null,
          latitude: shop.lat == null ? null : Number(shop.lat),
          longitude: shop.lng == null ? null : Number(shop.lng),
        };
      }));
      const productsByStore = new Map<string, { id: string; title: string; price: number | null; image: string }[]>();
      realPhotoItems.forEach(item => {
        const product = { id: item.id, title: item.title_fr || item.title_ar, price: item.price == null ? null : Number(item.price), image: item.realPhoto };
        productsByStore.set(item.store_id, [...(productsByStore.get(item.store_id) || []), product]);
      });
      setTopStores((storesResult.data || []).map(store => {
        const images = [...(store.images || [])].filter(image => image.image_url?.includes('/storage/v1/object/public/store-images/') && image.alt_text_ar !== 'صورة الملف الشخصي').sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
        return {
          id: store.id,
          name: store.name_fr || store.name_ar,
          logo: images[0]?.image_url || '',
          type: store.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
          location: [store.city?.name_fr, store.neighborhood?.name || store.neighborhood_custom].filter(Boolean).join(' · ') || store.address_fr || 'Maroc',
          rating: store.rating_avg || 0,
          reviews: store.rating_count || 0,
          listings: productsByStore.get(store.id)?.length || 0,
          products: productsByStore.get(store.id) || [],
          verificationStatus: store.directory_verification_status,
          verified: store.directory_verification_status === 'owner_confirmed',
        };
      }));
      const counts: Record<string, number> = {};
      if (categoryCountsResult.error) console.error('Homepage category counts failed:', categoryCountsResult.error);
      const categoryCountsByType = new Map<string, number>(
        ((categoryCountsResult.data || []) as { item_type: string; total_count: number | string }[])
          .map(entry => [entry.item_type, Number(entry.total_count)])
      );
      countableCategories.forEach(category => {
        counts[category.path] = categoryCountsByType.get(category.itemType) ?? 0;
      });
      setCategoryCounts(counts);
      setPlatformStats({
        listings: itemsResult.count ?? realPhotoItems.length,
        stores: storesResult.count ?? storesResult.data?.length ?? 0,
        services: servicesResult.count ?? servicesResult.data?.length ?? 0,
      });
      setCatalogLoading(false);
    };

    const fetchDirectFromSupabase = async () => {
      const db = supabase as any;
      const [itemsResult, servicesResult, storesResult, categoryCountsResult] = await Promise.all([
        supabase.from('items').select('id,store_id,item_type,title_ar,title_fr,price,price_text,condition,created_at,view_count,city_id,neighborhood_id,neighborhood_custom,phone,images:item_images(image_url),store:stores!inner(id,name_fr,name_ar,store_type,phone,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)', { count: 'exact' }).eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed').order('created_at', { ascending: false }).limit(40),
        supabase.from('repair_shops').select('id,name_ar,name_fr,description_ar,description_fr,address_fr,phone,directory_verification_status,directory_notice,specialties,lat,lng,city:cities(name_fr),neighborhood:neighborhoods(name),images:shop_images(image_url,is_cover,sort_order)', { count: 'exact' }).eq('status', 'approved').order('created_at', { ascending: false }).limit(6),
        supabase.from('stores').select('id,name_ar,name_fr,store_type,address_fr,neighborhood_custom,status,directory_verification_status,rating_avg,rating_count,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)', { count: 'exact' }).eq('status', 'approved').order('directory_verification_status', { ascending: true }).order('created_at', { ascending: false }).limit(6),
        db.rpc('get_public_homepage_category_counts'),
      ]);
      return { items: itemsResult, services: servicesResult, stores: storesResult, categoryCounts: categoryCountsResult };
    };

    const fetchViaSharedApi = async () => {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6500);
        try {
          const response = await fetch('/api/public-home', {
            method: 'GET',
            headers: { Accept: 'application/json' },
            signal: controller.signal,
          });
          const contentType = response.headers.get('content-type') || '';
          if (!response.ok || !contentType.includes('application/json')) return null;
          const body = await response.json();
          if (!body?.ok || !Array.isArray(body.items?.data) || !Array.isArray(body.categoryCounts?.data)) return null;
          return {
            items: body.items,
            services: body.services,
            stores: body.stores,
            categoryCounts: body.categoryCounts,
          };
        } finally {
          clearTimeout(timer);
        }
      } catch {
        return null;
      }
    };

    const load = async () => {
      setCatalogLoading(true);
      const cached = await apiCache.getOrLoad('homepage:public:v6', async () => {
        return (await fetchViaSharedApi()) || (await fetchDirectFromSupabase());
      }, 30_000);
      if (!active) return;
      applyResults(cached.items, cached.services, cached.stores, cached.categoryCounts);
    };
    void load();
    return () => { active = false; };
  }, []);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const query = String(formData.get('q') || '').trim();
    if (searchScope === 'boutiques') navigate('/stores');
    else if (searchScope === 'ateliers') navigate('/repair-shops');
    else if (query) navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <PublicLayout>
      <div dir="ltr" lang="fr">
      <SEO
        title="Téléphones, smartphones et informatique au Maroc"
        description="Achetez et vendez des smartphones, iPhone, Samsung, ordinateurs, accessoires et pièces détachées au Maroc. Comparez les annonces et trouvez des vendeurs et réparateurs près de chez vous."
        canonical="/"
        keywords="annonces téléphones Maroc, smartphones occasion Maroc, acheter vendre téléphone Maroc, iPhone Samsung Xiaomi Maroc, ordinateurs occasion Maroc, pièces détachées téléphone, réparation téléphone Maroc, محلات إصلاح الهواتف, بيع الهواتف في المغرب, حواسيب مستعملة المغرب"
        structuredData={generateWebsiteSchema()}
      />
      {/* Hero — Design 1: clean, airy, stable */}
      <section className="home-hero relative overflow-hidden border-b border-[#EFEAE3] bg-[radial-gradient(700px_420px_at_88%_15%,#FBE9DC_0%,rgba(250,247,242,0)_72%),linear-gradient(180deg,#FAF7F2_0%,#FAF7F2_100%)]">
        <div className="container mx-auto grid items-center gap-8 px-4 pb-8 pt-7 sm:pt-9 md:px-6 md:pb-12 lg:grid-cols-[1.08fr_.92fr] lg:gap-12 lg:pb-14 lg:pt-14">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#F6D8C5] bg-[#FFF1E8] px-3.5 py-1.5 text-xs font-bold text-[#C44A18] sm:mb-5 sm:text-[13px]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#E05A24]" />
              La place de marché tech marocaine
            </div>
            <h1 className="mb-4 max-w-[40rem] font-grotesk text-[2.15rem] font-extrabold leading-[1.12] tracking-[-0.035em] text-[#102A43] sm:text-5xl lg:text-[3.5rem] xl:text-[3.8rem]">
              Téléphones, ordinateurs <span className="font-normal">&amp;</span> pièces{' '}
              <span className="whitespace-nowrap text-[#D9531E]">au Maroc.</span>
            </h1>
            <p className="mb-6 max-w-[36rem] text-sm leading-6 text-[#5A6672] sm:text-base sm:leading-7 lg:text-lg">
              Achetez et vendez vos appareils, trouvez la bonne pièce et contactez un atelier près de chez vous.
            </p>

            <form onSubmit={handleSearch} className="rounded-[20px] border border-[#EFEAE3] bg-white p-2.5 shadow-[0_14px_34px_rgba(16,42,67,0.08)] sm:p-3">
              <div className="mb-2 flex items-center gap-1.5 px-1" role="tablist" aria-label="Type de recherche">
                {([
                  { id: 'annonces', label: 'Annonces' },
                  { id: 'boutiques', label: 'Boutiques' },
                  { id: 'ateliers', label: 'Ateliers' },
                ] as const).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={searchScope === tab.id}
                    onClick={() => setSearchScope(tab.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm ${searchScope === tab.id ? 'bg-[#102A43] text-white' : 'text-[#6A7480] hover:bg-[#F6F3EE]'}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                {searchScope === 'annonces' ? (
                  <div className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-[#F7F5F1] px-3.5 ring-1 ring-[#ECE7DF] sm:bg-transparent sm:px-2 sm:ring-0">
                    <Search className="h-5 w-5 flex-shrink-0 text-[#8A94A0]" />
                    <Input name="q" aria-label="Rechercher une marque, un modèle ou une référence" placeholder="Marque, modèle ou référence…" className="h-full min-w-0 flex-1 border-0 bg-transparent px-0 text-sm text-[#102A43] shadow-none placeholder:text-[#8A94A0] focus-visible:ring-0 md:text-base" />
                    <span className="flex flex-shrink-0 items-center gap-1 border-l border-[#E2DDD4] pl-2.5 text-xs font-semibold text-[#5A6672]">
                      <MapPin className="h-3.5 w-3.5 text-[#D9531E]" />Maroc
                    </span>
                  </div>
                ) : (
                  <div className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-[#F7F5F1] px-4 text-xs font-medium text-[#5A6672] ring-1 ring-[#ECE7DF] sm:bg-transparent sm:px-3 sm:text-sm sm:ring-0">
                    {searchScope === 'boutiques' ? <Store className="h-5 w-5 flex-shrink-0 text-[#D9531E]" /> : <Wrench className="h-5 w-5 flex-shrink-0 text-[#D9531E]" />}
                    <span>{searchScope === 'boutiques' ? 'Parcourez le répertoire des boutiques au Maroc' : 'Trouvez un atelier de réparation par ville et quartier'}</span>
                  </div>
                )}
                <Button type="submit" className="h-12 flex-shrink-0 rounded-xl bg-[#D9531E] px-7 text-[15px] font-bold text-white shadow-none hover:bg-[#B94418]">{searchScope === 'boutiques' ? 'Voir les boutiques' : searchScope === 'ateliers' ? 'Trouver un atelier' : 'Rechercher'}</Button>
              </div>
            </form>

            <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs text-[#6A7480]">
              <span className="font-semibold">Recherches populaires :</span>
              {['iPhone', 'Samsung', 'PC portable', 'Écrans'].map(term => (
                <Link key={term} to={`/search?q=${encodeURIComponent(term)}`} className="rounded-full border border-[#E6E1D8] bg-white px-3 py-1 font-semibold text-[#102A43] transition-colors hover:border-[#D9531E]/40 hover:text-[#D9531E]">{term}</Link>
              ))}
            </div>

            {!catalogLoading && (platformStats.listings > 0 || platformStats.stores > 0 || platformStats.services > 0) && (
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-[#4C5864] sm:text-sm" aria-label="Inventaire public">
                {platformStats.listings > 0 && <span className="flex items-center gap-1.5"><Package className="h-4 w-4 text-[#D9531E]" /><strong className="text-[#102A43]">{platformStats.listings.toLocaleString('fr-MA')}</strong> annonces</span>}
                {platformStats.stores > 0 && <span className="flex items-center gap-1.5"><Store className="h-4 w-4 text-[#D9531E]" /><strong className="text-[#102A43]">{platformStats.stores.toLocaleString('fr-MA')}</strong> boutiques</span>}
                {platformStats.services > 0 && <span className="flex items-center gap-1.5"><Wrench className="h-4 w-4 text-[#102A43]" /><strong className="text-[#102A43]">{platformStats.services.toLocaleString('fr-MA')}</strong> services</span>}
              </div>
            )}

            <div className="mt-5 hidden flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#4C5864] sm:flex sm:text-sm">
              <span className="flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-[#1B8A5A]" />Boutiques référencées</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#D9531E]" />Partout au Maroc</span>
              <span className="flex items-center gap-1.5"><Wrench className="h-4 w-4 text-[#102A43]" />Ateliers de réparation</span>
            </div>
          </div>

          {/* Clean bento cards — no overlapping floating badge, desktop/tablet landscape only */}
          <div className="hidden w-full grid-cols-[1.12fr_1fr] grid-rows-2 gap-4 lg:grid">
            <Link to="/phones" className="group row-span-2 flex flex-col overflow-hidden rounded-[26px] bg-[#102A43] shadow-[0_18px_40px_rgba(16,42,67,0.14)]">
              <div className="relative h-[250px] overflow-hidden xl:h-[290px]">
                <img src="https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=1000&q=85" alt="Smartphone" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 flex-col justify-between p-5 text-white xl:p-6">
                <div>
                  <span className="text-[11px] font-bold tracking-[0.16em] text-[#F5A583]">SMARTPHONES</span>
                  <span className="mt-1 block text-xl font-extrabold xl:text-2xl">Trouvez le vôtre.</span>
                </div>
                <span className="mt-4 flex items-center justify-between text-sm font-semibold text-[#DCE4EC]">Voir les annonces <ArrowRight className="h-4 w-4 text-[#F5A583]" /></span>
              </div>
            </Link>
            <Link to="/computers" className="group flex flex-col overflow-hidden rounded-3xl border border-[#EDE7DE] bg-white shadow-sm transition-shadow hover:shadow-md">
              <div className="h-[132px] overflow-hidden bg-[#F4F1EB] xl:h-[148px]">
                <img src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=700&q=85" alt="Ordinateur portable" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 items-center justify-between gap-2 px-4 py-3 xl:px-5">
                <div><span className="block text-[11px] font-bold tracking-[0.1em] text-[#D9531E]">ORDINATEURS</span><span className="block text-base font-extrabold text-[#102A43] xl:text-lg">Le bon outil.</span></div>
                <ChevronRight className="h-5 w-5 flex-shrink-0 text-[#102A43]" />
              </div>
            </Link>
            <Link to="/phone-parts" className="group flex flex-col overflow-hidden rounded-3xl border border-[#EDE7DE] bg-white shadow-sm transition-shadow hover:shadow-md">
              <div className="h-[132px] overflow-hidden bg-[#F4F1EB] xl:h-[148px]">
                <img src="https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=85" alt="Composants électroniques" loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 items-center justify-between gap-2 px-4 py-3 xl:px-5">
                <div><span className="block text-[11px] font-bold tracking-[0.1em] text-[#D9531E]">PIÈCES & COMPOSANTS</span><span className="block text-base font-extrabold text-[#102A43] xl:text-lg">Réparez mieux.</span></div>
                <ChevronRight className="h-5 w-5 flex-shrink-0 text-[#102A43]" />
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="bg-white py-8 md:py-12">
        <div className="container mx-auto px-4">
          <div className="mb-5 flex items-end justify-between md:mb-6">
            <div>
              <h2 className="text-xl font-grotesk font-extrabold text-[#102A43] md:text-2xl">Catégories</h2>
              <p className="mt-1 text-xs text-[#7A8490] sm:text-sm">Parcourez directement par univers</p>
            </div>
            <Link to="/phones" className="flex items-center gap-1 text-xs font-bold text-[#D9531E] hover:underline sm:text-sm">Tout voir <ChevronRight className="h-4 w-4" /></Link>
          </div>
          <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {categories.map((category) => (
              <motion.div key={category.name} variants={fadeUp} className="h-full">
                <Link to={category.path} aria-label={`Explorer la catégorie ${category.name}`} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#EDE7DE] bg-white transition-shadow hover:shadow-md">
                  <div className="h-24 overflow-hidden bg-[#F4F1EB] sm:h-32">
                    <img src={category.image} alt={category.imageAlt} width={640} height={360} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  </div>
                  <div className="flex flex-1 items-center justify-between gap-2 px-3.5 py-3 text-left">
                    <div className="min-w-0">
                      <h3 className="font-grotesk text-xs font-bold leading-snug text-[#102A43] group-hover:text-[#D9531E] sm:text-sm md:text-base">{category.name}</h3>
                      <p className="mt-0.5 truncate text-[10px] text-[#8A94A0] sm:text-xs">{category.path === '/repair-shops' ? 'Ateliers par ville et quartier' : category.featuredOnly ? 'Consoles · PC · Jeux · Accessoires' : `${(categoryCounts[category.path] || 0).toLocaleString('fr-MA')} ${(categoryCounts[category.path] || 0) === 1 ? 'annonce' : 'annonces'}`}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-[#D9531E]" />
                  </div>
                </Link>
              </motion.div>
            ))}
            <motion.div variants={fadeUp} className="h-full">
              <Link to="/stores" aria-label="Explorer les boutiques" className="flex h-full flex-col justify-between rounded-2xl bg-[#102A43] p-4 text-white transition-transform hover:-translate-y-0.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><Store className="h-5 w-5 text-[#F5A583]" /></div>
                <div className="mt-6">
                  <div className="font-grotesk text-base font-extrabold sm:text-lg">{platformStats.stores > 0 ? `${platformStats.stores.toLocaleString('fr-MA')} boutiques` : 'Boutiques'}</div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#C6D3DF] sm:text-xs">Trouver une boutique <ArrowRight className="h-3.5 w-3.5 text-[#F5A583]" /></div>
                </div>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Advertiser inventory sits below categories so the hero stays focused */}
      <section className="bg-white pb-8">
        <div className="container mx-auto px-4">
          <AdBanner placement="homepage" showFallback />
        </div>
      </section>

      {/* Simple 3-step seller strip */}
      <section className="border-y border-[#EFEAE3] bg-[#FAF7F2] py-5">
        <div className="container mx-auto flex flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center">
          <span className="text-sm font-bold text-[#102A43]">Vendre votre appareil en toute simplicité :</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-[#5A6672] sm:text-sm">
            <span><strong className="text-[#D9531E]">1.</strong> Publiez vos photos</span><ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
            <span><strong className="text-[#D9531E]">2.</strong> Recevez les appels</span><ArrowRight className="hidden h-3.5 w-3.5 sm:block" />
            <span><strong className="text-[#D9531E]">3.</strong> Vendez près de chez vous</span>
          </div>
        </div>
      </section>

      {/* Featured Listings */}
      <section className="container mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl md:text-2xl font-grotesk font-bold text-[#17212B]">Annonces Récentes</h2>
            <p className="text-sm text-[#71808D] mt-1">Les dernières annonces publiées</p>
          </div>
          <Link to="/search"><Button variant="ghost" className="text-[#E67E22] hover:bg-[#E67E22]/10 gap-1 text-sm">Tout voir <ChevronRight className="h-4 w-4" /></Button></Link>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="col-span-full min-w-0 lg:col-span-3">
            {featuredListings.length > 0 ? <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
              <motion.div variants={fadeUp}><FeaturedListingCard listing={featuredListings[0]} /></motion.div>
              {featuredListings.slice(1).map((listing) => (
                <motion.div key={listing.id} variants={fadeUp}><ListingCard listing={listing} /></motion.div>
              ))}
            </motion.div> : <p className="rounded-xl border border-dashed border-[#D9D3C9] p-8 text-center text-sm text-[#71808D]">{catalogLoading ? 'Chargement des annonces...' : 'Les annonces approuvées apparaîtront ici dès leur publication. Consultez les catégories pour découvrir les rubriques disponibles.'}</p>}
          </div>
          <div className="space-y-6">
            <SidebarAd maxAds={2} />
            <div className="rounded-xl border border-[#E67E22]/20 bg-gradient-to-b from-[#E67E22]/10 to-transparent p-5">
              <h3 className="font-grotesk font-semibold text-[#17212B] text-sm mb-2">Vous vendez ?</h3>
              <p className="text-xs text-[#71808D] mb-4">Publiez votre annonce gratuitement et touchez des milliers d'acheteurs.</p>
              <Link to="/post-ad"><Button className="w-full bg-[#D65B2A] hover:bg-[#B94A20] text-white text-sm gap-1.5">Publier une Annonce <ArrowRight className="h-4 w-4" /></Button></Link>
            </div>
          </div>
        </div>
      </section>


      {/* Community */}
      <section className="container mx-auto px-4 py-12">
        <div className="text-center mb-8">
          <h2 className="text-xl md:text-2xl font-grotesk font-bold text-[#17212B]">Rejoignez Notre Communauté</h2>
          <p className="text-sm text-[#71808D] mt-1">Créez votre profil et commencez dès aujourd'hui</p>
        </div>
        <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {communityCards.map((card) => (
            <motion.div key={card.title} variants={fadeUp}>
              <Link to={card.link}>
                <div className="rounded-xl p-5 border border-[#E7E2D9] bg-white hover:border-[#E67E22]/40 hover:bg-[#F1EEE8] transition-all duration-200 group text-center h-full">
                  <div className={`w-12 h-12 rounded-xl ${card.color} flex items-center justify-center mx-auto mb-4`}><card.icon className="h-6 w-6" /></div>
                  <h3 className="font-grotesk font-semibold text-[#17212B] text-sm group-hover:text-[#E67E22] transition-colors">{card.title}</h3>
                  <p className="text-xs text-[#71808D] mt-1.5 leading-relaxed">{card.description}</p>
                  <p className="font-mono-jet text-sm font-semibold text-[#E67E22] mt-3">Créer un compte</p>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* Repair shops — use the same directory card pattern as the repair shops page */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 sm:p-6 md:p-8">
            <div className="mb-7 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-grotesk font-bold text-[#17212B] md:text-2xl">Ateliers de Réparation</h2>
                <p className="mt-1 text-sm text-[#71808D]">Découvrez les ateliers et leurs spécialités partout au Maroc</p>
              </div>
              <Link to="/repair-shops"><Button variant="ghost" className="gap-1 text-sm text-[#E67E22] hover:bg-[#E67E22]/10">Tout voir <ChevronRight className="h-4 w-4" /></Button></Link>
            </div>
            <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredRepairShops.length > 0 ? featuredRepairShops.map((shop) => (
                <motion.div key={shop.id} variants={fadeUp} className="h-full">
                  <RepairShopCard
                    shop={{ ...shop, whatsapp: null, website: null }}
                    labels={{
                      confirmed: 'Informations confirmées',
                      unconfirmed: 'Données à confirmer',
                      noImage: 'Aucune photo de l’atelier',
                      noDescription: 'Atelier spécialisé en réparation et maintenance.',
                      call: 'Appeler',
                      callUnavailable: 'Téléphone indisponible',
                      whatsapp: 'WhatsApp',
                      website: 'Site officiel',
                      map: 'Itinéraire',
                    }}
                  />
                </motion.div>
              )) : <p className="col-span-full rounded-xl border border-dashed border-[#D9D3C9] p-6 text-center text-sm text-[#71808D]">{catalogLoading ? 'Chargement des ateliers...' : 'Les ateliers apparaîtront ici après validation. Consultez le répertoire des réparateurs par ville et quartier.'}</p>}
            </motion.div>
          </div>
        </div>
      </section>

      {/* Top Stores */}
      <section className="container mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl md:text-2xl font-grotesk font-bold text-[#17212B]">Boutiques Populaires</h2>
            <p className="text-sm text-[#71808D] mt-1">Les meilleurs vendeurs de la plateforme</p>
          </div>
          <Link to="/stores"><Button variant="ghost" className="text-[#E67E22] hover:bg-[#E67E22]/10 gap-1 text-sm">Tout voir <ChevronRight className="h-4 w-4" /></Button></Link>
        </div>
        <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {topStores.length > 0 ? topStores.map((store) => (
            <motion.div key={store.id} variants={fadeUp}><StoreCard store={store} /></motion.div>
          )) : <p className="col-span-full rounded-xl border border-dashed border-[#D9D3C9] p-6 text-center text-sm text-[#71808D]">{catalogLoading ? 'Chargement des boutiques...' : 'Les boutiques publiées apparaîtront ici après validation. Parcourez le répertoire des vendeurs et leurs informations publiques.'}</p>}
        </motion.div>
      </section>

      {/* Trust Signals */}
      <section className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Shield, label: 'Vendeurs Vérifiés', desc: 'Profils authentiques' },
            { icon: Clock, label: 'Réponse Rapide', desc: 'Contactez en 1 clic' },
            { icon: Star, label: 'Avis Clients', desc: 'Évaluations réelles' },
            { icon: MapPin, label: 'Proximité', desc: 'Trouvez près de vous' },
          ].map((item, i) => (
            <motion.div key={item.label} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="text-center p-4 md:p-5 rounded-xl border border-[#ECE8E0] bg-white">
              <item.icon className="h-6 w-6 text-[#E67E22] mx-auto mb-2" />
              <h4 className="font-grotesk font-semibold text-[#17212B] text-xs md:text-sm">{item.label}</h4>
              <p className="text-[10px] md:text-xs text-[#71808D] mt-0.5">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <FooterAd />
      <FeedbackWidget />
      </div>
    </PublicLayout>
  );
}
