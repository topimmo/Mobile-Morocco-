import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search, CheckCircle2, XCircle, FileText, ExternalLink } from 'lucide-react';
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
  payment_reference: string | null; payment_proof_path: string | null;
  payment_submitted_at: string | null; admin_note: string | null;
};
interface Props { language?: 'ar' | 'fr' }

const statusLabels: Record<string, [string, string]> = {
  pending: ['طلب جديد', 'Nouvelle demande'],
  awaiting_payment: ['مقبول مبدئياً – في انتظار الأداء', 'Accepté – paiement attendu'],
  payment_submitted: ['إثبات الأداء في انتظار المراجعة', 'Preuve de paiement à vérifier'],
  approved: ['مقبول نهائياً', 'Approuvé'],
  rejected: ['مرفوض', 'Refusé'],
  cancelled: ['ملغى', 'Annulé'],
};

export default function SubscriptionList({ language = 'fr' }: Props) {
  const ar = language === 'ar';
  const [subscriptions, setSubscriptions] = useState<SubscriptionRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [subs, reqs] = await Promise.all([
      supabase.from('subscriptions').select('id,user_id,plan_id,plan_type,status,start_date,end_date,payment_method').order('created_at', { ascending: false }).limit(200),
      (supabase as any).from('subscription_requests').select('id,user_id,plan_id,user_type,status,requested_at,payment_confirmed,payment_reference,payment_proof_path,payment_submitted_at,admin_note').in('status', ['pending','awaiting_payment','payment_submitted']).order('requested_at', { ascending: true }).limit(100),
    ]);
    if (subs.error) {
      console.error('Admin subscriptions load failed:', subs.error);
      toast({ title: ar ? 'تعذر تحميل الاشتراكات' : 'Impossible de charger les abonnements', variant: 'destructive' });
      setSubscriptions([]);
    } else setSubscriptions((subs.data || []) as SubscriptionRow[]);
    if (reqs.error) {
      console.error('Admin subscription requests load failed:', reqs.error);
      toast({ title: ar ? 'تعذر تحميل الطلبات. تحقق من ترحيل قاعدة البيانات.' : 'Impossible de charger les demandes. Vérifiez la migration SQL.', variant: 'destructive' });
      setRequests([]);
    } else {
      const rows = (reqs.data || []) as RequestRow[];
      setRequests(rows);
      const signed = await Promise.all(rows.filter(row => row.payment_proof_path).map(async row => {
        const { data } = await supabase.storage.from('commercial-ad-payment-proofs').createSignedUrl(row.payment_proof_path!, 300);
        return [row.id, data?.signedUrl || ''] as const;
      }));
      setProofUrls(Object.fromEntries(signed));
    }
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const act = async (request: RequestRow, action: 'initial_approve' | 'initial_reject' | 'final_approve' | 'final_reject') => {
    setBusy(request.id);
    const isInitial = action.startsWith('initial');
    const decision = action.endsWith('approve') ? 'approve' : 'reject';
    const { error } = isInitial
      ? await (supabase as any).rpc('review_subscription_request', {
          p_request_id: request.id, p_decision: decision,
          p_admin_note: notes[request.id] || null,
          p_payment_confirmed: false, p_payment_reference: null,
        })
      : await (supabase as any).rpc('finalize_subscription_request', {
          p_request_id: request.id, p_decision: decision,
          p_admin_note: notes[request.id] || null,
        });
    setBusy(null);
    if (error) {
      console.error('Subscription workflow action failed:', error);
      toast({ title: ar ? 'تعذر تحديث الطلب' : 'Impossible de mettre à jour la demande', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم تحديث حالة الطلب وإرسال إشعار لصاحبه' : 'Demande mise à jour et notification envoyée' });
    await load();
  };

  const filtered = subscriptions.filter(sub => [sub.id, sub.user_id, sub.plan_id, sub.plan_type, sub.status].some(value => (value || '').toLowerCase().includes(search.toLowerCase())));
  const statusLabel = (status: string) => statusLabels[status]?.[ar ? 0 : 1] || status;

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div><h2 className="text-lg font-semibold">{ar ? 'مسار طلبات الاشتراك' : 'Workflow des abonnements'}</h2><p className="text-sm text-muted-foreground">{ar ? 'قبول مبدئي، ثم أداء صاحب الطلب، ثم التحقق والموافقة النهائية.' : 'Acceptation initiale, paiement du client, vérification puis approbation finale.'}</p></div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4 mr-2" />{ar ? 'تحديث' : 'Actualiser'}</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['pending','awaiting_payment','payment_submitted'] as const).map(status => (
          <div key={status} className="rounded-xl border p-3"><p className="text-xs text-muted-foreground">{statusLabel(status)}</p><p className="text-2xl font-bold tabular-nums">{requests.filter(row => row.status === status).length}</p></div>
        ))}
      </div>

      {loading ? <p className="py-6 text-center text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p>
      : requests.length === 0 ? <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">{ar ? 'لا توجد طلبات قيد المعالجة.' : 'Aucune demande en cours.'}</div>
      : <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {requests.map(request => <article key={request.id} className="rounded-xl border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-semibold">{request.plan_id.toUpperCase()} · {request.user_type}</p><p className="font-mono text-xs text-muted-foreground">{request.user_id}</p></div><Badge variant="secondary">{statusLabel(request.status)}</Badge></div>
          <p className="text-xs text-muted-foreground">{ar ? 'تاريخ الطلب: ' : 'Demandé le : '}{new Date(request.requested_at).toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p>
          {request.payment_reference && <p className="text-sm">{ar ? 'مرجع الأداء: ' : 'Référence : '}{request.payment_reference}</p>}
          {request.payment_submitted_at && <p className="text-xs text-muted-foreground">{ar ? 'تاريخ إرسال الوصل: ' : 'Preuve envoyée le : '}{new Date(request.payment_submitted_at).toLocaleString(ar ? 'ar-MA' : 'fr-MA')}</p>}
          {proofUrls[request.id] && <a href={proofUrls[request.id]} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm text-primary underline"><FileText className="h-4 w-4" />{ar ? 'فتح إثبات الأداء' : 'Ouvrir la preuve'}<ExternalLink className="h-3 w-3" /></a>}
          <Textarea rows={2} value={notes[request.id] ?? request.admin_note ?? ''} onChange={event => setNotes(old => ({ ...old, [request.id]: event.target.value }))} placeholder={ar ? 'ملاحظة الإدارة أو سبب الرفض' : 'Note administrative ou motif de refus'} />
          <div className="flex flex-wrap gap-2">
            {request.status === 'pending' && <>
              <Button size="sm" disabled={busy === request.id} onClick={() => void act(request, 'initial_approve')}><CheckCircle2 className="h-4 w-4 mr-1" />{ar ? 'قبول مبدئي وطلب الأداء' : 'Accepter et demander le paiement'}</Button>
              <Button size="sm" variant="outline" disabled={busy === request.id} onClick={() => void act(request, 'initial_reject')}><XCircle className="h-4 w-4 mr-1" />{ar ? 'رفض' : 'Refuser'}</Button>
            </>}
            {request.status === 'payment_submitted' && <>
              <Button size="sm" disabled={busy === request.id || !proofUrls[request.id]} onClick={() => void act(request, 'final_approve')}><CheckCircle2 className="h-4 w-4 mr-1" />{ar ? 'التحقق والموافقة النهائية' : 'Vérifier et approuver'}</Button>
              <Button size="sm" variant="outline" disabled={busy === request.id} onClick={() => void act(request, 'final_reject')}><XCircle className="h-4 w-4 mr-1" />{ar ? 'رفض إثبات الأداء' : 'Refuser la preuve'}</Button>
            </>}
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
