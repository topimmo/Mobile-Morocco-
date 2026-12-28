import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Package, RefreshCw, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase/client';

interface SellerAccountOverviewProps {
  language: 'ar' | 'fr';
}

interface OverviewCounts {
  totalItems: number;
  approvedItems: number;
  pendingItems: number;
  unreadNotifications: number;
}

const emptyCounts: OverviewCounts = {
  totalItems: 0,
  approvedItems: 0,
  pendingItems: 0,
  unreadNotifications: 0,
};

export function SellerAccountOverview({ language }: SellerAccountOverviewProps) {
  const { user } = useAuth();
  const ar = language === 'ar';
  const [counts, setCounts] = useState<OverviewCounts>(emptyCounts);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hasStore, setHasStore] = useState<boolean | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) {
      setCounts(emptyCounts);
      setHasStore(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(false);

    try {
      const { data: store, error: storeError } = await supabase
        .from('stores')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (storeError) throw storeError;

      if (!store) {
        setHasStore(false);
        setCounts(emptyCounts);
        return;
      }

      setHasStore(true);
      const [total, approved, pending, unread] = await Promise.all([
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('store_id', store.id),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('status', 'approved'),
        supabase.from('items').select('id', { count: 'exact', head: true }).eq('store_id', store.id).eq('status', 'pending'),
        supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('is_read', false),
      ]);

      const failedQuery = [total, approved, pending, unread].find(result => result.error);
      if (failedQuery?.error) throw failedQuery.error;

      setCounts({
        totalItems: total.count ?? 0,
        approvedItems: approved.count ?? 0,
        pendingItems: pending.count ?? 0,
        unreadNotifications: unread.count ?? 0,
      });
    } catch (loadError) {
      console.error('Unable to load seller account overview:', loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const metrics = [
    { label: ar ? 'إجمالي المنتجات' : 'Total des produits', value: counts.totalItems, icon: Package },
    { label: ar ? 'منتجات مقبولة' : 'Produits approuvés', value: counts.approvedItems, icon: CheckCircle2 },
    { label: ar ? 'قيد المراجعة' : 'En attente de validation', value: counts.pendingItems, icon: Clock3 },
    { label: ar ? 'إشعارات غير مقروءة' : 'Notifications non lues', value: counts.unreadNotifications, icon: Bell },
  ];

  return (
    <section className="space-y-4" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className={`text-xl font-semibold ${ar ? 'font-tajawal' : ''}`}>
            {ar ? 'ملخص حساب البائع' : 'Aperçu de votre compte vendeur'}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {ar ? 'أرقام محدثة من بيانات حسابك الفعلية.' : 'Indicateurs actualisés à partir des données réelles de votre compte.'}
          </p>
        </div>
        <Button type="button" variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث الملخص' : 'Actualiser le résumé'}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm" role="alert">
          {ar ? 'تعذر تحميل إحصائيات الحساب. حاول تحديثها.' : 'Impossible de charger les indicateurs du compte. Réessayez.'}
        </div>
      ) : hasStore === false ? (
        <div className="rounded-xl border border-dashed p-5 text-sm text-muted-foreground">
          {ar ? 'أنشئ متجرك أولاً لعرض إحصائيات منتجاتك هنا.' : 'Créez votre boutique pour afficher ici les statistiques de vos produits.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <div key={label} className="glass-card rounded-xl border border-white/10 p-4 sm:p-5">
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
    </section>
  );
}
