import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, BarChart2, Calendar, ChevronLeft, ChevronRight, Eye, Heart, MapPin, MessageCircle, Minus, Phone, Plus, Share2, Star, Store, X } from 'lucide-react';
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
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

type ProductDetail = {
  id: string;
  itemType: string;
  title: string;
  price: number | null;
  currency: string;
  condition: string;
  images: string[];
  views: number;
  postedDate: string;
  description: string;
  phoneDetails: Record<string, unknown>;
  specs: { label: string; value: string }[];
  location: string;
  categoryPath: string;
  seller: {
    id: string | null;
    name: string;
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
    image: item.images?.[0]?.image_url || '/brand-mark.svg',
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
  const [imageViewerOpen, setImageViewerOpen] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [imageZoom, setImageZoom] = useState(1);
  const [imagePan, setImagePan] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ startX: 0, startY: 0, lastX: 0, lastY: 0, startDistance: 0, startZoom: 1, moved: false });

  const openImageViewer = (index: number) => {
    setActiveImageIndex(index); setImageZoom(1); setImagePan({ x: 0, y: 0 });
    pointers.current.clear(); setImageViewerOpen(true);
  };
  const closeImageViewer = () => {
    setImageViewerOpen(false); setImageZoom(1); setImagePan({ x: 0, y: 0 });
    pointers.current.clear();
  };
  const changeViewerImage = (direction: number) => {
    if (!listing?.images.length) return;
    setActiveImageIndex(current => (current + direction + listing.images.length) % listing.images.length);
    setImageZoom(1); setImagePan({ x: 0, y: 0 }); pointers.current.clear();
  };
  const handleImagePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];
    if (points.length === 1) gesture.current = { ...gesture.current, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: false };
    if (points.length === 2) {
      const dx = points[0].x - points[1].x, dy = points[0].y - points[1].y;
      gesture.current.startDistance = Math.hypot(dx, dy); gesture.current.startZoom = imageZoom;
    }
  };
  const handleImagePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointers.current.values()];
    if (points.length >= 2 && gesture.current.startDistance > 0) {
      const dx = points[0].x - points[1].x, dy = points[0].y - points[1].y;
      setImageZoom(Math.min(4, Math.max(1, gesture.current.startZoom * Math.hypot(dx, dy) / gesture.current.startDistance)));
      gesture.current.moved = true;
    } else if (points.length === 1) {
      const deltaX = event.clientX - gesture.current.lastX, deltaY = event.clientY - gesture.current.lastY;
      if (Math.abs(event.clientX - gesture.current.startX) > 8 || Math.abs(event.clientY - gesture.current.startY) > 8) gesture.current.moved = true;
      if (imageZoom > 1) setImagePan(current => ({ x: current.x + deltaX, y: current.y + deltaY }));
      gesture.current.lastX = event.clientX; gesture.current.lastY = event.clientY;
    }
  };
  const handleImagePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) gesture.current.startDistance = 0;
    if (pointers.current.size === 0 && imageZoom === 1 && Math.abs(event.clientX - gesture.current.startX) > 55)
      changeViewerImage(event.clientX < gesture.current.startX ? 1 : -1);
  };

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

      const select = 'id,item_type,title_ar,title_fr,price,currency,condition,description_ar,description_fr,brand,model,phone_details,created_at,view_count,neighborhood_custom,phone,whatsapp,images:item_images(image_url,sort_order),store:stores(id,user_id,name_ar,name_fr,store_type,phone,whatsapp,address_ar,address_fr,status,rating_avg,rating_count,created_at),city:cities(name_ar,name_fr),neighborhood:neighborhoods(name_ar,name)';
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
      const result = isUuid
        ? await supabase.from('items').select(select).eq('id', id).eq('status', 'approved').maybeSingle()
        : await supabase.from('items').select(select).eq('slug', id).eq('status', 'approved').maybeSingle();

      if (!active) return;
      if (result.error || !result.data) {
        if (result.error) console.error('Product detail load failed:', result.error);
        setListing(null);
        setRelatedListings([]);
        setLoadError(Boolean(result.error));
        setLoading(false);
        return;
      }

      const item = result.data;
      const store = item.store;
      void supabase.rpc('increment_item_counter', { p_item_id: item.id, p_counter_type: 'view' });
      const location = [item.city?.name_fr, item.neighborhood?.name || item.neighborhood_custom].filter(Boolean).join(' · ') || store?.address_fr || 'Maroc';
      const images = [...(item.images || [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map(image => image.image_url);
      const phoneDetails = item.item_type === 'phone' && item.phone_details && typeof item.phone_details === 'object'
        ? item.phone_details as Record<string, unknown>
        : {};
      const phoneLabels: Record<string, string> = {
        color: 'Couleur', storage: 'Stockage', ram: 'Mémoire RAM', processor: 'Processeur',
        screen_size: 'Taille de l’écran', screen_resolution: 'Résolution de l’écran',
        refresh_rate: 'Taux de rafraîchissement', rear_camera: 'Caméra arrière',
        front_camera: 'Caméra frontale', battery_capacity: 'Capacité de la batterie',
        battery_health: 'État de la batterie', operating_system: 'Système d’exploitation',
        network: 'Réseau', sim_type: 'Type de SIM', warranty: 'Garantie',
        accessories: 'Accessoires', repaired_before: 'Déjà réparé', condition_notes: 'État / défauts',
      };
      const specs = [
        ...(item.brand ? [{ label: 'Marque', value: item.brand }] : []),
        ...(item.model ? [{ label: 'Modèle', value: item.model }] : []),
        { label: 'Catégorie', value: item.item_type === 'phone' ? 'Téléphone' : item.item_type },
        { label: 'État', value: mapCondition(item.condition) },
        ...Object.entries(phoneDetails).flatMap(([key, rawValue]) => {
          if (!(key in phoneLabels) || rawValue == null || rawValue === '') return [];
          const value = Array.isArray(rawValue) ? rawValue.join(', ') : String(rawValue);
          if (!value.trim()) return [];
          return [{ label: phoneLabels[key], value: key === 'repaired_before' ? (value === 'yes' || value === 'true' ? 'Oui' : 'Non') : value }];
        }),
        ...(item.city?.name_fr ? [{ label: 'Ville', value: item.city.name_fr }] : []),
        ...((item.neighborhood?.name || item.neighborhood_custom) ? [{ label: 'Quartier', value: item.neighborhood?.name || item.neighborhood_custom }] : []),
      ];
      setListing({
        id: item.id,
        itemType: item.item_type,
        title: item.title_fr || item.title_ar,
        price: item.price,
        currency: item.currency || 'MAD',
        condition: item.condition,
        images: images.length ? images : ['/brand-mark.svg'],
        views: (item.view_count || 0) + 1,
        postedDate: item.created_at ? new Date(item.created_at).toLocaleDateString('fr-MA') : '—',
        description: item.description_fr || item.description_ar || 'Aucune description disponible.',
        phoneDetails,
        specs,
        location,
        categoryPath: mapCategory(item.item_type),
        seller: {
          id: store?.id || null,
          name: store?.name_fr || store?.name_ar || 'Vendeur',
          type: store?.store_type === 'individual' ? 'Particulier' : 'Professionnel',
          location,
          rating: store?.rating_avg || 0,
          reviews: store?.rating_count || 0,
          verified: store?.status === 'approved',
          phone: item.phone || store?.phone || null,
          whatsapp: item.whatsapp || store?.whatsapp || null,
          memberSince: store?.created_at ? new Date(store.created_at).toLocaleDateString('fr-MA') : '—',
        },
      });

      const related = await supabase.from('items')
        .select('id,title_ar,title_fr,price,condition,created_at,view_count,neighborhood_custom,images:item_images(image_url),store:stores(name_fr,name_ar,store_type),city:cities(name_fr),neighborhood:neighborhoods(name)')
        .eq('status', 'approved')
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
      specs: Object.fromEntries(listing.specs.map(spec => [spec.label.toLowerCase(), spec.value])),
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
      image: listing.images[0] || '/brand-mark.svg',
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

  if (loading) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center text-muted-foreground">Chargement du produit...</div></PublicLayout>;
  if (!listing) return <PublicLayout><div className="container mx-auto px-4 py-24 text-center"><h1 className="text-2xl font-semibold mb-3">{loadError ? 'Impossible de charger ce produit' : 'Produit introuvable ou non disponible'}</h1><p className="text-sm text-muted-foreground mb-6">Cette annonce n’est plus disponible ou n’a pas encore été approuvée.</p><Link to="/phones" className="text-primary underline">Retour aux annonces</Link></div></PublicLayout>;

  return (
    <PublicLayout>
      <SEO
        title={listing.title}
        description={listing.description?.slice(0, 300) || listing.title + ' — annonce au Maroc sur Mobile Morocco.'}
        canonical={'/listing/' + listing.id}
        image={listing.images[0] || '/brand-mark.svg'}
        type="product"
        structuredData={listing.price != null ? generateProductSchema({
          name: listing.title,
          description: listing.description || listing.title,
          image: listing.images[0] || 'https://www.mobilemorocco.com/brand-mark.svg',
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
              {listing.images.slice(0, 4).map((image, index) => <button type="button" key={image + index} onClick={() => openImageViewer(index)} aria-label={`Agrandir la photo ${index + 1}`} className={`group relative rounded-xl overflow-hidden border border-[#E7E2D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${index === 0 ? 'sm:row-span-2 aspect-square' : 'aspect-square'}`}><img src={image} alt={listing.title} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" /><span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1.5 text-xs font-medium text-white sm:opacity-0 sm:group-hover:opacity-100">Cliquer pour agrandir</span></button>)}
            </div>
            <Dialog open={imageViewerOpen} onOpenChange={open => open ? setImageViewerOpen(true) : closeImageViewer()}>
              <DialogContent className="fixed inset-0 z-[100] h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 left-0 top-0 rounded-none border-0 bg-black p-0 text-white shadow-none">
                <DialogTitle className="sr-only">Galerie photos — {listing.title}</DialogTitle>
                <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-8">
                  <span className="text-sm font-medium">{activeImageIndex + 1} / {listing.images.length}</span>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="ghost" size="icon" aria-label="Réduire" disabled={imageZoom <= 1} onClick={() => { setImageZoom(value => Math.max(1, value - 0.5)); if (imageZoom <= 1.5) setImagePan({ x: 0, y: 0 }); }} className="text-white hover:bg-white/15 hover:text-white"><Minus className="h-5 w-5" /></Button>
                    <span className="min-w-12 text-center text-xs">{Math.round(imageZoom * 100)}%</span>
                    <Button type="button" variant="ghost" size="icon" aria-label="Agrandir" disabled={imageZoom >= 4} onClick={() => setImageZoom(value => Math.min(4, value + 0.5))} className="text-white hover:bg-white/15 hover:text-white"><Plus className="h-5 w-5" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Fermer" onClick={closeImageViewer} className="ml-2 text-white hover:bg-white/15 hover:text-white"><X className="h-6 w-6" /></Button>
                  </div>
                </div>
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden select-none" onPointerDown={handleImagePointerDown} onPointerMove={handleImagePointerMove} onPointerUp={handleImagePointerUp} onPointerCancel={handleImagePointerUp} onDoubleClick={() => { setImageZoom(value => value === 1 ? 2 : 1); setImagePan({ x: 0, y: 0 }); }} style={{ touchAction: 'none' }}>
                  <img src={listing.images[activeImageIndex]} alt={`${listing.title} — photo ${activeImageIndex + 1}`} draggable={false} className="max-h-[88dvh] max-w-[94vw] object-contain pointer-events-none" style={{ transform: `translate(${imagePan.x}px, ${imagePan.y}px) scale(${imageZoom})`, transition: pointers.current.size ? 'none' : 'transform 120ms ease-out' }} />
                </div>
                {listing.images.length > 1 && <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-8 bg-gradient-to-t from-black/75 to-transparent">
                  <Button type="button" variant="ghost" size="icon" aria-label="Photo précédente" onClick={() => changeViewerImage(-1)} className="text-white hover:bg-white/15 hover:text-white"><ChevronLeft className="h-7 w-7" /></Button>
                  <div className="flex max-w-[70vw] gap-2 overflow-x-auto py-1">{listing.images.map((image, index) => <button type="button" key={image + index} onClick={() => { setActiveImageIndex(index); setImageZoom(1); setImagePan({ x: 0, y: 0 }); }} aria-label={`Voir la photo ${index + 1}`} className={`h-12 w-12 shrink-0 overflow-hidden rounded border-2 ${index === activeImageIndex ? 'border-white' : 'border-white/30'}`}><img src={image} alt="" className="h-full w-full object-cover" /></button>)}</div>
                  <Button type="button" variant="ghost" size="icon" aria-label="Photo suivante" onClick={() => changeViewerImage(1)} className="text-white hover:bg-white/15 hover:text-white"><ChevronRight className="h-7 w-7" /></Button>
                </div>}
              </DialogContent>
            </Dialog>
            <AdBanner placement="product" />
          </div>

          <aside className="space-y-4">
            <div className="glass-card rounded-xl p-5 border border-[#E7E2D9]">
              <div className="flex items-center justify-between text-sm text-muted-foreground mb-3"><Badge variant="outline">{mapCondition(listing.condition)}</Badge><span className="flex items-center gap-1"><Eye className="h-4 w-4" />{listing.views} vues</span></div>
              <h1 className="text-2xl font-bold mb-2">{listing.title}</h1>
              <p className="text-xs text-muted-foreground mb-4 flex items-center gap-2"><Calendar className="h-4 w-4" />Publié le {listing.postedDate}</p>
              <p className="text-3xl font-bold text-primary mb-3">{listing.price == null ? 'Prix sur demande' : `${listing.price.toLocaleString('fr-MA')} ${listing.currency}`}</p>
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
              <div className="flex items-center gap-3 mb-3"><div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center"><Store className="h-6 w-6 text-primary" /></div><div className="min-w-0"><p className="font-semibold truncate">{listing.seller.name}</p><Badge variant="outline" className="mt-1">{listing.seller.type}</Badge></div></div>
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

      {relatedListings.length > 0 && <section className="container mx-auto px-4 py-8"><h2 className="text-2xl font-bold mb-6">Annonces similaires</h2><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{relatedListings.map(item=><ListingCard key={item.id} listing={item} />)}</div></section>}
    </PublicLayout>
  );
}
