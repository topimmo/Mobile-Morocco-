import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Wrench } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { getStoreByUserId } from '@/lib/supabase/stores';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import { SellerStoreManagement } from './SellerStoreManagement';
import { CitySelector, NeighborhoodAutocomplete } from '@/components/search';

interface Props { language: 'ar' | 'fr' }
type ServiceRow = { id: string; service_name_ar: string; service_name_fr: string; description_ar: string | null; description_fr: string | null; price: number | null; price_on_request: boolean | null; status: string | null };

export function TechnicianServicesManagement({ language }: Props) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [store, setStore] = useState<{ id: string; city_id?: string | null; neighborhood_id?: string | null } | null>(null);
  const [cityId, setCityId] = useState('');
  const [neighborhoodId, setNeighborhoodId] = useState('');
  const [services, setServices] = useState<ServiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nameAr: '', nameFr: '', descriptionAr: '', descriptionFr: '', price: '' });

  const load = useCallback(async () => {
    if (!user?.id) { setLoading(false); return; }
    setLoading(true);
    try {
      const profileStore = await getStoreByUserId(user.id);
      setStore(profileStore ? { id: profileStore.id } : null);
      if (!profileStore) { setServices([]); return; }
      const { data, error } = await supabase.from('repair_services')
        .select('id,service_name_ar,service_name_fr,description_ar,description_fr,price,price_on_request,status')
        .eq('store_id', profileStore.id).order('created_at', { ascending: false });
      if (error) throw error;
      setServices((data || []) as ServiceRow[]);
    } catch (error) {
      console.error('Technician services load failed:', error);
      toast({ title: ar ? 'تعذر تحميل الخدمات' : 'Impossible de charger les services', variant: 'destructive' });
    } finally { setLoading(false); }
  }, [user?.id, ar]);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!store || !form.nameAr.trim() || !form.nameFr.trim()) return;
    const price = form.price.trim() ? Number(form.price) : null;
    if (price !== null && (!Number.isFinite(price) || price < 0)) {
      toast({ title: ar ? 'أدخل سعراً صحيحاً أو اترك الحقل فارغاً.' : 'Saisissez un prix valide ou laissez le champ vide.', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const slugBase = (form.nameFr || form.nameAr).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 45) || 'service';
    const { error } = await supabase.from('repair_services').insert({
      store_id: store.id, city_id: cityId || null, neighborhood_id: neighborhoodId || null, service_name_ar: form.nameAr.trim(), service_name_fr: form.nameFr.trim(),
      description_ar: form.descriptionAr.trim() || null, description_fr: form.descriptionFr.trim() || null,
      price, price_on_request: price === null,
      slug: `${slugBase}-${Date.now().toString(36)}`, status: 'pending',
    });
    setSaving(false);
    if (error) {
      console.error('Service creation failed:', error);
      toast({ title: ar ? 'تعذر إضافة الخدمة. تحقق من بيانات الملف والصلاحيات.' : 'Impossible d’ajouter le service. Vérifiez le profil et les autorisations.', variant: 'destructive' });
      return;
    }
    setForm({ nameAr: '', nameFr: '', descriptionAr: '', descriptionFr: '', price: '' });
    setAdding(false);
    toast({ title: ar ? 'تم إرسال الخدمة للمراجعة' : 'Service envoyé pour validation' });
    await load();
  };

  const toggleVisibility = async (service: ServiceRow) => {
    const nextStatus = service.status === 'hidden' ? 'pending' : 'hidden';
    const { data, error } = await supabase.from('repair_services').update({ status: nextStatus }).eq('id', service.id).select('id').maybeSingle();
    if (error || !data) {
      toast({ title: ar ? 'تعذر تحديث الخدمة' : 'Impossible de modifier le service', variant: 'destructive' });
      return;
    }
    toast({ title: nextStatus === 'hidden' ? (ar ? 'تم إخفاء الخدمة' : 'Service masqué') : (ar ? 'أُرسلت الخدمة للمراجعة' : 'Service renvoyé pour validation') });
    await load();
  };

  if (loading) return <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل مساحة التقني...' : 'Chargement de votre espace...'}</p>;
  if (!store) return <div className="space-y-4"><div><h2 className="text-xl font-semibold">{ar ? 'الملف المهني للتقني' : 'Profil professionnel du technicien'}</h2><p className="text-sm text-muted-foreground">{ar ? 'أنشئ ملفك المهني أولاً، ثم حدّث الصفحة الداخلية لبدء إضافة الخدمات.' : 'Créez votre profil, puis actualisez cet espace pour commencer à ajouter des services.'}</p></div><SellerStoreManagement language={language} accountKind="technician" /><Button variant="outline" onClick={() => void load()}>{ar ? 'تحديث بعد إنشاء الملف' : 'Actualiser après création du profil'}</Button></div>;

  return (
    <section className="space-y-5">
      <div className="flex items-center justify-between gap-3"><div><h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'خدمات الإصلاح الخاصة بي' : 'Mes services de réparation'}</h2><p className="text-sm text-muted-foreground">{ar ? 'أضف خدماتك وتابع حالة مراجعتها قبل النشر.' : 'Ajoutez vos prestations et suivez leur validation avant publication.'}</p></div><div className="flex gap-2"><Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /></Button><Button onClick={() => setAdding(v => !v)}><Plus className="h-4 w-4 mr-2" />{ar ? 'إضافة خدمة' : 'Ajouter un service'}</Button></div></div>
      {adding && <form onSubmit={submit} className="glass-card rounded-xl p-5 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? 'المدينة' : 'Ville'}</Label><CitySelector value={cityId || undefined} onChange={(value) => { setCityId(value); setNeighborhoodId(''); }} language={ar ? 'ar' : 'fr'} /></div>
          <div className="space-y-2"><Label>{ar ? 'الحي' : 'Quartier'}</Label>{cityId ? <NeighborhoodAutocomplete cityId={cityId} value={neighborhoodId || undefined} onChange={(value) => setNeighborhoodId(value)} language={ar ? 'ar' : 'fr'} userId={user?.id} /> : <p className="text-xs text-muted-foreground">{ar ? 'اختر المدينة أولاً' : 'Choisissez d’abord une ville'}</p>}</div>
          <div className="space-y-2"><Label>{ar ? 'اسم الخدمة بالعربية *' : 'Nom du service (arabe) *'}</Label><Input required value={form.nameAr} onChange={e => setForm(v => ({ ...v, nameAr: e.target.value }))} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'اسم الخدمة بالفرنسية *' : 'Nom du service (français) *'}</Label><Input required value={form.nameFr} onChange={e => setForm(v => ({ ...v, nameFr: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالعربية' : 'Description (arabe)'}</Label><Textarea value={form.descriptionAr} onChange={e => setForm(v => ({ ...v, descriptionAr: e.target.value }))} dir="rtl" /></div>
          <div className="space-y-2"><Label>{ar ? 'الوصف بالفرنسية' : 'Description (français)'}</Label><Textarea value={form.descriptionFr} onChange={e => setForm(v => ({ ...v, descriptionFr: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'السعر بالدرهم (اختياري)' : 'Prix en MAD (facultatif)'}</Label><Input type="number" min="0" step="0.01" value={form.price} onChange={e => setForm(v => ({ ...v, price: e.target.value }))} /></div>
        </div>
        <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال للمراجعة' : 'Envoyer pour validation')}</Button><Button type="button" variant="outline" onClick={() => setAdding(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button></div>
      </form>}
      {services.length === 0 ? <div className="glass-card rounded-xl p-10 text-center"><Wrench className="h-9 w-9 mx-auto mb-3 text-muted-foreground" /><p>{ar ? 'لم تضف أي خدمة بعد.' : 'Vous n’avez pas encore ajouté de service.'}</p></div>
      : <div className="grid md:grid-cols-2 gap-4">{services.map(service => <article key={service.id} className="glass-card rounded-xl p-5 space-y-2"><div className="flex justify-between gap-3"><h3 className="font-semibold">{ar ? service.service_name_ar : service.service_name_fr}</h3><span className="text-xs rounded-full bg-muted px-2 py-1 whitespace-nowrap">{service.status === 'approved' ? (ar ? 'مقبول' : 'Approuvé') : service.status === 'rejected' ? (ar ? 'مرفوض' : 'Refusé') : (ar ? 'قيد المراجعة' : 'En attente')}</span></div><p className="text-sm text-muted-foreground">{(ar ? service.description_ar : service.description_fr) || (ar ? 'بدون وصف' : 'Sans description')}</p><p className="text-sm font-medium">{service.price_on_request || service.price == null ? (ar ? 'السعر عند الطلب' : 'Prix sur demande') : `${service.price} MAD`}</p><Button size="sm" variant="outline" onClick={() => void toggleVisibility(service)}>{service.status === 'hidden' ? (ar ? 'إعادة للمراجعة' : 'Remettre en ligne') : (ar ? 'إخفاء الخدمة' : 'Masquer le service')}</Button></article>)}</div>}
    </section>
  );
}
