import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Trash2, Megaphone } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

interface Props { language: 'ar' | 'fr' }
type AdRow = { id: string; title: string; image_url: string; link_url: string; placement: string; start_date: string; end_date: string; is_active: boolean | null; impressions: number | null; clicks: number | null };

export function AdsManager({ language }: Props) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [ads, setAds] = useState<AdRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const later = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ title: '', image_url: '', link_url: '', placement: 'header', start_date: today, end_date: later });

  const load = useCallback(async () => {
    if (!user?.id) { setAds([]); setLoading(false); return; }
    setLoading(true);
    const { data, error } = await supabase.from('ads').select('id,title,image_url,link_url,placement,start_date,end_date,is_active,impressions,clicks').eq('advertiser_id', user.id).order('created_at', { ascending: false });
    if (error) { console.error('Advertiser ads load failed:', error); setAds([]); toast({ title: ar ? 'تعذر تحميل الإعلانات' : 'Impossible de charger les annonces', variant: 'destructive' }); }
    else setAds((data || []) as AdRow[]);
    setLoading(false);
  }, [user?.id, ar]);

  useEffect(() => { void load(); }, [load]);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.id) return;
    if (!form.title.trim() || !form.image_url.trim() || !form.link_url.trim() || form.end_date < form.start_date) {
      toast({ title: ar ? 'تحقق من البيانات والتواريخ المدخلة' : 'Vérifiez les informations et les dates', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('ads').insert({ advertiser_id: user.id, title: form.title.trim(), image_url: form.image_url.trim(), link_url: form.link_url.trim(), placement: form.placement, start_date: form.start_date, end_date: form.end_date, is_active: false });
    setSaving(false);
    if (error) { console.error('Ad creation failed:', error); toast({ title: ar ? 'تعذر إرسال الإعلان. تحقق من صلاحيات الحساب.' : 'Impossible de soumettre l’annonce. Vérifiez les autorisations.', variant: 'destructive' }); return; }
    toast({ title: ar ? 'تم إرسال الإعلان، وهو غير نشط إلى حين المراجعة.' : 'Annonce envoyée. Elle reste inactive jusqu’à validation.' });
    setShowForm(false);
    setForm({ title: '', image_url: '', link_url: '', placement: 'header', start_date: today, end_date: later });
    await load();
  };

  const remove = async (id: string) => {
    const { error } = await supabase.from('ads').delete().eq('id', id).eq('advertiser_id', user?.id || '');
    if (error) { toast({ title: ar ? 'تعذر حذف الإعلان' : 'Impossible de supprimer l’annonce', variant: 'destructive' }); return; }
    setAds(current => current.filter(ad => ad.id !== id));
  };

  const placementLabel = (value: string) => ({ header: ar ? 'أعلى الصفحة' : 'En-tête', home_middle: ar ? 'وسط الرئيسية' : 'Accueil - milieu', footer: ar ? 'أسفل الصفحة' : 'Pied de page', sidebar: ar ? 'الشريط الجانبي' : 'Barre latérale', between_listings: ar ? 'بين الإعلانات' : 'Entre les annonces' }[value] || value);

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3"><div><h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>{ar ? 'إعلاناتي' : 'Mes annonces'}</h2><p className="text-sm text-muted-foreground">{ar ? 'تابع إعلاناتك وأرسل إعلاناً جديداً للمراجعة.' : 'Suivez vos annonces et soumettez-en une nouvelle pour validation.'}</p></div><div className="flex gap-2"><Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /></Button><Button onClick={() => setShowForm(v => !v)}><Plus className="h-4 w-4 mr-2" />{ar ? 'إعلان جديد' : 'Nouvelle annonce'}</Button></div></div>
      {showForm && <form onSubmit={create} className="glass-card rounded-xl p-5 space-y-4">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2"><Label>{ar ? 'عنوان الإعلان *' : 'Titre *'}</Label><Input required value={form.title} onChange={e => setForm(v => ({ ...v, title: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'رابط صورة الإعلان *' : 'URL de l’image *'}</Label><Input type="url" required value={form.image_url} onChange={e => setForm(v => ({ ...v, image_url: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'رابط الوجهة *' : 'Lien de destination *'}</Label><Input type="url" required value={form.link_url} onChange={e => setForm(v => ({ ...v, link_url: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'موضع الإعلان' : 'Emplacement'}</Label><select className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm" value={form.placement} onChange={e => setForm(v => ({ ...v, placement: e.target.value }))}><option value="header">{placementLabel('header')}</option><option value="home_middle">{placementLabel('home_middle')}</option><option value="footer">{placementLabel('footer')}</option><option value="sidebar">{placementLabel('sidebar')}</option><option value="between_listings">{placementLabel('between_listings')}</option></select></div>
          <div className="space-y-2"><Label>{ar ? 'تاريخ البداية' : 'Date de début'}</Label><Input type="date" required min={today} value={form.start_date} onChange={e => setForm(v => ({ ...v, start_date: e.target.value }))} /></div>
          <div className="space-y-2"><Label>{ar ? 'تاريخ النهاية' : 'Date de fin'}</Label><Input type="date" required min={form.start_date} value={form.end_date} onChange={e => setForm(v => ({ ...v, end_date: e.target.value }))} /></div>
        </div>
        <div className="flex gap-2"><Button type="submit" disabled={saving}>{saving ? (ar ? 'جارٍ الإرسال...' : 'Envoi...') : (ar ? 'إرسال للمراجعة' : 'Soumettre')}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button></div>
        <p className="text-xs text-muted-foreground">{ar ? 'سيبقى الإعلان غير نشط إلى أن تتم مراجعته من الإدارة.' : 'L’annonce restera inactive jusqu’à sa validation par l’administration.'}</p>
      </form>}
      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الإعلانات...' : 'Chargement des annonces...'}</p>
      : ads.length === 0 ? <div className="glass-card rounded-xl p-10 text-center"><Megaphone className="h-9 w-9 mx-auto mb-3 text-muted-foreground" /><p>{ar ? 'لا توجد إعلانات مرتبطة بحسابك.' : 'Aucune annonce associée à votre compte.'}</p></div>
      : <div className="grid md:grid-cols-2 gap-4">{ads.map(ad => <article key={ad.id} className="glass-card rounded-xl p-5 space-y-3"><div className="flex items-start gap-3"><img src={ad.image_url} alt="" className="w-20 h-16 rounded-md object-cover" /><div className="min-w-0 flex-1"><h3 className="font-semibold truncate">{ad.title}</h3><p className="text-xs text-muted-foreground">{placementLabel(ad.placement)}</p><span className="text-xs">{ad.is_active ? (ar ? 'نشط' : 'Actif') : (ar ? 'غير نشط / قيد المراجعة' : 'Inactif / en attente')}</span></div><Button variant="ghost" size="icon" onClick={() => void remove(ad.id)} aria-label={ar ? 'حذف الإعلان' : 'Supprimer'}><Trash2 className="h-4 w-4 text-destructive" /></Button></div><div className="flex gap-5 text-sm text-muted-foreground"><span>{ar ? 'المشاهدات' : 'Impressions'}: {ad.impressions || 0}</span><span>{ar ? 'النقرات' : 'Clics'}: {ad.clicks || 0}</span></div><p className="text-xs text-muted-foreground">{new Date(ad.start_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')} – {new Date(ad.end_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR')}</p></article>)}</div>}
    </section>
  );
}
