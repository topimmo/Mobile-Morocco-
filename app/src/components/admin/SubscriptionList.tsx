import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/use-toast';

type SubscriptionRow = {
  id: string;
  user_id: string;
  plan_id: string;
  plan_type: string;
  status: string;
  start_date: string;
  end_date: string | null;
  payment_method: string | null;
};

interface Props { language?: 'ar' | 'fr' }

export default function SubscriptionList({ language = 'fr' }: Props) {
  const ar = language === 'ar';
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('subscriptions')
      .select('id,user_id,plan_id,plan_type,status,start_date,end_date,payment_method')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      console.error('Admin subscriptions load failed:', error);
      toast({ title: ar ? 'تعذر تحميل الاشتراكات' : 'Impossible de charger les abonnements', variant: 'destructive' });
      setSubscriptions([]);
    } else setSubscriptions((data || []) as SubscriptionRow[]);
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const filtered = subscriptions.filter(sub => [sub.id, sub.user_id, sub.plan_id, sub.plan_type, sub.status].some(value => (value || '').toLowerCase().includes(search.toLowerCase())));
  const statusLabel = (status: string) => {
    if (status === 'active') return ar ? 'نشط' : 'Actif';
    if (status === 'pending') return ar ? 'قيد المراجعة' : 'En attente';
    if (status === 'cancelled') return ar ? 'ملغى' : 'Annulé';
    if (status === 'expired') return ar ? 'منتهي' : 'Expiré';
    return status;
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{ar ? 'إدارة الاشتراكات' : 'Gestion des abonnements'}</h2><p className="text-sm text-muted-foreground">{ar ? 'عرض بيانات الاشتراكات المسجلة دون تفعيل مدفوعات أو تجديد غير مؤكد.' : 'Consultez les abonnements enregistrés sans activer de paiement ou renouvellement non confirmé.'}</p></div>
        <div className="flex gap-2"><div className="relative flex-1 sm:w-64"><Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-8" value={search} onChange={event => setSearch(event.target.value)} placeholder={ar ? 'بحث...' : 'Rechercher...'} /></div><Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button></div>
      </div>
      {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الاشتراكات...' : 'Chargement des abonnements...'}</p>
      : filtered.length === 0 ? <div className="glass-card rounded-xl p-8 text-center text-sm text-muted-foreground">{ar ? 'لا توجد اشتراكات مطابقة.' : 'Aucun abonnement correspondant.'}</div>
      : <div className="overflow-x-auto rounded-xl border"><Table>
        <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>{ar ? 'المستخدم' : 'Utilisateur'}</TableHead><TableHead>{ar ? 'الخطة' : 'Formule'}</TableHead><TableHead>{ar ? 'البداية' : 'Début'}</TableHead><TableHead>{ar ? 'النهاية' : 'Fin'}</TableHead><TableHead>{ar ? 'الحالة' : 'Statut'}</TableHead><TableHead>{ar ? 'طريقة الدفع' : 'Paiement'}</TableHead></TableRow></TableHeader>
        <TableBody>{filtered.map(sub => {
          const active = sub.status === 'active' && (!sub.end_date || new Date(sub.end_date) > new Date());
          return <TableRow key={sub.id}>
            <TableCell className="font-mono text-xs">{sub.id.slice(0, 8)}</TableCell>
            <TableCell className="font-mono text-xs">{sub.user_id.slice(0, 8)}</TableCell>
            <TableCell>{sub.plan_type || sub.plan_id}</TableCell>
            <TableCell className="whitespace-nowrap">{new Date(sub.start_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA')}</TableCell>
            <TableCell className="whitespace-nowrap">{sub.end_date ? new Date(sub.end_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA') : '—'}</TableCell>
            <TableCell><Badge variant={active ? 'default' : 'secondary'}>{statusLabel(active ? 'active' : sub.status)}</Badge></TableCell>
            <TableCell>{sub.payment_method || '—'}</TableCell>
          </TableRow>;
        })}</TableBody>
      </Table></div>}
      <p className="text-xs text-muted-foreground">{ar ? 'تعرض آخر 200 عملية اشتراك. لن يتم تجديد اشتراك دون تأكيد الدفع.' : 'Les 200 derniers abonnements sont affichés. Aucun renouvellement n’est effectué sans confirmation du paiement.'}</p>
    </section>
  );
}
