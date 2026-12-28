import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Megaphone, Power, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

interface AdRow {
  id: string;
  title: string;
  image_url: string;
  link_url: string;
  placement: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  impressions: number;
  clicks: number;
}

interface AdListProps { isRTL?: boolean }

const PAGE_SIZE = 25;
const adColumns = 'id,title,image_url,link_url,placement,start_date,end_date,is_active,impressions,clicks';

const AdList = ({ isRTL = false }: AdListProps) => {
  const [ads, setAds] = useState<AdRow[]>([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery(search.trim().replace(/[,%()]/g, ' ').replace(/\s+/g, ' '));
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    let request = supabase.from('ads')
      .select(adColumns, { count: 'exact' })
      .order('created_at', { ascending: false });
    if (query) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(query);
      request = isUuid
        ? request.or(`title.ilike.%${query}%,id.eq.${query}`)
        : request.ilike('title', `%${query}%`);
    }
    const { data, error, count } = await request.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (error) {
      console.error('Admin ads load failed:', error);
      toast({ title: isRTL ? 'تعذر تحميل الإعلانات' : 'Impossible de charger les publicités', variant: 'destructive' });
      setAds([]);
      setTotalCount(0);
    } else {
      setAds((data || []) as AdRow[]);
      setTotalCount(count || 0);
    }
    setLoading(false);
  }, [isRTL, page, query]);

  useEffect(() => { void load(); }, [load]);

  const toggle = async (ad: AdRow) => {
    const next = !ad.is_active;
    const now = Date.now();
    if (next && (Date.parse(ad.start_date) > now || Date.parse(ad.end_date) < now)) {
      toast({ title: isRTL ? 'تاريخ الإعلان غير صالح للتفعيل الآن' : 'Les dates de cette publicité ne permettent pas son activation', variant: 'destructive' });
      return;
    }
    setSavingId(ad.id);
    const { data, error } = await supabase.from('ads').update({ is_active: next }).eq('id', ad.id).select('id').maybeSingle();
    setSavingId(null);
    if (error || !data) {
      console.error('Admin ad update failed:', error || 'No row updated');
      toast({ title: isRTL ? 'تعذر تحديث الإعلان' : 'Impossible de mettre à jour la publicité', variant: 'destructive' });
      return;
    }
    setAds(current => current.map(row => row.id === ad.id ? { ...row, is_active: next } : row));
    toast({ title: next ? (isRTL ? 'تم تفعيل الإعلان' : 'Publicité activée') : (isRTL ? 'تم إيقاف الإعلان' : 'Publicité désactivée') });
  };

  const deleteAd = async (ad: AdRow) => {
    const confirmed = window.confirm(isRTL
      ? 'هل تريد حذف هذا الإعلان نهائياً؟ لن يظهر بعد ذلك في الموقع، ولا يمكن التراجع عن الحذف.'
      : 'Supprimer définitivement cette publicité ? Elle ne sera plus affichée sur le site et cette action est irréversible.');
    if (!confirmed) return;

    setDeletingId(ad.id);
    const { data, error } = await supabase.from('ads').delete().eq('id', ad.id).select('id').maybeSingle();
    setDeletingId(null);
    if (error || !data) {
      console.error('Admin ad deletion failed:', error || 'No row deleted');
      toast({
        title: isRTL ? 'تعذر حذف الإعلان' : 'Impossible de supprimer la publicité',
        description: error?.message,
        variant: 'destructive',
      });
      return;
    }

    if (ads.length === 1 && page > 0) {
      setPage(current => current - 1);
    } else {
      setAds(current => current.filter(row => row.id !== ad.id));
      setTotalCount(current => Math.max(0, current - 1));
    }
    toast({ title: isRTL ? 'تم حذف الإعلان نهائياً' : 'Publicité supprimée définitivement' });
  };

  const placement = (value: string) => {
    const labels: Record<string, string> = {
      header: isRTL ? 'أعلى الصفحة' : 'En-tête',
      home_middle: isRTL ? 'وسط الرئيسية' : 'Accueil - milieu',
      footer: isRTL ? 'أسفل الصفحة' : 'Pied de page',
      sidebar: isRTL ? 'الشريط الجانبي' : 'Barre latérale',
      between_listings: isRTL ? 'بين الإعلانات' : 'Entre les annonces',
    };
    return labels[value] || value;
  };

  return (
    <section className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{isRTL ? 'إدارة الإعلانات' : 'Gestion des publicités'}</h2>
          <p className="text-sm text-muted-foreground">{isRTL ? `إجمالي الإعلانات: ${totalCount.toLocaleString('ar-MA')}` : `Total des publicités : ${totalCount.toLocaleString('fr-FR')}`}</p>
        </div>
        <div className="flex gap-2">
          <Input className="w-full sm:w-64" placeholder={isRTL ? 'بحث في جميع الإعلانات...' : 'Rechercher dans toutes les publicités...'} value={search} onChange={event => setSearch(event.target.value)} />
          <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={isRTL ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </div>
      {loading ? <p className="py-10 text-center text-muted-foreground">{isRTL ? 'جارٍ تحميل الإعلانات...' : 'Chargement des publicités...'}</p>
      : ads.length === 0 ? <div className="glass-card rounded-xl p-8 text-center"><Megaphone className="h-8 w-8 mx-auto mb-2 text-muted-foreground" /><p className="text-sm text-muted-foreground">{isRTL ? 'لا توجد إعلانات مطابقة.' : 'Aucune publicité correspondante.'}</p></div>
      : <div className="space-y-3">{ads.map(ad => {
        const expired = Date.parse(ad.end_date) < Date.now();
        const active = ad.is_active && !expired;
        return <article key={ad.id} className="glass-card rounded-xl p-4 flex flex-col sm:flex-row gap-4">
          <img src={ad.image_url} alt="" loading="lazy" decoding="async" className="w-full sm:w-28 h-24 rounded-lg object-cover bg-muted" />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold break-words">{ad.title}</h3><Badge variant={active ? 'default' : 'secondary'}>{active ? (isRTL ? 'نشط' : 'Actif') : expired ? (isRTL ? 'منتهي' : 'Expiré') : (isRTL ? 'غير نشط' : 'Inactif')}</Badge></div>
            <p className="text-xs text-muted-foreground">{placement(ad.placement)} · {new Date(ad.start_date).toLocaleDateString(isRTL ? 'ar-MA' : 'fr-MA')} – {new Date(ad.end_date).toLocaleDateString(isRTL ? 'ar-MA' : 'fr-MA')}</p>
            <p className="text-sm text-muted-foreground">{isRTL ? 'المشاهدات' : 'Impressions'}: {ad.impressions.toLocaleString()} · {isRTL ? 'النقرات' : 'Clics'}: {ad.clicks.toLocaleString()}</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch sm:justify-center shrink-0">
            <Button type="button" size="sm" variant={ad.is_active ? 'outline' : 'default'} onClick={() => void toggle(ad)} disabled={savingId === ad.id || deletingId === ad.id || expired && !ad.is_active}><Power className="h-4 w-4 me-2" />{savingId === ad.id ? (isRTL ? 'جارٍ الحفظ...' : 'Enregistrement...') : ad.is_active ? (isRTL ? 'إيقاف' : 'Désactiver') : (isRTL ? 'تفعيل' : 'Activer')}</Button>
            <Button type="button" size="sm" variant="destructive" onClick={() => void deleteAd(ad)} disabled={deletingId === ad.id || savingId === ad.id}><Trash2 className="h-4 w-4 me-2" />{deletingId === ad.id ? (isRTL ? 'جارٍ الحذف...' : 'Suppression...') : (isRTL ? 'حذف الإعلان' : 'Supprimer')}</Button>
          </div>
        </article>;
      })}</div>}
      {!loading && totalCount > 0 && <div className="flex items-center justify-between gap-3 border-t pt-4">
        <p className="text-sm text-muted-foreground">{isRTL ? `الصفحة ${page + 1} من ${pageCount}` : `Page ${page + 1} sur ${pageCount}`}</p>
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" disabled={page === 0 || loading} onClick={() => setPage(current => Math.max(0, current - 1))}><ChevronLeft className="h-4 w-4 me-1" />{isRTL ? 'السابق' : 'Précédent'}</Button>
          <Button type="button" size="sm" variant="outline" disabled={page + 1 >= pageCount || loading} onClick={() => setPage(current => Math.min(pageCount - 1, current + 1))}>{isRTL ? 'التالي' : 'Suivant'}<ChevronRight className="h-4 w-4 ms-1" /></Button>
        </div>
      </div>}
    </section>
  );
};

export default AdList;
