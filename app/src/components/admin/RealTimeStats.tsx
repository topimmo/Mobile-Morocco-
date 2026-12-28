import { useCallback, useEffect, useState, type FC } from 'react';
import { Activity, Megaphone, Package, RefreshCw, Store, Users, Wrench } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase/client';
import { apiCache } from '@/lib/cache';

interface Stats {
  users: number;
  products: number;
  stores: number;
  repairShops: number;
  services: number;
  ads: number;
  pendingProducts: number;
  pendingStores: number;
  pendingRepairShops: number;
  pendingServices: number;
}

const emptyStats: Stats = { users: 0, products: 0, stores: 0, repairShops: 0, services: 0, ads: 0, pendingProducts: 0, pendingStores: 0, pendingRepairShops: 0, pendingServices: 0 };

interface Props { language?: 'ar' | 'fr' }

const RealTimeStats: FC<Props> = ({ language = 'fr' }) => {
  const ar = language === 'ar';
  const locale = ar ? 'ar-MA' : 'fr-MA';
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const results = await apiCache.getOrLoad('admin:realtime-stats:v1', () => Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('items').select('id', { count: 'exact', head: true }),
      supabase.from('stores').select('id', { count: 'exact', head: true }),
      supabase.from('repair_shops').select('id', { count: 'exact', head: true }),
      supabase.from('repair_services').select('id', { count: 'exact', head: true }),
      supabase.from('ads').select('id', { count: 'exact', head: true }),
      supabase.from('items').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('stores').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('repair_shops').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('repair_services').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    ]), 15_000);
    if (results.some(result => result.error)) {
      console.error('Admin statistics load failed:', results.filter(result => result.error).map(result => result.error));
      setError(true);
    } else {
      setStats({
        users: results[0].count ?? 0,
        products: results[1].count ?? 0,
        stores: results[2].count ?? 0,
        repairShops: results[3].count ?? 0,
        services: results[4].count ?? 0,
        ads: results[5].count ?? 0,
        pendingProducts: results[6].count ?? 0,
        pendingStores: results[7].count ?? 0,
        pendingRepairShops: results[8].count ?? 0,
        pendingServices: results[9].count ?? 0,
      });
      setUpdatedAt(new Date());
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const pendingTotal = stats.pendingProducts + stats.pendingStores + stats.pendingRepairShops + stats.pendingServices;
  const cards = [
    { title: ar ? 'المستخدمون' : 'Utilisateurs', value: stats.users, icon: Users },
    { title: ar ? 'المنتجات' : 'Produits', value: stats.products, icon: Package },
    { title: ar ? 'المتاجر' : 'Magasins', value: stats.stores, icon: Store },
    { title: ar ? 'محلات الإصلاح' : 'Ateliers de réparation', value: stats.repairShops, icon: Wrench },
    { title: ar ? 'خدمات الإصلاح' : 'Services de réparation', value: stats.services, icon: Wrench },
    { title: ar ? 'الإعلانات' : 'Publicités', value: stats.ads, icon: Megaphone },
    { title: ar ? 'بانتظار المراجعة' : 'À modérer', value: pendingTotal, icon: Activity },
  ];
  const volumeData = [
    { name: ar ? 'المستخدمون' : 'Utilisateurs', total: stats.users },
    { name: ar ? 'المنتجات' : 'Produits', total: stats.products },
    { name: ar ? 'المتاجر' : 'Magasins', total: stats.stores },
    { name: ar ? 'محلات الإصلاح' : 'Ateliers', total: stats.repairShops },
    { name: ar ? 'الخدمات' : 'Services', total: stats.services },
    { name: ar ? 'الإعلانات' : 'Publicités', total: stats.ads },
  ];
  const pendingData = [
    { name: ar ? 'المنتجات' : 'Produits', pending: stats.pendingProducts },
    { name: ar ? 'المتاجر' : 'Magasins', pending: stats.pendingStores },
    { name: ar ? 'محلات الإصلاح' : 'Ateliers', pending: stats.pendingRepairShops },
    { name: ar ? 'الخدمات' : 'Services', pending: stats.pendingServices },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={error ? 'destructive' : 'secondary'}>{error ? (ar ? 'البيانات غير متاحة' : 'Données indisponibles') : (ar ? 'بيانات فعلية' : 'Données réelles')}</Badge>
          {updatedAt && <span className="text-xs text-muted-foreground">{ar ? 'آخر تحديث' : 'Mis à jour à'} {updatedAt.toLocaleTimeString(locale)}</span>}
        </div>
        <Button variant="outline" size="sm" onClick={() => { apiCache.delete('admin:realtime-stats:v1'); void load(); }} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />{ar ? 'تحديث' : 'Actualiser'}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{ar ? 'تعذر تحميل بعض الإحصائيات. تحقق من صلاحيات قاعدة البيانات ثم أعد المحاولة.' : 'Certaines statistiques n’ont pas pu être chargées. Vérifiez les autorisations de la base de données puis réessayez.'}</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(card => {
          const Icon = card.icon;
          return <Card key={card.title}>
            <CardHeader className="pb-2"><div className="flex items-center justify-between gap-3"><CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle><Icon className="h-4 w-4 text-muted-foreground" /></div></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums">{loading ? '—' : card.value.toLocaleString(locale)}</p></CardContent>
          </Card>;
        })}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">{ar ? 'حجم المنصة حسب النوع' : 'Volume de la plateforme'}</CardTitle></CardHeader>
          <CardContent>
            <div role="img" aria-label={ar ? 'مخطط بأعداد المستخدمين والمنتجات والمتاجر والخدمات والإعلانات' : 'Graphique des volumes utilisateurs, produits, boutiques, services et publicités'} className="h-[280px] w-full">
              {loading ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">—</div> : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={volumeData} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="total" name={ar ? 'الإجمالي' : 'Total'} fill="#ea580c" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader><CardTitle className="text-base">{ar ? 'قائمة انتظار المراجعة' : 'File de modération'}</CardTitle></CardHeader>
          <CardContent>
            <div role="img" aria-label={ar ? 'عدد العناصر التي تنتظر مراجعة الإدارة حسب النوع' : 'Nombre d’éléments en attente de modération par catégorie'} className="h-[280px] w-full">
              {loading ? <div className="flex h-full items-center justify-center text-sm text-muted-foreground">—</div> : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pendingData} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} />
                    <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="pending" name={ar ? 'قيد المراجعة' : 'En attente'} fill="#0f766e" radius={[0, 5, 5, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{ar ? 'الإجمالي في الانتظار:' : 'Total en attente :'} <strong className="text-foreground">{loading ? '—' : pendingTotal.toLocaleString(locale)}</strong></p>
          </CardContent>
        </Card>
      </div>
      <div className="glass-card rounded-xl p-4">
        <h3 className="font-semibold mb-2">{ar ? 'العناصر قيد المراجعة' : 'Éléments en attente'}</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
          <p>{ar ? 'المنتجات' : 'Produits'} : <strong>{loading ? '—' : stats.pendingProducts}</strong></p>
          <p>{ar ? 'المتاجر' : 'Magasins'} : <strong>{loading ? '—' : stats.pendingStores}</strong></p>
          <p>{ar ? 'محلات الإصلاح' : 'Ateliers'} : <strong>{loading ? '—' : stats.pendingRepairShops}</strong></p>
          <p>{ar ? 'الخدمات' : 'Services'} : <strong>{loading ? '—' : stats.pendingServices}</strong></p>
        </div>
      </div>
    </div>
  );
};

export default RealTimeStats;
