import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from '@/components/ui/use-toast';

type SubscriptionRow = {
  id: string; user_id: string; plan_id: string; plan_type: string;
  status: string; start_date: string; end_date: string | null; payment_method: string | null;
};
type RequestRow = {
  id: string; user_id: string; plan_id: string; user_type: string;
  status: string; requested_at: string; payment_confirmed: boolean;
  payment_reference: string | null; admin_note: string | null;
};
interface Props { language?: 'ar' | 'fr' }

export default function SubscriptionList({ language = 'fr' }: Props) {
  const ar = language === 'ar';
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [references, setReferences] = useState<Record<string, string>>({});
  const [confirmed, setConfirmed] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [subs, reqs] = await Promise.all([
      supabase.from('subscriptions').select('id,user_id,plan_id,plan_type,status,start_date,end_date,payment_method').order('created_at', { ascending: false }).limit(200),
      (supabase as any).from('subscription_requests').select('id,user_id,plan_id,user_type,status,requested_at,payment_confirmed,payment_reference,admin_note').eq('status', 'pending').order('requested_at', { ascending: true }).limit(100),
    ]);
    if (subs.error) {
      console.error('Admin subscriptions load failed:', subs.error);
      toast({ title: ar ? 'تعذر تحميل الاشتراكات' : 'Impossible de charger les abonnements', variant: 'destructive' });
      setSubscriptions([]);
    } else setSubscriptions((subs.data || []) as SubscriptionRow[]);
    if (reqs.error) {
      console.error('Admin subscription requests load failed:', reqs.error);
      toast({ title: ar ? 'تعذر تحميل طلبات الترقية. تحقق من تطبيق ترحيل قاعدة البيانات.' : 'Impossible de charger les demandes. Vérifiez la migration SQL.', variant: 'destructive' });
      setRequests([]);
    } else setRequests((reqs.data || []) as RequestRow[]);
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const review = async (request: RequestRow, decision: 'approve' | 'reject') => {
    if (decision === 'approve' && !confirmed[request.id]) {
      toast({ title: ar ? 'تأكيد الدفع مطلوب' : 'Confirmation de paiement requise', description: ar ? 'أكد استلام المبلغ والتحقق منه قبل التفعيل.' : 'Confirmez la réception et la vérification du paiement avant activation.', variant: 'destructive' });
      return;
    }
    setBusy(request.id);
    const { error } = await (supabase as any).rpc('review_subscription_request', {
      p_request_id: request.id,
      p_decision: decision,
      p_admin_note: notes[request.id] || null,
      p_payment_confirmed: decision === 'approve' ? true : false,
      p_payment_reference: references[request.id] || null,
    });
    setBusy(null);
    if (error) {
      console.error('Subscription review failed:', error);
      toast({ title: ar ? 'تعذرت مراجعة الطلب' : 'Échec de la validation', description: ar ? 'تحقق من الترحيل والصلاحيات وحالة الطلب.' : 'Vérifiez la migration, les permissions et le statut de la demande.', variant: 'destructive' });
      return;
    }
    toast({ title: decision === 'approve' ? (ar ? 'تم تفعيل الاشتراك لمدة 30 يوماً' : 'Abonnement activé pour 30 jours') : (ar ? 'تم رفض الطلب' : 'Demande refusée') });
    await load();
  };

  const filtered = subscriptions.filter(sub => [sub.id, sub.user_id, sub.plan_id, sub.plan_type, sub.status].some(value => (value || '').toLowerCase().includes(search.toLowerCase())));
  const statusLabel = (status: string) => {
    if (status === 'active') return ar ? 'نشط' : 'Actif';
    if (status === 'pending') return ar ? 'قيد المراجعة' : 'En attente';
    if (status === 'cancelled') return ar ? 'ملغى' : 'Annulé';
    if (status === 'expired') return ar ? 'منتهي' : 'Expiré';
    return status;
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{ar ? 'طلبات الاشتراك' : 'Demandes d’abonnement'}</h2><p className="text-sm text-muted-foreground">{ar ? 'لا توافق على الطلب إلا بعد التحقق الفعلي من وصول المبلغ.' : 'N’approuvez une demande qu’après vérification effective du paiement.'}</p></div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />{ar ? 'تحديث' : 'Actualiser'}</Button>
      </div>
      {loading ? <p className="py-6 text-center text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p>
      : requests.length === 0 ? <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">{ar ? 'لا توجد طلبات ترقية معلقة.' : 'Aucune demande en attente.'}</div>
      : <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {requests.map(request => <article key={request.id} className="rounded-xl border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{request.plan_id.toUpperCase()} · {request.user_type}</p><p className="font-mono text-xs text-muted-foreground">{request.user_id}</p></div><Badge variant="secondary">{ar ? 'معلق' : 'En attente'}</Badge></div>
          <p className="text-xs text-muted-foreground">{ar ? 'تاريخ الطلب: ' : 'Demandé le : '}{new Date(request.requested_at).toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p>
          <Input value={references[request.id] || ''} onChange={event => setReferences(old => ({ ...old, [request.id]: event.target.value }))} placeholder={ar ? 'مرجع التحويل أو الإيصال (اختياري)' : 'Référence du virement/reçu (facultatif)'} />
          <Textarea rows={2} value={notes[request.id] || ''} onChange={event => setNotes(old => ({ ...old, [request.id]: event.target.value }))} placeholder={ar ? 'ملاحظة الإدارة' : 'Note administrative'} />
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={!!confirmed[request.id]} onChange={event => setConfirmed(old => ({ ...old, [request.id]: event.target.checked }))} /><span>{ar ? 'أؤكد أن الدفع وصل وتم التحقق منه خارج المنصة.' : 'Je confirme que le paiement a été reçu et vérifié hors plateforme.'}</span></label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy === request.id || !confirmed[request.id]} onClick={() => void review(request, 'approve')}><CheckCircle2 className="h-4 w-4 mr-1" />{busy === request.id ? (ar ? 'جارٍ التنفيذ...' : 'Traitement...') : (ar ? 'تأكيد الدفع وتفعيل 30 يوماً' : 'Confirmer et activer 30 jours')}</Button>
            <Button size="sm" variant="outline" disabled={busy === request.id} onClick={() => void review(request, 'reject')}><XCircle className="h-4 w-4 mr-1" />{ar ? 'رفض الطلب' : 'Refuser'}</Button>
          </div>
        </article>)}
      </div>}

      <div className="space-y-3">
        <div><h3 className="text-lg font-semibold">{ar ? 'الاشتراكات المسجلة' : 'Abonnements enregistrés'}</h3><p className="text-sm text-muted-foreground">{ar ? 'آخر 200 اشتراك.' : 'Les 200 derniers abonnements.'}</p></div>
        <div className="relative sm:w-72"><Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" /><Input className="pl-8" value={search} onChange={event => setSearch(event.target.value)} placeholder={ar ? 'بحث...' : 'Rechercher...'} /></div>
        {filtered.length === 0 ? <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">{ar ? 'لا توجد اشتراكات مطابقة.' : 'Aucun abonnement correspondant.'}</div>
        : <div className="overflow-x-auto rounded-xl border"><Table>
          <TableHeader><TableRow><TableHead>ID</TableHead><TableHead>{ar ? 'المستخدم' : 'Utilisateur'}</TableHead><TableHead>{ar ? 'الخطة' : 'Formule'}</TableHead><TableHead>{ar ? 'البداية' : 'Début'}</TableHead><TableHead>{ar ? 'النهاية' : 'Fin'}</TableHead><TableHead>{ar ? 'الحالة' : 'Statut'}</TableHead><TableHead>{ar ? 'الدفع' : 'Paiement'}</TableHead></TableRow></TableHeader>
          <TableBody>{filtered.map(sub => {
            const active = sub.status === 'active' && (!sub.end_date || new Date(sub.end_date) > new Date());
            return <TableRow key={sub.id}><TableCell className="font-mono text-xs">{sub.id.slice(0, 8)}</TableCell><TableCell className="font-mono text-xs">{sub.user_id.slice(0, 8)}</TableCell><TableCell>{sub.plan_type || sub.plan_id}</TableCell><TableCell className="whitespace-nowrap">{sub.start_date ? new Date(sub.start_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA') : '—'}</TableCell><TableCell className="whitespace-nowrap">{sub.end_date ? new Date(sub.end_date).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA') : '—'}</TableCell><TableCell><Badge variant={active ? 'default' : 'secondary'}>{statusLabel(active ? 'active' : sub.status)}</Badge></TableCell><TableCell>{sub.payment_method || '—'}</TableCell></TableRow>;
          })}</TableBody>
        </Table></div>}
      </div>
    </section>
  );
}
