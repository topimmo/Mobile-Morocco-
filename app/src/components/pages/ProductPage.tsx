import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, BarChart2, Calendar, ChevronLeft, ChevronRight, Eye, Heart, ImageOff, MapPin, MessageCircle, Phone, Share2, Star, Store, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useComparison } from '@/contexts/ComparisonContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PublicLayout } from '@/components/layout';
import { ListingCard, type ListingCardData } from '@/components/cards';
import { AdBanner, SidebarAd } from '@/components/ads';
import { supabase } from '@/lib/supabase/client';
import { SEO, generateProductSchema } from '@/components/SEO';

type ProductDetail = {
  id: string;
  itemType: string;
  title: string;
  price: number | null;
  priceText: string | null;
  currency: string;
  condition: string;
  images: string[];
  views: number;
  postedDate: string;
  description: string;
  specs: { label: string; value: string }[];
  location: string;
  categoryPath: string;
  seller: {
    id: string | null;
    name: string;
    avatarUrl: string | null;
    type: string;
    location: string;
    rating: number;
    reviews: number;
    verified: boolean;
    phone: string | null;
    whatsapp: string | null;
    memberSince: string;
  };
};

function mapCondition(condition: string) {
  return condition === 'new' ? 'Neuf' : condition === 'refurbished' ? 'Reconditionné' : 'Occasion';
}

function mapCategory(itemType: string) {
  if (itemType === 'phone') return '/phones';
  if (itemType === 'computer') return '/computers';
  if (itemType === 'computer_part') return '/computer-parts';
  if (itemType === 'spare_part' || itemType === 'donor_phone') return '/spare-parts';
  return '/equipment';
}

