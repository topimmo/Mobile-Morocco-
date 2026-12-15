import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BellRing, Camera, CheckCircle2, Loader2, PackagePlus, Search, Smartphone } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { getStoreByUserId } from '@/lib/supabase/stores';
import { toast } from '@/components/ui/use-toast';

const PARTS = [
  ['screen', 'Écran', 'الشاشة'],
  ['battery', 'Batterie', 'البطارية'],
  ['camera_rear', 'Caméra arrière', 'الكاميرا الخلفية'],
  ['camera_front', 'Caméra avant', 'الكاميرا الأمامية'],
  ['motherboard', 'Carte mère', 'اللوحة الأم'],
  ['charging_port', 'Connecteur de charge', 'مدخل الشحن'],
  ['speaker', 'Haut-parleur', 'مكبر الصوت'],
  ['back_cover', 'Coque arrière', 'الغطاء الخلفي'],
  ['buttons', 'Boutons', 'الأزرار'],
  ['sim_tray', 'Tiroir SIM', 'درج الشريحة'],
  ['charger', 'Chargeur', 'الشاحن'],
  ['other', 'Autre', 'أخرى'],
] as const;

const PART_LABELS: Record<string, string> = Object.fromEntries(PARTS.map(([key, fr]) => [key, fr]));
const STATUS_LABELS: Record<string, string> = { working: 'Fonctionnelle', partial: 'Partiellement endommagée', unknown: 'État inconnu' };

type PartStatus = 'working' | 'partial' | 'unknown';
type DonorListing = {
  id: string; title_fr: string; title_ar: string; brand: string | null; model: string | null;
  description_fr: string | null; created_at: string; price: number | null; price_text: string | null;
  item_parts: { part: string; status: PartStatus }[];
  item_images: { image_url: string; sort_order: number }[];
  store: { name_fr: string; name_ar: string; phone: string | null; whatsapp: string | null } | null;
};

