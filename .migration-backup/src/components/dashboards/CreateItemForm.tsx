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
  const [phoneDetails, setPhoneDetails] = useState({
    color: '', storage: '', ram: '', battery_health: '', battery_capacity: '',
    screen_size: '', screen_resolution: '', refresh_rate: '', processor: '',
    rear_camera: '', front_camera: '', operating_system: '', network: '',
    sim_type: '', warranty: '', accessories: '', condition_notes: '',
    repaired_before: '',
  });
  const updatePhoneDetail = (key: keyof typeof phoneDetails, value: string) =>
    setPhoneDetails(current => ({ ...current, [key]: value }));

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
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        status: 'pending',
        is_demo: false,
        ...(form.item_type === 'phone' ? {
          phone_details: Object.fromEntries(
            Object.entries(phoneDetails).filter(([, value]) => value.trim() !== '')
          ),
        } : {}),
      } as any);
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
      setPhoneDetails({ color: '', storage: '', ram: '', battery_health: '', battery_capacity: '', screen_size: '', screen_resolution: '', refresh_rate: '', processor: '', rear_camera: '', front_camera: '', operating_system: '', network: '', sim_type: '', warranty: '', accessories: '', condition_notes: '', repaired_before: '' });
      setImageFiles([]);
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
          <div className="space-y-2"><Label>{ar ? 'نوع المنتج' : 'Type de produit'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.item_type} onChange={e => update('item_type', e.target.value)}><option value="phone">{ar ? 'هاتف' : 'Téléphone'}</option><option value="spare_part">{ar ? 'قطعة غيار' : 'Pièce détachée'}</option><option value="equipment">{ar ? 'معدات' : 'Équipement'}</option><option value="computer">{ar ? 'حاسوب' : 'Ordinateur'}</option><option value="computer_part">{ar ? 'قطعة حاسوب' : 'Pièce informatique'}</option><option value="donor_phone">{ar ? 'هاتف للتبرع' : 'Téléphone donateur'}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'الحالة' : 'État'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.condition} onChange={e => update('condition', e.target.value)}><option value="new">{ar ? 'جديد' : 'Neuf'}</option><option value="used">{ar ? 'مستعمل' : 'Occasion'}</option><option value="refurbished">{ar ? 'مجدد' : 'Reconditionné'}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'السعر بالدرهم' : 'Prix en MAD'}</Label><Input type="number" min="0" step="0.01" value={form.price} onChange={e => update('price', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'العلامة التجارية' : 'Marque'}</Label><Input value={form.brand} onChange={e => update('brand', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الموديل' : 'Modèle'}</Label><Input value={form.model} onChange={e => update('model', e.target.value)} /></div>
          {form.item_type === 'phone' && <div className="md:col-span-2 rounded-xl border border-border p-4 space-y-4">
            <div><h3 className="font-semibold">{ar ? 'المواصفات التقنية للهاتف' : 'Fiche technique du téléphone'}</h3><p className="text-xs text-muted-foreground mt-1">{ar ? 'أدخل المعلومات المتوفرة فقط. الحقول غير المعروفة اختيارية.' : 'Renseignez uniquement les informations disponibles. Tous ces champs sont facultatifs.'}</p></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {([
                ['color', ar ? 'اللون' : 'Couleur', 'Black / Noir'],
                ['storage', ar ? 'سعة التخزين' : 'Stockage', '128 GB'],
                ['ram', ar ? 'الذاكرة العشوائية RAM' : 'Mémoire RAM', '8 GB'],
                ['processor', ar ? 'المعالج' : 'Processeur', 'Snapdragon ...'],
                ['screen_size', ar ? 'حجم الشاشة' : 'Taille écran', '6.7 pouces'],
                ['screen_resolution', ar ? 'دقة الشاشة' : 'Résolution écran', 'FHD+ / 2K'],
                ['refresh_rate', ar ? 'معدل التحديث' : 'Taux de rafraîchissement', '120 Hz'],
                ['rear_camera', ar ? 'الكاميرا الخلفية' : 'Caméra arrière', '50 MP'],
                ['front_camera', ar ? 'الكاميرا الأمامية' : 'Caméra frontale', '12 MP'],
                ['battery_capacity', ar ? 'سعة البطارية' : 'Capacité batterie', '5000 mAh'],
                ['battery_health', ar ? 'صحة البطارية' : 'État de la batterie', '92%'],
                ['operating_system', ar ? 'نظام التشغيل' : 'Système d’exploitation', 'Android 15 / iOS'],
                ['network', ar ? 'الشبكة' : 'Réseau', '4G / 5G'],
                ['sim_type', ar ? 'نوع الشريحة' : 'Type de SIM', 'Nano SIM / eSIM'],
                ['warranty', ar ? 'الضمان' : 'Garantie', ar ? 'مثلاً: 3 أشهر' : 'Ex. : 3 mois'],
                ['accessories', ar ? 'الملحقات' : 'Accessoires', ar ? 'علبة، شاحن، كابل...' : 'Boîte, chargeur, câble...'],
              ] as const).map(([key, label, placeholder]) => <div key={key} className="space-y-1"><Label>{label}</Label><Input value={phoneDetails[key]} placeholder={placeholder} onChange={e => updatePhoneDetail(key, e.target.value)} /></div>)}
              <div className="space-y-1"><Label>{ar ? 'هل سبق إصلاح الهاتف؟' : 'Téléphone déjà réparé ?'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={phoneDetails.repaired_before} onChange={e => updatePhoneDetail('repaired_before', e.target.value)}><option value="">{ar ? 'غير محدد' : 'Non précisé'}</option><option value="no">{ar ? 'لا' : 'Non'}</option><option value="yes">{ar ? 'نعم' : 'Oui'}</option></select></div>
              <div className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>{ar ? 'عيوب أو ملاحظات حول الحالة' : 'Défauts ou remarques sur l’état'}</Label><Textarea rows={2} value={phoneDetails.condition_notes} placeholder={ar ? 'مثلاً: خدوش، كسر الشاشة، ضعف البطارية...' : 'Ex. : rayures, écran fissuré, batterie faible...'} onChange={e => updatePhoneDetail('condition_notes', e.target.value)} /></div>
            </div>
          </div>}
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
