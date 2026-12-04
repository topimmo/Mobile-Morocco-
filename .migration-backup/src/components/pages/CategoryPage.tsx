import { useState } from 'react';
import { Link, useParams, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, ChevronDown, SlidersHorizontal, Grid2x2 as Grid, List, MapPin, Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { PublicLayout } from '@/components/layout';
import { ListingCard } from '@/components/cards';
import { EmptyState } from '@/components/shared';
import { AdBanner, SidebarAd, FooterAd } from '@/components/ads';

const listings = [
  { id: 1, title: 'iPhone 15 Pro Max 256GB', price: 14999, condition: 'Neuf', image: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=400&q=80', location: 'Casablanca', seller: 'TechImport Maroc', sellerType: 'Fournisseur', views: 234, postedDate: '2 jours' },
  { id: 2, title: 'Samsung Galaxy S24 Ultra', price: 13499, condition: 'Neuf', image: 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=400&q=80', location: 'Rabat', seller: 'MobileShop', sellerType: 'Vendeur', views: 189, postedDate: '3 jours' },
  { id: 3, title: 'Google Pixel 8 Pro', price: 10999, condition: 'Occasion', image: 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?w=400&q=80', location: 'Marrakech', seller: 'Ahmed', sellerType: 'Particulier', views: 156, postedDate: '5 jours' },
  { id: 4, title: 'OnePlus 12', price: 8999, condition: 'Neuf', image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400&q=80', location: 'Fès', seller: 'OnePlus Store', sellerType: 'Fournisseur', views: 98, postedDate: '1 semaine' },
  { id: 5, title: 'Xiaomi 14 Pro', price: 7999, condition: 'Neuf', image: 'https://images.unsplash.com/photo-1512941937669-90a1b58e7e9c?w=400&q=80', location: 'Tanger', seller: 'Xiaomi Maroc', sellerType: 'Vendeur', views: 145, postedDate: '4 jours' },
  { id: 6, title: 'Oppo Find X7 Ultra', price: 9499, condition: 'Occasion', image: 'https://images.unsplash.com/photo-1574944985070-8f3ebc6b79d2?w=400&q=80', location: 'Agadir', seller: 'Mohammed', sellerType: 'Particulier', views: 67, postedDate: '1 jour' },
];

const computerListings = [{"id":"pc-101","title":"MacBook Pro 14 M3 Pro 18GB / 512GB","price":24999,"condition":"Neuf","image":"https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=500&q=80","location":"Casablanca","seller":"Apple Store Maroc","sellerType":"Fournisseur","views":312,"postedDate":"1 jour","specs":{"brand":"Apple","model":"MacBook Pro 14 M3 Pro","processor":"Apple M3 Pro","ram":"18 GB","storage":"512 GB SSD","display":"14.2 pouces","graphics":"GPU 18 cœurs"}},{"id":"pc-102","title":"Dell XPS 15 Core i7 16GB / 1TB SSD","price":18900,"condition":"Neuf","image":"https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?w=500&q=80","location":"Rabat","seller":"Digital House","sellerType":"Vendeur","views":241,"postedDate":"2 jours","specs":{"brand":"Dell","model":"XPS 15","processor":"Intel Core i7","ram":"16 GB","storage":"1 TB SSD","display":"15.6 pouces","graphics":"NVIDIA GeForce RTX"}},{"id":"pc-103","title":"Lenovo ThinkPad T14 Ryzen 7 16GB","price":11200,"condition":"Occasion","image":"https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=500&q=80","location":"Marrakech","seller":"Pro Laptop","sellerType":"Particulier","views":178,"postedDate":"4 jours","specs":{"brand":"Lenovo","model":"ThinkPad T14","processor":"AMD Ryzen 7","ram":"16 GB","storage":"512 GB SSD","display":"14 pouces","graphics":"AMD Radeon"}}];
 
const CATEGORY_MAP: Record<string, { title: string; count: number }> = {
  '/phones': { title: 'Smartphones', count: 1250 },
  '/spare-parts': { title: 'Pièces Téléphones', count: 890 },
  '/phone-parts': { title: 'Pièces Téléphones', count: 890 },
  '/computers': { title: 'Ordinateurs', count: 680 },
  '/computer-parts': { title: 'Pièces Ordinateurs', count: 420 },
  '/equipment': { title: 'Équipements', count: 560 },
  '/category': { title: 'Toutes les catégories', count: 3800 },
};

const cities = ['Toutes les villes', 'Casablanca', 'Rabat', 'Marrakech', 'Fès', 'Tanger', 'Agadir', 'Meknès', 'Oujda'];
const conditions = ['Neuf', 'Occasion', 'Reconditionné'];
const priceRanges = ['Moins de 3000 MAD', '3000 - 6000 MAD', '6000 - 10000 MAD', 'Plus de 10000 MAD'];

const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

export function CategoryPage() {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState('recent');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('Toutes les villes');
  const [selectedConditions, setSelectedConditions] = useState<string[]>([]);
  const [selectedPriceRanges, setSelectedPriceRanges] = useState<string[]>([]);
  const location = useLocation();
  const isComputerCategory = location.pathname === '/computers';
  const compareSelectMode = new URLSearchParams(location.search).get('compareSelect') === '1';
  const categoryListings = isComputerCategory ? computerListings : listings;
  const filteredListings = categoryListings
    .filter((item) => !searchTerm.trim() || item.title.toLowerCase().includes(searchTerm.trim().toLowerCase()))
    .filter((item) => selectedCity === 'Toutes les villes' || item.location === selectedCity)
    .filter((item) => selectedConditions.length === 0 || selectedConditions.includes(item.condition))
    .filter((item) => selectedPriceRanges.length === 0 || selectedPriceRanges.some((range) => {
      if (range === 'Moins de 3000 MAD') return item.price < 3000;
      if (range === '3000 - 6000 MAD') return item.price >= 3000 && item.price <= 6000;
      if (range === '6000 - 10000 MAD') return item.price > 6000 && item.price <= 10000;
      return item.price > 10000;
    }))
    .sort((a, b) => sortBy === 'price-asc' ? a.price - b.price : sortBy === 'price-desc' ? b.price - a.price : sortBy === 'views' ? b.views - a.views : 0);
  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCity('Toutes les villes');
    setSelectedConditions([]);
    setSelectedPriceRanges([]);
    setSortBy('recent');
  };

  const { slug } = useParams();

  const categoryInfo = CATEGORY_MAP[location.pathname] || CATEGORY_MAP['/category'];
  const pageTitle = slug ? slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ') : categoryInfo.title;

  return (
    <PublicLayout>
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
            <p className="text-sm text-[#687482] mt-1">{categoryInfo.count.toLocaleString()} annonces disponibles</p>
          </div>
          <div className="flex gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" />
              <Input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Rechercher dans cette catégorie..." className="pl-10 h-10 bg-white border-[#E7E2D9] text-sm" />
            </div>
            <Button variant="outline" className="lg:hidden border-[#E7E2D9] text-[#687482] h-10" onClick={() => setFiltersOpen(!filtersOpen)}>
              <Filter className="h-4 w-4 mr-1.5" />
              Filtres
            </Button>
          </div>
        </div>
      </section>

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
              <Select value={selectedCity} onValueChange={setSelectedCity}>
                <SelectTrigger className="bg-white border-[#E7E2D9] h-9 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {cities.map((city) => (<SelectItem key={city} value={city}>{city}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>

            {/* Condition */}
            <div className="rounded-xl p-4 border border-[#E7E2D9] bg-white">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3 flex items-center justify-between">État <ChevronDown className="h-3.5 w-3.5 text-[#687482]" /></h4>
              <div className="space-y-2.5">
                {conditions.map((condition) => (
                  <label key={condition} className="flex items-center gap-2.5 cursor-pointer group">
                    <Checkbox className="h-4 w-4" checked={selectedConditions.includes(condition)} onCheckedChange={(checked) => setSelectedConditions((current) => checked ? [...current, condition] : current.filter((value) => value !== condition))} />
                    <span className="text-xs text-[#687482] group-hover:text-[#17212B] transition-colors">{condition}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Price */}
            <div className="rounded-xl p-4 border border-[#E7E2D9] bg-white">
              <h4 className="font-semibold text-[#17212B] text-xs mb-3 flex items-center justify-between">Prix <ChevronDown className="h-3.5 w-3.5 text-[#687482]" /></h4>
              <div className="space-y-2.5">
                {priceRanges.map((range) => (
                  <label key={range} className="flex items-center gap-2.5 cursor-pointer group">
                    <Checkbox className="h-4 w-4" checked={selectedPriceRanges.includes(range)} onCheckedChange={(checked) => setSelectedPriceRanges((current) => checked ? [...current, range] : current.filter((value) => value !== range))} />
                    <span className="text-xs text-[#687482] group-hover:text-[#17212B] transition-colors">{range}</span>
                  </label>
                ))}
              </div>
            </div>

            <SidebarAd maxAds={1} />
          </div>

          {/* Listings */}
          <div className="lg:col-span-3">
            {/* Sort & View */}
            <div className="flex items-center justify-between gap-4 mb-5">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-[180px] bg-white border-[#E7E2D9] h-9 text-xs"><SelectValue placeholder="Trier par" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Plus récentes</SelectItem>
                  <SelectItem value="price-asc">Prix croissant</SelectItem>
                  <SelectItem value="price-desc">Prix décroissant</SelectItem>
                  <SelectItem value="views">Plus vues</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex items-center gap-1.5">
                <Button variant={viewMode === 'grid' ? 'default' : 'outline'} size="icon" onClick={() => setViewMode('grid')} className={`h-8 w-8 ${viewMode === 'grid' ? 'bg-[#D65B2A]' : 'border-[#E7E2D9]'}`}>
                  <Grid className="h-3.5 w-3.5" />
                </Button>
                <Button variant={viewMode === 'list' ? 'default' : 'outline'} size="icon" onClick={() => setViewMode('list')} className={`h-8 w-8 ${viewMode === 'list' ? 'bg-[#D65B2A]' : 'border-[#E7E2D9]'}`}>
                  <List className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            {filteredListings.length > 0 ? (
              <>
                <motion.div variants={stagger} initial="hidden" animate="visible" className={`grid gap-4 ${viewMode === 'grid' ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1'}`}>
                  {filteredListings.map((listing) => (
                    <motion.div key={listing.id} variants={fadeUp}>
                      <ListingCard listing={listing} variant={viewMode === 'list' ? 'list' : 'default'} compareEnabled={location.pathname === '/phones' || isComputerCategory} deviceType={isComputerCategory ? 'computer' : 'phone'} selectForComparison={compareSelectMode} />
                    </motion.div>
                  ))}
                </motion.div>

                <p className="mt-6 text-center text-xs text-[#687482]">{filteredListings.length} annonces affichées</p>
              </>
            ) : (
              <EmptyState type="listings" />
            )}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-6"><FooterAd /></section>
    </PublicLayout>
  );
}
