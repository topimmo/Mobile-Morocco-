import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, ChevronRight, MapPin, Star, Shield, Wrench, Phone, MessageCircle, RefreshCw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { PublicLayout } from '@/components/layout';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { SEO } from '@/components/SEO';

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
};

const stagger = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.05 } } };
const fadeUp = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } };

export function ServicesPage() {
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
        .select('id,service_name_ar,service_name_fr,description_ar,description_fr,price,price_on_request,estimated_duration,phone,whatsapp,city_id,neighborhood_id,neighborhood_custom,city:cities(name_fr),neighborhood:neighborhoods(name),store:stores(id,name_ar,name_fr,phone,whatsapp,status,rating_avg,rating_count)')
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
          title: service.service_name_fr || service.service_name_ar,
          description: service.description_fr || service.description_ar || '',
          provider: service.store?.name_fr || service.store?.name_ar || 'Prestataire',
          location: [service.city?.name_fr, service.neighborhood?.name || service.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
          rating: service.store?.rating_avg || 0,
          reviews: service.store?.rating_count || 0,
          price: service.price_on_request || service.price == null ? 'Prix sur demande' : `À partir de ${service.price.toLocaleString('fr-MA')} MAD`,
          duration: service.estimated_duration,
          verified: service.store?.status === 'approved',
          phone: service.phone || service.store?.phone || null,
          whatsapp: service.whatsapp || service.store?.whatsapp || null,
        })));
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [selectedCityId, selectedNeighborhoodId]);

  const filteredServices = useMemo(() => services.filter(service =>
    (!searchTerm.trim() || service.title.toLowerCase().includes(searchTerm.trim().toLowerCase()) || service.provider.toLowerCase().includes(searchTerm.trim().toLowerCase()))
  ), [services, searchTerm]);

  return (
    <PublicLayout>
      <SEO title="Services de réparation mobile et informatique au Maroc" description="Comparez les services de réparation de smartphones et d'ordinateurs au Maroc. Trouvez des techniciens, leurs spécialités et leurs coordonnées." canonical={window.location.pathname === '/repair/computers' ? '/repair/computers' : '/repair/phones'} structuredData={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: window.location.pathname === '/repair/computers' || window.location.pathname === '/computer-repair' ? 'Réparation informatique au Maroc' : 'Réparation mobile au Maroc', description: 'Services de réparation approuvés sur Mobile Morocco.', url: 'https://www.mobilemorocco.com' + (window.location.pathname === '/computer-repair' ? '/computer-repair' : window.location.pathname === '/services' ? '/services' : window.location.pathname) }} />
      <div className="border-b border-[#E7E2D9]"><div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]"><Link to="/" className="hover:text-[#B95120]">Accueil</Link><ChevronRight className="h-3 w-3" /><span className="text-[#17212B]">Services de réparation</span></div></div>
      <section className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div><h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">Services de réparation</h1><p className="text-sm text-[#687482] mt-1">{loading ? 'Chargement...' : `${services.length} services approuvés`}</p><Link to="/repair-shops" className="inline-block mt-2 text-sm text-[#D65B2A] underline">Voir les ateliers de réparation</Link></div>
          <div className="flex flex-col sm:flex-row gap-2"><div className="relative flex-1 md:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" /><Input value={searchTerm} onChange={event => setSearchTerm(event.target.value)} placeholder="Rechercher un service..." className="pl-10 h-10 bg-white border-[#E7E2D9] text-sm" /></div><div className="w-full md:w-56"><CitySelector value={selectedCityId || undefined} onChange={(value) => { setSelectedCityId(value); setSelectedNeighborhoodId(''); }} language="fr" /></div>{selectedCityId && <div className="w-full md:w-56"><NeighborhoodAutocomplete cityId={selectedCityId} value={selectedNeighborhoodId || undefined} onChange={setSelectedNeighborhoodId} language="fr" /></div>}</div>
        </div>
      </section>
      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 flex items-center justify-center gap-2 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Chargement des services...</div>
        : loadError ? <p className="py-12 text-center text-sm text-red-600">Impossible de charger les services. Veuillez réessayer.</p>
        : filteredServices.length > 0 ? <motion.div variants={stagger} initial="hidden" animate="visible" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{filteredServices.map(service => {
          const whatsappNumber = service.whatsapp?.replace(/\D/g, '').replace(/^0/, '212');
          return <motion.article key={service.id} variants={fadeUp} className="rounded-xl border border-[#E7E2D9] bg-white overflow-hidden">
            <div className="relative h-36 overflow-hidden bg-[#F5F2EC] flex items-center justify-center"><Wrench className="h-12 w-12 text-[#D65B2A]" /><Badge className="absolute top-3 left-3 bg-[#D65B2A] text-white">Service</Badge></div>
            <div className="p-4 space-y-3"><div><h2 className="font-semibold text-[#17212B]">{service.title}</h2><p className="text-sm text-muted-foreground mt-1">{service.description}</p></div><div className="flex items-center gap-2 text-xs text-[#687482]">{service.verified && <Shield className="h-3.5 w-3.5 text-[#174A3A]" />}<span className="font-medium">{service.provider}</span></div><div className="flex flex-wrap items-center gap-3 text-xs text-[#687482]"><span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{service.location}</span>{service.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{service.rating.toFixed(1)} ({service.reviews})</span>}{service.duration && <span>{service.duration}</span>}</div><div className="pt-3 border-t border-[#E7E2D9] flex items-center justify-between gap-3"><span className="font-semibold text-[#D65B2A] text-sm">{service.price}</span>{service.phone ? <a href={`tel:${service.phone}`} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'phone' }); }} className="inline-flex items-center gap-1 text-sm text-green-700"><Phone className="h-4 w-4" />Appeler</a> : <span className="text-xs text-muted-foreground">Téléphone indisponible</span>}</div>{whatsappNumber && <a href={`https://wa.me/${whatsappNumber}`} onClick={() => { void supabase.rpc('increment_service_counter', { p_service_id: service.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 rounded-md border border-green-700 text-green-700 py-2 text-sm"><MessageCircle className="h-4 w-4" />WhatsApp</a>}</div>
          </motion.article>;
        })}</motion.div> : <EmptyState type="services" />}
      </section>
    </PublicLayout>
  );
}