function mapListing(item: any): ListingCardData {
  return {
    id: item.id,
    title: item.title_fr || item.title_ar || 'Produit',
    price: item.price ?? 0,
    condition: mapCondition(item.condition),
    image: item.images?.find(image => image.image_url?.includes('/storage/v1/object/public/item-images/') && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(image.image_url))?.image_url || '',
    location: [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || 'Maroc',
    seller: item.store?.name_fr || item.store?.name_ar || 'Vendeur',
    sellerType: item.store?.store_type === 'individual' ? 'Particulier' : 'Fournisseur',
    views: item.view_count || 0,
    postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : undefined,
  };
}

export function ProductPage() {
  const { id } = useParams();
  const { addToComparison, isInComparison } = useComparison();
  const { addToFavorites, removeFromFavorites, isFavorite } = useFavorites();
  const { toast } = useToast();
  const [listing, setListing] = useState<ProductDetail | null>(null);
  const [relatedListings, setRelatedListings] = useState<ListingCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [shareFeedback, setShareFeedback] = useState('');
  const [imageViewerIndex, setImageViewerIndex] = useState<number | null>(null);
  const [imageZoomed, setImageZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setLoadError(false);
      if (!id) {
        setListing(null);
        setLoading(false);
        return;
      }

      const select = 'id,item_type,title_ar,title_fr,price,price_text,currency,condition,description_ar,description_fr,brand,model,phone_details,computer_details,gaming_details,details,item_parts(part,status),created_at,view_count,neighborhood_custom,phone,whatsapp,images:item_images(image_url,sort_order),store:stores!inner(id,user_id,name_ar,name_fr,store_type,phone,whatsapp,address_ar,address_fr,status,directory_verification_status,rating_avg,rating_count,created_at,images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order)),city:cities(name_ar,name_fr),neighborhood:neighborhoods(name_ar,name)';
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
      // Generated client types lag behind the live JSONB columns; keep the query
      // typed at the boundary and normalize the JSON fields below.
      const itemsTable = (supabase as any).from('items');
      const publicItemQuery = itemsTable.select(select)
        .eq('status', 'approved')
        .eq('store.status', 'approved')
        .eq('store.directory_verification_status', 'owner_confirmed');
      const result = isUuid
        ? await publicItemQuery.eq('id', id).maybeSingle()
        : await publicItemQuery.eq('slug', id).maybeSingle();

      if (!active) return;
      if (result.error || !result.data) {
        if (result.error) console.error('Product detail load failed:', result.error);
        setListing(null);
        setRelatedListings([]);
        setLoadError(Boolean(result.error));
        setLoading(false);
        return;
      }

      const item = result.data as typeof result.data & {
        phone_details?: Record<string, unknown> | null;
        computer_details?: Record<string, unknown> | null;
        gaming_details?: Record<string, unknown> | null;
        details?: Record<string, unknown> | null;
        item_parts?: { part: string; status: string }[];
      };
      const store = item.store;
      const storeImages = [...(store?.images || [])].filter(image => image.image_url && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(image.image_url) && image.image_url.includes('/storage/v1/object/public/store-images/') && !/(?:صورة منتج|photo produit|product photo)/i.test([image.alt_text_ar, image.alt_text_fr].filter(Boolean).join(' '))).sort((a, b) => {
        const aAvatar = a.alt_text_ar === 'صورة الملف الشخصي' ? 0 : 1;
        const bAvatar = b.alt_text_ar === 'صورة الملف الشخصي' ? 0 : 1;
        return aAvatar - bAvatar || (a.sort_order ?? 0) - (b.sort_order ?? 0);
      });
      const sellerAvatarUrl = storeImages[0]?.image_url || null;
      void supabase.rpc('increment_item_counter', { p_item_id: item.id, p_counter_type: 'view' });
      const location = [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || store?.address_fr || 'Maroc';
      const images = [...(item.images || [])].filter(image => image.image_url && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(image.image_url)).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map(image => image.image_url);
      const specs = [
        ...(item.brand ? [{ label: 'Marque', value: item.brand }] : []),
        ...(item.model ? [{ label: 'Modèle', value: item.model }] : []),
        { label: 'Catégorie', value: item.item_type },
        { label: 'État', value: mapCondition(item.condition) },
        ...(item.city?.name_fr ? [{ label: 'Ville', value: item.city.name_fr }] : []),
        ...((item.neighborhood?.name || item.neighborhood_custom) ? [{ label: 'Quartier', value: item.neighborhood?.name || item.neighborhood_custom }] : []),
      ];
      const addSpec = (label: string, value: unknown, suffix = '') => {
        if (value === null || value === undefined || value === '') return;
        const formatted = Array.isArray(value) ? value.filter(Boolean).join(', ') : typeof value === 'boolean' ? (value ? 'Oui' : 'Non') : String(value);
        if (formatted) specs.push({ label, value: suffix && typeof value !== 'boolean' ? `${formatted} ${suffix}` : formatted });
      };
      const storedPhoneDetails = item.phone_details && Object.keys(item.phone_details).length
        ? item.phone_details
        : (item.details?.phone as Record<string, unknown> | undefined) || {};
      const storedComputerDetails = item.computer_details && Object.keys(item.computer_details).length
        ? item.computer_details
        : (item.details?.computer as Record<string, unknown> | undefined) || {};

      if (item.item_type === 'phone') {
        addSpec('Couleur', storedPhoneDetails.color);
        addSpec('Stockage', storedPhoneDetails.storage);
        addSpec('RAM', storedPhoneDetails.ram);
        addSpec('Santé batterie', storedPhoneDetails.battery_health, typeof storedPhoneDetails.battery_health === 'number' ? '%' : '');
        addSpec('Capacité batterie', storedPhoneDetails.battery_capacity_mah, 'mAh');
        addSpec('Garantie', storedPhoneDetails.warranty);
        addSpec('Accessoires', storedPhoneDetails.accessories);
        addSpec('Type SIM', storedPhoneDetails.sim_type);
        addSpec('Réseau', storedPhoneDetails.network);
      } else if (item.item_type === 'gaming') {
        const gaming = item.gaming_details || {};
        const gamingCategoryLabels: Record<string, string> = { console: 'Consoles', pc: 'PC Gaming', game: 'Jeux vidéo', accessory: 'Accessoires Gaming' };
        addSpec('Sous-catégorie', gamingCategoryLabels[String(gaming.category || '')] || gaming.category);
        addSpec('Plateforme / appareil', gaming.platform);
        addSpec('Stockage', gaming.storage);
        addSpec('Édition', gaming.edition);
        addSpec('Accessoires inclus', gaming.accessories);
      } else if (item.item_type === 'donor_phone') {
        const partLabels: Record<string, string> = { screen: 'Écran', battery: 'Batterie', camera_rear: 'Caméra arrière', camera_front: 'Caméra avant', motherboard: 'Carte mère', charging_port: 'Connecteur de charge', speaker: 'Haut-parleur', back_cover: 'Coque arrière', buttons: 'Boutons', sim_tray: 'Tiroir SIM', charger: 'Chargeur', other: 'Autre' };
        const partStates: Record<string, string> = { working: 'Fonctionnelle', partial: 'Partiellement endommagée', unknown: 'État inconnu' };
        (item.item_parts || []).forEach(part => addSpec(partLabels[part.part] || part.part, partStates[part.status] || part.status));
      } else if (item.item_type === 'computer_part') {
        const storedPartDetails = item.computer_details && Object.keys(item.computer_details).length
          ? item.computer_details
          : (item.details?.computer_part as Record<string, unknown> | undefined) || {};
        addSpec('Catégorie de pièce', storedPartDetails.part_category);
        addSpec('Type / norme', storedPartDetails.part_type);
        addSpec('Capacité', storedPartDetails.capacity);
        addSpec('Vitesse', storedPartDetails.speed);
        addSpec('Modèles compatibles', storedPartDetails.compatible_models);
        addSpec('Quantité en stock', storedPartDetails.stock_quantity);
      } else if (item.item_type === 'computer') {
        addSpec('Processeur', storedComputerDetails.processor);
        addSpec('RAM', storedComputerDetails.ram_gb, 'GB');
        addSpec('Type de stockage', storedComputerDetails.storage_type);
        addSpec('Capacité stockage', storedComputerDetails.storage_gb, 'GB');
        addSpec('Carte graphique', storedComputerDetails.gpu);
        addSpec('Écran', storedComputerDetails.screen_size);
        addSpec('Résolution écran', storedComputerDetails.screen_resolution);
        addSpec('Fréquence écran', storedComputerDetails.refresh_rate_hz, 'Hz');
        addSpec('Batterie', storedComputerDetails.battery_capacity_wh, 'Wh');
        addSpec('Santé batterie', storedComputerDetails.battery_health, '%');
        addSpec('Poids', storedComputerDetails.weight_kg, 'kg');
        addSpec('Ports', storedComputerDetails.ports);
        addSpec('Clavier', storedComputerDetails.keyboard_layout);
        addSpec('Système', storedComputerDetails.os);
        addSpec('Garantie', storedComputerDetails.warranty);
        addSpec('Durée garantie', storedComputerDetails.warranty_months, 'mois');
      }
      setListing({
        id: item.id,
        itemType: item.item_type,
        title: item.title_fr || item.title_ar,
        price: item.price,
        priceText: item.price_text || (item.price == null ? 'Prix sur demande' : null),
        currency: item.currency || 'MAD',
        condition: item.condition,
        images: images.length ? images : ['/catalog-placeholder.svg'],
        views: (item.view_count || 0) + 1,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : '—',
        description: item.description_fr || item.description_ar || 'Aucune description disponible.',
        specs,
        location,
        categoryPath: mapCategory(item.item_type),
        seller: {
          id: store?.id || null,
          name: store?.name_fr || store?.name_ar || 'Vendeur',
          avatarUrl: sellerAvatarUrl,
          type: store?.store_type === 'individual' ? 'Particulier' : 'Professionnel',
          location,
          rating: store?.rating_avg || 0,
          reviews: store?.rating_count || 0,
          verified: store?.directory_verification_status === 'owner_confirmed',
          phone: store?.directory_verification_status === 'owner_confirmed' ? item.phone || store?.phone || null : null,
          whatsapp: store?.directory_verification_status === 'owner_confirmed' ? item.whatsapp || store?.whatsapp || null : null,
          memberSince: store?.created_at ? new Date(store.created_at).toLocaleDateString('fr-MA') : '—',
        },
      });

      const related = await supabase.from('items')
        .select('id,title_ar,title_fr,price,condition,created_at,view_count,neighborhood_custom,images:item_images(image_url),store:stores!inner(name_fr,name_ar,store_type,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)')
        .eq('status', 'approved')
        .eq('store.status', 'approved')
        .eq('store.directory_verification_status', 'owner_confirmed')
        .eq('item_type', item.item_type)
        .neq('id', item.id)
        .order('created_at', { ascending: false })
        .limit(4);
      if (active) setRelatedListings((related.data || []).map(mapListing));
      if (related.error) console.error('Related products load failed:', related.error);
      setLoading(false);
    };
    void load();
    return () => { active = false; };
  }, [id]);

  const handleCompare = () => {
    if (!listing) return;
    const alreadyAdded = isInComparison(listing.id);
    const added = addToComparison({
      id: listing.id,
      title: listing.title,
      price: listing.price ?? 0,
      currency: listing.currency,
      condition: listing.condition === 'new' ? 'new' : listing.condition === 'refurbished' ? 'refurbished' : 'used',
      image: listing.images[0],
      sellerName: listing.seller.name,
      sellerRating: listing.seller.rating,
      location: listing.location,
      deviceType: listing.itemType === 'computer' ? 'computer' : 'phone',
      specs: (() => {
        const comparisonSpecs: Record<string, string> = {};
        const keyByLabel: Record<string, string> = {
          'marque': 'brand',
          'modèle': 'model',
          'processeur': 'processor',
          'ram': 'ram',
          'écran': 'display',
          'résolution écran': 'resolution',
          'fréquence écran': 'refresh_rate',
          'batterie': 'battery_capacity',
          'santé batterie': 'battery_health',
          'poids': 'weight',
          'ports': 'ports',
          'clavier': 'keyboard',
          'carte graphique': 'graphics',
          'capacité stockage': 'storage',
          'stockage': 'storage',
          'capacité batterie': 'battery',
          'caméra': 'camera',
          'système': 'os',
          'couleur': 'color',
          'garantie': 'warranty',
        };
        listing.specs.forEach(spec => {
          const key = keyByLabel[spec.label.trim().toLocaleLowerCase('fr')];
          if (key) comparisonSpecs[key] = comparisonSpecs[key]
            ? `${comparisonSpecs[key]} · ${spec.value}`
            : spec.value;
        });
        return comparisonSpecs;
      })(),
    });
    if (!added) toast({ title: 'Limite atteinte', description: 'Vous pouvez comparer jusqu’à 3 appareils du même type.', variant: 'destructive' });
    else if (!alreadyAdded) toast({ title: 'Ajouté à la comparaison', description: 'Ouvrez le comparateur pour voir les différences.' });
  };

  const handleFavorite = () => {
    if (!listing) return;
    if (isFavorite(listing.id)) {
      removeFromFavorites(listing.id);
      toast({ title: 'Retiré des favoris' });
      return;
    }
    addToFavorites({
      id: listing.id,
      title: listing.title,
      price: listing.price ?? 0,
      currency: listing.currency,
      condition: listing.condition === 'new' ? 'new' : listing.condition === 'refurbished' ? 'refurbished' : 'used',
      image: listing.images[0] || '/catalog-placeholder.svg',
      images: listing.images,
      sellerName: listing.seller.name,
      sellerRating: listing.seller.rating,
      location: listing.location,
      phoneNumber: listing.seller.phone || undefined,
      showPhoneNumber: Boolean(listing.seller.phone),
    });
    toast({ title: 'Ajouté aux favoris' });
  };

  const handleShare = async () => {
    if (!listing) return;
    try {
      if (navigator.share) await navigator.share({ title: listing.title, url: window.location.href });
      else {
        await navigator.clipboard.writeText(window.location.href);
        setShareFeedback('Lien copié.');
      }
    } catch {
      setShareFeedback('Le partage a été annulé ou n’est pas disponible sur cet appareil.');
    }
  };

  const whatsappNumber = listing?.seller.whatsapp?.replace(/\D/g, '').replace(/^0/, '212');

  const closeImageViewer = () => {
    setImageViewerIndex(null);
    setImageZoomed(false);
  };

  const showPreviousImage = () => {
    if (!listing) return;
    setImageZoomed(false);
    setImageViewerIndex(index => index === null ? null : (index - 1 + listing.images.length) % listing.images.length);
  };

  const showNextImage = () => {
    if (!listing) return;
    setImageZoomed(false);
    setImageViewerIndex(index => index === null ? null : (index + 1) % listing.images.length);
  };

  useEffect(() => {
    if (imageViewerIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeImageViewer();
      if (event.key === 'ArrowLeft') showPreviousImage();
      if (event.key === 'ArrowRight') showNextImage();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [imageViewerIndex, listing]);

  if (loading) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center text-muted-foreground">Chargement du produit...</div></PublicLayout>;
  if (!listing) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center"><h1 className="text-2xl font-semibold mb-3">{loadError ? 'Impossible de charger ce produit' : 'Produit introuvable ou non disponible'}</h1><p className="text-sm text-muted-foreground mb-6">Cette annonce n’est plus disponible ou n’a pas encore été approuvée.</p><Link to="/phones" className="text-primary underline">Retour aux annonces</Link></div></PublicLayout>;

  return (
    <PublicLayout>
      <SEO
        title={listing.title}
        description={listing.description?.slice(0, 300) || listing.title + ' — annonce au Maroc sur Mobile Morocco.'}
        canonical={'/listing/' + listing.id}
        image={listing.images[0]}
        type="product"
        structuredData={listing.price != null ? generateProductSchema({
          name: listing.title,
          description: listing.description || listing.title,
          image: listing.images[0] || '',
          price: listing.price,
          currency: listing.currency || 'MAD',
          condition: listing.condition === 'new' ? 'NewCondition' : listing.condition === 'refurbished' ? 'RefurbishedCondition' : 'UsedCondition',
          seller: listing.seller.name,
        }) : undefined}
      />
      <div className="border-b border-[#E7E2D9]">
        <div className="container mx-auto px-4 py-3 flex items-center gap-2 text-xs text-[#687482]">
          <Link to="/" className="hover:text-[#B95120]">Accueil</Link><ChevronRight className="h-3 w-3" />
          <Link to={listing.categoryPath} className="hover:text-[#B95120]">{listing.categoryPath.replace('/', '').replace('-', ' ')}</Link><ChevronRight className="h-3 w-3" />
          <span className="text-[#17212B] truncate">{listing.title}</span>
        </div>
      </div>

      <section className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {listing.images.length === 0 && <div className="flex aspect-square items-center justify-center rounded-xl border border-dashed border-[#E7E2D9] bg-[#F7F5F0] text-gray-300"><div className="flex flex-col items-center gap-2"><ImageOff className="h-10 w-10" /><span className="text-sm text-[#687482]">Aucune photo fournie par le vendeur</span></div></div>}
              {listing.images.map((image, index) => (
                <button
                  type="button"
                  key={image + index}
                  onClick={() => { setImageViewerIndex(index); setImageZoomed(false); }}
                  aria-label={`تكبير الصورة ${index + 1} من ${listing.images.length} للمنتج ${listing.title}`}
                  className={`group relative rounded-xl overflow-hidden border border-[#E7E2D9] bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${index === 0 ? 'sm:row-span-2 aspect-square' : 'aspect-square'}`}
                >
                  <img src={image || "/catalog-placeholder.svg"} alt={`${listing.title} - الصورة ${index + 1}`} onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/catalog-placeholder.svg"; }} loading={index === 0 ? 'eager' : 'lazy'} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <ZoomIn className="h-4 w-4" /> تكبير الصورة
                  </span>
                </button>
              ))}
            </div>
            <AdBanner placement="product" />
          </div>

          <aside className="space-y-4">
            <div className="glass-card rounded-xl p-5 border border-[#E7E2D9]">
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-3"><Badge variant="outline">{mapCondition(listing.condition)}</Badge><span className="flex items-center gap-1"><Eye className="h-4 w-4" />{listing.views} vues</span></div>
              <h1 className="text-2xl font-bold mb-2">{listing.title}</h1>
              <p className="text-xs text-muted-foreground mb-4 flex items-center gap-2"><Calendar className="h-4 w-4" />Publié le {listing.postedDate}</p>
              <p className="text-3xl font-bold text-primary mb-3">{listing.price == null ? (listing.priceText || 'Prix sur demande') : `${listing.price.toLocaleString('fr-MA')} ${listing.currency}`}</p>
              <p className="text-sm text-muted-foreground mb-4">Contactez directement le vendeur pour confirmer la disponibilité et les conditions.</p>
              <div className="space-y-2">
                {listing.seller.phone ? <a href={`tel:${listing.seller.phone}`} onClick={() => { void supabase.rpc('increment_item_counter', { p_item_id: listing.id, p_counter_type: 'phone' }); }} className="flex items-center justify-center rounded-lg bg-green-700 text-white h-12 font-medium"><Phone className="h-5 w-5 mr-2" />{listing.seller.phone}</a> : <Button disabled className="w-full h-12"><Phone className="h-5 w-5 mr-2" />Coordonnées non disponibles</Button>}
                {whatsappNumber ? <a href={`https://wa.me/${whatsappNumber}`} onClick={() => { void supabase.rpc('increment_item_counter', { p_item_id: listing.id, p_counter_type: 'whatsapp' }); }} target="_blank" rel="noreferrer" className="flex items-center justify-center rounded-lg border border-green-700 text-green-700 h-12 font-medium"><MessageCircle className="h-5 w-5 mr-2" />WhatsApp</a> : <Button disabled variant="outline" className="w-full h-12"><MessageCircle className="h-5 w-5 mr-2" />WhatsApp non disponible</Button>}
              </div>
              <div className="flex gap-2 mt-4">
                <Button onClick={handleFavorite} variant="outline" size="sm" className="flex-1"><Heart className={`h-4 w-4 mr-1 ${isFavorite(listing.id) ? 'fill-red-500 text-red-500' : ''}`} />{isFavorite(listing.id) ? 'En favoris' : 'Favoris'}</Button>
                {(listing.itemType === 'phone' || listing.itemType === 'computer') && <Button onClick={handleCompare} variant="outline" size="sm" className="flex-1"><BarChart2 className="h-4 w-4 mr-1" />{isInComparison(listing.id) ? 'Dans la comparaison' : 'Comparer'}</Button>}
                <Button onClick={() => void handleShare()} variant="outline" size="sm" className="flex-1"><Share2 className="h-4 w-4 mr-1" />Partager</Button>
              </div>
              {shareFeedback && <p role="status" className="mt-2 text-xs text-muted-foreground">{shareFeedback}</p>}
            </div>

            <div className="glass-card rounded-xl p-4 border border-[#E7E2D9]">
              <div className="flex items-center gap-3 mb-3"><div className="relative w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden"><Store className="h-6 w-6 text-primary" />{listing.seller.avatarUrl && <img src={listing.seller.avatarUrl} alt={listing.seller.name} loading="lazy" onError={event => { event.currentTarget.style.display = 'none'; }} className="absolute inset-0 h-full w-full rounded-full object-cover" />}</div><div className="min-w-0"><p className="font-semibold truncate">{listing.seller.name}</p><Badge variant="outline" className="mt-1">{listing.seller.type}</Badge></div></div>
              {listing.seller.verified && <Badge className="mb-3">Boutique approuvée</Badge>}
              <p className="text-sm text-muted-foreground flex items-center gap-2"><MapPin className="h-4 w-4" />{listing.seller.location}</p>
              {listing.seller.rating > 0 && <p className="text-sm mt-2 flex items-center gap-2"><Star className="h-4 w-4 text-yellow-500" />{listing.seller.rating.toFixed(1)} ({listing.seller.reviews} avis)</p>}
              <p className="text-xs text-muted-foreground mt-2">Membre depuis {listing.seller.memberSince}</p>
              {listing.seller.id && <Link to={`/seller/${listing.seller.id}`} className="block mt-4"><Button variant="outline" size="sm" className="w-full">Voir le profil du vendeur</Button></Link>}
            </div>
            <SidebarAd maxAds={1} />
          </aside>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8">
        <Tabs defaultValue="description" className="w-full">
          <TabsList className="border border-[#E7E2D9]"><TabsTrigger value="description">Description</TabsTrigger><TabsTrigger value="specs">Caractéristiques</TabsTrigger></TabsList>
          <TabsContent value="description" className="mt-4"><div className="glass-card rounded-xl p-6 border border-[#E7E2D9] whitespace-pre-line text-muted-foreground">{listing.description}</div></TabsContent>
          <TabsContent value="specs" className="mt-4"><div className="glass-card rounded-xl p-6 border border-[#E7E2D9] grid grid-cols-1 md:grid-cols-2 gap-3">{listing.specs.map((spec,index)=><div key={index} className="flex justify-between gap-3 py-2 border-b border-[#E7E2D9]"><span className="text-muted-foreground">{spec.label}</span><span className="font-medium text-right">{spec.value}</span></div>)}</div></TabsContent>
        </Tabs>
      </section>

      <section className="container mx-auto px-4 py-8">
        <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-5 flex gap-3"><AlertTriangle className="h-6 w-6 text-yellow-500 shrink-0" /><div><h2 className="font-semibold mb-2">Conseils de sécurité</h2><ul className="text-sm text-muted-foreground space-y-1"><li>• Vérifiez le produit avant tout paiement.</li><li>• Privilégiez un lieu public pour une remise en main propre.</li><li>• Ne partagez jamais vos informations bancaires.</li><li>• Mobile Morocco ne participe pas directement aux transactions.</li></ul></div></div>
      </section>

      {relatedListings.length > 0 && <section className="container mx-auto px-4 py-8"><h2 className="text-2xl font-bold mb-6">Annonces similaires</h2><div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">{relatedListings.map(item=><ListingCard key={item.id} listing={item} />)}</div></section>}

      {imageViewerIndex !== null && (
        <div
          className="fixed inset-0 z-[100] flex flex-col bg-black/95 text-white"
          role="dialog"
          aria-modal="true"
          aria-label="عارض صور المنتج"
          onClick={closeImageViewer}
        >
          <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
            <span className="text-sm text-white/80 tabular-nums">{imageViewerIndex + 1} / {listing.images.length}</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="icon" onClick={event => { event.stopPropagation(); setImageZoomed(value => !value); }} aria-label={imageZoomed ? 'تصغير الصورة' : 'تكبير الصورة'} className="text-white hover:bg-white/15 hover:text-white">
                {imageZoomed ? <ZoomOut className="h-5 w-5" /> : <ZoomIn className="h-5 w-5" />}
              </Button>
              <Button type="button" variant="ghost" size="icon" onClick={event => { event.stopPropagation(); closeImageViewer(); }} aria-label="إغلاق عارض الصور" className="text-white hover:bg-white/15 hover:text-white">
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto px-3 pb-3 sm:px-12" onClick={event => event.stopPropagation()}>
            {listing.images.length > 1 && (
              <Button type="button" variant="ghost" size="icon" onClick={showPreviousImage} aria-label="الصورة السابقة" className="absolute left-2 z-10 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white sm:left-4">
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}
            <img
              src={listing.images[imageViewerIndex] || "/catalog-placeholder.svg"}
              alt={`${listing.title} - الصورة ${imageViewerIndex + 1}`}
              onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = "/catalog-placeholder.svg"; }}
              onDoubleClick={() => setImageZoomed(value => !value)}
              className={`max-h-full max-w-full object-contain transition-transform duration-200 ${imageZoomed ? 'scale-150 cursor-zoom-out' : 'scale-100 cursor-zoom-in'}`}
              style={{ touchAction: 'pinch-zoom' }}
            />
            {listing.images.length > 1 && (
              <Button type="button" variant="ghost" size="icon" onClick={showNextImage} aria-label="الصورة التالية" className="absolute right-2 z-10 rounded-full bg-white/10 text-white hover:bg-white/20 hover:text-white sm:right-4">
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
          </div>
          <p className="pb-4 text-center text-xs text-white/60">انقر مرتين أو استخدم زر التكبير لعرض التفاصيل • Esc للإغلاق</p>
        </div>
      )}
    </PublicLayout>
  );
}
