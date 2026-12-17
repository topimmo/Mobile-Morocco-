import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { RefreshCw, Plus, Trash2, ExternalLink } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/use-toast';
import { MerchantCatalogCandidates } from '@/components/admin/MerchantCatalogCandidates';
import { MerchantOwnerInvite } from '@/components/admin/MerchantOwnerInvite';

type BusinessType = 'phone_store' | 'computer_store' | 'parts_supplier' | 'repair_shop' | 'multi_category';
type OutreachStatus = 'not_contacted' | 'prepared' | 'sent' | 'replied' | 'follow_up' | 'closed';
type ConsentStatus = 'unknown' | 'requested' | 'granted' | 'declined' | 'withdrawn';
type PreviewStatus = 'not_ready' | 'preparing' | 'ready' | 'shared' | 'approved' | 'declined' | 'expired';

interface MerchantProspect {
  id: string;
  business_name: string;
  business_type: string;
  city: string | null;
  source_url: string | null;
  public_contact: string | null;
  contact_channel: string;
  outreach_status: string;
  consent_status: string;
  preview_status: string;
  notes: string | null;
  created_at: string;
  owner_email?: string | null;
  account_status?: string | null;
  linked_store_id?: string | null;
  invited_user_id?: string | null;
  invited_at?: string | null;
}

interface Props { language?: 'ar' | 'fr' }
interface UnownedStore { id: string; name_ar: string | null; name_fr: string | null; status: string | null }

const businessTypes: BusinessType[] = ['phone_store', 'computer_store', 'parts_supplier', 'repair_shop', 'multi_category'];
const outreachStatuses: OutreachStatus[] = ['not_contacted', 'prepared', 'sent', 'replied', 'follow_up', 'closed'];
const consentStatuses: ConsentStatus[] = ['unknown', 'requested', 'granted', 'declined', 'withdrawn'];
const previewStatuses: PreviewStatus[] = ['not_ready', 'preparing', 'ready', 'shared', 'approved', 'declined', 'expired'];

const labels: Record<string, { ar: string; fr: string }> = {
  phone_store: { ar: 'متجر هواتف', fr: 'Magasin de téléphones' },
  computer_store: { ar: 'متجر حواسيب', fr: 'Magasin informatique' },
  parts_supplier: { ar: 'مورد قطع الغيار', fr: 'Fournisseur de pièces' },
  repair_shop: { ar: 'محل إصلاح', fr: 'Atelier de réparation' },
  multi_category: { ar: 'نشاط متعدد', fr: 'Activité multiple' },
  not_contacted: { ar: 'لم نتواصل بعد', fr: 'Pas encore contacté' },
  prepared: { ar: 'تم التحضير', fr: 'Préparé' },
  sent: { ar: 'تم إرسال الدعوة', fr: 'Invitation envoyée' },
  replied: { ar: 'تم الرد', fr: 'Réponse reçue' },
  follow_up: { ar: 'متابعة مطلوبة', fr: 'Relance nécessaire' },
  closed: { ar: 'مغلق', fr: 'Clôturé' },
  unknown: { ar: 'غير محدد', fr: 'Non défini' },
  requested: { ar: 'طُلبت الموافقة', fr: 'Accord demandé' },
  granted: { ar: 'موافقة مسجلة', fr: 'Accord enregistré' },
  declined: { ar: 'رفض المشاركة', fr: 'Participation refusée' },
  withdrawn: { ar: 'سُحبت الموافقة', fr: 'Accord retiré' },
  not_ready: { ar: 'لم تجهز بعد', fr: 'Pas encore prête' },
  preparing: { ar: 'قيد التجهيز', fr: 'En préparation' },
  ready: { ar: 'جاهزة للمراجعة', fr: 'Prête à vérifier' },
  shared: { ar: 'أُرسل رابط المعاينة', fr: 'Aperçu partagé' },
  approved: { ar: 'موافقة على النشر', fr: 'Publication autorisée' },
  expired: { ar: 'انتهت صلاحيتها', fr: 'Expirée' },
  whatsapp: { ar: 'واتساب', fr: 'WhatsApp' },
  phone: { ar: 'هاتف', fr: 'Téléphone' },
  email: { ar: 'بريد إلكتروني', fr: 'E-mail' },
  website: { ar: 'الموقع الإلكتروني', fr: 'Site web' },
  other: { ar: 'أخرى', fr: 'Autre' },
};

const label = (value: string, ar: boolean) => labels[value]?.[ar ? 'ar' : 'fr'] || value;

