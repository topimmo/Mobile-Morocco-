import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, XCircle, Save } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

type Props = { language: 'ar' | 'fr' };
type Campaign = {
  id: string; advertiser_id: string; title: string; description: string | null;
  slot: 'top' | 'bottom'; target_url: string; banner_desktop_url: string | null;
  banner_mobile_url: string | null; payment_status: string | null;
  payment_proof_url: string | null; status: string | null; start_date: string; end_date: string;
  price_amount_mad: number | null; price_currency: string | null;
};
type Payment = {
  id: string; campaign_id: string; advertiser_id: string; amount_mad: number;
  payment_method: string; payment_reference: string | null; proof_path: string;
  status: string; admin_note: string | null;
};
type Booking = { id: string; campaign_id: string; page: string; slot: string; start_date: string; end_date: string; status: string };
type InventorySlot = { id: string; page: string; slot: string; is_active: boolean; desktop_sizes: string[]; mobile_sizes: string[]; sales_enabled: boolean; verified_at: string | null };
type PaymentSettings = {
  bank_name: string; beneficiary_name: string; rib: string; iban: string;
  instructions_ar: string; instructions_fr: string; is_enabled: boolean;
};

const bucket = 'commercial-ad-payment-proofs';
const emptySettings: PaymentSettings = {
  bank_name: '', beneficiary_name: '', rib: '', iban: '',
  instructions_ar: '', instructions_fr: '', is_enabled: false,
};

