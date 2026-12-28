import { useCallback, useEffect, useState } from 'react';
import { Bell, Bookmark, BriefcaseBusiness, CheckCircle2, Megaphone, MessageCircle, RefreshCw, Store, Wrench, Clock3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { supabase } from '@/lib/supabase/client';
import { getStoreByUserId } from '@/lib/supabase/stores';

type Props = { language: 'ar' | 'fr'; accountType: string };
type Metric = { key: string; label: string; value: number; icon: typeof Store };
type Counts = Record<string, number>;

export function RoleAccountOverview({ language, accountType }: Props) {
  const { user } = useAuth();
  const { favorites } = useFavorites();
  const ar = language === 'ar';
  const [counts, setCounts] = useState<Counts>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hasProfileStore, setHasProfileStore] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) {
      setCounts({});
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);
    try {
      const unreadNotifications = supabase.from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id).eq('is_read', false);

      let next: Counts = {};
      if (accountType === 'repair_shop') {
        const [all, approved, pending, unread] = await Promise.all([
          supabase.from('repair_shops').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
          supabase.from('repair_shops').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'approved'),
          supabase.from('repair_shops').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('status', 'pending'),
          unreadNotifications,
        ]);
        const failed = [all, approved, pending, unread].find(result => result.error);
        if (failed?.error) throw failed.error;
        next = { total: all.count ?? 0, approved: approved.count ?? 0, pending: pending.count ?? 0, unread: unread.count ?? 0 };
      } else if (accountType === 'technician') {
        const store = await getStoreByUserId(user.id);
        setHasProfileStore(Boolean(store));
        if (!store) {
          const unread = await unreadNotifications;
          if (unread.error) throw unread.error;
          next = { total: 0, approved: 0, pending: 0, unread: unread.count ?? 0 };
        } else {
          const [all, approved, pending, unread] = await Promise.all([
            supabase.from('repair_services').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
            supabase.from('repair_services').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('status', 'approved'),
            supabase.from('repair_services').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('status', 'pending'),
            unreadNotifications,
          ]);
          const failed = [all, approved, pending, unread].find(result => result.error);
          if (failed?.error) throw failed.error;
          next = { total: all.count ?? 0, approved: approved.count ?? 0, pending: pending.count ?? 0, unread: unread.count ?? 0 };
        }
      } else if (accountType === 'advertiser') {
        const [all, active, campaigns, unread] = await Promise.all([
          supabase.from('ads').select('id', { count: 'exact', head: true }).eq('advertiser_id', user.id),
          supabase.from('ads').select('id', { count: 'exact', head: true }).eq('advertiser_id', user.id).eq('is_active', true),
          supabase.from('ad_campaigns').select('id', { count: 'exact', head: true }).eq('advertiser_id', user.id),
          unreadNotifications,
        ]);
        const failed = [all, active, campaigns, unread].find(result => result.error);
        if (failed?.error) throw failed.error;
        next = { ads: all.count ?? 0, active: active.count ?? 0, campaigns: campaigns.count ?? 0, unread: unread.count ?? 0 };
      } else {
        const [messages, unread] = await Promise.all([
          supabase.from('messages').select('id', { count: 'exact', head: true }).eq('receiver_id', user.id).eq('is_read', false),
          unreadNotifications,
        ]);
        const failed = [messages, unread].find(result => result.error);
        if (failed?.error) throw failed.error;
        next = { favorites: favorites.length, messages: messages.count ?? 0, unread: unread.count ?? 0 };
      }
      setCounts(next);
    } catch (loadError) {
      console.error('Unable to load account overview:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id, accountType, favorites.length]);

  useEffect(() => { void load(); }, [load]);

  let metrics: Metric[] = [];
  if (accountType === 'repair_shop' || accountType === 'technician') {
    metrics = [
      { key: 'total', label: ar ? (accountType === 'technician' ? 'إجمالي الخدمات' : 'إجمالي المحلات') : (accountType === 'technician' ? 'Total des services' : 'Total des ateliers'), value: counts.total ?? 0, icon: accountType === 'technician' ? Wrench : Store },
      { key: 'approved', label: ar ? 'مقبول ومنشور' : 'Approuvés et publiés', value: counts.approved ?? 0, icon: CheckCircle2 },
      { key: 'pending', label: ar ? 'قيد المراجعة' : 'En attente', value: counts.pending ?? 0, icon: Clock3 },
      { key: 'unread', label: ar ? 'إشعارات غير مقروءة' : 'Notifications non lues', value: counts.unread ?? 0, icon: Bell },
    ];
  } else if (accountType === 'advertiser') {
    metrics = [
      { key: 'ads', label: ar ? 'إجمالي الإعلانات' : 'Total des annonces', value: counts.ads ?? 0, icon: Megaphone },
      { key: 'active', label: ar ? 'إعلانات نشطة' : 'Annonces actives', value: counts.active ?? 0, icon: CheckCircle2 },
      { key: 'campaigns', label: ar ? 'الحملات التجارية' : 'Campagnes commerciales', value: counts.campaigns ?? 0, icon: BriefcaseBusiness },
      { key: 'unread', label: ar ? 'إشعارات غير مقروءة' : 'Notifications non lues', value: counts.unread ?? 0, icon: Bell },
    ];
  } else {
    metrics = [
      { key: 'favorites', label: ar ? 'العناصر المفضلة' : 'Favoris', value: favorites.length, icon: Bookmark },
      { key: 'messages', label: ar ? 'رسائل غير مقروءة' : 'Messages non lus', value: counts.messages ?? 0, icon: MessageCircle },
      { key: 'unread', label: ar ? 'إشعارات غير مقروءة' : 'Notifications non lues', value: counts.unread ?? 0, icon: Bell },
    ];
  }

  const title = accountType === 'repair_shop'
    ? (ar ? 'ملخص حساب محل الإصلاح' : 'Aperçu de votre atelier')
    : accountType === 'technician'
      ? (ar ? 'ملخص حساب التقني' : 'Aperçu de votre compte technicien')
      : accountType === 'advertiser'
        ? (ar ? 'ملخص حساب المعلن' : 'Aperçu de votre compte annonceur')
        : (ar ? 'ملخص حسابك الشخصي' : 'Aperçu de votre espace personnel');

  return (
    <section className="space-y-4" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{ar ? 'إحصائيات مرتبطة ببيانات حسابك الفعلية.' : 'Indicateurs issus des données réelles de votre compte.'}</p>
        </div>
        <Button type="button" variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث الملخص' : 'Actualiser le résumé'}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>
      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm" role="alert">
          {ar ? 'تعذر تحميل إحصائيات الحساب. حاول تحديثها.' : 'Impossible de charger les indicateurs du compte. Réessayez.'}
        </div>
      ) : accountType === 'technician' && hasProfileStore === false ? (
        <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
          {ar ? 'أنشئ ملفك المهني أولاً لعرض إحصائيات خدماتك.' : 'Créez votre profil professionnel pour afficher les statistiques de vos services.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({ key, label, value, icon: Icon }) => (
            <div key={key} className="glass-card rounded-xl border border-white/10 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <span className={`text-sm text-muted-foreground ${ar ? 'font-tajawal' : ''}`}>{label}</span>
                <span className="rounded-lg bg-primary/10 p-2 text-primary"><Icon className="h-4 w-4" /></span>
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums" aria-live="polite">
                {loading ? '—' : value.toLocaleString(ar ? 'ar-MA' : 'fr-FR')}
              </p>
            </div>
          ))}
        </div>
      )}
      {(accountType === 'visitor' || accountType === 'user') && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 p-4">
          <div>
            <p className={`font-medium ${ar ? 'font-tajawal' : ''}`}>{ar ? 'إعلاناتك المحفوظة' : 'Vos annonces favorites'}</p>
            <p className="text-sm text-muted-foreground">{ar ? 'افتح قائمتك لمراجعة الإعلانات التي حفظتها.' : 'Retrouvez les annonces que vous avez enregistrées.'}</p>
          </div>
          <Button asChild variant="outline"><Link to="/favorites">{ar ? 'عرض المفضلة' : 'Voir mes favoris'} <Bookmark className="ms-2 h-4 w-4" /></Link></Button>
        </div>
      )}
    </section>
  );
}
