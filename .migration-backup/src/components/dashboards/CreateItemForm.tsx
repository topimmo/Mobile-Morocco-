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
  const [specs, setSpecs] = useState<Record<string, string>>({});
  const updateSpec = (key: string, value: string) => setSpecs(current => ({ ...current, [key]: value }));
  const [form, setForm] = useState({
    title_ar: '', title_fr: '', description_ar: '', description_fr: '',
    item_type: 'phone', condition: 'used', price: '', brand: '', model: '',
    phone: '', whatsapp: '',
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
        phone_details: ['phone', 'donor_phone'].includes(form.item_type) ? {
          color: specs.color || null,
          storage: specs.storage || null,
          ram: specs.ram || null,
          battery_capacity_mah: specs.battery_capacity_mah ? Number(specs.battery_capacity_mah) : null,
          battery_health: specs.battery_health ? Number(specs.battery_health) : null,
          warranty: specs.warranty === 'yes' ? true : specs.warranty === 'no' ? false : null,
          accessories: (specs.accessories || '').split(',').map(value => value.trim()).filter(Boolean),
          sim_type: specs.sim_type || null,
          network: specs.network || null,
          screen_condition: specs.screen_condition || null,
          body_condition: specs.body_condition || null,
        } : {},
        computer_details: form.item_type === 'computer' ? {
          processor: specs.processor || null,
          ram_gb: specs.ram_gb ? Number(specs.ram_gb) : null,
          storage_type: specs.storage_type || null,
          storage_gb: specs.storage_gb ? Number(specs.storage_gb) : null,
          gpu: specs.gpu || null,
          screen_size: specs.screen_size || null,
          os: specs.os || null,
          warranty: specs.computer_warranty === 'yes' ? true : specs.computer_warranty === 'no' ? false : null,
          warranty_months: specs.warranty_months ? Number(specs.warranty_months) : null,
        } : form.item_type === 'computer_part' ? {
          part_category: specs.part_category || null,
          part_type: specs.part_type || null,
          capacity: specs.capacity || null,
          speed: specs.speed || null,
          compatible_models: (specs.compatible_models || '').split(',').map(value => value.trim()).filter(Boolean),
          stock_quantity: specs.stock_quantity ? Number(specs.stock_quantity) : null,
        } : null,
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
      setSpecs({});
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
          {(['phone', 'donor_phone'].includes(form.item_type)) && <div className="md:col-span-2 rounded-lg border p-4 space-y-3">
            <h3 className="font-semibold">{ar ? 'المواصفات التقنية للهاتف' : 'Caractéristiques du téléphone'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1"><Label>{ar ? 'اللون' : 'Couleur'}</Label><Input value={specs.color || ''} onChange={e => updateSpec('color', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'السعة التخزينية' : 'Stockage'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.storage || ''} onChange={e => updateSpec('storage', e.target.value)}><option value="">{ar ? 'اختر السعة' : 'Choisir'}</option>{['32GB','64GB','128GB','256GB','512GB','1TB','2TB'].map(v => <option key={v}>{v}</option>)}</select></div>
              <div className="space-y-1"><Label>{ar ? 'الذاكرة العشوائية RAM' : 'Mémoire RAM'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.ram || ''} onChange={e => updateSpec('ram', e.target.value)}><option value="">{ar ? 'اختر' : 'Choisir'}</option>{['2GB','3GB','4GB','6GB','8GB','12GB','16GB','24GB'].map(v => <option key={v}>{v}</option>)}</select></div>
              <div className="space-y-1"><Label>{ar ? 'سعة البطارية (mAh)' : 'Capacité batterie (mAh)'}</Label><Input type="number" min="0" max="30000" value={specs.battery_capacity_mah || ''} onChange={e => updateSpec('battery_capacity_mah', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'صحة البطارية (%)' : 'Santé batterie (%)'}</Label><Input type="number" min="0" max="100" value={specs.battery_health || ''} onChange={e => updateSpec('battery_health', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'نوع الشبكة' : 'Réseau'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.network || ''} onChange={e => updateSpec('network', e.target.value)}><option value="">—</option>{['4G','5G','4G/5G'].map(v => <option key={v}>{v}</option>)}</select></div>
              <div className="space-y-1"><Label>{ar ? 'نوع الشريحة' : 'Type SIM'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.sim_type || ''} onChange={e => updateSpec('sim_type', e.target.value)}><option value="">—</option><option value="single">{ar ? 'شريحة واحدة' : 'Simple'}</option><option value="dual">{ar ? 'شريحتان' : 'Double'}</option><option value="esim">eSIM</option><option value="dual_esim">Dual eSIM</option></select></div>
              <div className="space-y-1"><Label>{ar ? 'الضمان' : 'Garantie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.warranty || ''} onChange={e => updateSpec('warranty', e.target.value)}><option value="">—</option><option value="yes">{ar ? 'متوفر' : 'Oui'}</option><option value="no">{ar ? 'غير متوفر' : 'Non'}</option></select></div>
              <div className="space-y-1"><Label>{ar ? 'الملحقات (افصل بينها بفاصلة)' : 'Accessoires (séparés par virgule)'}</Label><Input value={specs.accessories || ''} onChange={e => updateSpec('accessories', e.target.value)} placeholder={ar ? 'الشاحن، العلبة، الكابل' : 'Chargeur, boîte, câble'} /></div>
              <div className="space-y-1"><Label>{ar ? 'حالة الشاشة' : 'État de l’écran'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.screen_condition || ''} onChange={e => updateSpec('screen_condition', e.target.value)}><option value="">—</option><option value="excellent">{ar ? 'ممتازة' : 'Excellent'}</option><option value="good">{ar ? 'جيدة' : 'Bon'}</option><option value="scratched">{ar ? 'بها خدوش' : 'Rayée'}</option><option value="cracked">{ar ? 'متشققة' : 'Fissurée'}</option></select></div>
            </div>
          </div>}
          {form.item_type === 'computer' && <div className="md:col-span-2 rounded-lg border p-4 space-y-3">
            <h3 className="font-semibold">{ar ? 'مواصفات الحاسوب' : 'Caractéristiques de l’ordinateur'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1"><Label>{ar ? 'المعالج' : 'Processeur'}</Label><Input value={specs.processor || ''} onChange={e => updateSpec('processor', e.target.value)} placeholder="Intel Core i7 / AMD Ryzen 7" /></div>
              <div className="space-y-1"><Label>{ar ? 'RAM (GB)' : 'RAM (Go)'}</Label><Input type="number" min="1" value={specs.ram_gb || ''} onChange={e => updateSpec('ram_gb', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'نوع التخزين' : 'Type de stockage'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.storage_type || ''} onChange={e => updateSpec('storage_type', e.target.value)}><option value="">—</option><option>SSD</option><option>HDD</option><option>SSD+HDD</option></select></div>
              <div className="space-y-1"><Label>{ar ? 'سعة التخزين (GB)' : 'Stockage (Go)'}</Label><Input type="number" min="1" value={specs.storage_gb || ''} onChange={e => updateSpec('storage_gb', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'بطاقة الرسوميات' : 'Carte graphique'}</Label><Input value={specs.gpu || ''} onChange={e => updateSpec('gpu', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'حجم الشاشة (بوصة)' : 'Taille écran (pouces)'}</Label><Input value={specs.screen_size || ''} onChange={e => updateSpec('screen_size', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'نظام التشغيل' : 'Système d’exploitation'}</Label><Input value={specs.os || ''} onChange={e => updateSpec('os', e.target.value)} placeholder="Windows 11 / macOS / Linux" /></div>
              <div className="space-y-1"><Label>{ar ? 'الضمان' : 'Garantie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={specs.computer_warranty || ''} onChange={e => updateSpec('computer_warranty', e.target.value)}><option value="">—</option><option value="yes">{ar ? 'متوفر' : 'Oui'}</option><option value="no">{ar ? 'غير متوفر' : 'Non'}</option></select></div>
              <div className="space-y-1"><Label>{ar ? 'مدة الضمان (بالأشهر)' : 'Durée de garantie (mois)'}</Label><Input type="number" min="0" value={specs.warranty_months || ''} onChange={e => updateSpec('warranty_months', e.target.value)} /></div>
            </div>
          </div>}
          {form.item_type === 'computer_part' && <div className="md:col-span-2 rounded-lg border p-4 space-y-3">
            <h3 className="font-semibold">{ar ? 'تفاصيل قطعة الحاسوب' : 'Détails de la pièce informatique'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="space-y-1"><Label>{ar ? 'فئة القطعة' : 'Catégorie'}</Label><Input value={specs.part_category || ''} onChange={e => updateSpec('part_category', e.target.value)} placeholder="RAM, SSD, écran..." /></div>
              <div className="space-y-1"><Label>{ar ? 'النوع / المعيار' : 'Type / norme'}</Label><Input value={specs.part_type || ''} onChange={e => updateSpec('part_type', e.target.value)} placeholder="DDR4, M.2..." /></div>
              <div className="space-y-1"><Label>{ar ? 'السعة' : 'Capacité'}</Label><Input value={specs.capacity || ''} onChange={e => updateSpec('capacity', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'السرعة' : 'Vitesse'}</Label><Input value={specs.speed || ''} onChange={e => updateSpec('speed', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'الأجهزة المتوافقة (افصل بفاصلة)' : 'Modèles compatibles (virgules)'}</Label><Input value={specs.compatible_models || ''} onChange={e => updateSpec('compatible_models', e.target.value)} /></div>
              <div className="space-y-1"><Label>{ar ? 'الكمية المتوفرة' : 'Quantité en stock'}</Label><Input type="number" min="0" value={specs.stock_quantity || ''} onChange={e => updateSpec('stock_quantity', e.target.value)} /></div>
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
