import { useCallback, useEffect, useState } from 'react';
import { Store, Save, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId, createStore, updateStore, type StoreType, type StoreWithRelations } from '@/lib/supabase/stores';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';
import { normalizePublicWebsiteUrl } from '@/lib/publicWebsite';

interface Props { language: 'ar' | 'fr'; accountKind?: 'seller' | 'technician' }

export function SellerStoreManagement({ language, accountKind = 'seller' }: Props) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const isTechnician = accountKind === 'technician';
  const [store, setStore] = useState<StoreWithRelations | null>(null);
  const [storeType, setStoreType] = useState<StoreType>('individual');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name_ar: '', name_fr: '', description_ar: '', description_fr: '', address_ar: '', address_fr: '', city_id: '', neighborhood_id: '', phone: '', whatsapp: '', email: '', website: '' });

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const result = await getStoreByUserId(user.id);
    setStore(result);
    if (result) {
      setStoreType(result.store_type as StoreType);
      setForm({
      name_ar: result.name_ar || '', name_fr: result.name_fr || '',
      description_ar: result.description_ar || '', description_fr: result.description_fr || '',
      address_ar: result.address_ar || '', address_fr: result.address_fr || '', city_id: result.city_id || '', neighborhood_id: result.neighborhood_id || '',
      phone: result.phone || '', whatsapp: result.whatsapp || '',
      email: result.email || '', website: result.website || '',
      });
    } else if (!isTechnician) {
      setStoreType('individual');
    }
    setLoading(false);
  }, [user?.id, isTechnician]);

  useEffect(() => { void load(); }, [load]);

  const change = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value, ...(key === 'city_id' ? { neighborhood_id: '' } : {}) }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id || !form.name_ar.trim() || (!isTechnician && storeType === 'shop' && !form.name_fr.trim())) {
      toast({ title: ar ? (storeType === 'individual' || isTechnician ? 'يرجى إدخال الاسم الذي سيظهر للمشترين' : 'يرجى إدخال اسم المتجر بالعربية والفرنسية') : (storeType === 'individual' || isTechnician ? 'Veuillez saisir le nom public du vendeur' : 'Veuillez saisir le nom du magasin en arabe et en français'), variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const values = {
        name_ar: form.name_ar.trim(), name_fr: (isTechnician || storeType === 'individual') ? form.name_ar.trim() : form.name_fr.trim(),
        description_ar: form.description_ar.trim() || null, description_fr: form.description_fr.trim() || null,
        address_ar: form.address_ar.trim() || null, address_fr: form.address_fr.trim() || null,
        city_id: form.city_id || null,
        neighborhood_id: form.neighborhood_id || null,
        phone: form.phone.trim() || null, whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim() || null, website: normalizePublicWebsiteUrl(form.website),
        ...(!store ? { store_type: isTechnician ? 'individual' as const : storeType } : {}),
      };
      if (store) {
        const updated = await updateStore(store.id, values);
        if (!updated) throw new Error('STORE_UPDATE_FAILED');
      } else {
        const slug = `${(form.name_fr || form.name_ar).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45)}-${user.id.slice(0, 8)}`;
        const created = await createStore({ ...values, user_id: user.id, slug, store_type: isTechnician ? 'individual' : storeType, status: 'pending' });
        if (!created) throw new Error('STORE_CREATE_FAILED');
      }
      toast({ title: ar ? 'تم حفظ بيانات المتجر' : 'Profil du magasin enregistré' });
      await load();
    } catch (error) {
      console.error('Store profile save failed:', error);
      toast({ title: ar ? 'تعذر حفظ بيانات المتجر. تحقق من الصلاحيات والحقول المطلوبة.' : 'Impossible d’enregistrer le magasin. Vérifiez les autorisations et les champs requis.', variant: 'destructive' });
    } finally { setSaving(false); }
  };

  if (loading) return <div className="glass-card rounded-xl p-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل بيانات المتجر...' : 'Chargement du magasin...'}</div>;

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>{isTechnician ? (ar ? 'الملف المهني للتقني' : 'Profil professionnel du technicien') : (ar ? 'ملف المتجر' : 'Profil du magasin')}</h2>
          <p className="text-sm text-muted-foreground mt-1">{isTechnician ? (ar ? 'أدخل معلوماتك المهنية حتى تتمكن من نشر خدمات الإصلاح.' : 'Renseignez votre profil pour pouvoir publier vos services de réparation.') : (ar ? 'حدّث معلومات نشاطك التجاري ووسائل التواصل.' : 'Mettez à jour les informations et les coordonnées de votre activité.')}</p>
        </div>
        <Button variant="outline" onClick={() => void load()} disabled={saving}><RefreshCw className="h-4 w-4" /></Button>
      </div>
      {!store && <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{ar ? 'لم يتم إنشاء متجر لهذا الحساب بعد. املأ البيانات لإنشاء ملف المتجر.' : 'Aucun magasin associé à ce compte. Remplissez le formulaire pour créer votre profil.'}</div>}
      {store && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Store className="h-4 w-4" />{ar ? 'حالة المتجر:' : 'Statut :'} {store.status === 'approved' ? (ar ? 'مقبول' : 'Approuvé') : store.status === 'rejected' ? (ar ? 'مرفوض' : 'Refusé') : (ar ? 'قيد المراجعة' : 'En attente')}</div>}
      <form onSubmit={save} className="glass-card rounded-xl p-5 space-y-5">
        {!store && !isTechnician && <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" onClick={() => setStoreType('individual')} className={`rounded-xl border p-4 text-start transition-colors ${storeType === 'individual' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/40'}`}>
            <span className="block font-semibold">{ar ? 'بائع فردي' : 'Vendeur particulier'}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{ar ? 'أبيع بصفتي الشخصية ولا أملك متجراً.' : 'Je vends en mon nom, sans boutique.'}</span>
          </button>
          <button type="button" onClick={() => setStoreType('shop')} className={`rounded-xl border p-4 text-start transition-colors ${storeType === 'shop' ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/40'}`}>
            <span className="block font-semibold">{ar ? 'لدي متجر' : 'J’ai une boutique'}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{ar ? 'أبيع باسم نشاط تجاري أو محل.' : 'Je vends au nom d’une activité commerciale.'}</span>
          </button>
        </div>}
        {store && <div className="rounded-lg border p-3 text-sm text-muted-foreground">{ar ? (storeType === 'individual' ? 'نوع الحساب: بائع فردي' : 'نوع الحساب: متجر تجاري') : (storeType === 'individual' ? 'Type de compte : vendeur particulier' : 'Type de compte : boutique')}</div>}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? (storeType === 'individual' || isTechnician ? 'الاسم الظاهر للمشترين *' : 'اسم المتجر بالعربية *') : (storeType === 'individual' || isTechnician ? 'Nom public du vendeur *' : 'Nom du magasin (arabe) *')}</Label><Input required value={form.name_ar} onChange={e => { change('name_ar', e.target.value); if (storeType === 'individual' || isTechnician) change('name_fr', e.target.value); }} dir={ar ? 'rtl' : 'auto'} /></div>
          {storeType === 'shop' && !isTechnician && <div className="space-y-2"><Label>{ar ? 'اسم المتجر بالفرنسية *' : 'Nom du magasin (français) *'}</Label><Input required value={form.name_fr} onChange={e => change('name_fr', e.target.value)} /></div>}
          <div className="space-y-2"><Label>{ar ? 'الوصف بالعربية' : 'Description (arabe)'}</Label><Textarea value={form.description_ar} onChange={e => change('description_ar', e.target.value)} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالفرنسية' : 'Description (français)'}</Label><Textarea value={form.description_fr} onChange={e => change('description_fr', e.target.value)} /></div>
          {storeType === 'shop' && <>
            <div className="space-y-2"><Label>{ar ? 'العنوان بالعربية' : 'Adresse (arabe)'}</Label><Input value={form.address_ar} onChange={e => change('address_ar', e.target.value)} dir="rtl" /></div>
            <div className="space-y-2"><Label>{ar ? 'العنوان بالفرنسية' : 'Adresse (français)'}</Label><Input value={form.address_fr} onChange={e => change('address_fr', e.target.value)} /></div>
          </>}
          <div className="space-y-2"><Label>{ar ? 'المدينة' : 'Ville'}</Label><CitySelector value={form.city_id || undefined} onChange={(value) => change('city_id', value)} language={ar ? 'ar' : 'fr'} /></div>
          <div className="space-y-2"><Label>{ar ? 'الحي (اختياري)' : 'Quartier (facultatif)'}</Label>{form.city_id ? <NeighborhoodAutocomplete cityId={form.city_id} value={form.neighborhood_id || undefined} onChange={(value) => change('neighborhood_id', value)} language={ar ? 'ar' : 'fr'} userId={user?.id} /> : <p className="text-xs text-muted-foreground">{ar ? 'اختر المدينة أولاً' : 'Choisissez d’abord une ville'}</p>}</div>
          <div className="space-y-2"><Label>{ar ? 'الهاتف' : 'Téléphone'}</Label><Input value={form.phone} onChange={e => change('phone', e.target.value)} /></div>
          <div className="space-y-2"><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => change('whatsapp', e.target.value)} /></div>
          <div className="space-y-2"><Label>Email</Label><Input type="email" value={form.email} onChange={e => change('email', e.target.value)} /></div>
          {storeType === 'shop' && <div className="space-y-2"><Label>{ar ? 'الموقع الإلكتروني الرسمي (اختياري)' : 'Site web officiel (facultatif)'}</Label><Input type="url" inputMode="url" placeholder="https://exemple.ma" value={form.website} onChange={e => change('website', e.target.value)} /><p className="text-xs text-muted-foreground">{ar ? 'سيظهر للزبائن زر لزيارة موقع متجرك الرسمي.' : 'Un lien vers votre site officiel sera affiché aux clients.'}</p></div>}
        </div>
        <Button type="submit" disabled={saving}><Save className="h-4 w-4 mr-2" />{saving ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : (ar ? 'حفظ البيانات' : 'Enregistrer')}</Button>
      </form>
    </section>
  );
}
