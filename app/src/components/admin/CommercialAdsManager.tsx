import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock3, ExternalLink, RefreshCw, ShieldAlert } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';

type Props = { language: 'ar' | 'fr' };
type Campaign = {
  id: string;
  advertiser_id: string;
  title: string;
  description: string | null;
  slot: string;
  target_url: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  payment_status: string;
  payment_proof_url: string | null;
  status: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  price_amount_mad: number;
  price_currency: string;
};
type InventorySlot = {
  id: string;
  page: string;
  slot: string;
  is_active: boolean;
  desktop_sizes: string[];
  mobile_sizes: string[];
  sales_enabled: boolean;
  verified_at: string | null;
};
type Booking = {
  id: string;
  campaign_id: string;
  page: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string;

};

const campaignColumns = 'id,advertiser_id,title,description,slot,target_url,banner_desktop_url,banner_mobile_url,payment_status,payment_proof_url,status,start_date,end_date,duration_days,price_amount_mad,price_currency';

export function CommercialAdsManager({ language }: Props) {
  const ar = language === 'ar';
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [inventory, setInventory] = useState<InventorySlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [schemaReady, setSchemaReady] = useState(false);
  const [schemaError, setSchemaError] = useState(false);
  const [proofLinks, setProofLinks] = useState<Record<string, string>>({});
  const [paymentForm, setPaymentForm] = useState({ bank_name: '', beneficiary_name: '', rib: '', iban: '', instructions_ar: '', instructions_fr: '' });
  const [paymentConfigured, setPaymentConfigured] = useState(false);
  const [savingPayment, setSavingPayment] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setSchemaError(false);
    const db = supabase as any;
    const campaignResult = await db.from('ad_campaigns')
      .select(campaignColumns)
      .order('created_at', { ascending: false })
      .limit(100);
    if (campaignResult.error) {
      console.error('Commercial campaign admin read failed:', campaignResult.error);
      setCampaigns([]);
      setBookings([]);
      setInventory([]);
      setProofLinks({});
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }

    const rows = (campaignResult.data || []) as Campaign[];
    const paymentResult = await db.from('commercial_ad_payment_instructions')
      .select('bank_name,beneficiary_name,rib,iban,instructions_ar,instructions_fr,is_enabled')
      .eq('id', true).maybeSingle();
    if (paymentResult.error) {
      console.error('Commercial payment settings read failed:', paymentResult.error);
      setPaymentConfigured(false);
    } else if (paymentResult.data) {
      const settings = paymentResult.data;
      setPaymentForm({ bank_name: settings.bank_name || '', beneficiary_name: settings.beneficiary_name || '', rib: settings.rib || '', iban: settings.iban || '', instructions_ar: settings.instructions_ar || '', instructions_fr: settings.instructions_fr || '' });
      setPaymentConfigured(Boolean(settings.is_enabled && settings.bank_name && settings.beneficiary_name && settings.rib));
    } else {
      setPaymentConfigured(false);
    }
    const proofRows = rows.filter(row => row.payment_proof_url);
    if (proofRows.length) {
      const { data, error } = await supabase.storage.from('commercial-ad-payment-proofs')
        .createSignedUrls(proofRows.map(row => row.payment_proof_url as string), 300);
      if (error) {
        console.error('Commercial payment proof signing failed:', error);
        setProofLinks({});
      } else {
        const idByPath = new Map(proofRows.map(row => [row.payment_proof_url as string, row.id]));
        setProofLinks(Object.fromEntries((data || []).flatMap((item: any) => {
          const id = idByPath.get(item.path);
          return item.signedUrl && id ? [[id, item.signedUrl] as const] : [];
        })));
      }
    } else {
      setProofLinks({});
    }

    const inventoryResult = await db.from('banner_slots')
      .select('id,page,slot,is_active,desktop_sizes,mobile_sizes,sales_enabled,verified_at')
      .order('page', { ascending: true })
      .order('slot', { ascending: true });
    if (inventoryResult.error) {
      console.error('Commercial inventory read failed:', inventoryResult.error);
      setCampaigns(rows);
      setBookings([]);
      setInventory([]);
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }

    const bookingResult = await db.from('ad_bookings')
      .select('id,campaign_id,page,slot,start_date,end_date,status')
      .order('created_at', { ascending: false })
      .limit(200);
    if (bookingResult.error) {
      console.error('Commercial booking read failed:', bookingResult.error);
      setCampaigns(rows);
      setBookings([]);
      setInventory((inventoryResult.data || []) as InventorySlot[]);
      setSchemaReady(false);
      setSchemaError(true);
      setLoading(false);
      return;
    }

    setCampaigns(rows);
    setInventory((inventoryResult.data || []) as InventorySlot[]);
    setBookings((bookingResult.data || []) as Booking[]);
    setSchemaReady(true);
    setSchemaError(false);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const toggleInventorySales = async (slot: InventorySlot) => {
    if (!schemaReady) return;
    const enabling = !slot.sales_enabled;
    if (enabling && !paymentConfigured) {
      toast({ title: ar ? 'أدخل بيانات التحويل البنكي الصحيحة واحفظها قبل تفعيل البيع.' : 'Enregistrez les coordonnées bancaires valides avant d’activer la vente.', variant: 'destructive' });
      return;
    }
    if (enabling && (!slot.is_active || !slot.desktop_sizes?.length || !slot.mobile_sizes?.length)) {
      toast({ title: ar ? 'لا يمكن بيع الموضع قبل تفعيله وتحديد مقاساته.' : 'Activez cet emplacement et définissez ses formats avant de le commercialiser.', variant: 'destructive' });
      return;
    }
    setBusyId(slot.id);
    try {
      const { data, error } = await (supabase as any).from('banner_slots')
        .update({ sales_enabled: enabling, ...(enabling ? { verified_at: new Date().toISOString() } : {}) })
        .eq('id', slot.id).select('id').maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('No inventory row updated; verify administrator permissions.');
      toast({ title: enabling ? (ar ? 'تم تفعيل الموضع للبيع.' : 'Emplacement activé à la vente.') : (ar ? 'تم إيقاف بيع الموضع.' : 'Vente de cet emplacement désactivée.') });
      await load();
    } catch (error) {
      console.error('Commercial inventory update failed:', error);
      toast({ title: ar ? 'تعذر تحديث الموضع' : 'Mise à jour impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const savePaymentInstructions = async () => {
    if (!paymentForm.bank_name.trim() || !paymentForm.beneficiary_name.trim() || !paymentForm.rib.trim()) {
      toast({ title: ar ? 'اسم البنك واسم المستفيد وRIB حقول إلزامية.' : 'La banque, le bénéficiaire et le RIB sont obligatoires.', variant: 'destructive' });
      return;
    }
    setSavingPayment(true);
    try {
      const { error } = await (supabase as any).from('commercial_ad_payment_instructions').upsert({
        id: true, bank_name: paymentForm.bank_name.trim(), beneficiary_name: paymentForm.beneficiary_name.trim(),
        rib: paymentForm.rib.trim(), iban: paymentForm.iban.trim() || null,
        instructions_ar: paymentForm.instructions_ar.trim() || null, instructions_fr: paymentForm.instructions_fr.trim() || null,
        is_enabled: true, updated_at: new Date().toISOString(),
      }, { onConflict: 'id' });
      if (error) throw error;
      setPaymentConfigured(true);
      toast({ title: ar ? 'تم حفظ بيانات التحويل البنكي.' : 'Coordonnées bancaires enregistrées.' });
    } catch (error) {
      console.error('Saving commercial payment instructions failed:', error);
      toast({ title: ar ? 'تعذر حفظ بيانات التحويل' : 'Enregistrement impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setSavingPayment(false);
    }
  };

  const runAction = async (campaign: Campaign, action: 'preapprove' | 'verify' | 'publish' | 'reject') => {
    if (!schemaReady) return;
    setBusyId(campaign.id);
    try {
      const { error } = await (supabase as any).rpc('admin_review_commercial_ad_campaign', {
        p_campaign_id: campaign.id,
        p_action: action,
        p_admin_note: null,
      });
      if (error) throw error;
      const messages: Record<string, { ar: string; fr: string }> = {
        preapprove: { ar: 'تمت الموافقة الأولية. أصبح بإمكان المعلن إتمام التحويل بعد إعداد بيانات البنك.', fr: 'Prévalidation enregistrée. Le paiement pourra être effectué après configuration des coordonnées bancaires.' },
        verify: { ar: 'تم التحقق من التحويل.', fr: 'Paiement vérifié.' },
        publish: { ar: 'تمت الموافقة النهائية ونشر الحملة.', fr: 'Campagne approuvée et publiée.' },
        reject: { ar: 'تم رفض الحملة وإلغاء الحجز.', fr: 'Campagne refusée et réservation annulée.' },
      };
      toast({ title: messages[action][ar ? 'ar' : 'fr'] });
      await load();
    } catch (error) {
      console.error('Commercial campaign review failed:', error);
      toast({ title: ar ? 'تعذر تنفيذ الإجراء' : 'Action impossible', description: error instanceof Error ? error.message : undefined, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const date = (value: string) => new Date(value).toLocaleDateString(ar ? 'ar-MA' : 'fr-FR');
  const status = (value: string | null | undefined) => {
    const labels: Record<string, { ar: string; fr: string }> = {
      pending: { ar: 'قيد الانتظار', fr: 'En attente' },
      pending_review: { ar: 'بانتظار الموافقة الأولية', fr: 'À prévalider' },
      preapproved: { ar: 'مقبولة مبدئياً', fr: 'Prévalidée' },
      uploaded: { ar: 'إثبات التحويل مرفوع', fr: 'Preuve reçue' },
      verified: { ar: 'تم التحقق', fr: 'Vérifié' },
      active: { ar: 'منشورة', fr: 'Publiée' },
      rejected: { ar: 'مرفوضة', fr: 'Refusée' },
      cancelled: { ar: 'ملغى', fr: 'Annulée' },
      confirmed: { ar: 'مؤكد', fr: 'Confirmée' },
    };
    return labels[value || '']?.[ar ? 'ar' : 'fr'] || value || (ar ? 'غير محدد' : 'Non défini');
  };

  const bookingsByCampaign = new Map<string, Booking[]>();
  bookings.forEach(booking => bookingsByCampaign.set(booking.campaign_id, [...(bookingsByCampaign.get(booking.campaign_id) || []), booking]));

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'الحملات الإعلانية التجارية' : 'Campagnes commerciales'}</h2>
          <p className="text-sm text-muted-foreground">{ar ? 'موافقة أولية، ثم التحقق من التحويل، ثم النشر النهائي.' : 'Prévalidation, vérification du paiement, puis publication finale.'}</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className="h-4 w-4 me-2" />{ar ? 'تحديث' : 'Actualiser'}
        </Button>
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
        <div><h3 className="font-semibold">{ar ? 'بيانات التحويل البنكي للمعلنين' : 'Coordonnées bancaires pour les annonceurs'}</h3><p className="text-xs text-muted-foreground">{ar ? 'لا تُعرض هذه البيانات إلا للمعلن الذي حصل على الموافقة الأولية. لا تفعّل الدفع قبل إدخال بيانات صحيحة.' : 'Ces coordonnées ne sont visibles que par un annonceur prévalidé. N’activez pas le paiement avant de saisir des informations exactes.'}</p><p className="text-xs mt-1">{paymentConfigured ? (ar ? 'التحويل البنكي مفعّل' : 'Virement activé') : (ar ? 'بيانات التحويل غير مهيأة' : 'Coordonnées non configurées')}</p></div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1"><Label>{ar ? 'اسم البنك *' : 'Banque *'}</Label><Input value={paymentForm.bank_name} onChange={e => setPaymentForm(v => ({ ...v, bank_name: e.target.value }))} maxLength={120} /></div>
          <div className="space-y-1"><Label>{ar ? 'اسم المستفيد *' : 'Bénéficiaire *'}</Label><Input value={paymentForm.beneficiary_name} onChange={e => setPaymentForm(v => ({ ...v, beneficiary_name: e.target.value }))} maxLength={160} /></div>
          <div className="space-y-1"><Label>RIB *</Label><Input dir="ltr" value={paymentForm.rib} onChange={e => setPaymentForm(v => ({ ...v, rib: e.target.value }))} maxLength={64} /></div>
          <div className="space-y-1"><Label>IBAN</Label><Input dir="ltr" value={paymentForm.iban} onChange={e => setPaymentForm(v => ({ ...v, iban: e.target.value }))} maxLength={64} /></div>
          <div className="space-y-1"><Label>{ar ? 'تعليمات بالعربية' : 'Instructions en arabe'}</Label><Input value={paymentForm.instructions_ar} onChange={e => setPaymentForm(v => ({ ...v, instructions_ar: e.target.value }))} maxLength={500} /></div>
          <div className="space-y-1"><Label>{ar ? 'تعليمات بالفرنسية' : 'Instructions en français'}</Label><Input value={paymentForm.instructions_fr} onChange={e => setPaymentForm(v => ({ ...v, instructions_fr: e.target.value }))} maxLength={500} /></div>
        </div>
        <Button type="button" onClick={() => void savePaymentInstructions()} disabled={savingPayment}>{savingPayment ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : (ar ? 'حفظ بيانات التحويل' : 'Enregistrer les coordonnées')}</Button>
      </div>

      <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-3">
        <div>
          <h3 className="font-semibold">{ar ? 'المواضع الموجودة في الموقع' : 'Emplacements existants du site'}</h3>
          <p className="text-xs text-muted-foreground">{ar ? 'لا يتم إنشاء مواضع جديدة. لا يمكن بيع الموضع إلا إذا كان نشطاً ومحدد المقاسات.' : 'Aucun nouvel emplacement n’est créé. Seuls les emplacements actifs et dimensionnés peuvent être vendus.'}</p>
        </div>
        {inventory.length === 0 ? <p className="text-sm text-muted-foreground">{ar ? 'لا توجد مواضع مسجلة.' : 'Aucun emplacement enregistré.'}</p> : (
          <div className="grid md:grid-cols-2 gap-3">
            {inventory.map(slot => <div key={slot.id} className="rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{slot.page} / {slot.slot}</p>
                <p className="text-xs text-muted-foreground">{ar ? 'حاسوب:' : 'Desktop :'} {(slot.desktop_sizes || []).join(', ') || '—'}</p>
                <p className="text-xs text-muted-foreground">{ar ? 'هاتف:' : 'Mobile :'} {(slot.mobile_sizes || []).join(', ') || '—'}</p>
                <p className="text-xs mt-1">{slot.is_active ? (ar ? 'نشط' : 'Actif') : (ar ? 'غير نشط' : 'Inactif')} · {slot.sales_enabled ? (ar ? 'مفعل للبيع' : 'En vente') : (ar ? 'غير معروض للبيع' : 'Non commercialisé')}</p>
              </div>
              <Button size="sm" variant={slot.sales_enabled ? 'outline' : 'default'} disabled={!schemaReady || busyId === slot.id || (!slot.sales_enabled && (!slot.is_active || !slot.desktop_sizes?.length || !slot.mobile_sizes?.length))} onClick={() => void toggleInventorySales(slot)}>
                {busyId === slot.id ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : slot.sales_enabled ? (ar ? 'إيقاف البيع' : 'Désactiver') : (ar ? 'التحقق والتفعيل' : 'Vérifier et activer')}
              </Button>
            </div>)}
          </div>
        )}
      </div>

      {schemaError && <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 flex gap-3"><ShieldAlert className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" /><div><p className="font-semibold">{ar ? 'تعذر تحميل نظام الحملات' : 'Impossible de charger le workflow commercial'}</p><p className="text-sm text-muted-foreground">{ar ? 'تعذر قراءة الجداول المطلوبة أو أن صلاحيات الإدارة غير كافية. لم يتم تنفيذ أي تغيير.' : 'Les tables requises sont illisibles ou les droits administrateur sont insuffisants. Aucun changement effectué.'}</p></div></div>}

      {loading ? <p className="py-10 text-center text-muted-foreground">{ar ? 'جارٍ تحميل الحملات...' : 'Chargement des campagnes...'}</p> : campaigns.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center text-muted-foreground"><Clock3 className="h-8 w-8 mx-auto mb-3" />{ar ? 'لا توجد حملات تجارية مسجلة حالياً.' : 'Aucune campagne commerciale pour le moment.'}</div>
      ) : <div className="space-y-4">{campaigns.map(campaign => {
        const booking = (bookingsByCampaign.get(campaign.id) || [])[0];
        const busy = busyId === campaign.id;
        const canPreapprove = campaign.status === 'pending_review' && campaign.payment_status === 'pending' && booking?.status === 'pending';
        const canVerify = campaign.status === 'preapproved' && campaign.payment_status === 'uploaded' && Boolean(proofLinks[campaign.id]);
        const canPublish = campaign.status === 'preapproved' && campaign.payment_status === 'verified' && booking?.status === 'confirmed';
        const canReject = !['active', 'rejected'].includes(campaign.status);
        return <article key={campaign.id} className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex shrink-0 items-end gap-2">
              {campaign.banner_desktop_url && <div className="space-y-1"><p className="text-[10px] text-muted-foreground">Desktop</p><img src={campaign.banner_desktop_url} alt={ar ? "معاينة بانر الحاسوب" : "Aperçu bannière ordinateur"} className="h-20 w-32 rounded-md object-contain bg-muted border" /></div>}
              {campaign.banner_mobile_url && <div className="space-y-1"><p className="text-[10px] text-muted-foreground">Mobile</p><img src={campaign.banner_mobile_url} alt={ar ? "معاينة بانر الهاتف" : "Aperçu bannière mobile"} className="h-20 w-14 rounded-md object-contain bg-muted border" /></div>}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="font-semibold">{campaign.title}</h3>
              <p className="text-xs text-muted-foreground">{booking?.page || '—'} / {campaign.slot} · {date(campaign.start_date)} – {date(campaign.end_date)}</p>
              <p className="text-xs text-muted-foreground">{ar ? 'الحملة:' : 'Campagne :'} {status(campaign.status)} · {ar ? 'الدفع:' : 'Paiement :'} {status(campaign.payment_status)}</p>
              <p className="text-sm font-semibold">{Number(campaign.price_amount_mad || 0).toLocaleString(ar ? 'ar-MA' : 'fr-FR')} {campaign.price_currency || 'MAD'}</p>
              {campaign.description && <p className="text-sm text-muted-foreground">{campaign.description}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              {campaign.payment_proof_url && proofLinks[campaign.id] && <a href={proofLinks[campaign.id]} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm underline"><ExternalLink className="h-3.5 w-3.5" />{ar ? 'إثبات التحويل' : 'Preuve de paiement'}</a>}
              {campaign.target_url && <a href={campaign.target_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm underline"><ExternalLink className="h-3.5 w-3.5" />{ar ? 'رابط الوجهة' : 'Destination'}</a>}
            </div>
          </div>
          <div className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
            {ar ? 'المراجعة الأولية تشمل التصميم والروابط والتواريخ والسعر وتوفر الموضع. النشر النهائي يؤكد الحجز بعد التحقق من التحويل.' : 'La prévalidation contrôle les créations, les liens, les dates, le tarif et la disponibilité. La publication finale confirme la réservation après vérification du paiement.'}
          </div>
          {booking && <p className="text-sm">{ar ? 'حالة الحجز:' : 'Réservation :'} {status(booking.status)} · {booking.page} / {booking.slot} · {date(booking.start_date)} – {date(booking.end_date)}</p>}
          <div className="flex flex-wrap gap-2 border-t pt-3">
            {canPreapprove && <Button size="sm" variant="outline" disabled={!schemaReady || busy} onClick={() => void runAction(campaign, 'preapprove')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'الموافقة الأولية' : 'Prévalider'}</Button>}
            {canVerify && <Button size="sm" variant="outline" disabled={!schemaReady || busy} onClick={() => void runAction(campaign, 'verify')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'التحقق من التحويل' : 'Vérifier le paiement'}</Button>}
            {canPublish && <Button size="sm" disabled={!schemaReady || busy} onClick={() => void runAction(campaign, 'publish')}><CheckCircle2 className="h-4 w-4 me-1" />{ar ? 'الموافقة النهائية والنشر' : 'Approuver et publier'}</Button>}
            {canReject && <Button size="sm" variant="destructive" disabled={!schemaReady || busy} onClick={() => void runAction(campaign, 'reject')}>{ar ? 'رفض الحملة' : 'Refuser'}</Button>}
            {busy && <span className="text-xs text-muted-foreground self-center">{ar ? 'جارٍ الحفظ...' : 'Enregistrement...'}</span>}
          </div>
        </article>;
      })}</div>}
    </section>
  );
}
