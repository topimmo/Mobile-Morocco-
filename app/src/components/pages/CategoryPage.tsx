import { useEffect, useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, ChevronDown, SlidersHorizontal, Grid2x2 as Grid, List, MapPin, Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PublicLayout } from '@/components/layout';
import { ListingCard, type ListingCardData } from '@/components/cards';
import { supabase } from '@/lib/supabase/client';
import { apiCache } from '@/lib/cache';
import { EmptyState } from '@/components/shared';
import { AdBanner, SidebarAd, FooterAd } from '@/components/ads';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { SEO } from '@/components/SEO';
import { getPublicListingImageUrl } from "@/lib/publicListingImages";

const CATEGORY_MAP: Record<string, { title: string }> = {
  '/phones': { title: 'Smartphones' },
  '/spare-parts': { title: 'Pièces Téléphones' },
  '/phone-parts': { title: 'Pièces Téléphones' },
  '/computers': { title: 'Ordinateurs' },
  '/computer-parts': { title: 'Pièces Ordinateurs' },
  '/equipment': { title: 'Accessoires et équipements' },
  '/gaming': { title: 'Gaming & jeux vidéo' },
  '/category': { title: 'Toutes les catégories' },
};

const ITEM_TYPE_BY_ROUTE: Record<string, string> = {
  '/phones': 'phone',
  '/spare-parts': 'spare_part',
  '/phone-parts': 'spare_part',
  '/computers': 'computer',
  '/computer-parts': 'computer_part',
  '/equipment': 'equipment',
  '/gaming': 'gaming',
  gaming: 'gaming',
  phones: 'phone',
  smartphones: 'phone',
  'spare-parts': 'spare_part',
  'phone-parts': 'spare_part',
  computers: 'computer',
  'computer-parts': 'computer_part',
  equipment: 'equipment',
};

type CatalogCard = ListingCardData & { specs?: Record<string, string> };

const conditions = ['Neuf', 'Occasion', 'Reconditionné'];
const priceRanges = ['Moins de 3000 MAD', '3000 - 6000 MAD', '6000 - 10000 MAD', 'Plus de 10000 MAD'];

const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

const normalizeCatalogSearchText = (value: string) => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, '')
  .replace(/\u0640/g, '')
  .replace(/[أإآٱ]/g, 'ا')
  .replace(/[ىي]/g, 'ي')
  .replace(/[ةه]/g, 'ه')
  .toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

const catalogWordMatches = (queryWord: string, candidateWord: string) => {
  if (candidateWord.includes(queryWord) || queryWord.includes(candidateWord)) return true;
  if (queryWord.length < 5 || candidateWord.length < 5 || Math.abs(queryWord.length - candidateWord.length) > 1) return false;
  let previousRow = Array.from({ length: candidateWord.length + 1 }, (_, index) => index);
  for (let i = 1; i <= queryWord.length; i += 1) {
    const currentRow = [i];
    let rowMinimum = i;
    for (let j = 1; j <= candidateWord.length; j += 1) {
      const cost = queryWord[i - 1] === candidateWord[j - 1] ? 0 : 1;
      const value = Math.min(currentRow[j - 1] + 1, previousRow[j] + 1, previousRow[j - 1] + cost);
      currentRow.push(value);
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > 1) return false;
    previousRow = currentRow;
  }
  return previousRow[candidateWord.length] <= 1;
};

const catalogSearchMatches = (query: string, values: string[]) => {
  const normalizedQuery = normalizeCatalogSearchText(query);
  if (!normalizedQuery) return true;
  const candidates = normalizeCatalogSearchText(values.join(' ')).split(' ').filter(Boolean);
  return normalizedQuery.split(' ').every(queryWord =>
    candidates.some(candidateWord => catalogWordMatches(queryWord, candidateWord))
  );
};