const normalizeModel = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function DonorPhonesPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<'browse' | 'donate' | 'request'>('browse');
  const [listings, setListings] = useState<DonorListing[]>([]);
  const [filterBrand, setFilterBrand] = useState('');
  const [filterModel, setFilterModel] = useState('');
  const [filterPart, setFilterPart] = useState('any');
  const [filterState, setFilterState] = useState<'working' | 'partial' | 'any'>('working');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [store, setStore] = useState<any>(null);
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [description, setDescription] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [priceMode, setPriceMode] = useState<'fixed' | 'on_request'>('on_request');
  const [donorPrice, setDonorPrice] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [partStatuses, setPartStatuses] = useState<Record<string, PartStatus>>(
    Object.fromEntries(PARTS.map(([key]) => [key, 'unknown']))
  );
  const [requestBrand, setRequestBrand] = useState('');
  const [requestModel, setRequestModel] = useState('');
  const [requestPart, setRequestPart] = useState('any');
  const [requestPhone, setRequestPhone] = useState(user?.profile?.phone || '');
  const [requestNotes, setRequestNotes] = useState('');

  const loadListings = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase as any)
      .from('items')
      .select('id,title_fr,title_ar,brand,model,description_fr,created_at,price,price_text,item_parts(part,status),item_images(image_url,sort_order),store:stores(name_fr,name_ar,phone,whatsapp)')
      .eq('item_type', 'donor_phone')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(60);
    if (error) {
      console.error('Donor phone listings load failed:', error);
      toast({ title: 'Impossible de charger les téléphones donneurs', variant: 'destructive' });
      setListings([]);
    } else {
      setListings((data || []) as DonorListing[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void loadListings(); }, [loadListings]);

  // Exact model matching is intentional: similar variants are not assumed compatible.
  const filteredListings = listings.filter(item => {
    const brandMatches = !filterBrand.trim() || normalizeModel(item.brand || '') === normalizeModel(filterBrand);
    const modelMatches = !filterModel.trim() || normalizeModel(item.model || '') === normalizeModel(filterModel);
    const partMatches = item.item_parts?.some(part =>
      (filterPart === 'any' || part.part === filterPart) &&
      (filterState === 'any' || part.status === filterState)
    );
    return brandMatches && modelMatches && !!partMatches;
  });
  useEffect(() => {
    if (!user?.id) { setStore(null); return; }
    void getStoreByUserId(user.id).then(setStore);
  }, [user?.id]);

  const submitDonor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id) { toast({ title: 'Connectez-vous pour publier un téléphone donneur', variant: 'destructive' }); return; }
    if (!store || store.status !== 'approved') {
      toast({ title: 'Un magasin approuvé est nécessaire pour publier un téléphone donneur', description: 'Complétez le profil de votre magasin et attendez sa validation.', variant: 'destructive' });
      return;
    }
    const numericPrice = donorPrice.trim() ? Number(donorPrice) : null;
    if (!brand.trim() || !model.trim() || photos.length < 2 || photos.length > 6 || (priceMode === 'fixed' && (numericPrice === null || !Number.isFinite(numericPrice) || numericPrice <= 0))) {
      toast({ title: 'Informations incomplètes', description: 'Indiquez la marque, le modèle et ajoutez de 2 à 6 photos.', variant: 'destructive' });
      return;
    }
    const invalidPhoto = photos.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalidPhoto) {
      toast({ title: 'Photo non valide', description: 'Formats acceptés : JPG, PNG ou WebP. Taille maximale : 5 Mo par photo.', variant: 'destructive' });
      return;
    }
    if (!Object.values(partStatuses).some(status => status !== 'unknown')) {
      toast({ title: 'Précisez au moins une pièce', description: 'Indiquez les pièces fonctionnelles ou partiellement endommagées.' , variant: 'destructive' });
      return;
    }

    setSaving(true);
    let itemId: string | null = null;
    try {
      const safeBrand = brand.trim();
      const safeModel = model.trim();
      const slug = `donor-${normalizeModel(safeBrand + ' ' + safeModel).replace(/\s+/g, '-')}-${Date.now()}`;
      const { data: item, error: itemError } = await (supabase as any).from('items').insert({
        store_id: store.id,
        item_type: 'donor_phone',
        condition: 'used',
        title_fr: `Téléphone donneur ${safeBrand} ${safeModel}`,
        title_ar: `هاتف مانح ${safeBrand} ${safeModel}`,
        slug,
        description_fr: description.trim() || null,
        price: priceMode === 'fixed' ? numericPrice : null,
        price_text: priceMode === 'fixed' ? null : 'Sur demande',
        currency: 'MAD',
        brand: safeBrand,
        model: safeModel,
        phone: donorPhone.trim() || store.phone || null,
        whatsapp: store.whatsapp || null,
        status: 'pending',
        model_key: normalizeModel(safeBrand + ' ' + safeModel),
        is_demo: false,
      }).select('id').single();
      if (itemError) throw itemError;
      itemId = item.id;

      const parts = Object.entries(partStatuses)
        .filter(([, status]) => status !== 'unknown')
        .map(([part, status]) => ({ item_id: itemId, part, status }));
      const { error: partsError } = await (supabase as any).from('item_parts').insert(parts);
      if (partsError) throw partsError;

      const imageRows: { item_id: string; image_url: string; sort_order: number; alt_text_fr: string; alt_text_ar: string }[] = [];
      for (const [index, file] of photos.entries()) {
        const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const storagePath = `${user.id}/donor-phones/${itemId}/${index}-${Date.now()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('item-images').upload(storagePath, file, { upsert: false, contentType: file.type, cacheControl: '31536000' });
        if (uploadError) throw uploadError;
        const { data: publicUrl } = supabase.storage.from('item-images').getPublicUrl(storagePath);
        imageRows.push({ item_id: itemId, image_url: publicUrl.publicUrl, sort_order: index, alt_text_fr: `Téléphone donneur ${safeBrand} ${safeModel}`, alt_text_ar: `هاتف مانح ${safeBrand} ${safeModel}` });
      }
      const { error: imagesError } = await (supabase as any).from('item_images').insert(imageRows);
      if (imagesError) throw imagesError;

      toast({ title: 'Annonce envoyée', description: 'Votre téléphone donneur sera visible après validation.' });
      setBrand(''); setModel(''); setDescription(''); setDonorPhone(''); setDonorPrice(''); setPriceMode('on_request'); setPhotos([]);
      setPartStatuses(Object.fromEntries(PARTS.map(([key]) => [key, 'unknown'])));
      setTab('browse');
    } catch (error: any) {
      console.error('Donor phone submission failed:', error);
      if (itemId) await (supabase as any).from('items').delete().eq('id', itemId);
      toast({ title: 'Échec de la publication', description: error?.message || 'Vérifiez les champs, le magasin et les autorisations de stockage.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id) { toast({ title: 'Connectez-vous pour demander une pièce', variant: 'destructive' }); return; }
    if (requestModel.trim().length < 2 || requestPhone.trim().length < 8) {
      toast({ title: 'Modèle et téléphone requis', variant: 'destructive' }); return;
    }
    setSaving(true);
    try {
      const { error } = await (supabase as any).from('part_requests').insert({
        user_id: user.id,
        brand: requestBrand.trim() || null,
        model: requestModel.trim(),
        part: requestPart,
        notes: requestNotes.trim() || null,
        phone: requestPhone.trim(),
        status: 'open',
      });
      if (error) throw error;
      toast({ title: 'Demande envoyée', description: 'Les propriétaires de téléphones donneurs compatibles recevront une notification dans leur compte.' });
      setRequestBrand(''); setRequestModel(''); setRequestPart('any'); setRequestNotes('');
      setTab('browse');
    } catch (error: any) {
      console.error('Part request submission failed:', error);
      toast({ title: 'Impossible d’envoyer la demande', description: error?.message || 'Réessayez plus tard.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  return (
    <PublicLayout>
      <main className="container mx-auto px-4 py-8 space-y-6">
        <Link to="/spare-parts" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Pièces détachées</Link>
        <header className="rounded-2xl border border-[#E7E2D9] bg-gradient-to-br from-[#D65B2A]/[0.08] to-white p-6 md:p-8">
          <div className="flex items-center gap-3 mb-3"><Smartphone className="h-7 w-7 text-primary" /><span className="text-xs uppercase tracking-widest text-primary">Banque de Pièces</span></div>
          <h1 className="text-2xl md:text-3xl font-bold text-[#17212B]">Téléphones donneurs & pièces rares</h1>
          <p className="mt-2 max-w-2xl text-sm text-[#687482]">Trouvez un téléphone endommagé pour récupérer ses pièces, publiez les composants encore utilisables ou demandez une pièce précise.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => setTab('browse')} variant={tab === 'browse' ? 'default' : 'outline'}>Voir les donneurs</Button>
            <Button onClick={() => setTab('donate')} variant={tab === 'donate' ? 'default' : 'outline'}><PackagePlus className="h-4 w-4 mr-2" /> Proposer un donneur</Button>
            <Button onClick={() => setTab('request')} variant={tab === 'request' ? 'default' : 'outline'}><Search className="h-4 w-4 mr-2" /> Demander une pièce</Button>
          </div>
        </header>

        {tab === 'browse' && (
          <section className="space-y-4">
            <div className="space-y-3 rounded-xl border border-[#E7E2D9] bg-white p-4 md:p-5">
              <div><h2 className="text-lg font-semibold text-[#17212B]">Trouver une pièce compatible</h2><p className="mt-1 text-xs text-muted-foreground">La recherche exige le modèle exact pour éviter de proposer une pièce d’une variante incompatible.</p></div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1"><Label>Marque</Label><Input value={filterBrand} onChange={e => setFilterBrand(e.target.value)} placeholder="Apple, Samsung…" /></div>
                <div className="space-y-1"><Label>Modèle exact</Label><Input value={filterModel} onChange={e => setFilterModel(e.target.value)} placeholder="iPhone 12 Pro…" /></div>
                <div className="space-y-1"><Label>Pièce recherchée</Label><select className="h-10 w-full rounded-md border border-[#E7E2D9] bg-background px-3 text-sm" value={filterPart} onChange={e => setFilterPart(e.target.value)}><option value="any">Toutes les pièces</option>{PARTS.map(([key, fr]) => <option key={key} value={key}>{fr}</option>)}</select></div>
                <div className="space-y-1"><Label>État de la pièce</Label><select className="h-10 w-full rounded-md border border-[#E7E2D9] bg-background px-3 text-sm" value={filterState} onChange={e => setFilterState(e.target.value as 'working' | 'partial' | 'any')}><option value="working">Fonctionnelle uniquement</option><option value="partial">Partiellement endommagée</option><option value="any">Tous les états vérifiés</option></select></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{filteredListings.length} résultat(s) sur {listings.length}</span><div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={() => { setFilterBrand(''); setFilterModel(''); setFilterPart('any'); setFilterState('working'); }}>Réinitialiser</Button><Button type="button" size="sm" onClick={() => setTab('request')}>Pièce introuvable ?</Button></div></div>
            </div>
            <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">Téléphones donneurs disponibles</h2><span className="text-xs text-muted-foreground">{filteredListings.length} annonces</span></div>
            {loading ? <div className="py-16 text-center"><Loader2 className="h-7 w-7 animate-spin mx-auto" /></div> : filteredListings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#E7E2D9] p-8 text-center"><Smartphone className="h-8 w-8 mx-auto text-muted-foreground mb-3" /><p className="font-medium">{listings.length === 0 ? 'Aucun téléphone donneur approuvé pour le moment' : 'Aucune pièce ne correspond exactement à ces critères'}</p><p className="text-sm text-muted-foreground mt-1">{listings.length === 0 ? 'Vous cherchez une pièce ? Déposez une demande.' : 'Vérifiez le modèle exact ou élargissez les critères, ou déposez une demande de pièce.'}</p><Button className="mt-4" onClick={() => setTab('request')}>Demander une pièce</Button></div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredListings.map(item => (
                  <article key={item.id} className="overflow-hidden rounded-xl border border-[#E7E2D9] bg-white">
                    <div className="grid grid-cols-2 gap-1 aspect-[16/9] bg-black/20">
                      {(item.item_images || []).slice().sort((a,b) => a.sort_order - b.sort_order).slice(0,4).map((photo,index) => <img key={photo.image_url} src={photo.image_url} alt={item.title_fr} className="h-full w-full object-cover" />)}
                    </div>
                    <div className="p-4 space-y-3">
                      <Link to={`/listing/${item.id}`} className="block"><h3 className="font-semibold hover:text-primary">{item.brand} {item.model}</h3></Link><p className="text-xs text-muted-foreground">{item.store?.name_fr || 'Vendeur Mobile Morocco'}</p><p className="text-sm font-semibold text-primary">{item.price == null ? (item.price_text || 'Prix sur demande') : `${item.price.toLocaleString('fr-MA')} MAD`}</p>
                      <div className="flex flex-wrap gap-1.5">{(item.item_parts || []).map(part => <span key={part.part} className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-emerald-300">{PART_LABELS[part.part] || part.part} · {STATUS_LABELS[part.status]}</span>)}</div>
                      {item.description_fr && <p className="text-sm text-muted-foreground line-clamp-3">{item.description_fr}</p>}
                      {(item.store?.phone || item.store?.whatsapp) && <div className="flex gap-2 pt-1">{item.store.phone && <a className="text-sm text-primary underline" href={`tel:${item.store.phone}`}>Appeler</a>}{item.store.whatsapp && <a className="text-sm text-primary underline" href={`https://wa.me/${item.store.whatsapp.replace(/\D/g,'')}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'donate' && (
          <section className="max-w-3xl rounded-xl border border-[#E7E2D9] bg-white p-5 md:p-7">
            <h2 className="text-xl font-semibold mb-2">Publier un téléphone donneur</h2>
            <p className="text-sm text-muted-foreground mb-5">Les annonces sont vérifiées avant publication. Les photos sont nécessaires pour montrer l'état réel du téléphone.</p>
            {!user ? <div className="rounded-lg border border-dashed p-5 text-sm">Connectez-vous pour continuer. <Link className="text-primary underline" to="/login">Se connecter</Link></div> : !store || store.status !== 'approved' ? <div className="rounded-lg border border-dashed p-5 text-sm space-y-2"><p>Un profil de magasin approuvé est nécessaire pour proposer un téléphone donneur.</p><Link className="text-primary underline" to="/dashboard?view=store">Configurer mon magasin</Link></div> : (
              <form onSubmit={submitDonor} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label>Marque *</Label><Input required value={brand} onChange={e => setBrand(e.target.value)} placeholder="Apple, Samsung..." /></div>
                  <div className="space-y-2"><Label>Modèle exact *</Label><Input required value={model} onChange={e => setModel(e.target.value)} placeholder="iPhone 12 Pro Max..." /></div>
                  <div className="space-y-2 sm:col-span-2"><Label>Description / défauts connus</Label><Textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={500} placeholder="Écran cassé, téléphone ne démarre plus..." /></div>
                  <div className="space-y-2 sm:col-span-2"><Label>Téléphone de contact</Label><Input value={donorPhone} onChange={e => setDonorPhone(e.target.value)} placeholder={store.phone || '+212...'} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 rounded-lg border border-[#E7E2D9] p-4"><div className="space-y-2"><Label>Mode de prix *</Label><select className="h-10 w-full rounded-md border border-[#E7E2D9] bg-background px-3 text-sm" value={priceMode} onChange={e => setPriceMode(e.target.value as 'fixed' | 'on_request')}><option value="fixed">Prix fixe</option><option value="on_request">Prix sur demande</option></select></div>{priceMode === 'fixed' && <div className="space-y-2"><Label>Prix en MAD *</Label><Input type="number" min="1" step="0.01" required value={donorPrice} onChange={e => setDonorPrice(e.target.value)} placeholder="Ex. 450" /></div>}</div>
                <div className="space-y-3"><Label>État des pièces récupérables *</Label><div className="grid gap-3 sm:grid-cols-2">{PARTS.map(([key, fr, ar]) => <div key={key} className="flex items-center justify-between gap-2 rounded-lg border border-[#E7E2D9] p-3"><span className="text-sm">{fr}</span><select className="h-9 max-w-[180px] rounded-md border border-[#E7E2D9] bg-background px-2 text-xs" value={partStatuses[key]} onChange={e => setPartStatuses(current => ({ ...current, [key]: e.target.value as PartStatus }))}><option value="unknown">Non vérifiée</option><option value="working">Fonctionnelle</option><option value="partial">Partiellement endommagée</option></select></div>)}</div></div>
                <div className="space-y-2"><Label className="flex items-center gap-2"><Camera className="h-4 w-4" /> Photos (2 à 6) *</Label><Input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={e => setPhotos(Array.from(e.target.files || []).slice(0,6))} />{photos.length > 0 && <p className="text-xs text-muted-foreground">{photos.length} photo(s) sélectionnée(s)</p>}</div>
                <Button type="submit" disabled={saving}>{saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Envoi...</> : <><PackagePlus className="h-4 w-4 mr-2" />Envoyer pour validation</>}</Button>
              </form>
            )}
          </section>
        )}

        {tab === 'request' && (
          <section className="max-w-2xl rounded-xl border border-[#E7E2D9] bg-white p-5 md:p-7">
            <h2 className="text-xl font-semibold mb-2">Demander une pièce rare</h2>
            <p className="text-sm text-muted-foreground mb-5">Votre demande sera rapprochée automatiquement des téléphones donneurs du même modèle. Les vendeurs correspondants recevront une notification dans leur compte.</p>
            {!user ? <div className="rounded-lg border border-dashed p-5 text-sm">Connectez-vous pour envoyer une demande. <Link className="text-primary underline" to="/login">Se connecter</Link></div> : (
              <form onSubmit={submitRequest} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2"><Label>Marque</Label><Input value={requestBrand} onChange={e => setRequestBrand(e.target.value)} placeholder="Apple, Samsung..." /></div>
                  <div className="space-y-2"><Label>Modèle exact *</Label><Input required minLength={2} maxLength={80} value={requestModel} onChange={e => setRequestModel(e.target.value)} placeholder="Galaxy S21 Ultra..." /></div>
                  <div className="space-y-2"><Label>Pièce recherchée *</Label><select className="h-10 w-full rounded-md border border-[#E7E2D9] bg-background px-3 text-sm" value={requestPart} onChange={e => setRequestPart(e.target.value)}><option value="any">N'importe quelle pièce</option>{PARTS.map(([key, fr]) => <option key={key} value={key}>{fr}</option>)}</select></div>
                  <div className="space-y-2"><Label>Téléphone *</Label><Input required minLength={8} maxLength={30} value={requestPhone} onChange={e => setRequestPhone(e.target.value)} placeholder="+212..." /></div>
                </div>
                <div className="space-y-2"><Label>Précisions</Label><Textarea maxLength={300} value={requestNotes} onChange={e => setRequestNotes(e.target.value)} placeholder="Couleur, version, référence..." /></div>
                <Button type="submit" disabled={saving}>{saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Envoi...</> : <><BellRing className="h-4 w-4 mr-2" />Envoyer la demande</>}</Button>
              </form>
            )}
          </section>
        )}
        <div className="flex items-start gap-2 rounded-lg bg-emerald-500/5 p-4 text-sm text-muted-foreground"><CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-400" /><p>Les annonces de téléphones donneurs passent par la modération. Les notifications de demandes sont envoyées uniquement aux magasins possédant un donneur approuvé du modèle et de la pièce compatibles.</p></div>
      </main>
    </PublicLayout>
  );
}
