import { useCallback, useEffect, useState, type FC } from 'react';
import { Activity, Megaphone, Package, RefreshCw, Store, Users, Wrench } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/lib/supabase/client';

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

const RealTimeStats: FC = () => {
  const [stats, setStats] = useState<Stats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const results = await Promise.all([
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
    ]);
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

  const cards = [
    { title: 'Utilisateurs', value: stats.users, icon: Users },
    { title: 'Produits', value: stats.products, icon: Package },
    { title: 'Magasins', value: stats.stores, icon: Store },
    { title: 'Ateliers de réparation', value: stats.repairShops, icon: Wrench },
    { title: 'Services de réparation', value: stats.services, icon: Wrench },
    { title: 'Publicités', value: stats.ads, icon: Megaphone },
    { title: 'À modérer', value: stats.pendingProducts + stats.pendingStores + stats.pendingRepairShops + stats.pendingServices, icon: Activity },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={error ? 'destructive' : 'secondary'}>{error ? 'Données indisponibles' : 'Données réelles'}</Badge>
          {updatedAt && <span className="text-xs text-muted-foreground">Mis à jour à {updatedAt.toLocaleTimeString('fr-MA')}</span>}
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />Actualiser</Button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">Certaines statistiques n’ont pas pu être chargées. Vérifiez les autorisations de la base de données puis réessayez.</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(card => {
          const Icon = card.icon;
          return <Card key={card.title}>
            <CardHeader className="pb-2"><div className="flex items-center justify-between gap-3"><CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle><Icon className="h-4 w-4 text-muted-foreground" /></div></CardHeader>
            <CardContent><p className="text-2xl font-bold tabular-nums">{loading ? '—' : card.value.toLocaleString('fr-MA')}</p></CardContent>
          </Card>;
        })}
      </div>
      <div className="glass-card rounded-xl p-4">
        <h3 className="font-semibold mb-2">Éléments en attente</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-sm">
          <p>Produits : <strong>{loading ? '—' : stats.pendingProducts}</strong></p>
          <p>Magasins : <strong>{loading ? '—' : stats.pendingStores}</strong></p>
          <p>Ateliers : <strong>{loading ? '—' : stats.pendingRepairShops}</strong></p>
          <p>Services : <strong>{loading ? '—' : stats.pendingServices}</strong></p>
        </div>
      </div>
    </div>
  );
};

export default RealTimeStats;
