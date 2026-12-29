import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, MapPin, Star, Shield, Wrench, Phone, MessageCircle, RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { useLanguage } from '@/contexts/LanguageContext';

type ServiceCardData = {
  id: string;
  title: string;
  description: string;
  provider: string;
  location: string;
  rating: number;
  reviews: number;
  price: string;
  duration: string | null;
  verified: boolean;
  phone: string | null;
  whatsapp: string | null;
  searchTerms: string[];
};

const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

function normalizeServiceSearch(value: string): string {
  return value.toLocaleLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ـ/g, '').trim();
}

export function ServicesPage() {
  const location = useLocation();
  const { language, isRTL } = useLanguage();
  const isArabic = language === 'ar';
  const isEnglish = language === 'en';
  const copy = isArabic ? { home: 'الرئيسية', title: 'خدمات الصيانة والإصلاح', approved: 'خدمة معتمدة', search: 'ابحث عن خدمة أو محل...', city: 'المدينة', loading: 'جارٍ تحميل الخدمات...', error: 'تعذر تحميل الخدمات. حاول مرة أخرى.', service: 'خدمة', call: 'اتصال', unavailable: 'الهاتف غير متاح', whatsapp: 'واتساب', priceOnRequest: 'السعر عند الطلب', from: 'ابتداءً من', empty: 'لا توجد خدمات تطابق بحثك.', noLocation: 'الموقع غير محدد' } : isEnglish ? { home: 'Home', title: 'Repair services', approved: 'approved services', search: 'Search services or shops...', city: 'City', loading: 'Loading services...', error: 'Could not load services. Please try again.', service: 'Service', call: 'Call', unavailable: 'Phone unavailable', whatsapp: 'WhatsApp', priceOnRequest: 'Price on request', from: 'From', empty: 'No services match your search.', noLocation: 'Location not specified' } : { home: 'Accueil', title: 'Services de réparation', approved: 'services approuvés', search: 'Rechercher un service ou un atelier...', city: 'Ville', loading: 'Chargement des services...', error: 'Impossible de charger les services. Veuillez réessayer.', service: 'Service', call: 'Appeler', unavailable: 'Téléphone indisponible', whatsapp: 'WhatsApp', priceOnRequest: 'Prix sur demande', from: 'À partir de', empty: 'Aucun service ne correspond à votre recherche.', noLocation: 'Localisation non précisée' };
  const isComputerRepair = location.pathname === '/repair/computers' || location.pathname === '/computer-repair';
  const [services, setServices] = useState<ServiceCardData[]>([]);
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
      let serviceQuery = supabase.from('repair_services')
        .select('id,service_name_ar,service_name_fr,description_ar,description_fr,price,price_on_request,estimated_duration,phone,whatsapp,city_id,neighborhood_id,neighborhood_custom,city:cities(name_fr,name_ar),neighborhood:neighborhoods(name,name_ar),store:stores(id,name_ar,name_fr,phone,whatsapp,status,rating_avg,rating_count)')
        .eq('status', 'approved');
      if (selectedCityId) serviceQuery = serviceQuery.eq('city_id', selectedCityId);
      if (selectedNeighborhoodId) serviceQuery = serviceQuery.eq('neighborhood_id', selectedNeighborhoodId);
      const { data, error } = await serviceQuery.order('created_at', { ascending: false }).limit(100);
      if (!active) return;
      if (error) {
        console.error('Public repair services load failed:', error);
        setServices([]);
        setLoadError(true);
      } else {
        setServices((data || []).map(service => ({
          id: service.id,
          title: (isArabic ? service.service_name_ar : service.service_name_fr || service.service_name_ar) || service.service_name_ar,
          description: (isArabic ? service.description_ar : service.description_fr || service.description_ar) || '',
          provider: (isArabic ? service.store?.name_ar : service.store?.name_fr || service.store?.name_ar) || (isArabic ? 'مقدم الخدمة' : isEnglish ? 'Service provider' : 'Prestataire'),
          location: [(isArabic ? service.city?.name_ar || service.city?.name_fr : service.city?.name_fr || service.city?.name_ar), (isArabic ? service.neighborhood?.name_ar || service.neighborhood?.name : service.neighborhood?.name || service.neighborhood?.name_ar) || service.neighborhood_custom].filter(Boolean).join(' · ') || copy.noLocation,
          rating: service.store?.rating_avg || 0,
          reviews: service.store?.rating_count || 0,
          price: service.price_on_request || service.price == null ? copy.priceOnRequest : `${copy.from} ${service.price.toLocaleString(isArabic ? 'ar-MA' : 'fr-MA')} MAD`,
          duration: service.estimated_duration,
          verified: service.store?.status === 'approved',
          phone: service.phone || service.store?.phone || null,
          whatsapp: service.whatsapp || service.store?.whatsapp || null,
          searchTerms: [service.service_name_ar, service.service_name_fr, service.description_ar, service.description_fr, service.store?.name_ar, service.store?.name_fr, service.city?.name_ar, service.city?.name_fr, service.neighborhood?.name_ar, service.neighborhood?.name, service.neighborhood_custom].filter((value): value is string => Boolean(value)),
        })));
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [selectedCityId, selectedNeighborhoodId, language]);

  const filteredServices = useMemo(() => services.filter(service =>
    (!searchTerm.trim() || [service.title, service.description, service.provider, service.location, ...service.searchTerms].some(value => normalizeServiceSearch(value).includes(normalizeServiceSearch(searchTerm))))
  ), [services, searchTerm]);

  return (
    <PublicLayout>
      <SEO
        title={isArabic ? (isComputerRepair ? 'إصلاح الحواسيب في المغرب' : 'إصلاح الهواتف في المغرب') : isEnglish ? (isComputerRepair ? 'Computer repair in Morocco' : 'Phone repair in Morocco') : (isComputerRepair ? 'Réparation et dépannage informatique au Maroc' : 'Réparation de téléphones au Maroc')}
        description={isArabic ? (isComputerRepair ? 'اعثر على خدمات تشخيص وإصلاح الحواسيب في المغرب.' : 'اكتشف خدمات إصلاح الهواتف في المغرب وتواصل مع مقدمي الخدمة.') : isEnglish ? (isComputerRepair ? 'Find computer diagnostics and repair services in Morocco.' : 'Find phone repair services in Morocco and contact providers.') : (isComputerRepair ? 'Trouvez des professionnels proposant le diagnostic, le dépannage et la réparation d’ordinateurs au Maroc.' : 'Découvrez des services de réparation de téléphones au Maroc et contactez les prestataires pour un devis.')}
        canonical={location.pathname}
      />
      <div className="border-b border-[#E7E2D9]"><div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]"><Link to="/" className="hover:text-[#B95120]">{copy.home}</Link><ChevronRight className={'h-3 w-3 ' + (isRTL ? 'rotate-180' : '')} /><span className="text-[#17212B]">{copy.title}</span></div></div>
      <section className="container mx-auto px-4 py-8">
        <div className={'flex flex-col md:flex-row md:items-end md:justify-between gap-4 ' + (isRTL ? 'md:flex-row-reverse' : '')}>
          <div className={isRTL ? 'text-right' : ''}><h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">{copy.title}</h1><p className="text-sm text-[#687482] mt-1">{loading ? copy.loading : `${services.length} ${copy.approved}`}</p><Link to="/repair-shops" className="inline-block mt-2 text-sm text-[#D65B2A] underline">{isArabic ? 'عرض محلات الصيانة' : isEnglish ? 'Browse repair shops' : 'Voir les ateliers de réparation'}</Link></div>
          <div className="flex flex-col sm:flex-row gap-2"><div className="relative flex-1 md:w-64"><Search className={'absolute top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482] ' + (isRTL ? 'right-3' : 'left-3')} /><Input value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder={copy.search} className={(isRTL ? 'pr-10 text-right' : 'pl-10') + ' h-10 bg-white border-[#E7E2D9] text-sm'} /></div><div className="w-full md:w-56"><CitySelector value={selectedCityId || undefined} onChange={(value) => { setSelectedCityId(value); setSelectedNeighborhoodId(''); }} language={language} /></div>{selectedCityId && <div className="w-full md:w-56"><NeighborhoodAutocomplete cityId={selectedCityId} value={selectedNeighborhoodId || undefined} onChange={setSelectedNeighborhoodId} language={language} /></div>}</div>
        </div>
      </section>
      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />{copy.loading}</div>
        : loadError ? <p className="py-12 text-center text-sm text-red-600">{copy.error}</p>
        : filteredServices.length > 0 ? <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filteredServices.map(service => {
          const whatsappNumber = service.whatsapp?.replace(/\D/g, '').replace(/^0/, '212');
          return <motion.article key={service.id} variants={fadeUp} className="rounded-xl border border-[#E7E2D9] bg-white overflow-hidden">
            <div className="relative h-36 overflow-hidden bg-[#F5F2EC] flex items-center justify-center"><Wrench className="h-12 w-12 text-[#D65B2A]" /><Badge className={'absolute top-3 bg-[#D65B2A] text-white ' + (isRTL ? 'right-3' : 'left-3')}>{copy.service}</Badge></div>
            <div className="p-4 space-y-3"><div><h2 className="font-semibold text-[#17212B]">{service.title}</h2><p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">{service.description}</p></div><div className="flex items-center gap-2 text-xs text-[#687482]">{service.verified && <Shield className="h-3.5 w-3.5 text-[#174A3A]" />}<span className="font-medium">{service.provider}</span></div><div className="flex flex-wrap items-center gap-3 text-xs text-[#687482]"><span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{service.location}</span>{service.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{service.rating.toFixed(1)} ({service.reviews})</span>}{service.duration && <span>{service.duration}</span>}</div><div className="pt-3 border-t border-[#E7E2D9] flex items-center justify-between gap-3"><span className="font-semibold text-[#D65B2A] text-sm">{service.price}</span>{service.phone ? <a href={`tel:${service.phone}`} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'phone' }); }} className="inline-flex items-center gap-1 text-sm text-green-700"><Phone className="h-4 w-4" />{copy.call}</a> : <span className="text-xs text-muted-foreground">{copy.unavailable}</span>}</div>{whatsappNumber && <a href={`https://wa.me/${whatsappNumber}`} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-md border border-green-700 text-green-700 py-2 text-sm"><MessageCircle className="h-4 w-4" />{copy.whatsapp}</a>}</div>
          </motion.article>;
        })}</motion.div> : <div className="py-10 text-center"><EmptyState type="services" /><p className="mt-2 text-sm text-[#687482]">{copy.empty}</p></div>}
      </section>
    </PublicLayout>
  );
}
