import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Search, ChevronRight, Star, MapPin, Wrench, Store,
  Smartphone, Settings, Package, Monitor, Cpu, HardDrive, Gamepad2,
  ArrowRight, Shield, Clock, MessageCircle, Zap
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PublicLayout } from '@/components/layout';
import { ListingCard, FeaturedListingCard, StoreCard, type ListingCardData, type StoreCardData } from '@/components/cards';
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
  { name: 'Réparation', icon: Wrench, path: '/repair/phones', color: 'from-red-500/20 to-red-600/10', itemType: 'service', featuredOnly: false, image: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=640&q=68', imageAlt: 'Technicien en réparation électronique' },
];

const communityCards = [
  { title: 'Vendeurs', description: 'Publiez vos produits et touchez des milliers d\'acheteurs.', icon: Store, color: 'bg-green-500/15 text-green-400', link: '/register' },
  { title: 'Techniciens', description: 'Proposez vos services de réparation et trouvez des clients.', icon: Wrench, color: 'bg-blue-500/15 text-blue-400', link: '/register' },
  { title: 'Ateliers de réparation', description: 'Présentez votre atelier et accueillez de nouveaux clients.', icon: Wrench, color: 'bg-purple-500/15 text-purple-400', link: '/register' },
  { title: 'Annonceurs', description: 'Atteignez votre audience avec des publicités ciblées.', icon: Zap, color: 'bg-orange-500/15 text-orange-400', link: '/register' },
  { title: 'Visiteurs', description: 'Explorez les annonces, comparez les appareils et contactez les vendeurs.', icon: Smartphone, color: 'bg-cyan-500/15 text-cyan-400', link: '/register' },
];

