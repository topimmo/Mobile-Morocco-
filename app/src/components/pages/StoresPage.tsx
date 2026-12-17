import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { PublicLayout } from '@/components/layout';
import { StoreCard, type StoreCardData } from '@/components/cards';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { apiCache } from '@/lib/cache';

const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

export function StoresPage() {
  const [stores, setStores] = useState<StoreCardData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCityId, setSelectedCityId] = useState('');
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const cacheKey = 'homepage:stores:v3:' + [selectedCityId || 'all', selectedNeighborhoodId || 'all'].join(':');
        const { stores: storeRows, itemCounts } = await apiCache.getOrLoad(cacheKey, async () => {
          let storeQuery = (supabase.from('stores') as any).select('id,name_ar,name_fr,store_type,address_fr,status,directory_verification_status,rating_avg,rating_count,city_id,neighborhood_id,neighborhood_custom,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)').eq('status', 'approved');
          if (selectedCityId) storeQuery = storeQuery.eq('city_id', selectedCityId);
          if (selectedNeighborhoodId) storeQuery = storeQuery.eq('neighborhood_id', selectedNeighborhoodId);
          const storeResult = await storeQuery.order('created_at', { ascending: false }).limit(500);
          if (storeResult.error) throw storeResult.error;
          const storeIds = (storeResult.data || []).map(store => store.id);
          const countsResult = storeIds.length
            ? await supabase.rpc('get_store_item_counts', { p_store_ids: storeIds })
            : { data: {} as Record<string, number>, error: null };
          if (countsResult.error) throw countsResult.error;
          return { stores: storeResult.data || [], itemCounts: (countsResult.data || {}) as Record<string, number> };
        }, 30_000);
        if (!active) return;
        const counts = new Map<string, number>(Object.entries(itemCounts));
        const mapped: StoreCardData[] = (storeRows || []).map(store => {
        const images = [...(store.images || [])].filter(image => image.image_url && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(image.image_url) && !/(?:صورة منتج|صورة الملف الشخصي|photo produit|photo de profil|product photo|seller profile)/i.test([image.alt_text_ar, image.alt_text_fr].filter(Boolean).join(' '))).sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
        return {
          id: store.id,
          name: store.name_fr || store.name_ar,
          directoryUnconfirmed: store.directory_verification_status === 'public_source_unconfirmed',
          logo: images[0]?.image_url || '',
          type: store.store_type === 'individual' ? 'Particulier' : 'Magasin professionnel',
          location: [store.city?.name_fr, store.neighborhood?.name || store.neighborhood_custom].filter(Boolean).join(' · ') || store.address_fr || 'Maroc',
          rating: store.rating_avg || 0,
          reviews: store.rating_count || 0,
          listings: counts.get(store.id) || 0,
          verified: false,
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

  return (
    <PublicLayout>
      <div className="border-b border-[#E7E2D9]">
        <div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]">
          <Link to="/" className="hover:text-[#B95120] transition-colors">Accueil</Link><ChevronRight className="h-3 w-3" /><span className="text-[#17212B]">Boutiques</span>
        </div>
      </div>
      <section className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div><h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">Toutes les boutiques</h1><p className="text-sm text-[#687482] mt-1">{loading ? 'Chargement...' : `${stores.length} boutiques approuvées`}</p></div>
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" /><Input value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Rechercher une boutique..." className="pl-10 h-10 bg-white border-[#E7E2D9] text-sm" /></div>
            <div className="w-full md:w-56"><CitySelector value={selectedCityId || undefined} onChange={(value) => { setSelectedCityId(value); setSelectedNeighborhoodId(''); }} language="fr" /></div>
            {selectedCityId && <div className="w-full md:w-56"><NeighborhoodAutocomplete cityId={selectedCityId} value={selectedNeighborhoodId || undefined} onChange={setSelectedNeighborhoodId} language="fr" /></div>}
          </div>
        </div>
      </section>
      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Chargement des boutiques...</div>
        : loadError ? <p className="py-12 text-center text-sm text-red-600">Impossible de charger les boutiques. Veuillez réessayer.</p>
        : filteredStores.length > 0 ? <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">{filteredStores.map(store => <motion.div key={store.id} variants={fadeUp}><StoreCard store={store} /></motion.div>)}</motion.div>
        : <EmptyState type="stores" />}
      </section>
    </PublicLayout>
  );
}
