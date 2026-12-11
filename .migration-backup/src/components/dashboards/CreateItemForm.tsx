import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PackagePlus, Plus, X } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId, createItem } from '@/lib/supabase/stores';
import { supabase } from '@/lib/supabase/client';
import { uploadImages, deleteImages } from '@/lib/supabase/storage';
import type { StoreWithRelations } from '@/lib/supabase/stores';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';

interface Props { language: 'ar' | 'fr'; onCreated?: () => void }

export function CreateItemForm({ language, onCreated }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const ar = language === 'ar';
  const [store, setStore] = useState<StoreWithRelations | null>(null);
  const [checkingStore, setCheckingStore] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [cityId, setCityId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [form, setForm] = useState({
    title_ar: '', title_fr: '', description_ar: '', description_fr: '',
    item_type: 'phone', condition: 'used', price: '', brand: '', model: '',
    phone: '', whatsapp: '',
  });
  const [details, setDetails] = useState({ partCategory: '', deviceKind: 'phone', storage: '', ram: '', batteryHealth: '', warranty: '', color: '', partState: 'working', compatibleModel: '', customPart: '' });

  const loadStore = useCallback(async () => {
    if (!user?.id) { setStore(null); setCheckingStore(false); return; }
    setCheckingStore(true);
    const result = await getStoreByUserId(user.id);
    setStore(result);
    setCityId(result?.city_id || '');
    setNeighborhoodId(result?.neighborhood_id || '');
    setCheckingStore(false);
  }, [user?.id]);

  useEffect(() => { void loadStore(); }, [loadStore]);

  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id || !store) return;
    const price = form.price.trim() ? Number(form.price) : null;
    if (!form.title_ar.trim() || !form.title_fr.trim() || (price !== null && (!Number.isFinite(price) || price < 0))) {
      toast({ title: ar ? 'يرجى إدخال العنوانين والتحقق من السعر' : 'Vérifiez les deux titres et le prix', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const base = (form.title_fr || form.title_ar).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'article';
    const slug = `${base}-${Date.now().toString(36)}`;
    try {
      const item = await createItem({
        store_id: store.id,
        city_id: cityId || null,
        neighborhood_id: neighborhoodId || null,
        neighborhood_custom: store.neighborhood_custom || null,
        item_type: form.item_type,
        condition: form.condition,
        title_ar: form.title_ar.trim(),
        title_fr: form.title_fr.trim(),
        slug,
        description_ar: form.description_ar.trim() || null,
        description_fr: form.description_fr.trim() || null,
        price,
        currency: 'MAD',
        brand: form.brand.trim() || null,
        model: form.model.trim() || null,
        details: {
          ...details,
          partCategory: details.partCategory === '__other__' ? details.customPart.trim() : details.partCategory,
        },
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        status: 'pending',
        is_demo: false,
      });
      if (!item) throw new Error('ITEM_CREATE_FAILED');

      let imageWarning = '';
      if (imageFiles.length > 0) {
        const { urls, errors } = await uploadImages(imageFiles, `items/${user.id}`, 6);
        if (urls.length > 0) {
          const { error: imageError } = await supabase.from('item_images').insert(
            urls.map((image_url, index) => ({
              item_id: item.id,
              image_url,
              alt_text_ar: form.title_ar.trim(),
              alt_text_fr: form.title_fr.trim(),
              sort_order: index,
            }))
          );
          if (imageError) {
            console.error('Product image records could not be saved:', imageError);
            await deleteImages(urls);
            imageWarning = ar ? 'تعذر ربط الصور بالمنتج، وتمت محاولة حذف الملفات غير المرتبطة.' : 'Les photos n’ont pas pu être associées au produit ; leur suppression a été tentée.';
          }
        }
        if (errors.length > 0) imageWarning = ar ? 'تعذر رفع بعض الصور.' : 'Certaines photos n’ont pas pu être téléversées.';
      }

      toast({
        title: ar ? 'تم إرسال المنتج للمراجعة' : 'Produit envoyé pour validation',
        description: imageWarning || (ar ? 'سيظهر للزوار بعد موافقة الإدارة.' : 'Il sera visible après validation par l’administration.'),
      });
      setForm({ title_ar: '', title_fr: '', description_ar: '', description_fr: '', item_type: 'phone', condition: 'used', price: '', brand: '', model: '', phone: '', whatsapp: '' });
      setImageFiles([]);
      setDetails({ partCategory: '', deviceKind: 'phone', storage: '', ram: '', batteryHealth: '', warranty: '', color: '', partState: 'working', compatibleModel: '', customPart: '' });
      setOpen(false);
      onCreated?.();
    } catch (error) {
      console.error('Product creation failed:', error);
      toast({ title: ar ? 'تعذر إضافة المنتج. تحقق من بيانات المتجر والصلاحيات.' : 'Impossible d’ajouter le produit. Vérifiez le magasin et les autorisations.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  if (checkingStore) return <div className="glass-card rounded-xl p-4 text-sm text-muted-foreground">{ar ? 'جارٍ التحقق من المتجر...' : 'Vérification du magasin...'}</div>;
  if (!store) return <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"><p className="text-sm text-muted-foreground">{ar ? 'أنشئ ملف متجرك أولاً قبل إضافة المنتجات.' : 'Créez d’abord votre profil magasin avant d’ajouter des produits.'}</p><Button type="button" variant="outline" onClick={() => navigate('/dashboard?view=store')}>{ar ? 'إعداد المتجر' : 'Configurer le magasin'}</Button></div>;

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div><h2 className={`text-lg font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'إضافة منتج' : 'Ajouter un produit'}</h2><p className="text-sm text-muted-foreground">{ar ? 'أرسل منتجاً جديداً للمراجعة قبل نشره.' : 'Soumettez un produit pour validation avant publication.'}</p></div>
        <Button type="button" onClick={() => setOpen(value => !value)}><Plus className="h-4 w-4 mr-2" />{open ? (ar ? 'إغلاق' : 'Fermer') : (ar ? 'منتج جديد' : 'Nouveau produit')}</Button>
      </div>
      {open && <form onSubmit={submit} className="glass-card rounded-xl p-5 space-y-4" dir={ar ? 'rtl' : 'ltr'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? 'العنوان بالعربية *' : 'Titre en arabe *'}</Label><Input required value={form.title_ar} onChange={e => update('title_ar', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'العنوان بالفرنسية *' : 'Titre en français *'}</Label><Input required value={form.title_fr} onChange={e => update('title_fr', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'المدينة' : 'Ville'}</Label><CitySelector value={cityId || undefined} onChange={(value) => { setCityId(value); setNeighborhoodId(''); }} language={ar ? 'ar' : 'fr'} /></div>
          <div className="space-y-2"><Label>{ar ? 'الحي' : 'Quartier'}</Label>{cityId ? <NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={(value) => setNeighborhoodId(value)} language={ar ? 'ar' : 'fr'} userId={user?.id} /> : <p className="text-xs text-muted-foreground">{ar ? 'اختر المدينة أولاً' : 'Choisissez d’abord une ville'}</p>}</div>
          <div className="space-y-2"><Label>{ar ? 'نوع المنتج' : 'Type de produit'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.item_type} onChange={e => { update('item_type', e.target.value); setDetails(v => ({...v, deviceKind: e.target.value === 'spare_part' ? 'phone' : e.target.value === 'computer_part' ? 'laptop' : v.deviceKind})); }}><option value="phone">{ar ? 'هاتف' : 'Téléphone'}</option><option value="spare_part">{ar ? 'قطعة غيار' : 'Pièce détachée'}</option><option value="equipment">{ar ? 'معدات' : 'Équipement'}</option><option value="computer">{ar ? 'حاسوب' : 'Ordinateur'}</option><option value="computer_part">{ar ? 'قطعة حاسوب' : 'Pièce informatique'}</option><option value="donor_phone">{ar ? 'هاتف للتبرع' : 'Téléphone donateur'}</option></select></div>
          {(form.item_type === 'spare_part' || form.item_type === 'computer_part') && <>
            <div className="md:col-span-2 rounded-lg border border-border/70 bg-muted/20 p-4 space-y-3">
              <h3 className="font-semibold">{ar ? 'تفاصيل قطعة الغيار' : 'Détails de la pièce détachée'}</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2"><Label>{ar ? 'الجهاز المخصص له' : 'Appareil compatible'}</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.deviceKind} onChange={e => setDetails(v => ({...v, deviceKind:e.target.value}))}>
                    <option value="phone">{ar ? 'هاتف' : 'Téléphone'}</option><option value="laptop">{ar ? 'حاسوب محمول' : 'Ordinateur portable'}</option><option value="desktop">{ar ? 'حاسوب مكتبي' : 'Ordinateur de bureau'}</option><option value="tablet">{ar ? 'لوحي' : 'Tablette'}</option>
                  </select>
                </div>
                <div className="space-y-2"><Label>{ar ? 'نوع القطعة' : 'Type de pièce'}</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.partCategory} onChange={e => setDetails(v => ({...v, partCategory:e.target.value}))} required>
                    <option value="">{ar ? 'اختر القطعة' : 'Choisir une pièce'}</option>
                    {(form.item_type === 'spare_part' ? [
                      ['screen', 'شاشة / Écran'], ['battery', 'بطارية / Batterie'], ['camera', 'كاميرا / Caméra'], ['motherboard', 'لوحة أم / Carte mère'], ['charging_port', 'منفذ الشحن / Connecteur de charge'], ['back_cover', 'غطاء خلفي / Cache arrière'], ['buttons', 'أزرار / Boutons'], ['speaker', 'سماعة / Haut-parleur'], ['flex_cable', 'كابل فليكس / Nappe'], ['other', 'قطعة أخرى / Autre']
                    ] : [
                      ['screen', 'شاشة / Écran'], ['keyboard', 'لوحة مفاتيح / Clavier'], ['battery', 'بطارية / Batterie'], ['charger', 'شاحن / Chargeur'], ['ram', 'ذاكرة RAM / Mémoire RAM'], ['ssd_hdd', 'قرص SSD/HDD / Disque'], ['motherboard', 'لوحة أم / Carte mère'], ['processor', 'معالج / Processeur'], ['fan', 'مروحة / Ventilateur'], ['gpu', 'بطاقة رسومات / Carte graphique'], ['other', 'قطعة أخرى / Autre']
                    ]).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                {details.partCategory === 'other' && <div className="space-y-2"><Label>{ar ? 'اكتب نوع القطعة' : 'Précisez la pièce'}</Label><Input required value={details.customPart} onChange={e => setDetails(v => ({...v, customPart:e.target.value}))} /></div>}
                <div className="space-y-2"><Label>{ar ? 'الموديل المتوافق' : 'Modèle compatible'}</Label><Input value={details.compatibleModel} onChange={e => setDetails(v => ({...v, compatibleModel:e.target.value}))} placeholder={ar ? 'مثال: iPhone 13 Pro' : 'Ex. : iPhone 13 Pro'} /></div>
                <div className="space-y-2"><Label>{ar ? 'حالة القطعة' : 'État de la pièce'}</Label>
                  <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.partState} onChange={e => setDetails(v => ({...v, partState:e.target.value}))}>
                    <option value="working">{ar ? 'تعمل بشكل جيد' : 'Fonctionne'}</option><option value="partial">{ar ? 'تعمل جزئياً' : 'Fonctionnement partiel'}</option><option value="unknown">{ar ? 'غير مجربة' : 'Non testée'}</option><option value="damaged">{ar ? 'معطلة' : 'Défectueuse'}</option>
                  </select>
                </div>
              </div>
            </div>
          </>}
          {form.item_type === 'phone' && <div className="md:col-span-2 rounded-lg border border-border/70 bg-muted/20 p-4 space-y-3">
            <h3 className="font-semibold">{ar ? 'مواصفات الهاتف (اختيارية)' : 'Caractéristiques du téléphone (facultatif)'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2"><Label>{ar ? 'سعة التخزين' : 'Stockage'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.storage} onChange={e => setDetails(v => ({...v,storage:e.target.value}))}><option value="">{ar ? 'اختر' : 'Choisir'}</option>{['32 GB','64 GB','128 GB','256 GB','512 GB','1 TB'].map(x=><option key={x}>{x}</option>)}</select></div>
              <div className="space-y-2"><Label>RAM</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.ram} onChange={e => setDetails(v => ({...v,ram:e.target.value}))}><option value="">—</option>{['2 GB','4 GB','6 GB','8 GB','12 GB','16 GB'].map(x=><option key={x}>{x}</option>)}</select></div>
              <div className="space-y-2"><Label>{ar ? 'صحة البطارية (%)' : 'Santé batterie (%)'}</Label><Input type="number" min="1" max="100" value={details.batteryHealth} onChange={e => setDetails(v => ({...v,batteryHealth:e.target.value}))} /></div>
              <div className="space-y-2"><Label>{ar ? 'اللون' : 'Couleur'}</Label><Input value={details.color} onChange={e => setDetails(v => ({...v,color:e.target.value}))} /></div>
              <div className="space-y-2"><Label>{ar ? 'الضمان' : 'Garantie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={details.warranty} onChange={e => setDetails(v => ({...v,warranty:e.target.value}))}><option value="">—</option><option value="yes">{ar ? 'متوفر' : 'Disponible'}</option><option value="no">{ar ? 'غير متوفر' : 'Aucune'}</option></select></div>
            </div>
          </div>}
          <div className="space-y-2"><Label>{ar ? 'الحالة' : 'État'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.condition} onChange={e => update('condition', e.target.value)}><option value="new">{ar ? 'جديد' : 'Neuf'}</option><option value="used">{ar ? 'مستعمل' : 'Occasion'}</option><option value="refurbished">{ar ? 'مجدد' : 'Reconditionné'}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'السعر بالدرهم' : 'Prix en MAD'}</Label><Input type="number" min="0" step="0.01" value={form.price} onChange={e => update('price', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? ((form.item_type === 'spare_part' || form.item_type === 'computer_part') ? 'ماركة الجهاز المتوافق' : 'العلامة التجارية') : ((form.item_type === 'spare_part' || form.item_type === 'computer_part') ? 'Marque de l’appareil compatible' : 'Marque')}</Label><Input value={form.brand} onChange={e => update('brand', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? ((form.item_type === 'spare_part' || form.item_type === 'computer_part') ? 'موديل الجهاز المتوافق' : 'الموديل') : ((form.item_type === 'spare_part' || form.item_type === 'computer_part') ? 'Modèle compatible' : 'Modèle')}</Label><Input value={form.model} onChange={e => update('model', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الهاتف للتواصل' : 'Téléphone de contact'}</Label><Input value={form.phone} onChange={e => update('phone', e.target.value)} /></div>
          <div className="space-y-2"><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => update('whatsapp', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالعربية' : 'Description en arabe'}</Label><Textarea rows={3} value={form.description_ar} onChange={e => update('description_ar', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالفرنسية' : 'Description en français'}</Label><Textarea rows={3} value={form.description_fr} onChange={e => update('description_fr', e.target.value)} /></div>
          <div className="space-y-2 md:col-span-2"><Label>{ar ? 'صور المنتج (حتى 6 صور)' : 'Photos du produit (6 maximum)'}</Label><Input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setImageFiles(Array.from(event.target.files || []).slice(0, 6))} /><p className="text-xs text-muted-foreground">{ar ? `تم اختيار ${imageFiles.length} من 6 صور. الحد الأقصى للصورة 5 ميغابايت.` : `${imageFiles.length} photo(s) sélectionnée(s) sur 6. 5 Mo maximum par image.`}</p></div>
        </div>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving}><PackagePlus className="h-4 w-4 mr-2" />{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال للمراجعة' : 'Soumettre pour validation')}</Button><Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}><X className="h-4 w-4 mr-2" />{ar ? 'إلغاء' : 'Annuler'}</Button></div>
      </form>}
    </section>
  );
}
