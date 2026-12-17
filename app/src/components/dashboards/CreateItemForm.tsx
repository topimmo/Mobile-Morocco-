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
    gaming_category: 'console', gaming_platform: '', gaming_storage: '', gaming_accessories: '', gaming_edition: '',
    phone_color: '', phone_storage: '', phone_ram: '', phone_battery_health: '', phone_battery_capacity_mah: '', phone_warranty: '', phone_accessories: '', phone_sim_type: '', phone_network: '',
    computer_processor: '', computer_ram_gb: '', computer_storage_type: 'SSD', computer_storage_gb: '', computer_gpu: '', computer_screen_size: '', computer_screen_resolution: '', computer_refresh_rate: '', computer_battery_capacity_wh: '', computer_battery_health: '', computer_ports: '', computer_weight_kg: '', computer_keyboard_layout: '', computer_os: '', computer_warranty: '', computer_warranty_months: '',
    computer_part_category: '', computer_part_type: '', computer_part_capacity: '', computer_part_speed: '', computer_part_compatible_models: '', computer_part_stock_quantity: '',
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

  const buildPhoneDetails = () => form.item_type === 'phone' ? {
    ...(form.phone_color.trim() && { color: form.phone_color.trim() }),
    ...(form.phone_storage.trim() && { storage: form.phone_storage.trim() }),
    ...(form.phone_ram.trim() && { ram: form.phone_ram.trim() }),
    ...(form.phone_battery_health.trim() && { battery_health: Number(form.phone_battery_health) }),
    ...(form.phone_battery_capacity_mah.trim() && { battery_capacity_mah: Number(form.phone_battery_capacity_mah) }),
    ...(form.phone_warranty && { warranty: form.phone_warranty === 'yes' }),
    ...(form.phone_accessories.trim() && { accessories: form.phone_accessories.split(',').map(value => value.trim()).filter(Boolean) }),
    ...(form.phone_sim_type.trim() && { sim_type: form.phone_sim_type.trim() }),
    ...(form.phone_network.trim() && { network: form.phone_network.trim() }),
  } : {};

  const buildComputerDetails = () => form.item_type === 'computer_part' ? {
    ...(form.computer_part_category.trim() && { part_category: form.computer_part_category.trim() }),
    ...(form.computer_part_type.trim() && { part_type: form.computer_part_type.trim() }),
    ...(form.computer_part_capacity.trim() && { capacity: form.computer_part_capacity.trim() }),
    ...(form.computer_part_speed.trim() && { speed: form.computer_part_speed.trim() }),
    ...(form.computer_part_compatible_models.trim() && { compatible_models: form.computer_part_compatible_models.split(',').map(value => value.trim()).filter(Boolean) }),
    ...(form.computer_part_stock_quantity.trim() && { stock_quantity: Number(form.computer_part_stock_quantity) }),
  } : form.item_type === 'computer' ? {
    ...(form.computer_processor.trim() && { processor: form.computer_processor.trim() }),
    ...(form.computer_ram_gb.trim() && { ram_gb: Number(form.computer_ram_gb) }),
    ...(form.computer_storage_type && { storage_type: form.computer_storage_type }),
    ...(form.computer_storage_gb.trim() && { storage_gb: Number(form.computer_storage_gb) }),
    ...(form.computer_gpu.trim() && { gpu: form.computer_gpu.trim() }),
    ...(form.computer_screen_size.trim() && { screen_size: form.computer_screen_size.trim() }),
    ...(form.computer_screen_resolution.trim() && { screen_resolution: form.computer_screen_resolution.trim() }),
    ...(form.computer_refresh_rate.trim() && { refresh_rate_hz: Number(form.computer_refresh_rate) }),
    ...(form.computer_battery_capacity_wh.trim() && { battery_capacity_wh: Number(form.computer_battery_capacity_wh) }),
    ...(form.computer_battery_health.trim() && { battery_health: Number(form.computer_battery_health) }),
    ...(form.computer_ports.trim() && { ports: form.computer_ports.split(',').map(value => value.trim()).filter(Boolean) }),
    ...(form.computer_weight_kg.trim() && { weight_kg: Number(form.computer_weight_kg) }),
    ...(form.computer_keyboard_layout.trim() && { keyboard_layout: form.computer_keyboard_layout.trim() }),
    ...(form.computer_os.trim() && { os: form.computer_os.trim() }),
    ...(form.computer_warranty && { warranty: form.computer_warranty === 'yes' }),
    ...(form.computer_warranty_months.trim() && { warranty_months: Number(form.computer_warranty_months) }),
  } : {};

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id || !store) return;
    const price = form.price.trim() ? Number(form.price) : null;
    if (!form.title_ar.trim() || !form.title_fr.trim() || (price !== null && (!Number.isFinite(price) || price < 0)) || (form.item_type === 'gaming' && imageFiles.length === 0)) {
      toast({ title: ar ? (form.item_type === 'gaming' && imageFiles.length === 0 ? 'أضف صورة واحدة على الأقل لمنتج الألعاب' : 'يرجى إدخال العنوانين والتحقق من السعر') : (form.item_type === 'gaming' && imageFiles.length === 0 ? 'Ajoutez au moins une photo du produit gaming' : 'Vérifiez les deux titres et le prix'), variant: 'destructive' });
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
        description_ar: form.item_type === 'gaming' ? [
          `قسم الألعاب: ${({console:'أجهزة الألعاب',pc:'حواسيب الألعاب',game:'ألعاب الفيديو',accessory:'ملحقات الألعاب'} as Record<string,string>)[form.gaming_category]}`,
          form.gaming_platform.trim() && `المنصة: ${form.gaming_platform.trim()}`,
          form.gaming_storage.trim() && `التخزين: ${form.gaming_storage.trim()}`,
          form.gaming_edition.trim() && `الإصدار: ${form.gaming_edition.trim()}`,
          form.gaming_accessories.trim() && `الملحقات: ${form.gaming_accessories.trim()}`,
          form.description_ar.trim(),
        ].filter(Boolean).join('\n') : form.description_ar.trim() || null,
        description_fr: form.item_type === 'gaming' ? [
          `Catégorie gaming : ${({console:'Consoles',pc:'PC Gaming',game:'Jeux vidéo',accessory:'Accessoires Gaming'} as Record<string,string>)[form.gaming_category]}`,
          form.gaming_platform.trim() && `Plateforme : ${form.gaming_platform.trim()}`,
          form.gaming_storage.trim() && `Stockage : ${form.gaming_storage.trim()}`,
          form.gaming_edition.trim() && `Édition : ${form.gaming_edition.trim()}`,
          form.gaming_accessories.trim() && `Accessoires : ${form.gaming_accessories.trim()}`,
          form.description_fr.trim(),
        ].filter(Boolean).join('\n') : form.description_fr.trim() || null,
        price,
        currency: 'MAD',
        brand: form.brand.trim() || null,
        model: form.model.trim() || null,
        phone: form.phone.trim() || null,
        whatsapp: form.whatsapp.trim() || null,
        status: 'pending',
        is_demo: false,
        phone_details: buildPhoneDetails(),
        computer_details: ['computer', 'computer_part'].includes(form.item_type) ? buildComputerDetails() : null,
        gaming_details: form.item_type === 'gaming' ? { category: form.gaming_category, platform: form.gaming_platform.trim() || null, storage: form.gaming_storage.trim() || null, edition: form.gaming_edition.trim() || null, accessories: form.gaming_accessories.split(',').map(value => value.trim()).filter(Boolean) } : {},
        details: { ...(form.item_type === 'phone' ? { phone: buildPhoneDetails() } : {}), ...(form.item_type === 'computer' ? { computer: buildComputerDetails() } : {}), ...(form.item_type === 'computer_part' ? { computer_part: buildComputerDetails() } : {}) },
      } as Parameters<typeof createItem>[0] & { phone_details: Record<string, unknown>; computer_details: Record<string, unknown> | null; details: Record<string, unknown> });
      if (!item) throw new Error('ITEM_CREATE_FAILED');

      let imageWarning = '';
      if (imageFiles.length > 0) {
        const { urls, errors } = await uploadImages(imageFiles, `items/${user.id}`, 6, user.id);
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
      setForm({ title_ar: '', title_fr: '', description_ar: '', description_fr: '', item_type: 'phone', condition: 'used', price: '', brand: '', model: '', phone: '', whatsapp: '', gaming_category: 'console', gaming_platform: '', gaming_storage: '', gaming_accessories: '', gaming_edition: '', phone_color: '', phone_storage: '', phone_ram: '', phone_battery_health: '', phone_battery_capacity_mah: '', phone_warranty: '', phone_accessories: '', phone_sim_type: '', phone_network: '', computer_processor: '', computer_ram_gb: '', computer_storage_type: 'SSD', computer_storage_gb: '', computer_gpu: '', computer_screen_size: '', computer_screen_resolution: '', computer_refresh_rate: '', computer_battery_capacity_wh: '', computer_battery_health: '', computer_ports: '', computer_weight_kg: '', computer_keyboard_layout: '', computer_os: '', computer_warranty: '', computer_warranty_months: '', computer_part_category: '', computer_part_type: '', computer_part_capacity: '', computer_part_speed: '', computer_part_compatible_models: '', computer_part_stock_quantity: '' });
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
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => navigate('/spare-parts/banque')}>{ar ? 'بنك قطع الغيار' : 'Banque de pièces'}</Button>
          <Button type="button" onClick={() => setOpen(value => !value)}><Plus className="h-4 w-4 mr-2" />{open ? (ar ? 'إغلاق' : 'Fermer') : (ar ? 'منتج جديد' : 'Nouveau produit')}</Button>
        </div>
      </div>
      {open && <form onSubmit={submit} className="glass-card rounded-xl p-5 space-y-4" dir={ar ? 'rtl' : 'ltr'}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? 'العنوان بالعربية *' : 'Titre en arabe *'}</Label><Input required value={form.title_ar} onChange={e => update('title_ar', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'العنوان بالفرنسية *' : 'Titre en français *'}</Label><Input required value={form.title_fr} onChange={e => update('title_fr', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'المدينة' : 'Ville'}</Label><CitySelector value={cityId || undefined} onChange={(value) => { setCityId(value); setNeighborhoodId(''); }} language={ar ? 'ar' : 'fr'} /></div>
          <div className="space-y-2"><Label>{ar ? 'الحي' : 'Quartier'}</Label>{cityId ? <NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={(value) => setNeighborhoodId(value)} language={ar ? 'ar' : 'fr'} userId={user?.id} /> : <p className="text-xs text-muted-foreground">{ar ? 'اختر المدينة أولاً' : 'Choisissez d’abord une ville'}</p>}</div>
          <div className="space-y-2"><Label>{ar ? 'نوع المنتج' : 'Type de produit'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.item_type} onChange={e => update('item_type', e.target.value)}><option value="phone">{ar ? 'هاتف' : 'Téléphone'}</option><option value="spare_part">{ar ? 'قطعة غيار' : 'Pièce détachée'}</option><option value="equipment">{ar ? 'معدات' : 'Équipement'}</option><option value="computer">{ar ? 'حاسوب' : 'Ordinateur'}</option><option value="computer_part">{ar ? 'قطعة حاسوب' : 'Pièce informatique'}</option><option value="gaming">{ar ? 'منتج ألعاب فيديو' : 'Gaming & jeux vidéo'}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'الحالة' : 'État'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.condition} onChange={e => update('condition', e.target.value)}><option value="new">{ar ? 'جديد' : 'Neuf'}</option><option value="used">{ar ? 'مستعمل' : 'Occasion'}</option><option value="refurbished">{ar ? 'مجدد' : 'Reconditionné'}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'السعر بالدرهم' : 'Prix en MAD'}</Label><Input type="number" min="0" step="0.01" value={form.price} onChange={e => update('price', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'العلامة التجارية' : 'Marque'}</Label><Input value={form.brand} onChange={e => update('brand', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الموديل' : 'Modèle'}</Label><Input value={form.model} onChange={e => update('model', e.target.value)} /></div>
          {form.item_type === 'phone' && <div className="md:col-span-2 rounded-xl border p-4 space-y-3"><h3 className="font-semibold">{ar ? 'المواصفات التقنية للهاتف' : 'Caractéristiques techniques du téléphone'}</h3><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1"><Label>{ar ? 'اللون' : 'Couleur'}</Label><Input value={form.phone_color} onChange={e => update('phone_color', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'سعة التخزين' : 'Stockage'}</Label><Input placeholder="128 GB" value={form.phone_storage} onChange={e => update('phone_storage', e.target.value)} /></div>
            <div className="space-y-1"><Label>RAM</Label><Input placeholder="8 GB" value={form.phone_ram} onChange={e => update('phone_ram', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'صحة البطارية (%)' : 'Santé batterie (%)'}</Label><Input type="number" min="0" max="100" value={form.phone_battery_health} onChange={e => update('phone_battery_health', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'سعة البطارية (mAh)' : 'Capacité batterie (mAh)'}</Label><Input type="number" min="1" max="30000" value={form.phone_battery_capacity_mah} onChange={e => update('phone_battery_capacity_mah', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الضمان' : 'Garantie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.phone_warranty} onChange={e => update('phone_warranty', e.target.value)}><option value="">{ar ? 'غير محدد' : 'Non précisé'}</option><option value="yes">{ar ? 'نعم' : 'Oui'}</option><option value="no">{ar ? 'لا' : 'Non'}</option></select></div>
            <div className="space-y-1"><Label>{ar ? 'نوع الشريحة' : 'Type SIM'}</Label><Input placeholder="Nano-SIM / eSIM" value={form.phone_sim_type} onChange={e => update('phone_sim_type', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الشبكة' : 'Réseau'}</Label><Input placeholder="4G / 5G" value={form.phone_network} onChange={e => update('phone_network', e.target.value)} /></div>
            <div className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>{ar ? 'الملحقات (افصل بينها بفاصلة)' : 'Accessoires (séparés par des virgules)'}</Label><Input placeholder={ar ? 'الشاحن، العلبة، السماعات' : 'Chargeur, boîte, écouteurs'} value={form.phone_accessories} onChange={e => update('phone_accessories', e.target.value)} /></div>
          </div></div>}
          {form.item_type === 'computer' && <div className="md:col-span-2 rounded-xl border p-4 space-y-3"><h3 className="font-semibold">{ar ? 'المواصفات التقنية للحاسوب' : 'Caractéristiques techniques de l’ordinateur'}</h3><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1"><Label>{ar ? 'المعالج' : 'Processeur'}</Label><Input placeholder="Intel Core i7 / Ryzen 7" value={form.computer_processor} onChange={e => update('computer_processor', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الذاكرة RAM (GB)' : 'Mémoire RAM (GB)'}</Label><Input type="number" min="1" max="1024" value={form.computer_ram_gb} onChange={e => update('computer_ram_gb', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'نوع التخزين' : 'Type de stockage'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.computer_storage_type} onChange={e => update('computer_storage_type', e.target.value)}><option value="SSD">SSD</option><option value="HDD">HDD</option><option value="SSD+HDD">SSD + HDD</option></select></div>
            <div className="space-y-1"><Label>{ar ? 'سعة التخزين (GB)' : 'Capacité stockage (GB)'}</Label><Input type="number" min="1" max="100000" value={form.computer_storage_gb} onChange={e => update('computer_storage_gb', e.target.value)} /></div>
            <div className="space-y-1"><Label>GPU</Label><Input value={form.computer_gpu} onChange={e => update('computer_gpu', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'حجم الشاشة' : 'Taille écran'}</Label><Input placeholder="15.6 pouces" value={form.computer_screen_size} onChange={e => update('computer_screen_size', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'دقة الشاشة' : 'Résolution écran'}</Label><Input placeholder="1920 × 1080 (Full HD)" value={form.computer_screen_resolution} onChange={e => update('computer_screen_resolution', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'معدل التحديث (Hz)' : 'Fréquence (Hz)'}</Label><Input type="number" min="1" max="1000" value={form.computer_refresh_rate} onChange={e => update('computer_refresh_rate', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'سعة البطارية (Wh)' : 'Batterie (Wh)'}</Label><Input type="number" min="1" max="1000" value={form.computer_battery_capacity_wh} onChange={e => update('computer_battery_capacity_wh', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'صحة البطارية (%)' : 'Santé batterie (%)'}</Label><Input type="number" min="0" max="100" value={form.computer_battery_health} onChange={e => update('computer_battery_health', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الوزن (kg)' : 'Poids (kg)'}</Label><Input type="number" min="0.1" max="100" step="0.01" value={form.computer_weight_kg} onChange={e => update('computer_weight_kg', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'لوحة المفاتيح' : 'Clavier'}</Label><Input placeholder="AZERTY / QWERTY / عربي" value={form.computer_keyboard_layout} onChange={e => update('computer_keyboard_layout', e.target.value)} /></div>
            <div className="space-y-1 sm:col-span-2 lg:col-span-3"><Label>{ar ? 'المنافذ (افصل بينها بفاصلة)' : 'Ports (séparés par des virgules)'}</Label><Input placeholder="USB-A, USB-C, HDMI, Ethernet, Jack" value={form.computer_ports} onChange={e => update('computer_ports', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'نظام التشغيل' : 'Système'}</Label><Input placeholder="Windows 11 / Linux" value={form.computer_os} onChange={e => update('computer_os', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الضمان' : 'Garantie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.computer_warranty} onChange={e => update('computer_warranty', e.target.value)}><option value="">{ar ? 'غير محدد' : 'Non précisé'}</option><option value="yes">{ar ? 'نعم' : 'Oui'}</option><option value="no">{ar ? 'لا' : 'Non'}</option></select></div>
            <div className="space-y-1"><Label>{ar ? 'مدة الضمان (شهر)' : 'Durée garantie (mois)'}</Label><Input type="number" min="0" max="120" value={form.computer_warranty_months} onChange={e => update('computer_warranty_months', e.target.value)} /></div>
          </div></div>}
          {form.item_type === 'computer_part' && <div className="md:col-span-2 rounded-xl border p-4 space-y-3"><h3 className="font-semibold">{ar ? 'مواصفات قطعة الحاسوب' : 'Caractéristiques de la pièce informatique'}</h3><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="space-y-1"><Label>{ar ? 'فئة القطعة' : 'Catégorie de pièce'}</Label><Input placeholder="RAM, SSD, écran, GPU..." value={form.computer_part_category} onChange={e => update('computer_part_category', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'النوع / المعيار' : 'Type / norme'}</Label><Input placeholder="DDR4, DDR5, M.2, SATA..." value={form.computer_part_type} onChange={e => update('computer_part_type', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'السعة' : 'Capacité'}</Label><Input placeholder="16 GB, 1 TB..." value={form.computer_part_capacity} onChange={e => update('computer_part_capacity', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'السرعة' : 'Vitesse'}</Label><Input placeholder="3200 MHz,  read/write..." value={form.computer_part_speed} onChange={e => update('computer_part_speed', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الأجهزة المتوافقة (افصل بينها بفاصلة)' : 'Modèles compatibles (séparés par des virgules)'}</Label><Input placeholder="Dell Latitude 5420, HP ProBook..." value={form.computer_part_compatible_models} onChange={e => update('computer_part_compatible_models', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الكمية في المخزون' : 'Quantité en stock'}</Label><Input type="number" min="0" max="100000" step="1" value={form.computer_part_stock_quantity} onChange={e => update('computer_part_stock_quantity', e.target.value)} /></div>
          </div></div>}
          {form.item_type === 'gaming' && <div className="md:col-span-2 rounded-xl border border-[#D8C8F2] bg-[#F8F5FC] p-4 space-y-3"><h3 className="font-semibold text-[#17212B]">{ar ? 'مواصفات منتج الألعاب' : 'Détails du produit gaming'}</h3><div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>{ar ? 'القسم' : 'Sous-catégorie'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.gaming_category} onChange={e => update('gaming_category', e.target.value)}><option value="console">{ar ? 'أجهزة الألعاب' : 'Consoles'}</option><option value="pc">{ar ? 'حواسيب الألعاب' : 'PC Gaming'}</option><option value="game">{ar ? 'ألعاب الفيديو' : 'Jeux vidéo'}</option><option value="accessory">{ar ? 'ملحقات الألعاب' : 'Accessoires Gaming'}</option></select></div>
            <div className="space-y-1"><Label>{ar ? 'المنصة / الجهاز' : 'Plateforme / appareil'}</Label><Input placeholder="PS5, Xbox Series X, Nintendo Switch, PC..." value={form.gaming_platform} onChange={e => update('gaming_platform', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'سعة التخزين' : 'Capacité de stockage'}</Label><Input placeholder="1 To SSD / 512 Go" value={form.gaming_storage} onChange={e => update('gaming_storage', e.target.value)} /></div>
            <div className="space-y-1"><Label>{ar ? 'الإصدار / النسخة' : 'Édition / version'}</Label><Input placeholder="Slim, Digital, Disc, édition spéciale..." value={form.gaming_edition} onChange={e => update('gaming_edition', e.target.value)} /></div>
            <div className="space-y-1 sm:col-span-2"><Label>{ar ? 'الملحقات المرفقة' : 'Accessoires inclus'}</Label><Input placeholder={ar ? 'يد تحكم، شاحن، علبة، ألعاب...' : 'Manette, chargeur, boîte, jeux...'} value={form.gaming_accessories} onChange={e => update('gaming_accessories', e.target.value)} /></div>
            <p className="sm:col-span-2 text-xs text-[#6B6475]">{ar ? 'أضف صورة واضحة واحدة على الأقل. ستتم مراجعة الإعلان قبل ظهوره للزوار.' : 'Ajoutez au moins une photo claire. L’annonce sera vérifiée avant sa publication.'}</p>
          </div></div>}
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