export function CommercialAdsManager({ language }: Props) {
  const ar = language === 'ar';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inventory, setInventory] = useState<InventorySlot[]>([]);
  const [proofLinks, setProofLinks] = useState<Record<string, string>>({});
  const [settings, setSettings] = useState<PaymentSettings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [schemaError, setSchemaError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setSchemaError(false);
    const db = supabase as any;
    const [campaignResult, paymentResult, bookingResult, inventoryResult, settingsResult] = await Promise.all([
      db.from('ad_campaigns').select('id,advertiser_id,title,description,slot,target_url,banner_desktop_url,banner_mobile_url,payment_status,status,start_date,end_date,price_amount_mad,price_currency').order('created_at', { ascending: false }).limit(100),
      db.from('ad_payment_submissions').select('id,campaign_id,advertiser_id,amount_mad,payment_method,payment_reference,proof_path,status,admin_note,created_at').order('created_at', { ascending: false }).limit(200),
      db.from('ad_bookings').select('id,campaign_id,page,slot,start_date,end_date,status').order('created_at', { ascending: false }).limit(200),
      db.from('banner_slots').select('id,page,slot,is_active,desktop_sizes,mobile_sizes,sales_enabled,verified_at').order('page').order('slot'),
      db.from('commercial_ad_payment_instructions').select('bank_name,beneficiary_name,rib,iban,instructions_ar,instructions_fr,is_enabled').eq('id', true).maybeSingle(),
    ]);
    const failed = campaignResult.error || paymentResult.error || bookingResult.error || inventoryResult.error || settingsResult.error;
    if (failed) {
      console.error('Commercial admin schema/read failed:', failed);
      setCampaigns([]); setPayments([]); setBookings([]); setInventory([]); setProofLinks({});
      setSchemaError(true); setLoading(false); return;
    }
    const paymentRows = (paymentResult.data || []) as Payment[];
    setCampaigns((campaignResult.data || []) as Campaign[]);
    setPayments(paymentRows);
    setBookings((bookingResult.data || []) as Booking[]);
    setInventory((inventoryResult.data || []) as InventorySlot[]);
    setSettings(settingsResult.data ? { ...emptySettings, ...settingsResult.data } : emptySettings);
    if (paymentRows.length) {
      const { data, error } = await supabase.storage.from(bucket).createSignedUrls(paymentRows.map(row => row.proof_path), 300);
      if (error) { console.error('Payment proof signing failed:', error); setProofLinks({}); }
      else setProofLinks(Object.fromEntries((data || []).flatMap((item, index) => item.signedUrl ? [[paymentRows[index].id, item.signedUrl] as const] : [])));
    } else setProofLinks({});
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const paymentByCampaign = useMemo(() => {
    const map = new Map<string, Payment>();
    payments.forEach(payment => { if (!map.has(payment.campaign_id)) map.set(payment.campaign_id, payment); });
    return map;
  }, [payments]);
  const bookingByCampaign = useMemo(() => {
    const map = new Map<string, Booking>();
    bookings.forEach(booking => { if (!map.has(booking.campaign_id)) map.set(booking.campaign_id, booking); });
    return map;
  }, [bookings]);

  const review = async (campaign: Campaign, action: 'preapprove' | 'verify' | 'publish' | 'reject') => {
    setBusyId(campaign.id);
    try {
      const { error } = await (supabase as any).rpc('admin_review_commercial_ad_campaign', {
        p_campaign_id: campaign.id,
        p_action: action,
        p_admin_note: action === 'reject' ? 'Rejected by administrator' : null,
      });
      if (error) throw error;
      const messages = {
        preapprove: ar ? 'تم القبول الأولي. أصبح بإمكان المعلن الأداء.' : 'Prévalidation accordée. L’annonceur peut payer.',
        verify: ar ? 'تم التحقق من الأداء.' : 'Paiement vérifié.',
        publish: ar ? 'تم نشر الحملة.' : 'Campagne publiée.',
        reject: ar ? 'تم رفض الحملة.' : 'Campagne refusée.',
      };
      toast({ title: messages[action] });
      await load();
    } catch (error) {
      console.error('Commercial campaign review failed:', error);
      toast({ title: ar ? 'تعذر تنفيذ الإجراء' : 'Action impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally { setBusyId(null); }
  };

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (settings.is_enabled && (!settings.bank_name.trim() || !settings.beneficiary_name.trim() || !settings.rib.trim())) {
      toast({ title: ar ? 'أدخل البنك واسم المستفيد وRIB قبل تفعيل الأداء.' : 'Renseignez la banque, le bénéficiaire et le RIB avant d’activer le paiement.', variant: 'destructive' });
      return;
    }
    setSavingSettings(true);
    try {
      const { error } = await (supabase as any).from('commercial_ad_payment_instructions').upsert({
        id: true,
        bank_name: settings.bank_name.trim(),
        beneficiary_name: settings.beneficiary_name.trim(),
        rib: settings.rib.trim(),
        iban: settings.iban.trim() || null,
        instructions_ar: settings.instructions_ar.trim() || null,
        instructions_fr: settings.instructions_fr.trim() || null,
        is_enabled: settings.is_enabled,
      }, { onConflict: 'id' });
      if (error) throw error;
      toast({ title: ar ? 'تم حفظ بيانات الأداء.' : 'Coordonnées de paiement enregistrées.' });
      await load();
    } catch (error) {
      console.error('Saving commercial payment settings failed:', error);
      toast({ title: ar ? 'تعذر حفظ بيانات الأداء' : 'Enregistrement impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally { setSavingSettings(false); }
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'إدارة الإعلانات التجارية' : 'Gestion des publicités commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'القبول الأولي، إعداد الأداء، التحقق من التحويل، ثم النشر.' : 'Prévalidation, coordonnées de paiement, vérification puis publication.'}</p>
        </div>
        <Button variant="outline" size="icon" onClick={() => void load()} disabled={loading} aria-label={ar ? 'تحديث' : 'Actualiser'}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      {schemaError && <div role="alert" className="rounded-xl border border-destructive/40 p-4 text-sm flex gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />{ar ? 'تعذر قراءة مخطط الإعلانات التجارية. لم يتم تغيير الإعلانات العادية.' : 'Impossible de lire le schéma commercial. Les annonces classiques restent inchangées.'}</div>}

      {!schemaError && <>
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'طلبات الحملات' : 'Campagnes'}</p><strong className="text-2xl">{campaigns.length}</strong></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'إثباتات بانتظار التحقق' : 'Preuves en attente'}</p><strong className="text-2xl">{payments.filter(p => p.status === 'pending').length}</strong></div>
          <div className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{ar ? 'المواضع المفعلة للبيع' : 'Emplacements commercialisés'}</p><strong className="text-2xl">{inventory.filter(i => i.sales_enabled && i.is_active && i.verified_at).length}</strong></div>
        </div>

        <form onSubmit={saveSettings} className="rounded-xl border bg-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-semibold">{ar ? 'بيانات الأداء البنكي' : 'Coordonnées de paiement bancaire'}</h3><p className="text-xs text-muted-foreground">{ar ? 'تظهر هذه البيانات للمعلن بعد القبول الأولي فقط. لا تفعّلها قبل التحقق من صحتها.' : 'Ces coordonnées ne sont visibles par l’annonceur qu’après prévalidation. Vérifiez-les avant activation.'}</p></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.is_enabled} onChange={e => setSettings(v => ({ ...v, is_enabled: e.target.checked }))} />{ar ? 'تفعيل التحويل البنكي' : 'Activer le virement'}</label>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1"><Label>{ar ? 'اسم البنك' : 'Banque'}</Label><Input value={settings.bank_name} onChange={e => setSettings(v => ({ ...v, bank_name: e.target.value }))} maxLength={120} /></div>
            <div className="space-y-1"><Label>{ar ? 'اسم المستفيد' : 'Bénéficiaire'}</Label><Input value={settings.beneficiary_name} onChange={e => setSettings(v => ({ ...v, beneficiary_name: e.target.value }))} maxLength={160} /></div>
            <div className="space-y-1"><Label>RIB</Label><Input value={settings.rib} onChange={e => setSettings(v => ({ ...v, rib: e.target.value }))} maxLength={64} /></div>
            <div className="space-y-1"><Label>IBAN ({ar ? 'اختياري' : 'facultatif'})</Label><Input value={settings.iban} onChange={e => setSettings(v => ({ ...v, iban: e.target.value }))} maxLength={64} /></div>
            <div className="space-y-1"><Label>{ar ? 'تعليمات بالعربية' : 'Instructions en arabe'}</Label><textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={settings.instructions_ar} onChange={e => setSettings(v => ({ ...v, instructions_ar: e.target.value }))} maxLength={1000} /></div>
            <div className="space-y-1"><Label>{ar ? 'تعليمات بالفرنسية' : 'Instructions en français'}</Label><textarea className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={settings.instructions_fr} onChange={e => setSettings(v => ({ ...v, instructions_fr: e.target.value }))} maxLength={1000} /></div>
          </div>
          <Button type="submit" disabled={savingSettings}><Save className="h-4 w-4 me-2" />{savingSettings ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : (ar ? 'حفظ بيانات الأداء' : 'Enregistrer les coordonnées')}</Button>
        </form>

        <div className="rounded-xl border bg-card p-4 space-y-3">
          <h3 className="font-semibold">{ar ? 'المساحات الإعلانية الحالية' : 'Emplacements existants'}</h3>
          {inventory.length === 0 ? <p className="text-sm text-muted-foreground">{ar ? 'لا توجد مساحات مسجلة.' : 'Aucun emplacement enregistré.'}</p> : inventory.map(slot => (
            <div key={slot.id} className="flex flex-wrap items-center justify-between gap-3 border-b last:border-0 py-3">
              <div><p className="font-medium">{slot.page === 'home' ? (ar ? 'الصفحة الرئيسية' : 'Accueil') : slot.page} · {slot.slot === 'top' ? (ar ? 'أعلى الصفحة' : 'Haut de page') : (ar ? 'أسفل الصفحة' : 'Bas de page')}</p><p className="text-xs text-muted-foreground">{ar ? 'الحاسوب:' : 'Ordinateur :'} {slot.desktop_sizes.join(' / ')} · {ar ? 'الهاتف:' : 'Mobile :'} {slot.mobile_sizes.join(' / ')}</p></div>
              <span className="text-xs">{slot.sales_enabled && slot.is_active && slot.verified_at ? (ar ? 'مفعل للبيع' : 'En vente') : (ar ? 'غير مفعل أو غير موثق' : 'Désactivé / non vérifié')}</span>
            </div>
          ))}
        </div>
      </>}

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
                <div><h4 className="font-semibold">{campaign.title}</h4><p className="text-xs text-muted-foreground">{campaign.slot === 'top' ? (ar ? 'أعلى الصفحة الرئيسية' : 'Haut de l’accueil') : (ar ? 'أسفل الصفحة الرئيسية' : 'Bas de l’accueil')} · {campaign.start_date} – {campaign.end_date}</p></div>
                <div className="text-end"><p className="font-semibold">{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-MA')} {campaign.price_currency || 'MAD'}</p><p className="text-xs text-muted-foreground">{campaign.status} · {campaign.payment_status}</p></div>
              </div>
              <div className="flex flex-wrap gap-3 text-sm">
                {campaign.banner_desktop_url && <a className="inline-flex items-center gap-1 underline" href={campaign.banner_desktop_url} target="_blank" rel="noopener noreferrer">{ar ? 'بنر الحاسوب' : 'Bannière ordinateur'} <ExternalLink className="h-3 w-3" /></a>}
                {campaign.banner_mobile_url && <a className="inline-flex items-center gap-1 underline" href={campaign.banner_mobile_url} target="_blank" rel="noopener noreferrer">{ar ? 'بنر الهاتف' : 'Bannière mobile'} <ExternalLink className="h-3 w-3" /></a>}
                <a className="inline-flex items-center gap-1 underline" href={campaign.target_url} target="_blank" rel="noopener noreferrer">{ar ? 'رابط الشركة' : 'Site de destination'} <ExternalLink className="h-3 w-3" /></a>
                {proofUrl && <a className="inline-flex items-center gap-1 underline" href={proofUrl} target="_blank" rel="noopener noreferrer">{ar ? 'إثبات الدفع' : 'Preuve de paiement'} <ExternalLink className="h-3 w-3" /></a>}
              </div>
              {payment?.payment_reference && <p className="text-xs text-muted-foreground">{ar ? 'مرجع التحويل:' : 'Référence du virement :'} {payment.payment_reference}</p>}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" disabled={busyId === campaign.id || campaign.status !== 'pending_review' || campaign.payment_status !== 'pending'} onClick={() => void review(campaign, 'preapprove')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'قبول أولي وطلب الأداء' : 'Prévalider et demander le paiement'}</Button>
                <Button size="sm" variant="outline" disabled={busyId === campaign.id || !payment || payment.status !== 'pending'} onClick={() => void review(campaign, 'verify')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'تأكيد الأداء' : 'Vérifier le paiement'}</Button>
                <Button size="sm" disabled={busyId === campaign.id || campaign.status !== 'preapproved' || campaign.payment_status !== 'verified' || payment?.status !== 'verified'} onClick={() => void review(campaign, 'publish')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'النشر النهائي' : 'Publier'}</Button>
                <Button size="sm" variant="destructive" disabled={busyId === campaign.id || campaign.status === 'active' || campaign.status === 'rejected'} onClick={() => void review(campaign, 'reject')}><XCircle className="h-4 w-4 me-1" />{ar ? 'رفض' : 'Refuser'}</Button>
              </div>
              {booking && <p className="text-xs text-muted-foreground">{ar ? 'حالة الحجز:' : 'Réservation :'} {booking.status}</p>}
            </article>;
          })}
      </div>
    </section>
  );
}
