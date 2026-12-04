import { useCallback, useEffect, useState } from 'react';
import { Store, Save, RefreshCw } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId, createStore, updateStore, type StoreWithRelations } from '@/lib/supabase/stores';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import { supabase } from '@/lib/supabase/client';

interface Props { language: 'ar' | 'fr'; accountKind?: 'seller' | 'technician' }
type CityOption = { id: string; name_ar: string; name_fr: string };
type NeighborhoodOption = { id: string; city_id: string; name_ar: string; name_fr: string };

export function SellerStoreManagement({ language, accountKind = 'seller' }: Props) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const isTechnician = accountKind === 'technician';
  const [store, setStore] = useState<StoreWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [neighborhoods, setNeighborhoods] = useState<NeighborhoodOption[]>([]);
  const [form, setForm] = useState({ name_ar: '', name_fr: '', description_ar: '', description_fr: '', address_ar: '', address_fr: '', city_id: '', neighborhood_id: '', phone: '', whatsapp: '', email: '', website: '' });

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    const result = await getStoreByUserId(user.id);
    setStore(result);
    if (result) setForm({
      name_ar: result.name_ar || '', name_fr: result.name_fr || '',
      description_ar: result.description_ar || '', description_fr: result.description_fr || '',
      address_ar: result.address_ar || '', address_fr: result.address_fr || '', city_id: result.city_id || '', neighborhood_id: result.neighborhood_id || '',
      phone: result.phone || '', whatsapp: result.whatsapp || '',
      email: result.email || '', website: result.website || '',
    });
    setLoading(false);
  }, [user?.id]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    let active = true;
    void supabase.from('cities').select('id,name_ar,name_fr').order('name_fr').then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('City list load failed:', error);
      setCities((data || []) as CityOption[]);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!form.city_id) { setNeighborhoods([]); return; }
    let active = true;
    void supabase.from('neighborhoods').select('id,city_id,name_ar,name_fr').eq('city_id', form.city_id).order('name_fr').then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('Neighborhood list load failed:', error);
      setNeighborhoods((data || []) as NeighborhoodOption[]);
    });
    return () => { active = false; };
  }, [form.city_id]);

  const change = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value, ...(key === 'city_id' ? { neighborhood_id: '' } : {}) }));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id || !form.name_ar.trim() || !form.name_fr.trim()) {
      toast({ title: ar ? 'يرجى إدخال اسم المتجر بالعربية والفرنسية' : 'Veuillez saisir le nom du magasin en arabe et en français', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const values = {
        name_ar: form.name_ar.trim(), name_fr: form.name_fr.trim(),
        description_ar: form.description_ar.trim() || null, description_fr: form.description_fr.trim() || null,
        address_ar: form.address_ar.trim() || null, address_fr: form.address_fr.trim() || null,
        city_id: form.city_id || null,
        neighborhood_id: form.neighborhood_id || null,
        phone: form.phone.trim() || null, whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim() || null, website: form.website.trim() || null,
      };
      if (store) {
        const updated = await updateStore(store.id, values);
        if (!updated) throw new Error('STORE_UPDATE_FAILED');
      } else {
        const slug = `${(form.name_fr || form.name_ar).toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45)}-${user.id.slice(0, 8)}`;
        const created = await createStore({ ...values, user_id: user.id, slug, store_type: isTechnician ? 'individual' : 'shop', status: 'pending' });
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
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? 'اسم المتجر بالعربية *' : 'Nom du magasin (arabe) *'}</Label><Input required value={form.name_ar} onChange={e => change('name_ar', e.target.value)} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'اسم المتجر بالفرنسية *' : 'Nom du magasin (français) *'}</Label><Input required value={form.name_fr} onChange={e => change('name_fr', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالعربية' : 'Description (arabe)'}</Label><Textarea value={form.description_ar} onChange={e => change('description_ar', e.target.value)} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالفرنسية' : 'Description (français)'}</Label><Textarea value={form.description_fr} onChange={e => change('description_fr', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'العنوان بالعربية' : 'Adresse (arabe)'}</Label><Input value={form.address_ar} onChange={e => change('address_ar', e.target.value)} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'العنوان بالفرنسية' : 'Adresse (français)'}</Label><Input value={form.address_fr} onChange={e => change('address_fr', e.target.value)} /></div>
          <div className="space-y-2"><Label>{ar ? 'المدينة' : 'Ville'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.city_id} onChange={e => change('city_id', e.target.value)}><option value="">{ar ? 'اختر المدينة' : 'Choisir une ville'}</option>{cities.map(city => <option key={city.id} value={city.id}>{ar ? city.name_ar : city.name_fr}</option>)}</select></div>
          <div className="space-y-2"><Label>{ar ? 'الحي (اختياري)' : 'Quartier (facultatif)'}</Label><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={form.neighborhood_id} onChange={e => change('neighborhood_id', e.target.value)} disabled={!form.city_id}><option value="">{ar ? 'اختر الحي' : 'Choisir un quartier'}</option>{neighborhoods.map(neighborhood => <option key={neighborhood.id} value={neighborhood.id}>{ar ? neighborhood.name_ar : neighborhood.name_fr}</option>)}</select></div>
          <div className="space-y-2"><Label>{ar ? 'الهاتف' : 'Téléphone'}</Label><Input value={form.phone} onChange={e => change('phone', e.target.value)} /></div>
          <div className="space-y-2"><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => change('whatsapp', e.target.value)} /></div>
          <div className="space-y-2"><Label>Email</Label><Input type="email" value={form.email} onChange={e => change('email', e.target.value)} /></div>
          <div className="space-y-2"><Label>Website</Label><Input type="url" value={form.website} onChange={e => change('website', e.target.value)} /></div>
        </div>
        <Button type="submit" disabled={saving}><Save className="h-4 w-4 mr-2" />{saving ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : (ar ? 'حفظ البيانات' : 'Enregistrer')}</Button>
      </form>
    </section>
  );
}
