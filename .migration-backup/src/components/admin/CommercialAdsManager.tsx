import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';

type Props = { language: 'ar' | 'fr' };
type Campaign = {
  id: string; advertiser_id: string; title: string; description: string | null;
  slot: 'top' | 'bottom'; target_url: string; banner_desktop_url: string | null;
  banner_mobile_url: string | null; payment_status: string | null;
  payment_proof_url: string | null; status: string | null; start_date: string; end_date: string;
  package_id: string | null; price_amount_mad: number | null; price_currency: string | null;
};
type Payment = {
  id: string; campaign_id: string; advertiser_id: string; amount_mad: number;
  payment_method: string; proof_path: string; status: string; admin_note: string | null;
};
type Booking = { id: string; campaign_id: string; page: string; slot: string; start_date: string; end_date: string; status: string };
type InventorySlot = { id: string; page: string; slot: string; is_active: boolean; desktop_sizes: string[]; mobile_sizes: string[]; sales_enabled: boolean; verified_at: string | null };

const bucket = 'commercial-ad-payment-proofs';
const validHttps = (value: string | null) => {
  if (!value) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; }
  catch { return false; }
};

export function CommercialAdsManager({ language }: Props) {
  const ar = language === 'ar';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inventory, setInventory] = useState<InventorySlot[]>([]);
  const [proofLinks, setProofLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [schemaError, setSchemaError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setSchemaError(false);
    const db = supabase as any;
    const [campaignResult, paymentResult, bookingResult, inventoryResult] = await Promise.all([
      db.from('ad_campaigns').select('id,advertiser_id,title,description,slot,target_url,banner_desktop_url,banner_mobile_url,payment_status,payment_proof_url,status,start_date,end_date,package_id,price_amount_mad,price_currency').order('created_at', { ascending: false }).limit(100),
      db.from('ad_payment_submissions').select('id,campaign_id,advertiser_id,amount_mad,payment_method,proof_path,status,admin_note').order('created_at', { ascending: false }).limit(100),
      db.from('ad_bookings').select('id,campaign_id,page,slot,start_date,end_date,status').order('created_at', { ascending: false }).limit(200),
      db.from('banner_slots').select('id,page,slot,is_active,desktop_sizes,mobile_sizes,sales_enabled,verified_at').order('page').order('slot'),
    ]);
    const failed = campaignResult.error || paymentResult.error || bookingResult.error || inventoryResult.error;
    if (failed) {
      console.error('Commercial admin schema/read failed:', failed);
      setCampaigns([]); setPayments([]); setBookings([]); setInventory([]); setProofLinks({});
      setSchemaError(true); setLoading(false); return;
    }
    const rows = (campaignResult.data || []) as Campaign[];
    const paymentRows = (paymentResult.data || []) as Payment[];
    setCampaigns(rows); setPayments(paymentRows);
    setBookings((bookingResult.data || []) as Booking[]);
    setInventory((inventoryResult.data || []) as InventorySlot[]);
    if (paymentRows.length) {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paymentRows.map(row => row.proof_path), 300);
      if (error) {
        console.error('Payment proof signing failed:', error); setProofLinks({});
      } else {
        setProofLinks(Object.fromEntries((data || []).flatMap((item, index) => item.signedUrl ? [[paymentRows[index].id, item.signedUrl] as const] : [])));
      }
    } else setProofLinks({});
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const paymentByCampaign = useMemo(() => {
    const map = new Map<string, Payment>();
    payments.forEach(payment => map.set(payment.campaign_id, payment));
    return map;
  }, [payments]);
  const bookingByCampaign = useMemo(() => {
    const map = new Map<string, Booking>();
    bookings.forEach(booking => map.set(booking.campaign_id, booking));
    return map;
  }, [bookings]);

  const toggleInventorySales = async (slot: InventorySlot) => {
    const enabling = !slot.sales_enabled;
    if (enabling && (!slot.is_active || !slot.desktop_sizes?.length || !slot.mobile_sizes?.length)) {
      toast({ title: ar ? 'لا يمكن بيع الموضع قبل تفعيله وتحديد مقاساته.' : 'Activez l’emplacement et définissez ses formats avant la vente.', variant: 'destructive' }); return;
    }
    setBusyId(slot.id);
    try {
      const { data, error } = await (supabase as any).from('banner_slots')
        .update({ sales_enabled: enabling, ...(enabling ? { verified_at: new Date().toISOString() } : {}) })
        .eq('id', slot.id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('No inventory row updated; verify admin access');
      toast({ title: enabling ? (ar ? 'تم تفعيل الموضع للبيع.' : 'Emplacement ouvert à la vente.') : (ar ? 'تم إيقاف بيع الموضع.' : 'Vente de l’emplacement suspendue.') });
      await load();
    } catch (error) {
      toast({ title: ar ? 'تعذر تحديث الموضع' : 'Mise à jour impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally { setBusyId(null); }
  };

  const review = async (campaign: Campaign, action: 'verify' | 'publish' | 'reject') => {
    setBusyId(campaign.id);
    try {
      const db = supabase as any;
      const payment = paymentByCampaign.get(campaign.id);
      const booking = bookingByCampaign.get(campaign.id);
      if (!payment) throw new Error('Payment submission not found');
      if (action === 'verify') {
        const { data: auth } = await supabase.auth.getUser();
        if (!auth.user) throw new Error('Admin session required');
        const { error: paymentError } = await db.from('ad_payment_submissions')
          .update({ status: 'verified', reviewed_by: auth.user.id, reviewed_at: new Date().toISOString() })
          .eq('id', payment.id).select('id').maybeSingle();
        if (paymentError) throw paymentError;
        const { data, error } = await db.from('ad_campaigns')
          .update({ payment_status: 'verified' }).eq('id', campaign.id).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('Campaign payment status was not updated');
      } else if (action === 'publish') {
        if (campaign.payment_status !== 'verified' || payment.status !== 'verified') throw new Error('Verify payment before publishing');
        if (!booking || booking.status !== 'pending') throw new Error('Pending booking not found');
        if (campaign.start_date < new Date().toISOString().slice(0, 10) || campaign.end_date < campaign.start_date) throw new Error('Campaign dates are no longer valid');
        if (!validHttps(campaign.target_url) || !validHttps(campaign.banner_desktop_url) || !validHttps(campaign.banner_mobile_url)) throw new Error('Campaign creative links must be HTTPS');
        const { data: bookingUpdated, error: bookingError } = await db.from('ad_bookings')
          .update({ status: 'confirmed' }).eq('id', booking.id).select('id').maybeSingle();
        if (bookingError) throw bookingError;
        if (!bookingUpdated) throw new Error('Booking approval failed');
        const { data, error } = await db.from('ad_campaigns')
          .update({ status: 'active' }).eq('id', campaign.id).select('id').maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('Campaign publication failed');
      } else {
        const { error: paymentError } = await db.from('ad_payment_submissions')
          .update({ status: 'rejected', admin_note: 'Rejected by administrator' }).eq('id', payment.id);
        if (paymentError) throw paymentError;
        const { error: bookingError } = await db.from('ad_bookings')
          .update({ status: 'cancelled' }).eq('campaign_id', campaign.id);
        if (bookingError) throw bookingError;
        const { error } = await db.from('ad_campaigns')
          .update({ status: 'rejected', payment_status: 'rejected' }).eq('id', campaign.id);
        if (error) throw error;
      }
      toast({ title: action === 'verify' ? (ar ? 'تم التحقق من الدفع.' : 'Paiement vérifié.') : action === 'publish' ? (ar ? 'تم اعتماد الحملة ونشرها.' : 'Campagne approuvée et publiée.') : (ar ? 'تم رفض الحملة.' : 'Campagne refusée.') });
      await load();
    } catch (error) {
      console.error('Commercial campaign review failed:', error);
      toast({ title: ar ? 'تعذر تنفيذ الإجراء' : 'Action impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally { setBusyId(null); }
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'إدارة الإعلانات التجارية' : 'Gestion des publicités commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'مراجعة المواضع والحملات وإثباتات الدفع قبل النشر.' : 'Vérifiez les emplacements, campagnes et preuves de paiement avant publication.'}</p>
        </div>
        <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      {schemaError && <div role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm flex gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />{ar ? 'تعذر قراءة مخطط نظام الإعلانات التجارية. لم يتم تغيير الإعلانات العادية.' : 'Impossible de lire le schéma commercial. Les annonces classiques restent inchangées.'}</div>}

      {!schemaError && <div className="grid sm:grid-cols-3 gap-3">
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'طلبات الحملات' : 'Campagnes'}</p><strong className="text-2xl">{campaigns.length}</strong></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'إثباتات بانتظار التحقق' : 'Preuves en attente'}</p><strong className="text-2xl">{payments.filter(p => p.status === 'pending').length}</strong></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'المواضع المفعلة للبيع' : 'Emplacements commercialisés'}</p><strong className="text-2xl">{inventory.filter(i => i.sales_enabled).length}</strong></div>
      </div>}

      <div className="rounded-xl border bg-card p-4 space-y-3">
        <h3 className="font-semibold">{ar ? 'المساحات الإعلانية الحالية' : 'Emplacements existants'}</h3>
        {inventory.length === 0 ? <p className="text-sm text-muted-foreground">{ar ? 'لا توجد مساحات مسجلة.' : 'Aucun emplacement enregistré.'}</p> : inventory.map(slot => (
          <div key={slot.id} className="flex flex-wrap items-center justify-between gap-3 border-b last:border-0 py-3">
            <div><p className="font-medium">{slot.page} · {slot.slot === 'top' ? (ar ? 'أعلى الصفحة' : 'Haut de page') : (ar ? 'أسفل الصفحة' : 'Bas de page')}</p><p className="text-xs text-muted-foreground">{ar ? 'الحاسوب:' : 'Ordinateur :'} {slot.desktop_sizes.join(' / ')} · {ar ? 'الهاتف:' : 'Mobile :'} {slot.mobile_sizes.join(' / ')}</p></div>
            <div className="flex items-center gap-2"><span className="text-xs">{slot.sales_enabled ? (ar ? 'مفعل للبيع' : 'En vente') : (ar ? 'غير مفعل' : 'Désactivé')}</span><Button size="sm" variant={slot.sales_enabled ? 'outline' : 'default'} disabled={busyId === slot.id || !slot.is_active} onClick={() => void toggleInventorySales(slot)}>{slot.sales_enabled ? (ar ? 'إيقاف البيع' : 'Suspendre') : (ar ? 'تفعيل البيع' : 'Activer')}</Button></div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold">{ar ? 'طلبات الشركات' : 'Demandes des entreprises'}</h3>
        {loading ? <p className="py-8 text-center text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p>
          : campaigns.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">{ar ? 'لا توجد طلبات حملات حالياً.' : 'Aucune demande pour le moment.'}</div>
          : campaigns.map(campaign => {
            const payment = paymentByCampaign.get(campaign.id);
            const booking = bookingByCampaign.get(campaign.id);
            const proofUrl = payment ? proofLinks[payment.id] : undefined;
            return <article key={campaign.id} className="rounded-xl border bg-card p-4 space-y-3">
              <div className="flex flex-wrap justify-between gap-3">
                <div><h4 className="font-semibold">{campaign.title}</h4><p className="text-xs text-muted-foreground">{campaign.advertiser_id} · {campaign.slot} · {campaign.start_date} – {campaign.end_date}</p></div>
                <div className="text-end"><p className="font-semibold">{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-MA')} {campaign.price_currency || 'MAD'}</p><p className="text-xs text-muted-foreground">{campaign.status} · {campaign.payment_status}</p></div>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                <a className="inline-flex items-center gap-1 underline" href={campaign.banner_desktop_url || '#'} target="_blank" rel="noopener noreferrer">{ar ? 'بنر الحاسوب' : 'Bannière ordinateur'} <ExternalLink className="h-3 w-3" /></a>
                <a className="inline-flex items-center gap-1 underline" href={campaign.banner_mobile_url || '#'} target="_blank" rel="noopener noreferrer">{ar ? 'بنر الهاتف' : 'Bannière mobile'} <ExternalLink className="h-3 w-3" /></a>
                <a className="inline-flex items-center gap-1 underline" href={campaign.target_url} target="_blank" rel="noopener noreferrer">{ar ? 'رابط الشركة' : 'Site de destination'} <ExternalLink className="h-3 w-3" /></a>
                {proofUrl && <a className="inline-flex items-center gap-1 underline" href={proofUrl} target="_blank" rel="noopener noreferrer">{ar ? 'إثبات الدفع' : 'Preuve de paiement'} <ExternalLink className="h-3 w-3" /></a>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" disabled={busyId === campaign.id || !payment || payment.status !== 'pending'} onClick={() => void review(campaign, 'verify')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'تأكيد الدفع' : 'Vérifier le paiement'}</Button>
                <Button size="sm" disabled={busyId === campaign.id || campaign.status !== 'pending_review' || campaign.payment_status !== 'verified' || payment?.status !== 'verified'} onClick={() => void review(campaign, 'publish')}><Clock3 className="h-4 w-4 me-1" />{ar ? 'اعتماد ونشر' : 'Approuver et publier'}</Button>
                <Button size="sm" variant="destructive" disabled={busyId === campaign.id || campaign.status === 'active' || campaign.status === 'rejected'} onClick={() => void review(campaign, 'reject')}><XCircle className="h-4 w-4 me-1" />{ar ? 'رفض' : 'Refuser'}</Button>
              </div>
              {booking && <p className="text-xs text-muted-foreground">{ar ? 'حالة الحجز:' : 'Réservation :'} {booking.status}</p>}
            </article>;
          })}
      </div>
    </section>
  );
}