type FeaturedService = {
  id: string;
  title: string;
  provider: string;
  location: string;
  rating: number;
  reviews: number;
  price: string;
  image: string;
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
  const [featuredServices, setFeaturedServices] = useState<FeaturedService[]>([]);
  const [topStores, setTopStores] = useState<StoreCardData[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [platformStats, setPlatformStats] = useState({ listings: 0, stores: 0, services: 0 });

  useEffect(() => {
    let active = true;
    const load = async () => {
      setCatalogLoading(true);
      const countableCategories = categories.filter(category => !category.featuredOnly && category.itemType !== 'service');
      const [itemsResult, servicesResult, storesResult, categoryCountsResult] = await apiCache.getOrLoad('homepage:public:v6', async () => {
        const db = supabase as any;
        return Promise.all([
          supabase.from('items').select('id,store_id,item_type,title_ar,title_fr,price,condition,created_at,view_count,city_id,neighborhood_id,neighborhood_custom,phone,images:item_images(image_url),store:stores!inner(id,name_fr,name_ar,store_type,phone,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)', { count: 'exact' }).eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed').order('created_at', { ascending: false }).limit(40),
          supabase.from('repair_services').select('id,service_name_ar,service_name_fr,price,price_on_request,neighborhood_custom,store:stores!inner(name_fr,name_ar,status,rating_avg,rating_count,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)', { count: 'exact' }).eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed').order('created_at', { ascending: false }).limit(6),
          supabase.from('stores').select('id,name_ar,name_fr,store_type,address_fr,neighborhood_custom,status,directory_verification_status,rating_avg,rating_count,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)', { count: 'exact' }).eq('status', 'approved').order('directory_verification_status', { ascending: true }).order('created_at', { ascending: false }).limit(6),
          db.rpc('get_public_homepage_category_counts'),
        ]);
      }, 30_000);
      if (!active) return;
      if (itemsResult.error) console.error('Homepage products load failed:', itemsResult.error);
      if (servicesResult.error) console.error('Homepage services load failed:', servicesResult.error);
      if (storesResult.error) console.error('Homepage stores load failed:', storesResult.error);

      const realPhotoItems = (itemsResult.data || []).map(item => ({ ...item, realPhoto: getPublicListingImageUrl(item.images) })).filter(item => item.realPhoto).slice(0, 6);
      setFeaturedListings(realPhotoItems.map(item => ({
        id: item.id,
        title: item.title_fr || item.title_ar,
        price: item.price ?? 0,
        condition: item.condition === 'new' ? 'Neuf' : item.condition === 'refurbished' ? 'Reconditionné' : 'Occasion',
        image: item.realPhoto,
        location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
        phone: item.phone || item.store?.phone || null,
        seller: item.store?.name_fr || item.store?.name_ar || 'Vendeur',
        sellerType: item.store?.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
        views: item.view_count || 0,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
      })));
      setFeaturedServices((servicesResult.data || []).slice(0, 3).map(service => ({
        id: service.id,
        title: service.service_name_fr || service.service_name_ar,
        provider: service.store?.name_fr || service.store?.name_ar || 'Prestataire',
        location: [service.city?.name_fr, service.neighborhood?.name || service.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
        rating: service.store?.rating_avg || 0,
        reviews: service.store?.rating_count || 0,
        price: service.price_on_request || service.price == null ? 'Prix sur demande' : `À partir de ${service.price.toLocaleString('fr-MA')} MAD`,
        image: '',
      })));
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
      counts['/repair/phones'] = servicesResult.count ?? servicesResult.data?.length ?? 0;
      setCategoryCounts(counts);
      setPlatformStats({
        listings: itemsResult.count ?? realPhotoItems.length,
        stores: storesResult.count ?? storesResult.data?.length ?? 0,
        services: servicesResult.count ?? servicesResult.data?.length ?? 0,
      });
      setCatalogLoading(false);
    };
    void load();
    return () => { active = false; };
  }, []);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const query = String(formData.get('q') || '').trim();
    if (query) navigate(`/search?q=${encodeURIComponent(query)}`);
  };

  return (
    <PublicLayout>
      <SEO
        title="Téléphones, smartphones et informatique au Maroc"
        description="Achetez et vendez des smartphones, iPhone, Samsung, ordinateurs, accessoires et pièces détachées au Maroc. Comparez les annonces et trouvez des vendeurs et réparateurs près de chez vous."
        canonical="/"
        keywords="annonces téléphones Maroc, smartphones occasion Maroc, acheter vendre téléphone Maroc, iPhone Samsung Xiaomi Maroc, ordinateurs occasion Maroc, pièces détachées téléphone, réparation téléphone Maroc, محلات إصلاح الهواتف, بيع الهواتف في المغرب, حواسيب مستعملة المغرب"
        structuredData={generateWebsiteSchema()}
      />
      {/* Reserved sponsored banner at the top of the homepage */}
      <section className="container mx-auto px-4 pt-5"><AdBanner placement="homepage" /></section>

      {/* Brand-led marketplace introduction */}
      <section className="home-hero relative overflow-hidden bg-[#F7F5F0]">
        <div className="absolute -right-24 -top-28 h-96 w-96 rounded-full bg-[#E67E22]/[0.08] blur-3xl" />
        <div className="absolute -bottom-32 left-0 h-80 w-80 rounded-full bg-[#174A3A]/[0.06] blur-3xl" />
        <div className="container relative mx-auto grid items-center gap-12 px-4 py-16 md:grid-cols-[1.08fr_.92fr] md:py-24">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#E67E22]/20 bg-white px-4 py-2 text-xs font-semibold tracking-[0.12em] text-[#B95120]">
              <span className="h-2 w-2 rounded-full bg-[#E67E22]" /> LE MARCHÉ TECH AU MAROC
            </div>
            <h1 className="mb-6 font-grotesk text-4xl font-bold leading-[1.08] tracking-tight text-[#17212B] sm:text-5xl md:text-6xl">
              La tech au Maroc.
              <span className="mt-2 block text-[#D65B2A]">En mieux.</span>
            </h1>
            <p className="mb-8 max-w-xl text-base leading-8 text-[#596675] md:text-lg">
              Comparez, découvrez et achetez vos téléphones, ordinateurs et pièces auprès de vendeurs de confiance partout au Maroc.
            </p>
            <form className="flex max-w-2xl flex-col gap-2 rounded-2xl border border-[#E7E2D9] bg-white p-2 shadow-[0_16px_48px_rgba(23,33,43,0.08)] sm:flex-row" onSubmit={handleSearch}>
              <div className="relative min-w-0 flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#89929B]" />
                <Input name="q" required placeholder="Marque, modèle ou référence…" className="h-12 border-0 bg-transparent pl-12 text-sm text-[#17212B] shadow-none placeholder:text-[#89929B] focus-visible:ring-0 md:h-14 md:text-base" />
              </div>
              <Button className="h-12 rounded-xl bg-[#D65B2A] px-7 text-white shadow-none hover:bg-[#B94A20] md:h-14">Rechercher</Button>
            </form>
            {!catalogLoading && (platformStats.listings > 0 || platformStats.stores > 0 || platformStats.services > 0) && (
              <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 text-sm text-[#687482]" aria-label="Inventaire public">
                {platformStats.listings > 0 && <span className="flex items-center gap-2"><Package className="h-4 w-4 text-[#D65B2A]" /> <strong className="text-[#17212B]">{platformStats.listings.toLocaleString('fr-MA')}</strong> annonces</span>}
                {platformStats.stores > 0 && <span className="flex items-center gap-2"><Store className="h-4 w-4 text-[#D65B2A]" /> <strong className="text-[#17212B]">{platformStats.stores.toLocaleString('fr-MA')}</strong> boutiques</span>}
                {platformStats.services > 0 && <span className="flex items-center gap-2"><Wrench className="h-4 w-4 text-[#D65B2A]" /> <strong className="text-[#17212B]">{platformStats.services.toLocaleString('fr-MA')}</strong> services</span>}
              </div>
            )}
          </div>
          <div className="relative mx-auto w-full max-w-[540px]">
            <div className="rounded-[2rem] bg-[#172B3A] p-5 shadow-[0_28px_70px_rgba(23,43,58,0.2)] md:p-7">
              <div className="mb-5 flex items-center justify-between text-xs font-semibold tracking-[0.16em] text-white/75">
                <span>À DÉCOUVRIR</span><span className="rounded-full border border-white/20 px-3 py-1 text-white/85">MAROC</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-h-56 flex-col justify-between rounded-2xl bg-[#F4F0E8] p-5">
                  <Smartphone className="h-8 w-8 text-[#D65B2A]" />
                  <div><p className="text-xs text-[#77818B]">SMARTPHONES</p><p className="mt-1 text-lg font-bold text-[#17212B]">Le bon modèle.</p></div>
                </div>
                <div className="mt-8 flex min-h-56 flex-col justify-between rounded-2xl bg-[#DCE7E0] p-5">
                  <Monitor className="h-8 w-8 text-[#174A3A]" />
                  <div><p className="text-xs text-[#64766C]">ORDINATEURS</p><p className="mt-1 text-lg font-bold text-[#17212B]">Le bon outil.</p></div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-[#E7E2D9] bg-[#F4F0E8] px-4 py-3 text-sm text-[#17212B]">
                <span>Comparer jusqu’à 3 appareils</span><ArrowRight className="h-4 w-4 text-[#F28A58]" />
              </div>
            </div>
            <div className="absolute -bottom-5 -left-4 hidden rounded-xl border border-[#E7E2D9] bg-white px-4 py-3 shadow-lg sm:block">
              <p className="text-xs text-[#74808C]">Une plateforme</p><p className="text-sm font-bold text-[#17212B]">Pensée pour le Maroc</p>
            </div>
          </div>
        </div>
      </section>
      {/* Categories */}
      <section className="container mx-auto px-4 py-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-xl md:text-2xl font-grotesk font-bold text-[#17212B]">Catégories</h2>
            <p className="text-sm text-[#71808D] mt-1">Parcourez par catégorie</p>
          </div>
          <Link to="/phones"><Button variant="ghost" className="text-[#E67E22] hover:bg-[#E67E22]/10 gap-1 text-sm">Tout voir <ChevronRight className="h-4 w-4" /></Button></Link>
        </div>
        <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 gap-3 md:gap-5">
          {categories.map((category) => (
            <motion.div key={category.name} variants={fadeUp} className="h-full">
              <Link to={category.path} aria-label={`Explorer la catégorie ${category.name}`} className="block h-full">
                <div className="h-full overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-[#E67E22]/50 hover:shadow-lg group">
                  <div className="relative h-28 sm:h-36 md:h-40 overflow-hidden bg-[#F1EEE8]">
                    <img src={category.image} alt={category.imageAlt} width={640} height={360} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#17212B]/55 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-[#17212B] shadow-sm">
                      <category.icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="flex min-h-[88px] flex-col justify-center p-3 sm:p-4 text-center">
                    <h3 className="font-grotesk font-semibold leading-snug text-[#17212B] text-xs sm:text-sm md:text-base group-hover:text-[#D65B2A] transition-colors">{category.name}</h3>
                    <p className="font-mono-jet text-[10px] sm:text-xs text-[#71808D] mt-1.5">{category.featuredOnly ? 'Consoles · PC · Jeux · Accessoires' : catalogLoading ? 'Chargement…' : (categoryCounts[category.path] || 0) > 0 ? `${categoryCounts[category.path].toLocaleString('fr-MA')} annonces` : 'Explorer la catégorie'}</p>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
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

      {/* Services */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="rounded-2xl bg-gradient-to-br from-white/[0.03] to-white/[0.01] border border-[#E7E2D9] p-6 md:p-8">
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-xl md:text-2xl font-grotesk font-bold text-[#17212B]">Services de Réparation</h2>
                <p className="text-sm text-[#71808D] mt-1">Trouvez un technicien près de chez vous</p>
              </div>
              <Link to="/repair/phones"><Button variant="ghost" className="text-[#E67E22] hover:bg-[#E67E22]/10 gap-1 text-sm">Tout voir <ChevronRight className="h-4 w-4" /></Button></Link>
            </div>
            <motion.div variants={stagger} initial="hidden" whileInView="visible" viewport={{ once: true, margin: '-50px' }} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {featuredServices.length > 0 ? featuredServices.map((service) => (
                <motion.div key={service.id} variants={fadeUp}>
                  <div className="rounded-xl border border-[#E7E2D9] bg-white overflow-hidden group hover:border-[#E67E22]/40 transition-all duration-200">
                    <div className="relative flex h-40 items-center justify-center overflow-hidden bg-[#F1EEE8] text-[#A5AAA8]">
                      {service.image ? <img src={service.image} alt={service.title} loading="lazy" className="w-full h-full object-cover" /> : <Wrench className="h-10 w-10" aria-label="Photo du service non fournie" />}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute bottom-3 left-3"><Badge className="bg-[#E67E22] text-[#17212B] text-[10px]"><Wrench className="h-3 w-3 mr-1" />Service</Badge></div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold text-sm text-[#17212B] group-hover:text-[#E67E22] transition-colors">{service.title}</h3>
                      <div className="flex items-center gap-2 mt-2 text-xs text-[#71808D]"><Shield className="h-3 w-3 text-[#00D9FF]" /><span>{service.provider}</span></div>
                      <div className="flex items-center gap-3 mt-2 text-xs text-[#71808D]">
                        <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{service.location}</span>
                        <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{service.rating} ({service.reviews})</span>
                      </div>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#ECE8E0]">
                        <span className="font-mono-jet text-sm font-bold text-[#E67E22]">{service.price}</span>
                        <Link to="/services"><Button size="sm" variant="ghost" className="text-[#E67E22] hover:bg-[#E67E22]/10 text-xs h-7"><MessageCircle className="h-3.5 w-3.5 mr-1" />Voir le service</Button></Link>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )) : <p className="col-span-full rounded-xl border border-dashed border-[#D9D3C9] p-6 text-center text-sm text-[#71808D]">{catalogLoading ? 'Chargement des services...' : 'Les services publiés apparaîtront ici après validation. Consultez le répertoire des réparateurs par ville et spécialité.'}</p>}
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
    </PublicLayout>
  );
}
