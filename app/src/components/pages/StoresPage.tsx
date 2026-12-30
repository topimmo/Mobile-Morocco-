import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { StoreCard, type StoreCardData } from '@/components/cards';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { apiCache } from '@/lib/cache';
import { getPublicListingImageUrl } from "@/lib/publicListingImages";

const INITIAL_VISIBLE_STORES = 24;
const STORES_PAGE_SIZE = 24;
const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

export function StoresPage() {
  const [stores, setStores] = useState<StoreCardData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCityId, setSelectedCityId] = useState('');
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_STORES);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const cacheKey = 'homepage:stores:v4:' + [selectedCityId || 'all', selectedNeighborhoodId || 'all'].join(':');
        const { stores: storeRows, productsByStore } = await apiCache.getOrLoad(cacheKey, async () => {
          let storeQuery = supabase.from('stores').select('id,slug,name_ar,name_fr,store_type,address_fr,status,directory_verification_status,rating_avg,rating_count,city_id,neighborhood_id,neighborhood_custom,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)').eq('status', 'approved');
          if (selectedCityId) storeQuery = storeQuery.eq('city_id', selectedCityId);
          if (selectedNeighborhoodId) storeQuery = storeQuery.eq('neighborhood_id', selectedNeighborhoodId);
          const storeResult = await storeQuery.order('created_at', { ascending: false }).limit(500);
          if (storeResult.error) throw storeResult.error;
          const storeIds = (storeResult.data || []).map(store => store.id);
          const productResult = storeIds.length
            ? await supabase.from('items').select('id,store_id,title_ar,title_fr,price,images:item_images(image_url),store:stores!inner(directory_verification_status)').eq('status', 'approved').in('store_id', storeIds).eq('store.directory_verification_status', 'owner_confirmed').order('created_at', { ascending: false }).limit(500)
            : { data: [], error: null };
          if (productResult.error) throw productResult.error;
          const productsByStore = new Map<string, { id: string; title: string; price: number | null; image: string }[]>();
          (productResult.data || []).forEach(item => {
            const image = getPublicListingImageUrl(item.images);
            if (!image) return;
            const product = { id: item.id, title: item.title_fr || item.title_ar, price: item.price == null ? null : Number(item.price), image };
            const storeProducts = productsByStore.get(item.store_id) || [];
            storeProducts.push(product);
            if (!productsByStore.has(item.store_id)) productsByStore.set(item.store_id, storeProducts);
          });
          return { stores: storeResult.data || [], productsByStore: Array.from(productsByStore.entries()) };
        }, 30_000);
        if (!active) return;
        const productsByStoreMap = new Map<string, { id: string; title: string; price: number | null; image: string }[]>(productsByStore || []);
        const mapped: StoreCardData[] = (storeRows || []).map(store => {
          const images = [...(store.images || [])].filter(image => image.image_url?.includes('/storage/v1/object/public/store-images/') && image.alt_text_ar !== 'صورة الملف الشخصي').sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
          return {
            id: store.id,
            slug: store.slug || store.id,
            name: store.name_fr || store.name_ar,
            logo: images[0]?.image_url || '',
            type: store.store_type === 'individual' ? 'Particulier' : 'Magasin professionnel',
            location: [store.city?.name_fr, store.neighborhood?.name || store.neighborhood_custom].filter((part, index, parts) => Boolean(part) && parts.indexOf(part) === index).join(' · ') || store.address_fr || 'Maroc',
            rating: store.rating_avg || 0,
            reviews: store.rating_count || 0,
            listings: productsByStoreMap.get(store.id)?.length || 0,
            products: productsByStoreMap.get(store.id) || [],
            verificationStatus: store.directory_verification_status,
            verified: store.directory_verification_status === 'owner_confirmed',
          };
        });
        setStores(mapped);
      } catch (error) {
        if (!active) return;
        console.error('Public stores load failed:', error);
        setStores([]);
        setLoadError(true);
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [selectedCityId, selectedNeighborhoodId]);

  const filteredStores = useMemo(() => stores.filter(store =>
    (!searchTerm.trim() || store.name.toLowerCase().includes(searchTerm.trim().toLowerCase()))
  ), [stores, searchTerm]);
  const visibleStores = filteredStores.slice(0, visibleCount);

  return (
    <PublicLayout>
      <div dir="ltr" lang="fr">
      <SEO
        title="Boutiques de téléphonie et informatique au Maroc"
        description="Découvrez les boutiques et vendeurs référencés au Maroc, consultez leurs profils et leurs annonces avec photos réelles."
        canonical="/stores"
      />
      <div className="border-b border-[#E7E2D9]">
        <div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]">
          <Link to="/" className="hover:text-[#B95120] transition-colors">Accueil</Link><ChevronRight className="h-3 w-3" /><span className="text-[#17212B]">Boutiques</span>
        </div>
      </div>
      <section className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div><h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">Toutes les boutiques</h1><p className="text-sm text-[#687482] mt-1">{loading ? 'Chargement...' : `${stores.length} fiches de boutiques · ${stores.filter(store => store.verificationStatus === 'owner_confirmed').length} confirmées par les commerçants`}</p></div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" /><Input value={searchTerm} onChange={event => { setSearchTerm(event.target.value); setVisibleCount(INITIAL_VISIBLE_STORES); }} placeholder="Rechercher une boutique..." className="pl-10 h-10 bg-white border-[#E7E2D9] text-sm" /></div>
            <div className="w-full md:w-56"><CitySelector value={selectedCityId || undefined} onChange={(value) => { setSelectedCityId(value); setSelectedNeighborhoodId(''); setVisibleCount(INITIAL_VISIBLE_STORES); }} language="fr" /></div>
            {selectedCityId && <div className="w-full md:w-56"><NeighborhoodAutocomplete cityId={selectedCityId} value={selectedNeighborhoodId || undefined} onChange={(value) => { setSelectedNeighborhoodId(value); setVisibleCount(INITIAL_VISIBLE_STORES); }} language="fr" /></div>}
          </div>
        </div>
      </section>
      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Chargement des boutiques...</div>
        : loadError ? <p className="py-12 text-center text-sm text-red-600">Impossible de charger les boutiques. Veuillez réessayer.</p>
        : filteredStores.length > 0 ? <>
          <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{visibleStores.map(store => <motion.div key={store.id} variants={fadeUp}><StoreCard store={store} /></motion.div>)}</motion.div>
          {visibleStores.length < filteredStores.length && <div className="mt-8 flex justify-center"><Button variant="outline" onClick={() => setVisibleCount(current => Math.min(current + STORES_PAGE_SIZE, filteredStores.length))}>Afficher {Math.min(STORES_PAGE_SIZE, filteredStores.length - visibleStores.length)} boutiques supplémentaires</Button></div>}
        </>
        : <EmptyState type="stores" />}
      </section>
      </div>
    </PublicLayout>
  );
}