export function MerchantOutreachManager({ language = 'ar' }: Props) {
  const ar = language === 'ar';
  const [rows, setRows] = useState<MerchantProspect[]>([]);
  const [unownedStores, setUnownedStores] = useState<UnownedStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState<BusinessType>('phone_store');
  const [city, setCity] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [contact, setContact] = useState('');
  const [contactChannel, setContactChannel] = useState('whatsapp');
  const [notes, setNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('merchant_prospects')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    const { data: stores, error: storesError } = await supabase
      .from('stores')
      .select('id,name_ar,name_fr,status')
      .is('user_id', null)
      .order('name_fr', { ascending: true })
      .limit(500);
    if (!storesError) setUnownedStores((stores || []) as UnownedStore[]);
    if (error) {
      console.error('Merchant outreach load failed:', error);
      toast({ title: ar ? 'تعذر تحميل قائمة المتاجر' : 'Impossible de charger les prospects', variant: 'destructive' });
      setRows([]);
    } else {
      setRows(data || []);
    }
    setLoading(false);
  }, [ar]);

  useEffect(() => { void load(); }, [load]);

  const addProspect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (businessName.trim().length < 2) return;
    setSaving(true);
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('merchant_prospects').insert({
      business_name: businessName.trim(),
      business_type: businessType,
      city: city.trim() || null,
      source_url: sourceUrl.trim() || null,
      public_contact: contact.trim() || null,
      contact_channel: contactChannel,
      notes: notes.trim() || null,
      created_by: authData.user?.id || null,
    });
    setSaving(false);
    if (error) {
      console.error('Merchant prospect insert failed:', error);
      toast({ title: ar ? 'تعذرت إضافة المتجر' : 'Impossible d’ajouter le prospect', description: error.message, variant: 'destructive' });
      return;
    }
    setBusinessName(''); setCity(''); setSourceUrl(''); setContact(''); setNotes('');
    setShowForm(false);
    toast({ title: ar ? 'تمت إضافة المتجر إلى قائمة الاستقطاب' : 'Prospect ajouté à la liste' });
    await load();
  };

  const linkStore = async (prospect: MerchantProspect, storeId: string) => {
    if (prospect.invited_user_id || ['invited', 'active'].includes(prospect.account_status || '')) {
      toast({ title: ar ? 'لا يمكن تغيير الصفحة بعد إرسال الدعوة' : 'Impossible de changer la boutique après invitation', variant: 'destructive' });
      return;
    }
    const selected = unownedStores.find(store => store.id === storeId);
    if (storeId && !selected) {
      toast({ title: ar ? 'الصفحة غير متاحة أو لها مالك بالفعل' : 'Boutique indisponible ou déjà attribuée', variant: 'destructive' });
      return;
    }
    const { error } = await supabase.from('merchant_prospects').update({ linked_store_id: storeId || null }).eq('id', prospect.id);
    if (error) {
      toast({ title: ar ? 'تعذر ربط صفحة المتجر' : 'Impossible de lier la boutique', description: error.message, variant: 'destructive' });
      return;
    }
    setRows(current => current.map(row => row.id === prospect.id ? { ...row, linked_store_id: storeId || null } : row));
    toast({ title: ar ? 'تم حفظ ربط الصفحة داخلياً' : 'Association enregistrée' });
  };

  const updateField = async (id: string, field: 'outreach_status' | 'consent_status' | 'preview_status', value: string) => {
    const current = rows.find(row => row.id === id);
    if (field === 'consent_status' && value === 'granted') {
      toast({ title: ar ? 'يجب أن يسجل التاجر موافقته من رابط المعاينة بنفسه' : 'Le commerçant doit donner son accord depuis le lien d’aperçu', variant: 'destructive' });
      return;
    }
    if (field === 'preview_status' && value === 'approved' && current?.consent_status !== 'granted') {
      toast({ title: ar ? 'لا يمكن اعتماد المعاينة قبل تسجيل موافقة التاجر' : 'Le consentement du commerce est requis avant validation', variant: 'destructive' });
      return;
    }
    if (field === 'preview_status' && current && ['declined', 'withdrawn'].includes(current.consent_status) && value !== 'declined' && value !== 'expired') {
      toast({ title: ar ? 'المعاينة موقوفة بعد رفض المشاركة أو سحب الموافقة' : 'Aperçu bloqué après refus ou retrait du consentement', variant: 'destructive' });
      return;
    }
    const patch = field === 'consent_status' && (value === 'declined' || value === 'withdrawn')
      ? { [field]: value, preview_status: 'declined', preview_token_hash: null, preview_expires_at: null }
      : { [field]: value };
    const { error } = await supabase.from('merchant_prospects').update(patch).eq('id', id);
    if (error) {
      toast({ title: ar ? 'تعذر تحديث الحالة' : 'Impossible de mettre à jour', description: error.message, variant: 'destructive' });
      return;
    }
    if (field === 'consent_status' && (value === 'declined' || value === 'withdrawn')) {
      const candidateConsent = value === 'withdrawn' ? 'withdrawn' : 'declined';
      const { error: candidateError } = await supabase.from('catalog_import_candidates').update({ consent_status: candidateConsent }).eq('prospect_id', id);
      if (candidateError) toast({ title: ar ? 'تم إيقاف الرابط لكن تعذر تحديث حالة العناصر' : 'Lien révoqué, mais statut des éléments non mis à jour', description: candidateError.message, variant: 'destructive' });
    }
    setRows(current => current.map(row => row.id === id ? { ...row, ...patch } as MerchantProspect : row));
  };

  const removeProspect = async (row: MerchantProspect) => {
    const confirmed = window.confirm(ar
      ? `هل تريد حذف ${row.business_name} وكل مرشحات المحتوى المرتبطة به؟`
      : `Supprimer ${row.business_name} et ses contenus importés associés ?`);
    if (!confirmed) return;
    const { error } = await supabase.from('merchant_prospects').delete().eq('id', row.id);
    if (error) {
      toast({ title: ar ? 'تعذر الحذف' : 'Suppression impossible', description: error.message, variant: 'destructive' });
      return;
    }
    setRows(current => current.filter(item => item.id !== row.id));
  };

  return (
    <section className="space-y-5" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">{ar ? 'استقطاب المتاجر والمعاينات' : 'Prospection des commerces et aperçus'}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {ar ? 'سجل المحلات ومصادر المعلومات وحالة التواصل والموافقة. هذه البيانات داخلية ولا تظهر للزوار.' : 'Suivez les commerces, les sources, les invitations et les consentements. Ces données restent privées.'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-2 h-4 w-4" />{ar ? 'تحديث' : 'Actualiser'}</Button>
          <Button type="button" size="sm" onClick={() => setShowForm(value => !value)}><Plus className="mr-2 h-4 w-4" />{ar ? 'إضافة متجر' : 'Ajouter'}</Button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={addProspect} className="grid grid-cols-1 gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm"><span>{ar ? 'اسم المتجر *' : 'Nom du commerce *'}</span><input required minLength={2} value={businessName} onChange={e => setBusinessName(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span>{ar ? 'النشاط' : 'Activité'}</span><select value={businessType} onChange={e => setBusinessType(e.target.value as BusinessType)} className="h-10 w-full rounded-md border bg-background px-3">{businessTypes.map(type => <option key={type} value={type}>{label(type, ar)}</option>)}</select></label>
          <label className="space-y-1 text-sm"><span>{ar ? 'المدينة' : 'Ville'}</span><input value={city} onChange={e => setCity(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span>{ar ? 'رابط المصدر العام' : 'URL source public'}</span><input type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://" className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span>{ar ? 'وسيلة التواصل المنشورة' : 'Contact public'}</span><input value={contact} onChange={e => setContact(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span>{ar ? 'قناة التواصل' : 'Canal'}</span><select value={contactChannel} onChange={e => setContactChannel(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{['whatsapp','phone','email','website','other'].map(value => <option key={value} value={value}>{label(value, ar)}</option>)}</select></label>
          <label className="space-y-1 text-sm sm:col-span-2"><span>{ar ? 'ملاحظات داخلية' : 'Notes internes'}</span><textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} className="w-full rounded-md border bg-background px-3 py-2" /></label>
          <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? (ar ? 'جارٍ الحفظ...' : 'Enregistrement...') : (ar ? 'حفظ المتجر' : 'Enregistrer')}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button></div>
        </form>
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          [ar ? 'كل المتاجر' : 'Total', rows.length],
          [ar ? 'بانتظار التواصل' : 'À contacter', rows.filter(row => row.outreach_status === 'not_contacted').length],
          [ar ? 'الموافقات' : 'Accords', rows.filter(row => row.consent_status === 'granted').length],
          [ar ? 'الرفض/السحب' : 'Refus/retraits', rows.filter(row => ['declined','withdrawn'].includes(row.consent_status)).length],
        ].map(([title, count]) => <div key={String(title)} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{title}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{count}</p></div>)}
      </div>

      {loading ? <p className="py-8 text-center text-sm text-muted-foreground">{ar ? 'جارٍ التحميل...' : 'Chargement...'}</p> : rows.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">{ar ? 'لم تتم إضافة متاجر بعد. ابدأ بإضافة أول متجر.' : 'Aucun prospect. Ajoutez le premier commerce.'}</div> : (
        <div className="space-y-3">
          {rows.map(row => (
            <article key={row.id} className="space-y-3 rounded-xl border bg-card p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h3 className="font-semibold break-words">{row.business_name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{label(row.business_type, ar)}{row.city ? ` · ${row.city}` : ''}</p>
                  {row.source_url && <a href={row.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary underline"><ExternalLink className="h-3 w-3" />{ar ? 'فتح المصدر' : 'Ouvrir la source'}</a>}
                  {row.public_contact && <p className="mt-1 text-xs text-muted-foreground">{label(row.contact_channel, ar)}: {row.public_contact}</p>}
                </div>
                <Button type="button" size="icon" variant="ghost" aria-label={ar ? 'حذف المتجر' : 'Supprimer'} onClick={() => void removeProspect(row)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="space-y-1 text-xs"><span>{ar ? 'التواصل' : 'Prospection'}</span><select value={row.outreach_status} onChange={e => void updateField(row.id, 'outreach_status', e.target.value)} className="h-9 w-full rounded-md border bg-background px-2">{outreachStatuses.map(value => <option key={value} value={value}>{label(value, ar)}</option>)}</select></label>
                <label className="space-y-1 text-xs"><span>{ar ? 'الموافقة' : 'Consentement'}</span><select value={row.consent_status} onChange={e => void updateField(row.id, 'consent_status', e.target.value)} className="h-9 w-full rounded-md border bg-background px-2">{consentStatuses.map(value => <option key={value} value={value}>{label(value, ar)}</option>)}</select></label>
                <label className="space-y-1 text-xs"><span>{ar ? 'المعاينة' : 'Aperçu'}</span><select value={row.preview_status} onChange={e => void updateField(row.id, 'preview_status', e.target.value)} className="h-9 w-full rounded-md border bg-background px-2">{previewStatuses.map(value => <option key={value} value={value}>{label(value, ar)}</option>)}</select></label>
              </div>
              {row.notes && <p className="whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">{row.notes}</p>}
              <div className="rounded-lg border p-3 space-y-2">
                <label className="block space-y-1 text-xs">
                  <span>{ar ? 'صفحة المتجر الموجودة التي ستُربط بصاحب النشاط' : 'Boutique existante à associer au propriétaire'}</span>
                  <select value={row.linked_store_id || ''} onChange={e => void linkStore(row, e.target.value)} disabled={!!row.invited_user_id || ['invited','active'].includes(row.account_status || '')} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="">{ar ? 'إنشاء صفحة جديدة عند الدعوة' : 'Créer une nouvelle boutique lors de l’invitation'}</option>
                    {unownedStores.map(store => <option key={store.id} value={store.id}>{store.name_ar || store.name_fr || store.id} · {store.status || '—'}</option>)}
                  </select>
                </label>
                <p className="text-[11px] text-muted-foreground">{ar ? 'تظهر هنا الصفحات التي لا مالك لها فقط. لا يتم نقل ملكية صفحة مرتبطة بحساب آخر.' : 'Seules les boutiques sans propriétaire sont proposées. Une boutique déjà attribuée ne peut pas être transférée.'}</p>
              </div>
              <MerchantCatalogCandidates prospect={row} language={language} />
              <MerchantOwnerInvite prospectId={row.id} businessName={row.business_name} ownerEmail={row.owner_email} ownerPhone={row.contact_channel === 'whatsapp' || row.contact_channel === 'phone' ? row.public_contact : null} accountStatus={row.account_status} consentStatus={row.consent_status} language={language} />
              <div className="flex flex-wrap items-center gap-2 text-xs"><Badge variant="secondary">{label(row.outreach_status, ar)}</Badge><Badge variant={row.consent_status === 'granted' ? 'default' : 'outline'}>{label(row.consent_status, ar)}</Badge><Badge variant="outline">{label(row.preview_status, ar)}</Badge><Badge variant={row.account_status === 'active' ? 'default' : 'outline'}>{ar ? 'الحساب: ' : 'Compte : '}{row.account_status || 'not_invited'}</Badge><span className="text-muted-foreground">{new Date(row.created_at).toLocaleDateString(ar ? 'ar-MA' : 'fr-MA')}</span></div>
            </article>
          ))}
        </div>
      )}
      <p className="rounded-lg bg-muted/40 p-3 text-xs leading-6 text-muted-foreground">
        {ar
          ? 'تنبيه: هذه المرحلة تسجل بيانات الاستقطاب والحقوق والموافقات فقط. لا تُنشئ صفحة معاينة عامة ولا تنشر أي منتج تلقائياً. يجب التحقق من حقوق الصور والمحتوى والحصول على موافقة صاحب النشاط قبل النشر.'
          : 'Cette étape gère uniquement les prospects, les droits et les consentements. Aucun aperçu public ni publication automatique : vérifiez les droits sur les contenus et obtenez l’accord du commerce avant publication.'}
      </p>
    </section>
  );
}
