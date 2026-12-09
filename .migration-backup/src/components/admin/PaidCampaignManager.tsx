import { useCallback, useEffect, useState } from 'react';
import { Check, RefreshCw, ShieldCheck, CalendarClock, ExternalLink, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

type InventoryRow = {
  id: string; page: string; slot: string; is_active: boolean; sales_enabled: boolean;
  is_exclusive: boolean; capacity: number; price_per_day: number; currency: string;
  min_duration_days: number; max_duration_days: number; desktop_sizes: string[]; mobile_sizes: string[];
};
type BookingRow = { id: string; status: string; page: string; slot: string; start_date: string; end_date: string; price_snapshot: number; currency: string };
type CampaignRow = {
  id: string; title: string; description: string | null; target_url: string; slot: string;
  start_date: string; end_date: string; status: string; payment_status: string;
  payment_proof_url: string | null; advertiser_id: string; booking: BookingRow[] | BookingRow | null;
};
type AuditRow = { id: string; campaign_id: string | null; action: string; actor_id: string | null; created_at: string; details: Record<string, unknown> };
type CreativeVersion = { campaign_id: string; title: string; target_url: string; banner_desktop_url: string | null; banner_mobile_url: string | null; created_at: string };

interface Props { language: 'ar' | 'fr' }

export function PaidCampaignManager({ language }: Props) {
  const ar = language === 'ar';
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [creativeHistory, setCreativeHistory] = useState<Record<string, CreativeVersion[]>>({});
  const [proofLinks, setProofLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [inventoryResult, campaignResult, auditResult] = await Promise.all([
      supabase.from('banner_slots').select('*').order('page').order('slot'),
      supabase.from('ad_campaigns')
        .select('id,title,description,target_url,slot,start_date,end_date,status,payment_status,payment_proof_url,advertiser_id')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('ad_campaign_audit').select('id,campaign_id,action,actor_id,created_at,details').order('created_at', { ascending: false }).limit(40),
    ]);
    if (inventoryResult.error) {
      toast({ title: ar ? 'تعذر تحميل المساحات' : 'Impossible de charger les emplacements', variant: 'destructive' });
      setInventory([]);
    } else setInventory((inventoryResult.data || []) as unknown as InventoryRow[]);
    if (campaignResult.error) {
      toast({ title: ar ? 'تعذر تحميل الحملات' : 'Impossible de charger les campagnes', variant: 'destructive' });
      setCampaigns([]);
    } else {
      const campaignRows = campaignResult.data || [];
      const campaignIds = campaignRows.map(row => row.id);
      const [bookingResult, creativeResult] = campaignIds.length
        ? await Promise.all([
            supabase.from('ad_bookings').select('id,campaign_id,status,page,slot,start_date,end_date,price_snapshot,currency').in('campaign_id', campaignIds),
            supabase.from('ad_campaign_creatives').select('campaign_id,title,target_url,banner_desktop_url,banner_mobile_url,created_at').in('campaign_id', campaignIds).order('created_at', { ascending: false }),
          ])
        : [{ data: [], error: null }, { data: [], error: null }];
      const bookings = bookingResult.data || [];
      const creatives = creativeResult.data || [];
      setCampaigns(campaignRows.map(row => ({
        ...row,
        booking: bookings.filter(booking => booking.campaign_id === row.id),
      })) as unknown as CampaignRow[]);
      setCreativeHistory(Object.fromEntries(campaignIds.map(id => [id, creatives.filter(item => item.campaign_id === id)])));
    }
    if (auditResult.error) setAudit([]);
    else setAudit((auditResult.data || []) as unknown as AuditRow[]);
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const saveInventory = async (slot: InventoryRow) => {
    if (slot.sales_enabled && (!Number.isFinite(slot.price_per_day) || slot.price_per_day <= 0)) {
      toast({ title: ar ? 'حدد سعراً يومياً أكبر من صفر قبل تفعيل المساحة' : 'Définissez un tarif journalier supérieur à zéro avant activation', variant: 'destructive' });
      return;
    }
    if (slot.capacity < 1 || slot.min_duration_days < 1 || slot.max_duration_days < slot.min_duration_days) {
      toast({ title: ar ? 'تحقق من السعة والمدة' : 'Vérifiez la capacité et la durée', variant: 'destructive' });
      return;
    }
    setSavingSlot(slot.id);
    const { error } = await supabase.from('banner_slots').update({
      is_active: slot.is_active,
      sales_enabled: slot.sales_enabled,
      is_exclusive: slot.is_exclusive,
      capacity: slot.capacity,
      price_per_day: slot.price_per_day,
      currency: slot.currency,
      min_duration_days: slot.min_duration_days,
      max_duration_days: slot.max_duration_days,
    } as never).eq('id', slot.id);
    setSavingSlot(null);
    if (error) {
      toast({ title: ar ? 'تعذر حفظ المساحة' : 'Impossible d’enregistrer', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم حفظ إعدادات المساحة' : 'Emplacement enregistré' });
    await load();
  };

  const updateCampaign = async (campaign: CampaignRow, patch: Record<string, unknown>, label: string) => {
    setWorking(campaign.id);
    const { error } = await supabase.from('ad_campaigns').update(patch as never).eq('id', campaign.id);
    setWorking(null);
    if (error) {
      toast({ title: ar ? 'تعذر تحديث الحملة' : 'Impossible de mettre à jour la campagne', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: label });
    await load();
  };

  const confirmBooking = async (campaign: CampaignRow) => {
    const booking = Array.isArray(campaign.booking) ? campaign.booking[0] : campaign.booking;
    if (!booking) return;
    setWorking(campaign.id);
    const { error } = await supabase.from('ad_bookings').update({ status: 'confirmed' }).eq('id', booking.id);
    setWorking(null);
    if (error) {
      toast({ title: ar ? 'تعذر تأكيد الحجز' : 'Impossible de confirmer la réservation', description: error.message, variant: 'destructive' });
      return;
    }
    toast({ title: ar ? 'تم تأكيد الحجز' : 'Réservation confirmée' });
    await load();
  };

  const openProof = async (campaign: CampaignRow) => {
    if (!campaign.payment_proof_url) return;
    const { data, error } = await supabase.storage.from('ad-payment-proofs').createSignedUrl(campaign.payment_proof_url, 300);
    if (error || !data?.signedUrl) {
      toast({ title: ar ? 'تعذر فتح إثبات الأداء' : 'Impossible d’ouvrir la preuve', variant: 'destructive' });
      return;
    }
    setProofLinks(current => ({ ...current, [campaign.id]: data.signedUrl }));
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const visibleCampaigns = campaigns.filter(c => ['submitted', 'pending_review', 'approved', 'active', 'rejected'].includes(c.status));
  const text = (value: string) => {
    const map: Record<string, [string, string]> = {
      submitted: ['مرسلة', 'Soumise'], pending_review: ['قيد المراجعة', 'En révision'],
      approved: ['موافق عليها', 'Approuvée'], active: ['نشطة', 'Active'],
      rejected: ['مرفوضة', 'Rejetée'], pending: ['في الانتظار', 'En attente'],
      confirmed: ['مؤكد', 'Confirmée'], uploaded: ['الإثبات مرفوع', 'Preuve envoyée'],
      verified: ['الأداء مؤكد', 'Paiement vérifié'], cancelled: ['ملغى', 'Annulée'],
    };
    return map[value]?.[ar ? 0 : 1] || value;
  };

  return (
    <section className="mt-8 space-y-6 border-t border-border pt-6" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-center justify-between gap-3">
        <div><h3 className="text-xl font-semibold">{ar ? 'نظام الحملات الممولة' : 'Campagnes sponsorisées'}</h3><p className="text-sm text-muted-foreground">{ar ? 'إدارة المساحات والأسعار والحجوزات والأداء اليدوي' : 'Inventaire, tarifs, réservations et validation manuelle des paiements'}</p></div>
        <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <div className="space-y-3">
        <h4 className="font-semibold">{ar ? 'المساحات الحالية وأسعارها' : 'Emplacements existants et tarifs'}</h4>
        {inventory.map(slot => (
          <div key={slot.id} className="rounded-xl border border-border p-4 grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div className="md:col-span-2"><p className="font-medium">{slot.page} / {slot.slot}</p><p className="text-xs text-muted-foreground">{slot.desktop_sizes.join(', ')} · {slot.mobile_sizes.join(', ')}</p></div>
            <div className="space-y-1"><Label>{ar ? 'السعر / يوم' : 'Prix / jour'}</Label><Input type="number" min="0" step="0.01" value={slot.price_per_day} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, price_per_day: Number(e.target.value) } : row))} /></div>
            <div className="space-y-1"><Label>{ar ? 'السعة' : 'Capacité'}</Label><Input type="number" min="1" value={slot.capacity} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, capacity: Number(e.target.value) } : row))} /></div>
            <div className="space-y-1"><Label>{ar ? 'المدة (أيام)' : 'Durée (jours)'}</Label><div className="flex gap-1"><Input aria-label="Minimum days" type="number" min="1" value={slot.min_duration_days} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, min_duration_days: Number(e.target.value) } : row))} /><Input aria-label="Maximum days" type="number" min="1" value={slot.max_duration_days} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, max_duration_days: Number(e.target.value) } : row))} /></div></div>
            <div className="md:col-span-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={slot.is_active} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, is_active: e.target.checked } : row))} />{ar ? 'المساحة مفعلة' : 'Emplacement actif'}</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={slot.sales_enabled} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, sales_enabled: e.target.checked } : row))} />{ar ? 'متاحة للبيع' : 'En vente'}</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={slot.is_exclusive} onChange={e => setInventory(rows => rows.map(row => row.id === slot.id ? { ...row, is_exclusive: e.target.checked } : row))} />{ar ? 'حصرية' : 'Exclusif'}</label>
                {!slot.is_exclusive && <span className="text-muted-foreground">{ar ? 'مشتركة' : 'Partagé'} · {slot.capacity}</span>}
              </div>
              <Button size="sm" onClick={() => void saveInventory(slot)} disabled={savingSlot === slot.id}><Save className="h-4 w-4 mr-2" />{savingSlot === slot.id ? (ar ? 'حفظ...' : 'Enregistrement...') : (ar ? 'حفظ' : 'Enregistrer')}</Button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h4 className="font-semibold">{ar ? 'الحملات والحجوزات' : 'Campagnes et réservations'}</h4>
        {loading ? <p className="text-sm text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p>
          : visibleCampaigns.length === 0 ? <p className="text-sm text-muted-foreground">{ar ? 'لا توجد حملات للمراجعة.' : 'Aucune campagne à examiner.'}</p>
          : visibleCampaigns.map(campaign => {
            const booking = Array.isArray(campaign.booking) ? campaign.booking[0] : campaign.booking;
            return <article key={campaign.id} className="rounded-xl border border-border p-4 space-y-3">
              <div className="flex flex-wrap justify-between gap-2"><div><h5 className="font-semibold">{campaign.title}</h5><p className="text-xs text-muted-foreground">{campaign.start_date} → {campaign.end_date} · {campaign.slot}</p></div><div className="text-sm">{text(campaign.status)} · {text(campaign.payment_status)}</div></div>
              <p className="text-sm break-all">{campaign.target_url}</p>
              {booking && <p className="text-sm text-muted-foreground">{booking.page}/{booking.slot} · {booking.start_date} → {booking.end_date} · {Number(booking.price_snapshot).toLocaleString()} {booking.currency} · {text(booking.status)}</p>}
              {!booking && <p className="text-sm text-destructive">{ar ? 'لا يوجد حجز مرتبط بهذه الحملة' : 'Aucune réservation associée à cette campagne'}</p>}
              {(creativeHistory[campaign.id] || []).length > 0 && <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">{ar ? 'سجل نسخ التصميم' : 'Historique des créations'} ({creativeHistory[campaign.id].length})</summary><div className="mt-2 space-y-1">{creativeHistory[campaign.id].map((version, index) => <p key={version.created_at + index}>{new Date(version.created_at).toLocaleString(ar ? 'ar-MA' : 'fr-FR')} · {version.title}</p>)}</div></details>}
              <div className="flex flex-wrap gap-2">
                {campaign.payment_proof_url && <Button size="sm" variant="outline" onClick={() => void openProof(campaign)}><ExternalLink className="h-4 w-4 mr-1" />{ar ? 'عرض إثبات الأداء' : 'Voir la preuve'}</Button>}
                {booking?.status === 'confirmed' && campaign.status !== 'approved' && campaign.status !== 'active' && campaign.status !== 'rejected' && <Button size="sm" onClick={() => void updateCampaign(campaign, { status: 'approved' }, ar ? 'تمت الموافقة على الحملة' : 'Campagne approuvée')} disabled={working === campaign.id}><Check className="h-4 w-4 mr-1" />{ar ? 'الموافقة على التصميم' : 'Approuver la création'}</Button>}
                {['approved', 'active'].includes(campaign.status) && <Button size="sm" variant="outline" onClick={() => void updateCampaign(campaign, { status: 'paused' }, ar ? 'تم إيقاف الحملة مؤقتاً' : 'Campagne mise en pause')} disabled={working === campaign.id}>{ar ? 'إيقاف مؤقت' : 'Mettre en pause'}</Button>}
                {campaign.status !== 'rejected' && campaign.status !== 'active' && <Button size="sm" variant="destructive" onClick={() => void updateCampaign(campaign, { status: 'rejected', rejection_reason: 'Rejected by admin' }, ar ? 'تم رفض الحملة' : 'Campagne rejetée')} disabled={working === campaign.id}>{ar ? 'رفض' : 'Rejeter'}</Button>}
                {campaign.payment_status !== 'verified' && campaign.payment_proof_url && <Button size="sm" variant="outline" onClick={() => void updateCampaign(campaign, { payment_status: 'verified' }, ar ? 'تم تأكيد الأداء' : 'Paiement vérifié')} disabled={working === campaign.id}><ShieldCheck className="h-4 w-4 mr-1" />{ar ? 'تأكيد الأداء' : 'Confirmer le paiement'}</Button>}
                {campaign.payment_status !== 'verified' && <Button size="sm" variant="ghost" onClick={() => void updateCampaign(campaign, { payment_status: 'rejected' }, ar ? 'تم رفض إثبات الأداء' : 'Preuve de paiement rejetée')} disabled={working === campaign.id}>{ar ? 'رفض الأداء' : 'Refuser le paiement'}</Button>}
                {booking && booking.status !== 'confirmed' && booking.status !== 'cancelled' && <Button size="sm" variant="outline" onClick={() => void confirmBooking(campaign)} disabled={working === campaign.id}><CalendarClock className="h-4 w-4 mr-1" />{ar ? 'تأكيد الحجز' : 'Confirmer la réservation'}</Button>}
              </div>
            </article>;
          })}
      </div>

      <div className="space-y-2">
        <h4 className="font-semibold">{ar ? 'سجل الإجراءات' : 'Journal des actions'}</h4>
        <div className="rounded-xl border border-border divide-y divide-border">
          {audit.length === 0 ? <p className="p-4 text-sm text-muted-foreground">{ar ? 'لا توجد إجراءات مسجلة بعد.' : 'Aucune action enregistrée.'}</p> : audit.map(row => (
            <div key={row.id} className="p-3 flex flex-wrap justify-between gap-2 text-sm"><span>{row.action} · {row.campaign_id || '—'}</span><time className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString(ar ? 'ar-MA' : 'fr-FR')}</time></div>
          ))}
        </div>
      </div>
    </section>
  );
}
