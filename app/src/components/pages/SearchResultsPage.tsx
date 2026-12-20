import { useEffect, useState } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, X, Phone, MessageCircle, RefreshCw, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { ListingCard, type ListingCardData } from '@/components/cards';
import { EmptyState } from '@/components/shared';
import { AdBanner, SidebarAd, FooterAd } from '@/components/ads';
import { supabase } from '@/lib/supabase/client';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { SEO } from '@/components/SEO';
import { getPublicListingImageUrl } from "@/lib/publicListingImages";

type ServiceResult = {
  id: string;
  title: string;
  description: string;
  provider: string;
  location: string;
  price: string;
  phone: string | null;
  whatsapp: string | null;
};

const suggestedSearches = ['Gaming', 'PlayStation 5', 'Xbox', 'Nintendo Switch', 'PC Gaming', 'Réparation écran'];

export function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const query = searchParams.get('q') || (location.pathname === '/gaming' ? 'gaming' : '');
  const [searchQuery, setSearchQuery] = useState(query);
  const [items, setItems] = useState<ListingCardData[]>([]);
  const [services, setServices] = useState<ServiceResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [cityId, setCityId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');

  useEffect(() => { setSearchQuery(query); }, [query]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      const safeQuery = query.trim().replace(/[^a-zA-Z0-9\u0600-\u06FF\s-]/g, ' ').replace(/\s+/g, ' ').slice(0, 80);
      let itemQuery = supabase.from('items').select('id,title_ar,title_fr,price,condition,created_at,view_count,city_id,neighborhood_id,neighborhood_custom,phone,images:item_images(image_url),store:stores!inner(name_ar,name_fr,store_type,phone,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)').eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed');
      let serviceQuery = supabase.from('repair_services').select('id,service_name_ar,service_name_fr,description_ar,description_fr,price,price_on_request,phone,whatsapp,city_id,neighborhood_id,neighborhood_custom,store:stores!inner(name_ar,name_fr,phone,whatsapp,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)').eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed');
      if (cityId) { itemQuery = itemQuery.eq('city_id', cityId); serviceQuery = serviceQuery.eq('city_id', cityId); }
      if (neighborhoodId) { itemQuery = itemQuery.eq('neighborhood_id', neighborhoodId); serviceQuery = serviceQuery.eq('neighborhood_id', neighborhoodId); }
      if (/^(gaming|jeux? video|jeux? vidéos?)$/i.test(safeQuery)) {
        // Gaming is a cross-category discovery page: consoles, PC components,
        // games, peripherals and repair services share existing catalogue types.
        const gamingTerms = ['gaming', 'PlayStation', 'PS5', 'PS4', 'Xbox', 'Nintendo', 'Switch', 'console', 'manette', 'joystick', 'carte graphique', 'GeForce', 'Radeon', 'RTX', 'gaming PC', 'gamer', 'jeu vidéo', 'jeux vidéo', 'casque gaming', 'clavier gaming', 'بلايستيشن', 'بلاي ستيشن', 'إكس بوكس', 'نينتندو', 'ألعاب إلكترونية', 'ألعاب الفيديو', 'يد تحكم', 'كارت شاشة'];
        const itemFields = ['title_fr', 'title_ar', 'description_fr', 'description_ar', 'brand', 'model'];
        itemQuery = itemQuery.or(gamingTerms.flatMap(term => itemFields.map(field => `${field}.ilike.%${term}%`)).join(','));
        const serviceTerms = ['gaming', 'PlayStation', 'PS5', 'PS4', 'Xbox', 'Nintendo', 'console', 'manette', 'بلايستيشن', 'إكس بوكس', 'نينتندو', 'صيانة أجهزة الألعاب'];
        const serviceFields = ['service_name_fr', 'service_name_ar', 'description_fr', 'description_ar'];
        serviceQuery = serviceQuery.or(serviceTerms.flatMap(term => serviceFields.map(field => `${field}.ilike.%${term}%`)).join(','));
      } else if (safeQuery) {
        const pattern = '%' + safeQuery + '%';
        itemQuery = itemQuery.or('title_fr.ilike.' + pattern + ',title_ar.ilike.' + pattern + ',description_fr.ilike.' + pattern + ',description_ar.ilike.' + pattern + ',brand.ilike.' + pattern + ',model.ilike.' + pattern);
        serviceQuery = serviceQuery.or('service_name_fr.ilike.' + pattern + ',service_name_ar.ilike.' + pattern + ',description_fr.ilike.' + pattern + ',description_ar.ilike.' + pattern);
      }
      const [itemResult, serviceResult] = await Promise.all([
        itemQuery.order('created_at', { ascending: false }).limit(100),
        serviceQuery.order('created_at', { ascending: false }).limit(50),
      ]);
      if (!active) return;
      if (itemResult.error || serviceResult.error) {
        console.error('Search results load failed:', itemResult.error || serviceResult.error);
        setLoadError(true);
      }
      setItems((itemResult.data || []).map(item => ({
        id: item.id,
        title: item.title_fr || item.title_ar,
        price: item.price ?? 0,
        condition: item.condition === 'new' ? 'Neuf' : item.condition === 'refurbished' ? 'Reconditionné' : 'Occasion',
        image: getPublicListingImageUrl(item.images),
        location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
        seller: item.store?.name_fr || item.store?.name_ar || 'Vendeur',
        sellerType: item.store?.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
        phone: item.phone || item.store?.phone || null,
        views: item.view_count || 0,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
      })));
      setServices((serviceResult.data || []).map(service => ({
        id: service.id,
        title: service.service_name_fr || service.service_name_ar,
        description: service.description_fr || service.description_ar || '',
        provider: service.store?.name_fr || service.store?.name_ar || 'Prestataire',
        location: [service.city?.name_fr, service.neighborhood?.name || service.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
        price: service.price_on_request || service.price == null ? 'Prix sur demande' : service.price.toLocaleString('fr-MA') + ' MAD',
        phone: service.phone || service.store?.phone || null,
        whatsapp: service.whatsapp || service.store?.whatsapp || null,
      })));
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [query, cityId, neighborhoodId]);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const term = searchQuery.trim();
    setSearchParams(term ? { q: term } : {});
  };

  return (
    <PublicLayout>
      <SEO title="Recherche d’annonces" description="Recherchez des téléphones, ordinateurs, pièces détachées et services au Maroc sur Mobile Morocco." canonical="/search" noindex />
      {location.pathname === '/gaming' && <SEO title="Gaming au Maroc — Consoles, PC, jeux et accessoires" description="Découvrez les consoles PlayStation, Xbox et Nintendo, les PC Gaming, jeux vidéo, composants, accessoires et services de réparation au Maroc." canonical="/gaming" />}
      <section className="border-b border-[#E7E2D9]"><div className="container mx-auto px-4 py-6">
        <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-3 items-center">
          <div className="relative flex-1 w-full"><Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-[#687482]" /><Input value={searchQuery} onChange={event => setSearchQuery(event.target.value)} placeholder="Rechercher un produit ou service..." className="pl-12 h-12 bg-white border-[#E7E2D9] text-base" />{searchQuery && <button type="button" onClick={() => setSearchQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-[#F1EEE8] rounded-full" aria-label="Effacer la recherche"><X className="h-4 w-4 text-[#687482]" /></button>}</div>
          <Button type="submit" className="h-12 px-6 bg-[#D65B2A] hover:bg-[#B94A20] text-[#17212B]"><Search className="h-4 w-4 mr-2" />Rechercher</Button>
        </form>
        <div className="flex flex-wrap gap-2 mt-4"><span className="text-xs text-[#687482]">Suggestions:</span>{suggestedSearches.map(term => <button key={term} type="button" onClick={() => setSearchQuery(term)} className="px-3 py-1 text-xs rounded-full bg-white text-[#687482] hover:bg-[#F1EEE8] hover:text-[#17212B] transition-colors">{term}</button>)}</div>
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <div className="w-full sm:w-64"><CitySelector value={cityId || undefined} onChange={(value) => { setCityId(value); setNeighborhoodId(''); }} language="fr" /></div>
          {cityId && <div className="w-full sm:w-64"><NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={setNeighborhoodId} language="fr" /></div>}
        </div>
      </div></section>
      <section className="container mx-auto px-4 py-4"><AdBanner placement="search" /></section>
      <section className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="col-span-full min-w-0 space-y-8 lg:col-span-3">
            <div><div className="flex items-center justify-between mb-5 gap-3"><h2 className="text-lg font-grotesk font-semibold text-[#17212B]">Produits {query && <>pour "<span className="text-[#D65B2A]">{query}</span>"</>}</h2><span className="text-xs text-[#687482]">{items.length} annonces</span></div>
              {loading ? <p className="py-8 text-center text-sm text-muted-foreground"><RefreshCw className="inline h-4 w-4 animate-spin mr-2" />Recherche en cours...</p>
              : loadError && items.length === 0 ? <p className="py-8 text-center text-sm text-red-600">Impossible de charger les résultats. Veuillez réessayer.</p>
              : items.length ? <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">{items.map(item => <ListingCard key={item.id} listing={item} />)}</motion.div> : <EmptyState type="search" />}
            </div>
            {services.length > 0 && <div><div className="flex items-center justify-between mb-5"><h2 className="text-lg font-grotesk font-semibold text-[#17212B]">Services de réparation</h2><Badge variant="secondary">{services.length} services</Badge></div><div className="grid grid-cols-1 md:grid-cols-2 gap-4">{services.map(service => {
              const whatsappNumber = service.whatsapp?.replace(/\D/g, '').replace(/^0/, '212');
              return <article key={service.id} className="rounded-xl border border-[#E7E2D9] bg-white p-4 space-y-3"><div className="flex items-start gap-3"><Wrench className="h-5 w-5 text-[#D65B2A] mt-1" /><div className="min-w-0 flex-1"><h3 className="font-semibold">{service.title}</h3><p className="text-xs text-muted-foreground mt-1">{service.provider} · {service.location}</p></div></div><p className="text-sm text-muted-foreground">{service.description}</p><div className="flex items-center justify-between gap-3"><span className="font-semibold text-primary">{service.price}</span><div className="flex gap-2">{service.phone && <a href={'tel:' + service.phone} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'phone' }); }} aria-label="Appeler"><Phone className="h-4 w-4 text-green-700" /></a>}{whatsappNumber && <a href={'https://wa.me/' + whatsappNumber} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle className="h-4 w-4 text-green-700" /></a>}</div></div></article>;
            })}</div></div>}
          </div>
          <aside className="space-y-6"><div className="rounded-xl p-4 border border-[#E7E2D9] bg-white"><h3 className="font-grotesk font-semibold text-[#17212B] text-sm mb-3">Recherches associées</h3><div className="space-y-1.5">{['iPhone 15 Pro Max', 'iPhone 14', 'Réparation iPhone', 'Coque iPhone', 'Écran iPhone'].map(term => <button key={term} type="button" onClick={() => { setSearchQuery(term); setSearchParams({ q: term }); }} className="flex items-center gap-2 w-full text-left px-3 py-2 text-xs rounded-lg text-[#687482] hover:bg-white hover:text-[#17212B] transition-colors"><Search className="h-3 w-3 text-[#687482]" />{term}</button>)}</div></div><SidebarAd maxAds={2} /></aside>
        </div>
      </section>
      <section className="container mx-auto px-4 py-6"><FooterAd /></section>
    </PublicLayout>
  );
}
