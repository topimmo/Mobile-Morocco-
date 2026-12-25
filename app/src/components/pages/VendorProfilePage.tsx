import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight, MapPin, Phone, MessageCircle, Globe, Star, Store, Wrench, Calendar, RefreshCw } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';
import { ListingCard, type ListingCardData } from '@/components/cards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/shared';
import { supabase } from '@/lib/supabase/client';
import { getSafeExternalWebsiteUrl } from '@/lib/publicWebsite';
import { getPublicListingImageUrl } from "@/lib/publicListingImages";

type StoreProfile = {
  id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  location: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  website: string | null;
  rating: number;
  reviews: number;
  memberSince: string;
  logo: string;
  directoryUnconfirmed: boolean;
  verificationStatus: string | null;
};

type ServiceSummary = {
  id: string;
  title: string;
  description: string;
  price: string;
  duration: string | null;
};

function conditionLabel(condition: string) {
  return condition === 'new' ? 'Neuf' : condition === 'refurbished' ? 'Reconditionné' : 'Occasion';
}

export function VendorProfilePage() {
  const { id } = useParams();
  const [store, setStore] = useState<StoreProfile | null>(null);
  const [products, setProducts] = useState<ListingCardData[]>([]);
  const [services, setServices] = useState<ServiceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      if (!id) { setStore(null); setLoading(false); return; }
      const select = 'id,slug,name_ar,name_fr,description_ar,description_fr,store_type,phone,whatsapp,email,website,address_fr,neighborhood_custom,status,directory_verification_status,rating_avg,rating_count,created_at,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)';
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
      const result = isUuid
        ? await (supabase.from('stores') as any).select(select).eq('id', id).eq('status', 'approved').maybeSingle()
        : await (supabase.from('stores') as any).select(select).eq('slug', id).eq('status', 'approved').maybeSingle();
      if (!active) return;
      if (result.error || !result.data) {
        if (result.error) console.error('Store profile load failed:', result.error);
        setStore(null);
        setLoadError(Boolean(result.error));
        setProducts([]);
        setServices([]);
        setLoading(false);
        return;
      }

      const data = result.data;
      void supabase.rpc('increment_store_counter', { p_store_id: data.id, p_counter_type: 'view' });
      const images = [...(data.images || [])].filter(image => image.image_url && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(image.image_url) && !/(?:صورة منتج|صورة الملف الشخصي|photo produit|photo de profil|product photo|seller profile)/i.test([image.alt_text_ar, image.alt_text_fr].filter(Boolean).join(' '))).sort((a, b) => Number(Boolean(b.is_cover)) - Number(Boolean(a.is_cover)) || (a.sort_order ?? 0) - (b.sort_order ?? 0));
      const location = [data.city?.name_fr, data.neighborhood?.name || data.neighborhood_custom].filter(Boolean).join(' · ') || data.address_fr || 'Maroc';
      setLogoFailed(false);
      setStore({
        id: data.id,
        slug: data.slug || data.id,
        name: data.name_fr || data.name_ar,
        description: data.description_fr || data.description_ar || '',
        type: data.store_type === 'individual' ? 'Particulier' : 'Magasin professionnel',
        location,
        phone: data.directory_verification_status === 'owner_confirmed' ? data.phone : null,
        whatsapp: data.directory_verification_status === 'owner_confirmed' ? data.whatsapp : null,
        email: data.directory_verification_status === 'owner_confirmed' ? data.email : null,
        website: data.directory_verification_status === 'owner_confirmed' ? data.website : null,
        rating: data.rating_avg || 0,
        reviews: data.rating_count || 0,
        memberSince: data.directory_verification_status === 'owner_confirmed' && data.created_at ? new Date(data.created_at).toLocaleDateString('fr-MA') : '—',
        logo: images.find(image => image.image_url?.includes('/storage/v1/object/public/store-images/'))?.image_url || '',
        directoryUnconfirmed: data.directory_verification_status !== 'owner_confirmed',
        verificationStatus: data.directory_verification_status || null,
      });

      const [itemResult, serviceResult] = await Promise.all([
        supabase.from('items').select('id,title_ar,title_fr,price,condition,created_at,view_count,neighborhood_custom,images:item_images(image_url),city:cities(name_fr),neighborhood:neighborhoods(name)').eq('store_id', data.id).eq('status', 'approved').order('created_at', { ascending: false }).limit(50),
        supabase.from('repair_services').select('id,service_name_ar,service_name_fr,description_ar,description_fr,price,price_on_request,estimated_duration').eq('store_id', data.id).eq('status', 'approved').order('created_at', { ascending: false }).limit(50),
      ]);
      if (!active) return;
      if (itemResult.error) console.error('Store products load failed:', itemResult.error);
      if (serviceResult.error) console.error('Store services load failed:', serviceResult.error);
      const authenticItems = data.directory_verification_status === 'owner_confirmed'
        ? (itemResult.data || []).map(item => ({ ...item, realPhoto: getPublicListingImageUrl(item.images) })).filter(item => item.realPhoto)
        : [];
      setProducts(authenticItems.map(item => ({
        id: item.id,
        title: item.title_fr || item.title_ar,
        price: item.price ?? 0,
        condition: conditionLabel(item.condition),
        image: item.realPhoto,
        location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || location,
        seller: data.name_fr || data.name_ar,
        sellerType: data.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
        views: item.view_count || 0,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
      })));
      setServices((data.directory_verification_status === 'owner_confirmed' ? serviceResult.data || [] : []).map(service => ({
        id: service.id,
        title: service.service_name_fr || service.service_name_ar,
        description: service.description_fr || service.description_ar || '',
        price: service.price_on_request || service.price == null ? 'Prix sur demande' : `${service.price.toLocaleString('fr-MA')} MAD`,
        duration: service.estimated_duration,
      })));
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [id]);

  const whatsappNumber = store?.whatsapp?.replace(/\D/g, '').replace(/^0/, '212');
  const websiteUrl = getSafeExternalWebsiteUrl(store?.website);

  if (loading) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center text-muted-foreground"><RefreshCw className="inline h-4 w-4 animate-spin mr-2" />Chargement du profil...</div></PublicLayout>;
  if (!store) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center"><h1 className="text-2xl font-semibold mb-3">{loadError ? 'Impossible de charger ce profil' : 'Boutique introuvable ou non approuvée'}</h1><Link to="/stores" className="text-primary underline">Retour aux boutiques</Link></div></PublicLayout>;

  return (
    <PublicLayout>
      <SEO
        title={`${store.name} — Boutique de téléphonie et informatique au Maroc`}
        description={(store.description || `${store.name}, ${store.type.toLowerCase()} à ${store.location}. Consultez les informations publiques et contactez le commerçant.`).slice(0, 300)}
        canonical={`/seller/${encodeURIComponent(store.slug)}`}
        image={!store.directoryUnconfirmed && store.logo ? store.logo : undefined}
        type="local_business"
        noindex={store.directoryUnconfirmed}
      />
      <div className="border-b border-[#E7E2D9]"><div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]"><Link to="/" className="hover:text-[#B95120]">Accueil</Link><ChevronRight className="h-3 w-3" /><Link to="/stores" className="hover:text-[#B95120]">Boutiques</Link><ChevronRight className="h-3 w-3" /><span className="text-[#17212B] truncate">{store.name}</span></div></div>
      <section className="container mx-auto px-4 py-8">
        <div className="rounded-2xl border border-[#E7E2D9] bg-white p-5 md:p-7">
          <div className="flex flex-col md:flex-row gap-5 md:items-center">
            {store.logo && !logoFailed ? <img src={store.logo} alt={store.name} onError={() => setLogoFailed(true)} className="w-24 h-24 rounded-xl object-cover border border-[#E7E2D9] bg-[#F5F2EC]" /> : <div className="w-24 h-24 rounded-xl border border-[#E7E2D9] bg-[#F5F2EC] flex items-center justify-center text-[#89929B]" role="img" aria-label="Photo du magasin non fournie"><Store className="h-8 w-8" /></div>}
            <div className="flex-1 min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl md:text-3xl font-bold text-[#17212B]">{store.name}</h1><Badge variant="outline">{store.type}</Badge>{store.verificationStatus === 'owner_confirmed' ? <Badge className="bg-[#174A3A] text-white">Informations confirmées par le commerçant</Badge> : <Badge variant="outline" className="border-amber-500 text-amber-700">Fiche publique à confirmer</Badge>}</div><p className="text-sm text-[#687482] mt-2">{store.description || 'Aucune description disponible.'}</p>{store.directoryUnconfirmed && <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-6 text-amber-900">هذه الصفحة أُعدّت اعتماداً على معلومات منشورة علناً، ولم يؤكد صاحب المحل بياناتها بعد. يمكنه طلب التصحيح أو الإزالة.<br />Fiche établie à partir d’informations publiques, non encore confirmées par le propriétaire. Celui-ci peut demander une correction ou un retrait.</div>}<div className="flex flex-wrap gap-4 mt-3 text-xs text-[#687482]"><span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{store.location}</span><span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />Membre depuis {store.memberSince}</span>{store.rating > 0 && <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 text-yellow-500" />{store.rating.toFixed(1)} ({store.reviews} avis)</span>}</div></div>
            <div className="flex flex-wrap gap-2">
              {store.phone && <a href={`tel:${store.phone}`} onClick={() => { void supabase.rpc('increment_store_counter', { p_store_id: store.id, p_counter_type: 'phone' }); }}><Button><Phone className="h-4 w-4 mr-2" />Appeler</Button></a>}
              {whatsappNumber && <a href={`https://wa.me/${whatsappNumber}`} onClick={() => { void supabase.rpc('increment_store_counter', { p_store_id: store.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noreferrer"><Button variant="outline"><MessageCircle className="h-4 w-4 mr-2" />WhatsApp</Button></a>}
              {websiteUrl && <a href={websiteUrl} target="_blank" rel="noopener noreferrer"><Button variant="outline"><Globe className="h-4 w-4 mr-2" />Site web officiel</Button></a>}
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-12">
        <Tabs defaultValue="products">
          <TabsList className="w-full sm:w-auto"><TabsTrigger value="products"><Store className="h-4 w-4 mr-2" />Produits ({products.length})</TabsTrigger><TabsTrigger value="services"><Wrench className="h-4 w-4 mr-2" />Services ({services.length})</TabsTrigger></TabsList>
          <TabsContent value="products" className="mt-6">{products.length ? <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">{products.map(item => <ListingCard key={item.id} listing={item} />)}</div> : <EmptyState type="listings" />}</TabsContent>
          <TabsContent value="services" className="mt-6">{services.length ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{services.map(service => <article key={service.id} className="rounded-xl border border-[#E7E2D9] bg-white p-5 space-y-3"><h2 className="font-semibold">{service.title}</h2><p className="text-sm text-muted-foreground">{service.description}</p><div className="flex items-center justify-between gap-3"><span className="font-semibold text-primary">{service.price}</span>{service.duration && <span className="text-xs text-muted-foreground">{service.duration}</span>}</div></article>)}</div> : <p className="rounded-xl border border-dashed border-[#D9D3C9] p-8 text-center text-sm text-muted-foreground">Aucun service publié pour le moment.</p>}</TabsContent>
        </Tabs>
      </section>
    </PublicLayout>
  );
}