export function CategoryPage() {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 24;
  const [sortBy, setSortBy] = useState('recent');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [compatibleBrand, setCompatibleBrand] = useState('');
  const [compatibleModel, setCompatibleModel] = useState('');
  const [selectedGamingCategory, setSelectedGamingCategory] = useState('all');
  const [selectedCityId, setSelectedCityId] = useState('');
  const [selectedNeighborhoodId, setSelectedNeighborhoodId] = useState('');
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<string[]>([]);
  const [items, setItems] = useState<CatalogCard[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const location = useLocation();
  const { slug } = useParams();
  const routeKey = slug?.toLowerCase() || location.pathname;
  const itemType = ITEM_TYPE_BY_ROUTE[routeKey] || ITEM_TYPE_BY_ROUTE[location.pathname];
  const includeDonorPhones = location.pathname === '/spare-parts' || location.pathname === '/phone-parts' || slug === 'spare-parts' || slug === 'phone-parts';
  const isComputerCategory = location.pathname === '/computers' || location.pathname === '/computer-parts' || slug === 'computers' || slug === 'computer-parts';
  const compareSelectMode = new URLSearchParams(location.search).get('compareSelect') === '1';

  useEffect(() => {
    let active = true;
    const loadItems = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const cacheKey = 'listings:catalog:v6:' + [includeDonorPhones ? 'phone-parts-and-donors' : itemType || 'all', selectedCityId || 'all', selectedNeighborhoodId || 'all'].join(':');
        const { data, count } = await apiCache.getOrLoad(cacheKey, async () => {
          let query = supabase.from('items').select(
            'id,item_type,title_ar,title_fr,description_ar,description_fr,price,price_text,currency,condition,brand,model,phone_details,computer_details,details,created_at,view_count,city_id,neighborhood_id,neighborhood_custom,phone,images:item_images(image_url,sort_order),store:stores!inner(name_ar,name_fr,store_type,phone,status,directory_verification_status),city:cities(name_ar,name_fr),neighborhood:neighborhoods(name_ar,name)',
            { count: 'exact' }
          ).eq('status', 'approved').eq('store.status', 'approved').eq('store.directory_verification_status', 'owner_confirmed');
          if (includeDonorPhones) query = query.in('item_type', ['spare_part', 'donor_phone']);
          else if (itemType) query = query.eq('item_type', itemType);
          if (selectedCityId) query = query.eq('city_id', selectedCityId);
          if (selectedNeighborhoodId) query = query.eq('neighborhood_id', selectedNeighborhoodId);
          const result = await query.order('created_at', { ascending: false }).limit(200);
          if (result.error) throw result.error;
          return { data: result.data || [], count: result.count };
        }, 30_000);
        if (!active) return;
        const mapped: CatalogCard[] = (data || []).map(item => {
          const specs: Record<string, string> = {};
          if (item.brand) specs.brand = item.brand;
          if (item.model) specs.model = item.model;
          const phoneDetails = (item.phone_details || {}) as unknown as Record<string, unknown>;
          const computerDetails = (item.computer_details || {}) as unknown as Record<string, unknown>;
          const extraDetails = (item.details || {}) as Record<string, unknown>;
          const catalogSnapshot = (extraDetails.catalog_snapshot || {}) as Record<string, unknown>;
          const addSpec = (key: string, value: unknown) => {
            if (value !== null && value !== undefined && String(value).trim()) specs[key] = String(value).trim();
          };
          if (item.item_type === 'phone') {
            addSpec('storage', phoneDetails.storage ?? catalogSnapshot.storage);
            const batteryHealth = phoneDetails.battery_health ?? phoneDetails.battery ?? catalogSnapshot.battery;
            const batteryMatch = String(batteryHealth ?? '').trim().match(/^(\d{1,3})\s*%?$/);
            addSpec('battery', batteryHealth == null ? null : batteryMatch && Number(batteryMatch[1]) <= 100 ? `${batteryMatch[1]}% santé batterie` : String(batteryHealth).trim());
          } else if (item.item_type === 'computer') {
            const specsSnapshot = (catalogSnapshot.specifications || {}) as Record<string, unknown>;
            addSpec('processor', computerDetails.processor ?? catalogSnapshot.processor ?? specsSnapshot['المعالج']);
            addSpec('ram', computerDetails.ram ?? computerDetails.ram_gb ?? catalogSnapshot.ram ?? specsSnapshot['الذاكرة']);
            addSpec('storage', computerDetails.storage ?? (computerDetails.storage_gb ? `${computerDetails.storage_gb} Go ${computerDetails.storage_type || ''}`.trim() : null) ?? catalogSnapshot.storage ?? specsSnapshot['التخزين']);
            addSpec('gpu', computerDetails.gpu ?? computerDetails.graphics ?? catalogSnapshot.graphics ?? specsSnapshot['بطاقة الرسوميات']);
            addSpec('screen', computerDetails.screen ?? computerDetails.screen_size ?? catalogSnapshot.screen ?? specsSnapshot['الشاشة']);
          } else {
            addSpec('category', catalogSnapshot.category);
            addSpec('capacity', catalogSnapshot.capacity);
            addSpec('compatibility', Array.isArray(catalogSnapshot.compatible_models) ? catalogSnapshot.compatible_models.join(', ') : catalogSnapshot.compatible_models);
          }
          const gamingCategory = item.description_fr?.match(/^Catégorie gaming\s*:\s*(.+)$/m)?.[1]?.trim();
          if (gamingCategory) specs.gamingCategory = gamingCategory;
          const sortedImages = [...(item.images || [])].sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0));
          const productImage = getPublicListingImageUrl(sortedImages);
          return {
            id: item.id,
            title: item.title_fr || item.title_ar,
            price: Number(item.price ?? 0),
            priceText: item.price_text || (item.price == null ? 'Prix sur demande' : null),
            condition: item.condition === 'new' ? 'Neuf' : item.condition === 'refurbished' ? 'Reconditionné' : 'Occasion',
            image: productImage,
            location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
            seller: item.store?.name_fr || item.store?.name_ar || 'Vendeur',
            sellerType: item.store?.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
            phone: item.phone || item.store?.phone || null,
            views: item.view_count || 0,
            postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
            specs,
          };
        });
        setItems(mapped);
        setTotalCount(count ?? mapped.length);
      } catch (error) {
        if (!active) return;
        console.error('Public catalogue load failed:', error);
        setItems([]);
        setTotalCount(0);
        setLoadError(true);
      }
      setLoading(false);
    };
    void loadItems();
    return () => { active = false; };
  }, [itemType, includeDonorPhones, selectedCityId, selectedNeighborhoodId]);

  const normalizeCompatibilityKey = (value: string) => normalizeCatalogSearchText(value);
  const isPhonePartsCategory = itemType === 'spare_part';
  const filteredListings = items
    .filter(item => catalogSearchMatches(searchTerm, [item.title, item.specs?.brand || '', item.specs?.model || '']))
    .filter(item => !isPhonePartsCategory || !compatibleBrand.trim() || normalizeCompatibilityKey(item.specs?.brand || '') === normalizeCompatibilityKey(compatibleBrand))
    .filter(item => !isPhonePartsCategory || !compatibleModel.trim() || normalizeCompatibilityKey(item.specs?.model || '') === normalizeCompatibilityKey(compatibleModel))
    .filter(item => itemType !== 'gaming' || selectedGamingCategory === 'all' || item.specs?.gamingCategory === selectedGamingCategory)
    .filter(item => selectedConditions.length === 0 || selectedConditions.includes(item.condition))
    .filter(item => selectedPriceRanges.length === 0 || (!item.priceText && selectedPriceRanges.some(range => {
      if (range === 'Moins de 3000 MAD') return item.price < 3000;
      if (range === '3000 - 6000 MAD') return item.price >= 3000 && item.price <= 6000;
      if (range === '6000 - 10000 MAD') return item.price > 6000 && item.price <= 10000;
      return item.price > 10000;
    })))
    .sort((a, b) => sortBy === 'price-asc' ? a.price - b.price : sortBy === 'price-desc' ? b.price - a.price : sortBy === 'views' ? b.views - a.views : 0);
  const pageCount = Math.max(1, Math.ceil(filteredListings.length / pageSize));
  const paginatedListings = filteredListings.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setCurrentPage(1); }, [searchTerm, compatibleBrand, compatibleModel, selectedGamingCategory, selectedCityId, selectedNeighborhoodId, selectedConditions, selectedPriceRanges, sortBy, viewMode]);

  const resetFilters = () => {
    setSearchTerm('');
    setCompatibleBrand('');
    setCompatibleModel('');
    setSelectedGamingCategory('all');
    setSelectedCityId('');
    setSelectedNeighborhoodId('');
    setSelectedConditions([]);
    setSelectedPriceRanges([]);
    setSortBy('recent');
  };

    const categoryInfo = CATEGORY_MAP[location.pathname] || CATEGORY_MAP['/category'];
  const pageTitle = slug ? slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ') : categoryInfo.title;

  return (
    <PublicLayout>
      <div dir="ltr" lang="fr">
      <SEO
        title={pageTitle + ' au Maroc — Annonces et prix'}
        description={'Découvrez les annonces de ' + pageTitle.toLowerCase() + ' au Maroc. Comparez les prix, consultez les caractéristiques et contactez directement les vendeurs.'}
        canonical={location.pathname}
      />
      {/* Breadcrumb */}
      <div className="border-b border-[#E7E2D9]">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-[#687482]">
            <Link to="/" className="hover:text-[#B95120] transition-colors">Accueil</Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-[#17212B]">{pageTitle}</span>
          </div>
        </div>
      </div>

      {/* Category Header */}
      <section className="container mx-auto px-4 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">{pageTitle}</h1>
            <p className="text-sm text-[#687482] mt-1">{loading ? 'Chargement...' : totalCount === 1 ? '1 annonce disponible' : `${totalCount.toLocaleString('fr-MA')} annonces disponibles`}</p>
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" />
              <Input value={searchTerm} aria-label="Rechercher dans cette catégorie" onChange={(event) => setSearchTerm(event.target.value)} placeholder="Rechercher…" className="pl-10 h-10 bg-white border-[#E7E2D9] text-sm" />
            </div>
            <Button variant="outline" className="lg:hidden border-[#E7E2D9] text-[#687482] h-10" onClick={() => setFiltersOpen(!filtersOpen)}>
              <Filter className="h-4 w-4 mr-1.5" />
              Filtres
            </Button>
          </div>
        </div>
      </section>

      {isPhonePartsCategory && (
        <section className="container mx-auto px-4 pb-3">
          <div className="rounded-xl border border-[#E7E2D9] bg-white p-4">
            <h2 className="font-semibold text-[#17212B]">Recherche par compatibilité de modèle</h2>
            <p className="mt-1 text-xs text-[#687482]">Les résultats sont filtrés sur la marque et le modèle exacts enregistrés par le vendeur. Une correspondance textuelle ne remplace pas une vérification technique de compatibilité.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1"><Label>Marque de l’appareil</Label><Input value={compatibleBrand} onChange={event => setCompatibleBrand(event.target.value)} placeholder="Apple, Samsung…" /></div>
              <div className="space-y-1"><Label>Modèle exact</Label><Input value={compatibleModel} onChange={event => setCompatibleModel(event.target.value)} placeholder="iPhone 14 Pro…" /></div>
            </div>
            {(compatibleBrand || compatibleModel) && <button type="button" onClick={() => { setCompatibleBrand(''); setCompatibleModel(''); }} className="mt-2 text-xs font-medium text-[#B95120] underline">Effacer les filtres de compatibilité</button>}
          </div>
        </section>
      )}

      {location.pathname === '/spare-parts' && (
        <section className="container mx-auto px-4 pb-3">
          <div className="rounded-xl border border-[#D65B2A]/20 bg-[#D65B2A]/[0.06] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="font-semibold text-[#17212B]">Banque de Pièces · هواتف مانحة</h2>
              <p className="text-sm text-[#687482] mt-1">استكشف الهواتف التالفة القابلة للتفكيك أو اطلب قطعة نادرة لموديل محدد.</p>
            </div>
            <Link to="/spare-parts/banque" className="inline-flex items-center justify-center rounded-md bg-[#D65B2A] px-4 py-2 text-sm font-medium text-[#17212B] hover:bg-[#B94A20]">فتح بنك القطع</Link>
          </div>
        </section>
      )}

      {/* Ad Banner */}
      <section className="container mx-auto px-4 pb-4">
        <AdBanner placement="category" />
      </section>

      {/* Main Content */}
      <section className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Filters Sidebar */}
          <div className={`space-y-4 ${filtersOpen ? 'block' : 'hidden lg:block'}`}>
            <div className="flex items-center justify-between">
              <h3 className="font-grotesk font-semibold text-[#17212B] text-sm flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                Filtres
              </h3>
              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="text-[#D65B2A] text-xs h-7 px-2">Réinitialiser</Button>
                <Button variant="ghost" size="sm" className="lg:hidden text-[#687482] h-7 px-2" onClick={() => setFiltersOpen(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* City */}
            <div className="rounded-xl p-4 border border-[#E7E2D9] bg-white">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> Ville</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#687482]" />
              </h4>
              <CitySelector value={selectedCityId || undefined} onChange={(cityId) => { setSelectedCityId(cityId); setSelectedNeighborhoodId(''); }} language="fr" />
              {selectedCityId && <div className="mt-3"><NeighborhoodAutocomplete cityId={selectedCityId} value={selectedNeighborhoodId || undefined} onChange={(neighborhoodId) => setSelectedNeighborhoodId(neighborhoodId)} language="fr" /></div>}
            </div>

            {itemType === 'gaming' && <div className="rounded-xl p-4 border border-[#DCCFF0] bg-[#FBF9FE]">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3">Sous-catégorie Gaming</h4>
              <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={selectedGamingCategory} onChange={event => setSelectedGamingCategory(event.target.value)}>
                <option value="all">Toutes les catégories</option><option value="Consoles">Consoles</option><option value="PC Gaming">PC Gaming</option><option value="Jeux vidéo">Jeux vidéo</option><option value="Accessoires Gaming">Accessoires Gaming</option>
              </select>
            </div>}

            {/* Condition */}
            <div className="rounded-xl p-4 border border-[#E7E2D9] bg-white">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3 flex items-center justify-between">État <ChevronDown className="h-3.5 w-3.5 text-[#687482]" /></h4>
              <div className="space-y-2.5">
                {conditions.map((condition, conditionIndex) => (
                  <div key={condition} className="flex items-center gap-2.5">
                    <Checkbox id={`condition-filter-${conditionIndex}`} aria-label={condition} className="h-4 w-4" checked={selectedConditions.includes(condition)} onCheckedChange={(checked) => setSelectedConditions((current) => checked ? [...current, condition] : current.filter((value) => value !== condition))} />
                    <label htmlFor={`condition-filter-${conditionIndex}`} className="cursor-pointer text-xs text-[#687482] hover:text-[#17212B]">{condition}</label>
                  </div>
                ))}
              </div>
            </div>

            {/* Price */}
            <div className="rounded-xl p-4 border border-[#E7E2D9] bg-white">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3 flex items-center justify-between">Prix <ChevronDown className="h-3.5 w-3.5 text-[#687482]" /></h4>
              <div className="space-y-2.5">
                {priceRanges.map((range, priceIndex) => (
                  <div key={range} className="flex items-center gap-2.5">
                    <Checkbox id={`price-filter-${priceIndex}`} aria-label={range} className="h-4 w-4" checked={selectedPriceRanges.includes(range)} onCheckedChange={(checked) => setSelectedPriceRanges((current) => checked ? [...current, range] : current.filter((value) => value !== range))} />
                    <label htmlFor={`price-filter-${priceIndex}`} className="cursor-pointer text-xs text-[#687482] hover:text-[#17212B]">{range}</label>
                  </div>
                ))}
              </div>
            </div>

            <SidebarAd maxAds={1} className="hidden lg:flex" />
          </div>

          {/* Listings */}
          <div className="col-span-full min-w-0 w-full lg:col-span-3">
            {/* Sort & View */}
            <div className="flex items-center justify-between gap-4 mb-5">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger aria-label="Trier les annonces" className="w-[180px] bg-white border-[#E7E2D9] h-9 text-xs"><SelectValue placeholder="Trier par" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Plus récentes</SelectItem>
                  <SelectItem value="price-asc">Prix croissant</SelectItem>
                  <SelectItem value="price-desc">Prix décroissant</SelectItem>
                  <SelectItem value="views">Plus vues</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1.5">
                <Button type="button" aria-label="Affichage en grille" title="Affichage en grille" aria-pressed={viewMode === 'grid'} variant={viewMode === 'grid' ? 'default' : 'outline'} size="icon" onClick={() => setViewMode('grid')} className={`h-10 w-10 ${viewMode === 'grid' ? 'bg-[#D65B2A]' : 'border-[#E7E2D9]'}`}>
                  <Grid className="h-3.5 w-3.5" />
                </Button>
                <Button type="button" aria-label="Affichage en liste" title="Affichage en liste" aria-pressed={viewMode === 'list'} variant={viewMode === 'list' ? 'default' : 'outline'} size="icon" onClick={() => setViewMode('list')} className={`h-10 w-10 ${viewMode === 'list' ? 'bg-[#D65B2A]' : 'border-[#E7E2D9]'}`}>
                  <List className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {loading ? <p className="py-12 text-center text-sm text-[#687482]">Chargement des annonces...</p> : loadError ? <p className="py-12 text-center text-sm text-red-600">Impossible de charger les annonces. Veuillez réessayer.</p> : filteredListings.length > 0 ? (
              <>
                <motion.div variants={stagger} initial="hidden" animate="visible" className={`grid min-w-0 w-full gap-3 sm:gap-4 ${viewMode === 'grid' ? 'grid-cols-[repeat(2,minmax(0,1fr))] xl:grid-cols-3' : 'grid-cols-1'}`}>
                  {paginatedListings.map((listing) => (
                    <motion.div key={listing.id} variants={fadeUp} className="min-w-0 w-full">
                      <ListingCard listing={listing} variant={viewMode === 'list' ? 'list' : 'default'} compareEnabled={location.pathname === '/phones' || isComputerCategory} deviceType={isComputerCategory ? 'computer' : 'phone'} selectForComparison={compareSelectMode} />
                    </motion.div>
                  ))}
                </motion.div>

                <div className="mt-6 flex flex-col items-center gap-3">
                  <p className="text-center text-xs text-[#687482]">Affichage de {(currentPage - 1) * pageSize + 1} à {Math.min(currentPage * pageSize, filteredListings.length)} sur {filteredListings.length} annonces chargées</p>
                  {pageCount > 1 && <nav aria-label="Pagination des annonces" className="flex items-center gap-2">
                    <Button type="button" variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))}>Précédent</Button>
                    <span className="text-xs text-[#687482]">Page {currentPage} / {pageCount}</span>
                    <Button type="button" variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setCurrentPage(page => Math.min(pageCount, page + 1))}>Suivant</Button>
                  </nav>}
                </div>
              </>
            ) : (
              <EmptyState type="listings" />
            )}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-6"><FooterAd /></section>
      </div>
    </PublicLayout>
  );
}

