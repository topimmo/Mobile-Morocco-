import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Phone, MessageCircle, Wrench, RefreshCw, ChevronRight, Globe, ImageOff } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { Input } from '@/components/ui/input';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { getSafeExternalWebsiteUrl } from '@/lib/publicWebsite';

type RepairShop = {
  id: string;
  name: string;
  description: string;
  location: string;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  specialties: string[];
  image: string | null;
  imageAlt: string;
};

export function RepairShopsPage() {
  const [shops, setShops] = useState<RepairShop[]>([]);
  const [search, setSearch] = useState('');
  const [cityId, setCityId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      let query = supabase.from('repair_shops')
         .select('id,name_ar,name_fr,description_ar,description_fr,address_ar,address_fr,phone,whatsapp,website,specialties,city_id,neighborhood_id,city:cities(name_fr),neighborhood:neighborhoods(name),shop_images(image_url,alt_text_fr,alt_text_ar,is_cover,sort_order)')
        .eq('status', 'approved');
      if (cityId) query = query.eq('city_id', cityId);
      if (neighborhoodId) query = query.eq('neighborhood_id', neighborhoodId);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(100);
      if (!active) return;
      if (error) {
        console.error('Public repair shops load failed:', error);
        setShops([]);
        setLoadError(true);
      } else {
        setShops((data || []).filter(shop => (shop.shop_images || []).some(image => !!image.image_url)).map(shop => ({
          id: shop.id,
          name: shop.name_fr || shop.name_ar,
          description: shop.description_fr || shop.description_ar || '',
          location: [shop.city?.name_fr, shop.neighborhood?.name].filter(Boolean).join(' · ') || 'Maroc',
          address: shop.address_fr || shop.address_ar || '',
          phone: shop.phone,
          whatsapp: shop.whatsapp,
          website: shop.website,
          specialties: shop.specialties || [],
          image: (shop.shop_images || []).find(image => image.is_cover && image.image_url)?.image_url || (shop.shop_images || []).find(image => image.image_url)?.image_url || null,
          imageAlt: (shop.shop_images || []).find(image => image.is_cover && image.image_url)?.alt_text_fr || shop.name_fr || shop.name_ar || 'Atelier de réparation',
        })));
      }
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [cityId, neighborhoodId]);

  const filtered = useMemo(() => shops.filter(shop =>
    (!search.trim() || [shop.name, shop.description, ...shop.specialties].some(value => value.toLowerCase().includes(search.trim().toLowerCase())))
  ), [shops, search]);

  const whatsappLink = (number: string) => number.replace(/\D/g, '').replace(/^0/, '212');

  return (
    <PublicLayout>
      <div className="border-b border-[#E7E2D9]"><div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]"><Link to="/" className="hover:text-[#B95120]">Accueil</Link><ChevronRight className="h-3 w-3" /><span className="text-[#17212B]">Ateliers de réparation</span></div></div>
      <section className="container mx-auto px-4 py-8"><div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4"><div><h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">Ateliers de réparation</h1><p className="text-sm text-[#687482] mt-1">{loading ? 'Chargement...' : filtered.length + ' ateliers avec photo'}</p></div><div className="flex flex-col sm:flex-row gap-2"><div className="relative flex-1 md:w-64"><Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#687482]" /><Input value={search} onChange={event => setSearch(event.target.value)} placeholder="Rechercher un atelier..." className="pl-10 h-10 bg-white border-[#E7E2D9]" /></div><div className="w-full md:w-56"><CitySelector value={cityId || undefined} onChange={(value) => { setCityId(value); setNeighborhoodId(''); }} language="fr" /></div>{cityId && <div className="w-full md:w-56"><NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={setNeighborhoodId} language="fr" /></div>}</div></div></section>
      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 text-center text-sm text-muted-foreground"><RefreshCw className="inline h-4 w-4 animate-spin mr-2" />Chargement des ateliers...</div>
        : loadError ? <p className="py-12 text-center text-sm text-red-600">Impossible de charger les ateliers. Veuillez réessayer.</p>
        : filtered.length ? <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">{filtered.map(shop => {
          const wa = shop.whatsapp ? whatsappLink(shop.whatsapp) : '';
          const websiteUrl = getSafeExternalWebsiteUrl(shop.website);
          return <article key={shop.id} className="rounded-xl border border-[#E7E2D9] bg-white overflow-hidden flex flex-col"><div className="relative aspect-[16/9] bg-[#F5F2EC]"><img src={shop.image || undefined} alt={shop.imageAlt} loading="lazy" decoding="async" className="h-full w-full object-cover" /><span className="absolute bottom-2 left-2 rounded bg-black/65 px-2 py-1 text-[10px] text-white">Photo publiée par la source officielle</span></div><div className="p-4 sm:p-5 space-y-4"><div className="flex items-start gap-3"><div className="h-10 w-10 rounded-xl bg-[#F5F2EC] flex items-center justify-center shrink-0"><Wrench className="h-5 w-5 text-[#D65B2A]" /></div><div className="min-w-0"><h2 className="font-semibold text-[#17212B]">{shop.name}</h2><p className="text-xs text-[#687482] mt-1 flex items-center gap-1"><MapPin className="h-3 w-3" />{shop.location}</p></div></div><p className="text-sm text-muted-foreground line-clamp-3">{shop.description || 'Atelier de réparation spécialisé.'}</p>{shop.specialties.length > 0 && <div className="flex flex-wrap gap-1.5">{shop.specialties.map(tag => <span key={tag} className="rounded-full bg-[#F5F2EC] px-2.5 py-1 text-xs text-[#596675]">{tag}</span>)}</div>}{shop.address && <p className="text-xs text-muted-foreground">{shop.address}</p>}<div className="flex flex-wrap gap-2 pt-2 border-t border-[#E7E2D9]">{shop.phone ? <a href={'tel:' + shop.phone} onClick={() => { void supabase.rpc('increment_shop_counter', { p_shop_id: shop.id, p_counter_type: 'phone' }); }}><Button size="sm"><Phone className="h-4 w-4 mr-1" />Appeler</Button></a> : <Button size="sm" disabled>Appel indisponible</Button>}{wa && <a href={'https://wa.me/' + wa} onClick={() => { void supabase.rpc('increment_shop_counter', { p_shop_id: shop.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><MessageCircle className="h-4 w-4 mr-1" />WhatsApp</Button></a>}{websiteUrl && <a href={websiteUrl} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><Globe className="h-4 w-4 mr-1" />Site web officiel</Button></a>}</div></div></article>;
        })}</div> : <EmptyState type="services" />}
      </section>
    </PublicLayout>
  );
}
