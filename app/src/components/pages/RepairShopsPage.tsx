import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Phone, MessageCircle, Wrench, RefreshCw, ChevronRight, Globe, ImageOff, ShieldCheck, SlidersHorizontal, ExternalLink } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { Input } from '@/components/ui/input';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { getSafeExternalWebsiteUrl } from '@/lib/publicWebsite';
import { useLanguage } from '@/contexts/LanguageContext';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

type RepairShop = {
  id: string;
  name: string;
  description: string;
  location: string;
  city: string;
  neighborhood: string;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  specialties: string[];
  directoryUnconfirmed: boolean;
  directoryOwnerConfirmed: boolean;
  searchTerms: string[];
  directoryNotice: string | null;
  image: string | null;
  latitude: number | null;
  longitude: number | null;
};

const PAGE_SIZE = 24;

function normalizeSearch(value: string): string {
  return value.toLocaleLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ـ/g, '')
    .trim();
}

export function RepairShopsPage() {
  const { language, isRTL } = useLanguage();
  const isArabic = language === 'ar';
  const isEnglish = language === 'en';
  const copy = isArabic ? {
    title: 'محلات الصيانة والإصلاح في المغرب', subtitle: 'اكتشف محلات إصلاح الهواتف والحواسيب وتواصل مباشرة مع أصحابها.',
    breadcrumb: 'محلات الصيانة', search: 'ابحث باسم المحل أو الخدمة أو التخصص...', city: 'المدينة', neighborhood: 'الحي',
    allSpecialties: 'كل التخصصات', results: 'محل', loading: 'جارٍ تحميل محلات الصيانة...', loadingShort: 'جارٍ التحميل...',
    retry: 'تعذر تحميل المحلات. حاول مرة أخرى.', confirmed: 'معلومات أكدها صاحب المحل', unconfirmed: 'بيانات تحتاج إلى تأكيد',
    notice: 'هذه المعلومات مستمدة من مصادر عامة ولم يؤكدها صاحب المحل بعد.', call: 'اتصال', callUnavailable: 'رقم الهاتف غير متاح',
    whatsapp: 'واتساب', website: 'الموقع الرسمي', map: 'الاتجاهات', noImage: 'لا توجد صورة للمحل',
    noDescription: 'محل متخصص في خدمات الصيانة والإصلاح.', noResults: 'لا توجد محلات تطابق بحثك. جرّب تغيير المدينة أو التخصص.',
    clear: 'مسح الفلاتر', more: 'عرض المزيد', verifiedCount: 'مؤكدة', specialties: 'التخصصات', home: 'الرئيسية', retryButton: 'إعادة المحاولة',
  } : isEnglish ? {
    title: 'Repair shops across Morocco', subtitle: 'Discover phone and computer repair shops and contact providers directly.',
    breadcrumb: 'Repair shops', search: 'Search by shop, service or specialty...', city: 'City', neighborhood: 'Neighborhood',
    allSpecialties: 'All specialties', results: 'shops', loading: 'Loading repair shops...', loadingShort: 'Loading...',
    retry: 'Could not load repair shops. Please try again.', confirmed: 'Owner-confirmed information', unconfirmed: 'Details awaiting confirmation',
    notice: 'This information comes from public sources and has not yet been confirmed by the shop owner.', call: 'Call', callUnavailable: 'Phone unavailable',
    whatsapp: 'WhatsApp', website: 'Official website', map: 'Directions', noImage: 'No shop photo provided',
    noDescription: 'Repair and maintenance specialist.', noResults: 'No shops match your search. Try another city or specialty.',
    clear: 'Clear filters', more: 'Show more', verifiedCount: 'confirmed', specialties: 'Specialties', home: 'Home', retryButton: 'Try again',
  } : {
    title: 'Ateliers de réparation au Maroc', subtitle: 'Découvrez des ateliers de réparation de téléphones et d’ordinateurs et contactez-les directement.',
    breadcrumb: 'Ateliers de réparation', search: 'Rechercher par atelier, service ou spécialité...', city: 'Ville', neighborhood: 'Quartier',
    allSpecialties: 'Toutes les spécialités', results: 'ateliers', loading: 'Chargement des ateliers...', loadingShort: 'Chargement...',
    retry: 'Impossible de charger les ateliers. Veuillez réessayer.', confirmed: 'Informations confirmées par le propriétaire', unconfirmed: 'Fiche à confirmer',
    notice: 'Informations issues de sources publiques, non encore confirmées par le propriétaire.', call: 'Appeler', callUnavailable: 'Téléphone indisponible',
    whatsapp: 'WhatsApp', website: 'Site officiel', map: 'Itinéraire', noImage: 'Aucune photo de l’atelier',
    noDescription: 'Atelier spécialisé en réparation et maintenance.', noResults: 'Aucun atelier ne correspond à votre recherche. Modifiez la ville ou la spécialité.',
    clear: 'Effacer les filtres', more: 'Afficher plus', verifiedCount: 'confirmés', specialties: 'Spécialités', home: 'Accueil', retryButton: 'Réessayer',
  };

  const [shops, setShops] = useState<RepairShop[]>([]);
  const [search, setSearch] = useState('');
  const [cityId, setCityId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('');
  const [showAllSpecialties, setShowAllSpecialties] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [retryCount, setRetryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      try {
        let query = supabase.from('repair_shops')
          .select('id,name_ar,name_fr,description_ar,description_fr,address_ar,address_fr,phone,whatsapp,website,specialties,directory_verification_status,directory_notice,city_id,neighborhood_id,lat,lng,city:cities(name_fr,name_ar),neighborhood:neighborhoods(name,name_ar),images:shop_images(image_url,alt_text_fr,alt_text_ar,is_cover,sort_order)')
          .eq('status', 'approved');
        if (cityId) query = query.eq('city_id', cityId);
        if (neighborhoodId) query = query.eq('neighborhood_id', neighborhoodId);
        const { data, error } = await query.order('created_at', { ascending: false }).limit(100);
        if (error) throw error;
        if (!active) return;
        setShops((data || []).map(shop => ({
          id: shop.id,
          name: (isArabic ? shop.name_ar : shop.name_fr || shop.name_ar) || shop.name_ar,
          description: (isArabic ? shop.description_ar : shop.description_fr || shop.description_ar) || '',
          city: (isArabic ? shop.city?.name_ar || shop.city?.name_fr : shop.city?.name_fr || shop.city?.name_ar) || 'Maroc',
          neighborhood: (isArabic ? shop.neighborhood?.name_ar || shop.neighborhood?.name : shop.neighborhood?.name || shop.neighborhood?.name_ar) || '',
          location: [
            isArabic ? shop.city?.name_ar || shop.city?.name_fr : shop.city?.name_fr || shop.city?.name_ar,
            isArabic ? shop.neighborhood?.name_ar || shop.neighborhood?.name : shop.neighborhood?.name || shop.neighborhood?.name_ar,
          ].filter(Boolean).join(' · ') || 'Maroc',
          address: (isArabic ? shop.address_ar : shop.address_fr || shop.address_ar) || '',
          phone: shop.directory_verification_status === 'owner_confirmed' ? shop.phone : null,
          whatsapp: shop.directory_verification_status === 'owner_confirmed' ? shop.whatsapp : null,
          website: shop.directory_verification_status === 'owner_confirmed' ? shop.website : null,
          specialties: shop.specialties || [],
          directoryUnconfirmed: shop.directory_verification_status === 'public_source_unconfirmed',
          directoryOwnerConfirmed: shop.directory_verification_status === 'owner_confirmed',
          searchTerms: [shop.name_ar, shop.name_fr, shop.description_ar, shop.description_fr].filter((value): value is string => Boolean(value)),
          directoryNotice: shop.directory_notice || null,
          image: [...(shop.images || [])].sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || (a.sort_order ?? 0) - (b.sort_order ?? 0)).find(image => image.image_url)?.image_url || null,
          latitude: shop.lat == null ? null : Number(shop.lat),
          longitude: shop.lng == null ? null : Number(shop.lng),
        })));
      } catch (error) {
        if (!active) return;
        console.error('Public repair shops load failed:', error);
        setShops([]);
        setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [cityId, neighborhoodId, isArabic, retryCount]);

  const specialties = useMemo(() => {
    const counts = new Map<string, number>();
    shops.forEach(shop => shop.specialties.forEach(value => {
      const key = value.trim();
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }));
    return Array.from(counts, ([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, language));
  }, [shops, language]);
  const specialtyOptions = specialties.slice(0, showAllSpecialties ? specialties.length : 6);
  const filtered = useMemo(() => {
    const needle = normalizeSearch(search);
    return shops.filter(shop => {
      const matchesSearch = !needle || [shop.name, shop.description, shop.address, shop.location, ...shop.searchTerms, ...shop.specialties]
        .some(value => normalizeSearch(value).includes(needle));
      return matchesSearch && (!selectedSpecialty || shop.specialties.includes(selectedSpecialty));
    });
  }, [shops, search, selectedSpecialty]);

  const visibleShops = filtered.slice(0, visibleCount);
  const cityGroups = useMemo(() => {
    const groups = new Map<string, RepairShop[]>();
    visibleShops.forEach(shop => {
      const city = shop.city || 'Maroc';
      const cityShops = groups.get(city) || [];
      cityShops.push(shop);
      if (!groups.has(city)) groups.set(city, cityShops);
    });
    return Array.from(groups, ([city, items]) => {
      const neighborhoods = new Map<string, RepairShop[]>();
      items.forEach(shop => {
        const name = shop.neighborhood || (isArabic ? 'أحياء أخرى' : isEnglish ? 'Other areas' : 'Autres quartiers');
        const neighborhoodShops = neighborhoods.get(name) || [];
        neighborhoodShops.push(shop);
        if (!neighborhoods.has(name)) neighborhoods.set(name, neighborhoodShops);
      });
      return {
        city,
        neighborhoods: Array.from(neighborhoods, ([name, shops]) => ({ name, shops })).sort((a, b) => a.name.localeCompare(b.name, language)),
      };
    }).sort((a, b) => a.city.localeCompare(b.city, language));
  }, [visibleShops, language, isArabic, isEnglish]);
  const confirmedCount = shops.filter(shop => shop.directoryOwnerConfirmed).length;
  const whatsappLink = (number: string) => number.replace(/\D/g, '').replace(/^0/, '212');
  const clearFilters = () => {
    setSearch('');
    setCityId('');
    setNeighborhoodId('');
    setSelectedSpecialty('');
    setShowAllSpecialties(false);
    setVisibleCount(PAGE_SIZE);
  };

  return (
    <PublicLayout>
      <SEO
        title={isArabic ? 'محلات صيانة الهواتف والحواسيب في المغرب' : isEnglish ? 'Phone and computer repair shops in Morocco' : 'Ateliers de réparation de téléphones et ordinateurs au Maroc'}
        description={isArabic ? 'ابحث عن محلات صيانة الهواتف والحواسيب في مختلف مدن المغرب، واستعرض التخصصات والصور وطرق التواصل.' : 'Recherchez des ateliers de réparation au Maroc, consultez leurs spécialités et contactez les professionnels référencés.'}
        canonical="/repair-shops"
      />
      <div className="border-b border-[#E7E2D9]">
        <div className={'container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482] ' + (isRTL ? 'flex-row-reverse' : '')}>
          <Link to="/" className="hover:text-[#B95120]">{copy.home}</Link>
          <ChevronRight className={'h-3 w-3 ' + (isRTL ? 'rotate-180' : '')} />
          <span className="text-[#17212B]">{copy.breadcrumb}</span>
        </div>
      </div>

      <section className="container mx-auto px-4 py-8">
        <div className="flex flex-col gap-5">
          <div className={'flex flex-col md:flex-row md:items-end md:justify-between gap-3 ' + (isRTL ? 'md:flex-row-reverse' : '')}>
            <div className={isRTL ? 'text-right' : ''}>
              <h1 className="text-2xl md:text-3xl font-grotesk font-bold text-[#17212B]">{copy.title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687482]">{copy.subtitle}</p>
              <p className="mt-2 text-xs text-[#687482]" aria-live="polite">
                {loading ? copy.loadingShort : filtered.length + ' ' + copy.results + ' · ' + confirmedCount + ' ' + copy.verifiedCount}
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto">
              <div className="relative min-w-0 flex-1 md:w-72">
                <Search className={'absolute top-1/2 h-4 w-4 -translate-y-1/2 text-[#687482] ' + (isRTL ? 'right-3' : 'left-3')} />
                <Input value={search} onChange={event => { setSearch(event.target.value); setVisibleCount(PAGE_SIZE); }} placeholder={copy.search} aria-label={copy.search} className={'h-10 border-[#E7E2D9] bg-white ' + (isRTL ? 'pr-10 text-right' : 'pl-10')} />
              </div>
              <div className="w-full md:w-52">
                <CitySelector value={cityId || undefined} onChange={value => { setCityId(value); setNeighborhoodId(''); setVisibleCount(PAGE_SIZE); }} language={language} />
              </div>
              {cityId && <div className="w-full md:w-52">
                <NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={value => { setNeighborhoodId(value); setVisibleCount(PAGE_SIZE); }} language={language} />
              </div>}
            </div>
          </div>

          {specialties.length > 0 && (
            <div className={'flex flex-wrap items-center gap-2 ' + (isRTL ? 'flex-row-reverse' : '')} aria-label={copy.specialties}>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#596675]"><SlidersHorizontal className="h-3.5 w-3.5" />{copy.specialties}:</span>
              <button type="button" onClick={() => { setSelectedSpecialty(''); setVisibleCount(PAGE_SIZE); }} aria-pressed={!selectedSpecialty} className={'rounded-full border px-3 py-1.5 text-xs transition-colors ' + (!selectedSpecialty ? 'border-[#D65B2A] bg-[#D65B2A] text-white' : 'border-[#E7E2D9] bg-white text-[#596675] hover:border-[#D65B2A]/50')}>{copy.allSpecialties}</button>
              {specialtyOptions.map(({ name: specialty, count }) => <button key={specialty} type="button" onClick={() => { setSelectedSpecialty(current => current === specialty ? '' : specialty); setVisibleCount(PAGE_SIZE); }} aria-pressed={selectedSpecialty === specialty} className={'rounded-full border px-3 py-1.5 text-xs transition-colors ' + (selectedSpecialty === specialty ? 'border-[#D65B2A] bg-[#D65B2A] text-white' : 'border-[#E7E2D9] bg-white text-[#596675] hover:border-[#D65B2A]/50')}>{specialty} <span className="opacity-70">{count}</span></button>)}
              {specialties.length > 6 && <button type="button" onClick={() => setShowAllSpecialties(value => !value)} className="rounded-full border border-dashed border-[#D65B2A]/50 px-3 py-1.5 text-xs font-medium text-[#B95120]">{showAllSpecialties ? (isArabic ? 'عرض أقل' : isEnglish ? 'Show less' : 'Voir moins') : (isArabic ? `المزيد (+${specialties.length - 6})` : isEnglish ? `More (+${specialties.length - 6})` : `Plus (+${specialties.length - 6})`)}</button>}
            </div>
          )}
        </div>
      </section>

      <section className="container mx-auto px-4 pb-12">
        {loading ? <div className="py-12 text-center text-sm text-muted-foreground"><RefreshCw className="mr-2 inline h-4 w-4 animate-spin" />{copy.loading}</div>
          : loadError ? <div className="py-12 text-center"><p className="text-sm text-red-600">{copy.retry}</p><Button className="mt-3" variant="outline" onClick={() => setRetryCount(count => count + 1)}>{copy.retryButton}</Button></div>
          : filtered.length ? <>
            <Accordion type="multiple" defaultValue={cityGroups.map(cityGroup => cityGroup.city)} className="space-y-4">
              {cityGroups.map(cityGroup => (
                <AccordionItem key={cityGroup.city} value={cityGroup.city} className="overflow-hidden rounded-2xl border border-[#DCE4E8] bg-white px-4 shadow-sm sm:px-5">
                  <AccordionTrigger className={'gap-3 py-4 hover:no-underline ' + (isRTL ? 'text-right' : 'text-left')}>
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F5] text-[#D65B2A]"><MapPin className="h-5 w-5" /></span>
                      <span className="min-w-0 text-start">
                        <span className="block text-base font-bold text-[#17212B]">{cityGroup.city}</span>
                        <span className="mt-0.5 block text-xs font-normal text-[#687482]">{cityGroup.neighborhoods.reduce((total, group) => total + group.shops.length, 0)} {copy.results} · {cityGroup.neighborhoods.length} {isArabic ? 'أحياء' : isEnglish ? 'neighborhoods' : 'quartiers'}</span>
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="pb-5">
                    <div className="space-y-5 border-t border-[#E7E2D9] pt-4">
                  {cityGroup.neighborhoods.map(neighborhoodGroup => <div key={neighborhoodGroup.name} className="space-y-3">
                    <h3 className={'flex items-center gap-2 text-sm font-semibold text-[#596675] ' + (isRTL ? 'flex-row-reverse' : '')}><span className="h-1.5 w-1.5 rounded-full bg-[#D65B2A]" />{neighborhoodGroup.name}</h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {neighborhoodGroup.shops.map(shop => {
                const wa = shop.whatsapp ? whatsappLink(shop.whatsapp) : '';
                const websiteUrl = getSafeExternalWebsiteUrl(shop.website);
                const mapUrl = shop.latitude !== null && shop.longitude !== null
                  ? 'https://www.google.com/maps?q=' + shop.latitude + ',' + shop.longitude
                  : shop.address ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([shop.name, shop.address, shop.location, 'Morocco'].join(' ')) : null;
                return <article key={shop.id} className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white shadow-sm transition-shadow hover:shadow-md">
                  <div className="relative aspect-[16/9] overflow-hidden bg-[#F5F2EC]">
                    {shop.image
                      ? <img src={shop.image} alt={shop.name} loading="lazy" decoding="async" width={800} height={450} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
                      : <div className="flex h-full flex-col items-center justify-center gap-2 text-[#9AA4AD]" role="img" aria-label={copy.noImage}><ImageOff className="h-9 w-9" /><span className="text-xs">{copy.noImage}</span></div>}
                    <div className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#174A3A] shadow-sm">
                      {!shop.directoryOwnerConfirmed ? <><Wrench className="h-3.5 w-3.5" />{copy.unconfirmed}</> : <><ShieldCheck className="h-3.5 w-3.5" />{copy.confirmed}</>}
                    </div>
                  </div>
                  <div className={'flex flex-1 flex-col gap-3 p-4 sm:p-5 ' + (isRTL ? 'text-right' : '')}>
                    <div className={'flex items-start gap-3 ' + (isRTL ? 'flex-row-reverse' : '')}>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EC]"><Wrench className="h-5 w-5 text-[#D65B2A]" /></div>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold leading-6 text-[#17212B]">{shop.name}</h2>
                        <p className={'mt-1 flex items-center gap-1 text-xs text-[#687482] ' + (isRTL ? 'flex-row-reverse' : '')}><MapPin className="h-3.5 w-3.5 shrink-0" />{shop.location}</p>
                      </div>
                    </div>
                    {shop.directoryUnconfirmed && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{shop.directoryNotice || copy.notice}</p>}
                    <p className="line-clamp-3 min-h-[3.75rem] text-sm leading-6 text-[#596675]">{shop.description || copy.noDescription}</p>
                    {shop.specialties.length > 0 && <div className={'flex flex-wrap gap-1.5 ' + (isRTL ? 'flex-row-reverse' : '')}>{shop.specialties.slice(0, 5).map(tag => <span key={tag} className="rounded-full bg-[#F5F2EC] px-2.5 py-1 text-xs text-[#596675]">{tag}</span>)}{shop.specialties.length > 5 && <span className="px-1 py-1 text-xs text-[#687482]">+{shop.specialties.length - 5}</span>}</div>}
                    {shop.address && <p className={'flex items-start gap-1.5 text-xs text-[#687482] ' + (isRTL ? 'flex-row-reverse' : '')}><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{shop.address}</span></p>}
                    <div className={'mt-auto flex flex-wrap gap-2 border-t border-[#E7E2D9] pt-3 ' + (isRTL ? 'flex-row-reverse' : '')}>
                      {shop.phone ? <a href={'tel:' + shop.phone} onClick={() => { void supabase.rpc('increment_shop_counter', { p_shop_id: shop.id, p_counter_type: 'phone' }); }}><Button size="sm"><Phone className="mr-1 h-4 w-4" />{copy.call}</Button></a> : <Button size="sm" disabled variant="outline">{copy.callUnavailable}</Button>}
                      {wa && <a href={'https://wa.me/' + wa} onClick={() => { void supabase.rpc('increment_shop_counter', { p_shop_id: shop.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><MessageCircle className="mr-1 h-4 w-4" />{copy.whatsapp}</Button></a>}
                      {websiteUrl && <a href={websiteUrl} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><Globe className="mr-1 h-4 w-4" />{copy.website}</Button></a>}
                      {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><ExternalLink className="mr-1 h-4 w-4" />{copy.map}</Button></a>}
                    </div>
                  </div>
                </article>;
              })}
                    </div>
                  </div>)}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
            {visibleShops.length < filtered.length && <div className="mt-8 flex justify-center"><Button variant="outline" onClick={() => setVisibleCount(count => Math.min(count + PAGE_SIZE, filtered.length))}>{copy.more} ({Math.min(PAGE_SIZE, filtered.length - visibleShops.length)})</Button></div>}
          </> : <div className="py-10 text-center"><EmptyState type="services" /><p className="mx-auto mt-2 max-w-lg text-sm text-[#687482]">{copy.noResults}</p><Button variant="outline" className="mt-4" onClick={clearFilters}>{copy.clear}</Button></div>}
      </section>
    </PublicLayout>
  );
}
