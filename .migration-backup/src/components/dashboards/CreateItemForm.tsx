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

function buildDeviceDetails(form: Record<string, string>) {
  const keys = [
    'display', 'resolution', 'chipset', 'ram', 'storage', 'rear_camera',
    'front_camera', 'battery', 'charging', 'os', 'network', 'sim_type',
    'color', 'dimensions', 'weight', 'refresh_rate', 'battery_health', 'warranty',
  ];
  const details: Record<string, string> = {};
  for (const key of keys) {
    const value = form[key]?.trim();
    if (value) details[key] = value;
  }
  return details;
}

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
    phone: '', whatsapp: '', display: '', resolution: '', chipset: '', ram: '', storage: '',
    rear_camera: '', front_camera: '', battery: '', charging: '', os: '', network: '',
    sim_type: '', color: '', dimensions: '', weight: '', refresh_rate: '', battery_health: '', warranty: '',
  });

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
        phone_details: (form.item_type === 'phone' || form.item_type === 'donor_phone') ? buildDeviceDetails(form) : undefined,
        computer_details: form.item_type === 'computer' ? buildDeviceDetails(form) : undefined,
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
      setForm({ title_ar: '', title_fr: '', description_ar: '', description_fr: '', item_type: 'phone', condition: 'used', price: '', brand: '', model: '', phone: '', whatsapp: '', display: '', resolution: '', chipset: '', ram: '', storage: '', rear_camera: '', front_camera: '', battery: '', charging: '', os: '', network: '', sim_type: '', color: '', dimensions: '', weight: '', refresh_rate: '', battery_health: '', warranty: '' });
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
          <div className="space-y-2"><Label>{ar ? 'الهاتف للتواصل' : 'Téléphone de contact'}</Label><Input value={form.phone} onChange={e => update('phone', e.target.value)} /></div>
          <div className="space-y-2"><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => update('whatsapp', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالعربية' : 'Description en arabe'}</Label><Textarea rows={3} value={form.description_ar} onChange={e => update('description_ar', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالفرنسية' : 'Description en français'}</Label><Textarea rows={3} value={form.description_fr} onChange={e => update('description_fr', e.target.value)} /></div>
          {(form.item_type === 'phone' || form.item_type === 'donor_phone' || form.item_type === 'computer') && <details className="md:col-span-2 rounded-lg border border-[#E7E2D9] p-4">
            <summary className="cursor-pointer font-medium">{ar ? 'المواصفات التقنية (اختيارية)' : 'Caractéristiques techniques (facultatives)'}</summary>
            <p className="my-3 text-xs text-muted-foreground">{ar ? 'أدخل فقط المواصفات المؤكدة. اترك الحقول غير المعروفة فارغة.' : 'Renseignez uniquement les caractéristiques confirmées. Laissez vides les informations inconnues.'}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                ['display', ar ? 'الشاشة' : 'Écran'], ['resolution', ar ? 'الدقة' : 'Résolution'],
                ['chipset', ar ? 'المعالج / الشريحة' : 'Processeur / chipset'], ['ram', 'RAM'],
                ['storage', ar ? 'التخزين' : 'Stockage'], ['rear_camera', ar ? 'الكاميرا الخلفية' : 'Caméra arrière'],
                ['front_camera', ar ? 'الكاميرا الأمامية' : 'Caméra frontale'], ['battery', ar ? 'سعة البطارية' : 'Batterie'],
                ['charging', ar ? 'الشحن' : 'Recharge'], ['os', ar ? 'نظام التشغيل' : 'Système'],
                ['network', ar ? 'الشبكة' : 'Réseau'], ['sim_type', ar ? 'نوع SIM' : 'Type SIM'],
                ['color', ar ? 'اللون' : 'Couleur'], ['dimensions', ar ? 'الأبعاد' : 'Dimensions'],
                ['weight', ar ? 'الوزن' : 'Poids'], ['refresh_rate', ar ? 'معدل التحديث' : 'Fréquence de rafraîchissement'],
                ['battery_health', ar ? 'صحة البطارية' : 'Santé de la batterie'], ['warranty', ar ? 'الضمان' : 'Garantie'],
              ] as const).map(([key, label]) => <div key={key} className="space-y-1">
                <Label>{label}</Label>
                <Input value={form[key]} onChange={event => update(key, event.target.value)} />
              </div>)}
            </div>
          </details>}
          <div className="space-y-2 md:col-span-2"><Label>{ar ? 'صور المنتج (حتى 6 صور)' : 'Photos du produit (6 maximum)'}</Label><Input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => setImageFiles(Array.from(event.target.files || []).slice(0, 6))} /><p className="text-xs text-muted-foreground">{ar ? `تم اختيار ${imageFiles.length} من 6 صور. الحد الأقصى للصورة 5 ميغابايت.` : `${imageFiles.length} photo(s) sélectionnée(s) sur 6. 5 Mo maximum par image.`}</p></div>
        </div>
        <div className="flex flex-wrap gap-2"><Button type="submit" disabled={saving}><PackagePlus className="h-4 w-4 mr-2" />{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال للمراجعة' : 'Soumettre pour validation')}</Button><Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}><X className="h-4 w-4 mr-2" />{ar ? 'إلغاء' : 'Annuler'}</Button></div>
      </form>}
    </section>
  );
}
