import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/use-toast';
import { getPendingRepairShops, approveRepairShop, rejectRepairShop, type PendingRepairShop } from '@/lib/supabase/admin';

type PendingItem = {
  id: string; title_ar: string; title_fr: string; status: string; created_at: string;
  description_ar: string | null; description_fr: string | null; item_type: string;
  condition: string; price: number | null; price_text: string | null; brand: string | null; model: string | null;
  store: { name_ar: string; name_fr: string; status: string } | null;
};
type PendingStore = { id: string; name_ar: string; name_fr: string; status: string; created_at: string };
type PendingService = { id: string; service_name_ar: string; service_name_fr: string; status: string; created_at: string };
type PendingMedia = { id: string; user_id: string; media_type: 'avatar' | 'store' | 'repair_shop'; entity_id: string | null; status: string; created_at: string; previewUrl?: string };

interface Props { language?: 'ar' | 'fr' }

export function AdminModerationQueue({ language = 'fr' }: Props) {
  const ar = language === 'ar';
  const [items, setItems] = useState<PendingItem[]>([]);
  const [stores, setStores] = useState<PendingStore[]>([]);
  const [repairShops, setRepairShops] = useState<PendingRepairShop[]>([]);
  const [services, setServices] = useState<PendingService[]>([]);
  const [media, setMedia] = useState<PendingMedia[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [previewLoadingId, setPreviewLoadingId] = useState<string | null>(null);
  const [itemImagesById, setItemImagesById] = useState<Record<string, { image_url: string; alt_text_ar: string | null; alt_text_fr: string | null; sort_order: number }[]>>({});
  const [itemPreviewLoadingId, setItemPreviewLoadingId] = useState<string | null>(null);
  const [pendingCounts, setPendingCounts] = useState({ items: 0, stores: 0, repairShops: 0, services: 0, media: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    const [itemsResult, storesResult, servicesResult, repairShopResult, mediaResult, repairShopCountResult] = await Promise.all([
      supabase.from('items').select('id,title_ar,title_fr,description_ar,description_fr,item_type,condition,price,price_text,brand,model,status,created_at,store:stores(name_ar,name_fr,status)', { count: 'exact' }).eq('status', 'pending').order('created_at', { ascending: false }).limit(100),
      supabase.from('stores').select('id,name_ar,name_fr,status,created_at', { count: 'exact' }).eq('status', 'pending').order('created_at', { ascending: false }).limit(100),
      supabase.from('repair_services').select('id,service_name_ar,service_name_fr,status,created_at', { count: 'exact' }).eq('status', 'pending').order('created_at', { ascending: false }).limit(100),
      getPendingRepairShops(100),
      supabase.from('media_review_submissions').select('id,user_id,media_type,entity_id,status,created_at', { count: 'exact' }).eq('status','pending').order('created_at',{ascending:false}).limit(100),
      supabase.from('repair_shops').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]);
    const firstError = itemsResult.error || storesResult.error || servicesResult.error || mediaResult.error || repairShopCountResult.error;
    if (firstError) {
      console.error('Admin moderation queue load failed:', firstError);
      toast({ title: ar ? 'تعذر تحميل عناصر المراجعة' : 'Impossible de charger la file de modération', variant: 'destructive' });
    }
    setItems(itemsResult.data || []);
    setItemImagesById({});
    setStores(storesResult.data || []);
    setServices(servicesResult.data || []);
    setRepairShops(repairShopResult || []);
    setPendingCounts({
      items: itemsResult.count ?? itemsResult.data?.length ?? 0,
      stores: storesResult.count ?? storesResult.data?.length ?? 0,
      repairShops: repairShopCountResult.count ?? repairShopResult.length,
      services: servicesResult.count ?? servicesResult.data?.length ?? 0,
      media: mediaResult.count ?? mediaResult.data?.length ?? 0,
    });
    // Do not generate up to 100 signed previews while opening the moderation tab.
    // Preview URLs are fetched only when an administrator explicitly requests one.
    setMedia((mediaResult.data || []) as PendingMedia[]);
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const setStatus = async (table: 'items' | 'stores' | 'repair_services' | 'repair_shops', id: string, status: 'approved' | 'rejected') => {
    if (status === 'approved' && table === 'items') {
      const reviewedImages = itemImagesById[id];
      if (!reviewedImages) {
        toast({ title: ar ? 'راجع الصور أولاً' : 'Vérifiez les photos d’abord', description: ar ? 'حمّل صور الإعلان وراجعها قبل الموافقة.' : 'Chargez et vérifiez les photos de l’annonce avant validation.', variant: 'destructive' });
        return;
      }
      if (!reviewedImages.length) {
        toast({ title: ar ? 'لا يمكن الموافقة دون صور' : 'Impossible d’approuver sans photos', description: ar ? 'يجب أن يحتوي الإعلان على صورة واحدة على الأقل.' : 'Ajoutez au moins une photo.', variant: 'destructive' });
        return;
      }
    }
    if (status === 'approved' && (table === 'items' || table === 'repair_services')) {
      const parentResult = table === 'items'
        ? await supabase.from('items').select('store_id').eq('id', id).maybeSingle()
        : await supabase.from('repair_services').select('store_id').eq('id', id).maybeSingle();
      if (parentResult.error || !parentResult.data?.store_id) {
        toast({ title: ar ? 'تعذر التحقق من المتجر المرتبط' : 'Impossible de vérifier le magasin associé', variant: 'destructive' });
        return;
      }
      const storeResult = await supabase.from('stores').select('status').eq('id', parentResult.data.store_id).maybeSingle();
      if (storeResult.error || storeResult.data?.status !== 'approved') {
        toast({ title: ar ? 'يجب الموافقة على المتجر أولاً' : 'Le magasin doit être approuvé avant son produit ou service', variant: 'destructive' });
        return;
      }
    }
    setActionId(id);
    let error: { message: string } | null = null;
    let updated = false;
    if (table === 'items') {
      const result = await supabase.from('items').update({ status }).eq('id', id).select('id').maybeSingle();
      error = result.error;
      updated = Boolean(result.data);
    } else if (table === 'stores') {
      const result = await supabase.from('stores').update({ status }).eq('id', id).select('id').maybeSingle();
      error = result.error;
      updated = Boolean(result.data);
    } else if (table === 'repair_services') {
      const result = await supabase.from('repair_services').update({ status }).eq('id', id).select('id').maybeSingle();
      error = result.error;
      updated = Boolean(result.data);
    } else {
      const result = status === 'approved' ? await approveRepairShop(id) : await rejectRepairShop(id);
      error = result.success ? null : { message: result.error || 'Repair shop update failed' };
      updated = result.success;
    }
    setActionId(null);
    if (error || !updated) {
      console.error('Moderation action failed:', error);
      toast({ title: ar ? 'تعذر تنفيذ الإجراء' : 'Action impossible', description: error?.message || (ar ? 'لم يتم العثور على العنصر أو لا تملك الصلاحية.' : 'Élément introuvable ou autorisation insuffisante.'), variant: 'destructive' });
      return;
    }
    toast({ title: status === 'approved' ? (ar ? 'تمت الموافقة' : 'Élément approuvé') : (ar ? 'تم الرفض' : 'Élément refusé') });
    if (table === 'items') setItems(current => current.filter(row => row.id !== id));
    if (table === 'stores') setStores(current => current.filter(row => row.id !== id));
    if (table === 'repair_services') setServices(current => current.filter(row => row.id !== id));
    if (table === 'repair_shops') setRepairShops(current => current.filter(row => row.id !== id));
  };

  const loadItemImages = async (id: string) => {
    if (itemPreviewLoadingId === id || Object.prototype.hasOwnProperty.call(itemImagesById, id)) return;
    setItemPreviewLoadingId(id);
    const { data, error } = await supabase.from('item_images').select('image_url,alt_text_ar,alt_text_fr,sort_order').eq('item_id', id).order('sort_order', { ascending: true });
    setItemPreviewLoadingId(null);
    if (error) {
      toast({ title: ar ? 'تعذر تحميل صور الإعلان' : 'Impossible de charger les photos', description: error.message, variant: 'destructive' });
      return;
    }
    setItemImagesById(current => ({ ...current, [id]: data || [] }));
  };

  const loadMediaPreview = async (id: string) => {
    if (previewLoadingId === id || media.find(entry => entry.id === id)?.previewUrl) return;
    setPreviewLoadingId(id);
    const { data, error } = await supabase.functions.invoke('media-review', { body: { action: 'preview', id } });
    setPreviewLoadingId(null);
    if (error || !data?.url) {
      toast({ title: ar ? 'تعذر تحميل المعاينة الآمنة' : 'Aperçu sécurisé indisponible', description: error?.message, variant: 'destructive' });
      return;
    }
    setMedia(current => current.map(entry => entry.id === id ? { ...entry, previewUrl: data.url } : entry));
  };

  const reviewMedia = async (id: string, status: 'approved' | 'rejected') => {
    setActionId(id);
    const { data, error } = await supabase.functions.invoke('media-review', { body: { action: 'review', id, status } });
    setActionId(null);
    if (error || !data?.success) {
      toast({ title: ar ? 'تعذرت مراجعة الصورة' : 'Impossible de traiter la photo', description: data?.error || error?.message, variant: 'destructive' });
      return;
    }
    setMedia(current => current.filter(entry => entry.id !== id));
    if (status === 'approved') toast({ title: ar ? 'تم قبول الصورة ونشرها' : 'Photo approuvée et publiée' });
    else toast({ title: ar ? 'تم رفض الصورة' : 'Photo refusée' });
  };

  const renderRows = <T extends { id: string; status: string; created_at: string },>(
    rows: T[],
    table: 'items' | 'stores' | 'repair_services' | 'repair_shops',
    getTitle: (row: T) => string,
  ) => rows.length === 0
    ? <p className="py-5 text-center text-sm text-muted-foreground">{ar ? 'لا توجد عناصر قيد المراجعة.' : 'Aucun élément en attente.'}</p>
    : <div className="space-y-3">{rows.map(row => (
      <article key={row.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-border p-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium break-words">{getTitle(row)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA')} · <Badge variant="secondary">{ar ? 'قيد المراجعة' : 'En attente'}</Badge></p>
          {table === 'items' && (() => {
            const item = row as unknown as PendingItem;
            const imagesLoaded = Object.prototype.hasOwnProperty.call(itemImagesById, item.id);
            const images = itemImagesById[item.id] || [];
            return <div className="mt-3 space-y-3 rounded-lg bg-muted/40 p-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm">
                <p><strong>{ar ? 'النوع:' : 'Type:'}</strong> {item.item_type || '—'}</p>
                <p><strong>{ar ? 'الحالة:' : 'État:'}</strong> {item.condition || '—'}</p>
                <p><strong>{ar ? 'السعر:' : 'Prix:'}</strong> {item.price != null ? String(item.price) + ' MAD' : item.price_text || '—'}</p>
                <p><strong>{ar ? 'العلامة:' : 'Marque:'}</strong> {item.brand || '—'}</p>
                <p><strong>{ar ? 'الموديل:' : 'Modèle:'}</strong> {item.model || '—'}</p>
                <p><strong>{ar ? 'المتجر:' : 'Magasin:'}</strong> {(ar ? item.store?.name_ar : item.store?.name_fr) || '—'}</p>
              </div>
              <div><p className="mb-1 text-sm font-semibold">{ar ? 'وصف الإعلان' : 'Description'}</p><p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{(ar ? item.description_ar : item.description_fr) || (ar ? item.description_fr : item.description_ar) || (ar ? 'لا يوجد وصف' : 'Aucune description')}</p></div>
              <div><p className="mb-2 text-sm font-semibold">{ar ? 'صور الإعلان' : 'Photos de l’annonce'}{imagesLoaded ? ' (' + images.length + ')' : ''}</p>
                {!imagesLoaded ? <Button type="button" size="sm" variant="outline" onClick={() => void loadItemImages(item.id)} disabled={itemPreviewLoadingId === item.id}>{itemPreviewLoadingId === item.id ? (ar ? 'جارٍ تحميل الصور...' : 'Chargement des photos...') : (ar ? 'تحميل صور الإعلان لمراجعتها' : 'Charger les photos pour vérification')}</Button> : images.length ? <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">{images.map((image, index) => <a key={image.image_url + index} href={image.image_url} target="_blank" rel="noreferrer" className="group block"><img src={image.image_url} alt={image.alt_text_fr || image.alt_text_ar || ('Photo ' + (index + 1))} loading="lazy" className="h-32 w-full rounded-md border object-contain bg-background" /><span className="text-xs text-muted-foreground">{ar ? 'الصورة ' + (index + 1) + ' · فتح بالحجم الكامل' : 'Photo ' + (index + 1) + ' · ouvrir en grand'}</span></a>)}</div> : <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{ar ? 'تحذير: لا توجد صور لهذا الإعلان. لا توافق عليه.' : 'Attention : aucune photo. Ne pas approuver.'}</p>}
              </div>
            </div>;
          })()}
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" onClick={() => void setStatus(table, row.id, 'approved')} disabled={actionId === row.id || (table === 'items' && !Object.prototype.hasOwnProperty.call(itemImagesById, row.id))}><Check className="h-4 w-4 mr-1" />{ar ? 'موافقة' : 'Approuver'}</Button>
          <Button size="sm" variant="destructive" onClick={() => void setStatus(table, row.id, 'rejected')} disabled={actionId === row.id}><X className="h-4 w-4 mr-1" />{ar ? 'رفض' : 'Refuser'}</Button>
        </div>
      </article>
    ))}</div>;

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="text-xl font-semibold">{ar ? 'مراجعة المحتوى' : 'Modération du contenu'}</h2><p className="text-sm text-muted-foreground">{ar ? 'راجع المنتجات والمتاجر وخدمات الإصلاح قبل ظهورها للزوار.' : 'Validez les produits, magasins et services avant leur publication.'}</p></div>
        <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />{ar ? 'تحديث' : 'Actualiser'}</Button>
      </div>
      {loading ? <p className="py-10 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الطلبات...' : 'Chargement des demandes...'}</p> : <>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="glass-card rounded-xl p-4"><p className="text-sm text-muted-foreground">{ar ? 'المنتجات' : 'Produits'}</p><p className="text-2xl font-bold">{pendingCounts.items.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p></div>
          <div className="glass-card rounded-xl p-4"><p className="text-sm text-muted-foreground">{ar ? 'المتاجر' : 'Magasins'}</p><p className="text-2xl font-bold">{pendingCounts.stores.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p></div>
          <div className="glass-card rounded-xl p-4"><p className="text-sm text-muted-foreground">{ar ? 'خدمات الإصلاح' : 'Services'}</p><p className="text-2xl font-bold">{pendingCounts.services.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p></div>
          <div className="glass-card rounded-xl p-4"><p className="text-sm text-muted-foreground">{ar ? 'محلات الإصلاح' : 'Ateliers'}</p><p className="text-2xl font-bold">{pendingCounts.repairShops.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p></div>
        </div>
        <div className="space-y-4">
          <div className="glass-card rounded-xl p-5 space-y-3">
            <h3 className="font-semibold flex items-center justify-between">{ar ? 'صور الحسابات والمتاجر ومحلات الإصلاح' : 'Photos des profils, magasins et ateliers'} <Badge variant="secondary">{pendingCounts.media.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</Badge></h3>
            {media.length === 0 ? <p className="py-4 text-center text-sm text-muted-foreground">{ar ? 'لا توجد صور تنتظر المراجعة.' : 'Aucune photo en attente.'}</p> : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{media.map(entry => <article key={entry.id} className="rounded-lg border p-3 space-y-3">
              <div className="flex items-center justify-between gap-2 text-sm"><strong>{entry.media_type === 'avatar' ? (ar ? 'صورة حساب شخصي' : 'Photo de profil') : entry.media_type === 'store' ? (ar ? 'صورة متجر' : 'Photo de magasin') : (ar ? 'صورة محل إصلاح / تقني' : 'Photo d’atelier / technicien')}</strong><Badge variant="secondary">{ar ? 'قيد المراجعة' : 'En attente'}</Badge></div>
              <p className="text-xs text-muted-foreground break-all">{ar ? 'معرّف صاحب الصورة:' : 'Compte :'} {entry.user_id}</p>
              {entry.previewUrl ? <a href={entry.previewUrl} target="_blank" rel="noreferrer"><img src={entry.previewUrl} alt="Media à modérer" loading="lazy" className="w-full h-56 rounded-md border object-contain bg-muted" /></a> : <div className="flex items-center gap-2"><p className="text-sm text-muted-foreground">{ar ? 'المعاينة الآمنة لم تُحمّل بعد.' : 'L’aperçu sécurisé n’a pas encore été chargé.'}</p><Button type="button" size="sm" variant="outline" onClick={() => void loadMediaPreview(entry.id)} disabled={previewLoadingId === entry.id}>{previewLoadingId === entry.id ? (ar ? 'جارٍ التحميل...' : 'Chargement...') : (ar ? 'تحميل المعاينة' : 'Charger l’aperçu')}</Button></div>}
              <div className="flex gap-2"><Button size="sm" onClick={() => void reviewMedia(entry.id,'approved')} disabled={actionId===entry.id || !entry.previewUrl}><Check className="h-4 w-4 mr-1"/>{ar ? 'قبول ونشر' : 'Approuver et publier'}</Button><Button size="sm" variant="destructive" onClick={() => void reviewMedia(entry.id,'rejected')} disabled={actionId===entry.id}><X className="h-4 w-4 mr-1"/>{ar ? 'رفض' : 'Refuser'}</Button></div>
            </article>)}</div>}
          </div>
          <div className="glass-card rounded-xl p-5 space-y-3"><h3 className="font-semibold flex items-center gap-2"><ShieldCheck className="h-4 w-4" />{ar ? 'المنتجات' : 'Produits'} <Badge variant="secondary">{pendingCounts.items.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</Badge></h3>{pendingCounts.items > items.length && <p className="text-xs text-muted-foreground">{ar ? `يُعرض ${items.length} من أصل ${pendingCounts.items} طلباً؛ القائمة محدودة حالياً بـ100 عنصر.` : `Affichage de ${items.length} sur ${pendingCounts.items} demandes ; la liste est limitée à 100 éléments.`}</p>}{renderRows(items, 'items', row => ar ? row.title_ar : row.title_fr)}</div>
          <div className="glass-card rounded-xl p-5 space-y-3"><h3 className="font-semibold">{ar ? 'المتاجر' : 'Magasins'} <Badge variant="secondary">{pendingCounts.stores.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</Badge></h3>{pendingCounts.stores > stores.length && <p className="text-xs text-muted-foreground">{ar ? `يُعرض ${stores.length} من أصل ${pendingCounts.stores} طلباً؛ القائمة محدودة حالياً بـ100 عنصر.` : `Affichage de ${stores.length} sur ${pendingCounts.stores} demandes ; la liste est limitée à 100 éléments.`}</p>}{renderRows(stores, 'stores', row => ar ? row.name_ar : row.name_fr)}</div>
          <div className="glass-card rounded-xl p-5 space-y-3"><h3 className="font-semibold">{ar ? 'خدمات الإصلاح' : 'Services de réparation'} <Badge variant="secondary">{pendingCounts.services.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</Badge></h3>{pendingCounts.services > services.length && <p className="text-xs text-muted-foreground">{ar ? `يُعرض ${services.length} من أصل ${pendingCounts.services} طلباً؛ القائمة محدودة حالياً بـ100 عنصر.` : `Affichage de ${services.length} sur ${pendingCounts.services} demandes ; la liste est limitée à 100 éléments.`}</p>}{renderRows(services, 'repair_services', row => ar ? row.service_name_ar : row.service_name_fr)}</div>
          <div className="glass-card rounded-xl p-5 space-y-3"><h3 className="font-semibold">{ar ? 'محلات الإصلاح' : 'Ateliers de réparation'} <Badge variant="secondary">{pendingCounts.repairShops.toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</Badge></h3>{pendingCounts.repairShops > repairShops.length && <p className="text-xs text-muted-foreground">{ar ? `يُعرض ${repairShops.length} من أصل ${pendingCounts.repairShops} طلباً؛ القائمة محدودة حالياً بـ100 عنصر.` : `Affichage de ${repairShops.length} sur ${pendingCounts.repairShops} demandes ; la liste est limitée à 100 éléments.`}</p>}{renderRows(repairShops, 'repair_shops', row => row.name)}</div>
        </div>
      </>}
    </section>
  );
}
