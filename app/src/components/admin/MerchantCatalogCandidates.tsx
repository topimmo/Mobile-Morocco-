import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, ExternalLink, Link2, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/components/ui/use-toast';

type RightsStatus = 'unknown' | 'licensed' | 'permission_granted' | 'public_domain' | 'public_source_reference' | 'original_copy' | 'not_reusable';
type CandidateType = 'item' | 'repair_service' | 'store' | 'repair_shop';
interface Prospect {
  id: string;
  public_contact?: string | null;
  business_name: string;
  consent_status: string;
  preview_status: string;
  preview_expires_at?: string | null;
}
interface Candidate {
  id: string;
  candidate_type: CandidateType;
  source_url: string;
  source_name: string | null;
  source_rights_status: RightsStatus;
  candidate_data: Record<string, unknown>;
  review_status: string;
  media_manifest?: Array<{ url?: string; rights_status?: string; rights_evidence?: string }> | null;
  created_at: string;
}
interface Props { prospect: Prospect; language: 'ar' | 'fr' }

const permittedContentRights = ['licensed', 'permission_granted', 'public_domain', 'public_source_reference', 'original_copy'];
const permittedMediaRights = ['licensed', 'permission_granted', 'public_domain'];
const labels = (ar: boolean) => ({
  title: ar ? 'عناصر المعاينة' : 'Éléments de l’aperçu',
  add: ar ? 'إضافة منتج أو خدمة' : 'Ajouter un produit ou service',
  type: ar ? 'نوع العنصر' : 'Type',
  item: ar ? 'منتج' : 'Produit',
  service: ar ? 'خدمة إصلاح' : 'Service de réparation',
  store: ar ? 'متجر' : 'Magasin',
  repair: ar ? 'محل إصلاح' : 'Atelier',
  source: ar ? 'رابط المصدر الداخلي' : 'URL source interne',
  sourceName: ar ? 'اسم المصدر' : 'Nom de la source',
  itemTitle: ar ? 'اسم المنتج أو الخدمة' : 'Nom du produit ou service',
  description: ar ? 'الوصف' : 'Description',
  price: ar ? 'السعر (اختياري)' : 'Prix (facultatif)',
  city: ar ? 'المدينة' : 'Ville',
  brand: ar ? 'العلامة التجارية' : 'Marque',
  model: ar ? 'الموديل' : 'Modèle',
  condition: ar ? 'الحالة' : 'État',
  specs: ar ? 'المواصفات التقنية' : 'Caractéristiques techniques',
  image: ar ? 'رابط صورة مصرح باستخدامها (اختياري)' : 'URL d’une image autorisée (facultatif)',
  rights: ar ? 'حالة حقوق المحتوى والصور' : 'Droits sur le contenu et les images',
  unknown: ar ? 'لم يتم التحقق بعد' : 'Non vérifiés',
  licensed: ar ? 'مرخصة' : 'Sous licence',
  permission_granted: ar ? 'إذن صريح من صاحب المحتوى' : 'Autorisation explicite du propriétaire',
  public_domain: ar ? 'ملك عام' : 'Domaine public',
  public_source_reference: ar ? 'مرجع من مصدر عام (للمعاينة النصية فقط)' : 'Référence publique (texte uniquement)',
  original_copy: ar ? 'صياغة أصلية للمعلومات (للمعاينة النصية فقط)' : 'Texte original reformulé (texte uniquement)',
  not_reusable: ar ? 'غير مسموح بإعادة الاستخدام' : 'Réutilisation interdite',
  save: ar ? 'حفظ العنصر' : 'Enregistrer',
  loading: ar ? 'جارٍ التحميل...' : 'Chargement...',
  noItems: ar ? 'لم تتم إضافة عناصر بعد.' : 'Aucun élément ajouté.',
  preview: ar ? 'إنشاء رابط المعاينة' : 'Créer le lien d’aperçu',
  copy: ar ? 'نسخ الرابط' : 'Copier le lien',
  expires: ar ? 'ينتهي الرابط بعد 7 أيام.' : 'Le lien expire dans 7 jours.',
  blocked: ar ? 'لا يمكن إنشاء معاينة بعد رفض المشاركة أو سحب الموافقة.' : 'Aperçu bloqué après refus ou retrait du consentement.',
  rightsNotice: ar ? 'لا تُعرض الصور في المعاينة إلا إذا كانت مرخصة أو حصلنا على إذن صريح أو كانت ملكاً عاماً.' : 'Les images ne sont affichées que si elles sont sous licence, autorisées explicitement ou dans le domaine public.',
  ready: ar ? 'جاهز للمعاينة' : 'Prêt pour aperçu',
  readinessBlocked: ar ? 'لا ترسل الدعوة بعد: أضف منتجاً أو خدمة حقيقية واحدة على الأقل مع صورة مصرح بها وإثبات حقوقها، ثم أنشئ المعاينة.' : 'N’envoyez pas encore l’invitation : ajoutez au moins un vrai produit ou service avec une image autorisée et une preuve de droits, puis créez l’aperçu.',
  review: ar ? 'يحتاج التحقق من الحقوق' : 'Droits à vérifier',
  remove: ar ? 'حذف' : 'Supprimer',
});

function makeToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  bytes.forEach(byte => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}
async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

export function MerchantCatalogCandidates({ prospect, language }: Props) {
  const ar = language === 'ar';
  const t = labels(ar);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<CandidateType>('item');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceName, setSourceName] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [city, setCity] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [condition, setCondition] = useState('');
  const [specs, setSpecs] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [rights, setRights] = useState<RightsStatus>('unknown');
  const [rightsNotes, setRightsNotes] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('catalog_import_candidates')
      .select('id,candidate_type,source_url,source_name,source_rights_status,candidate_data,media_manifest,review_status,created_at')
      .eq('prospect_id', prospect.id)
      .order('created_at', { ascending: false });
    if (error) {
      toast({ title: ar ? 'تعذر تحميل عناصر المتجر' : 'Impossible de charger les éléments', description: error.message, variant: 'destructive' });
      setRows([]);
    } else setRows((data || []) as unknown as Candidate[]);
    setLoading(false);
  }, [prospect.id, ar]);

  useEffect(() => { void load(); }, [load]);

  const addCandidate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (itemTitle.trim().length < 2 || !sourceUrl.trim()) return;
    if (permittedContentRights.includes(rights) && rightsNotes.trim().length < 8) {
      toast({ title: ar ? 'أضف مرجعاً أو إثباتاً لحقوق المحتوى قبل اعتماده للمعاينة' : 'Ajoutez une preuve des droits avant de valider l’aperçu', variant: 'destructive' });
      return;
    }
    setSaving(true);
    const { data: auth } = await supabase.auth.getUser();
    const candidateData: Record<string, unknown> = {
      title: itemTitle.trim(),
      description: description.trim(),
      price: price.trim() ? Number(price) : null,
      currency: 'MAD',
      city: city.trim() || null,
      brand: brand.trim() || null,
      model: model.trim() || null,
      condition: condition.trim() || null,
      specifications: specs.trim() || null,
    };
    const mediaManifest = imageUrl.trim() && permittedMediaRights.includes(rights)
      ? [{ url: imageUrl.trim(), alt: itemTitle.trim(), rights_status: rights, rights_evidence: rightsNotes.trim() }]
      : [];
    const reviewStatus = permittedContentRights.includes(rights) ? 'ready_for_preview' : 'needs_review';
    const { error } = await supabase.from('catalog_import_candidates').insert({
      prospect_id: prospect.id,
      candidate_type: kind,
      source_url: sourceUrl.trim(),
      source_name: sourceName.trim() || null,
      source_rights_status: rights,
      source_rights_notes: rightsNotes.trim() || null,
      candidate_data: candidateData as never,
      media_manifest: mediaManifest as never,
      consent_required: true,
      consent_status: 'unknown',
      review_status: reviewStatus,
      created_by: auth.user?.id || null,
    });
    setSaving(false);
    if (error) {
      toast({ title: ar ? 'تعذر حفظ العنصر' : 'Impossible d’enregistrer', description: error.message, variant: 'destructive' });
      return;
    }
    setItemTitle(''); setDescription(''); setPrice(''); setBrand(''); setModel(''); setCondition('');
    setSpecs(''); setImageUrl(''); setSourceUrl(''); setSourceName(''); setRights('unknown'); setRightsNotes('');
    setShowForm(false);
    await load();
  };

  const readyForOwnerPreview = rows.some(row =>
    ['ready_for_preview', 'approved'].includes(row.review_status) &&
    permittedContentRights.includes(row.source_rights_status) &&
    Array.isArray(row.media_manifest) && row.media_manifest.some(media =>
      typeof media.url === 'string' && media.url.startsWith('https://') &&
      permittedMediaRights.includes(String(media.rights_status)) &&
      typeof media.rights_evidence === 'string' && media.rights_evidence.trim().length >= 8
    )
  );

  const createPreview = async () => {
    const whatsappNumber = (prospect.public_contact || '').replace(/\\D/g, '').replace(/^0/, '212');
    const whatsappWindow = whatsappNumber ? window.open('about:blank', '_blank') : null;
    if (!readyForOwnerPreview) {
      if (whatsappWindow) whatsappWindow.close();
      toast({ title: t.readinessBlocked, variant: 'destructive' }); return;
    }
    if (['declined', 'withdrawn'].includes(prospect.consent_status)) {
      if (whatsappWindow) whatsappWindow.close();
      toast({ title: t.blocked, variant: 'destructive' }); return;
    }
    // A private merchant preview may show the verified business profile even when no catalog items are ready.
    // The preview Edge Function independently filters out every item without verified content rights,
    // so removing this UI gate does not expose unapproved products or images.
    const token = makeToken();
    const tokenHash = await hashToken(token);
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from('merchant_prospects').update({
      preview_token_hash: tokenHash,
      preview_expires_at: expiresAt,
      preview_shared_at: new Date().toISOString(),
      preview_status: 'shared',
      consent_status: prospect.consent_status === 'unknown' ? 'requested' : prospect.consent_status,
    }).eq('id', prospect.id);
    if (error) {
      if (whatsappWindow) whatsappWindow.close();
      toast({ title: ar ? 'تعذر إنشاء رابط المعاينة' : 'Impossible de créer le lien', description: error.message, variant: 'destructive' });
      return;
    }
    const url = `${window.location.origin}/merchant-preview?token=${encodeURIComponent(token)}`;
    setPreviewUrl(url);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // The link remains visible below if clipboard access is unavailable.
    }
    if (whatsappWindow && whatsappNumber) {
      const message = ar
        ? `السلام عليكم، هذه معاينة صفحة نشاطكم على Mobile Morocco. يمكنكم مراجعة اسم المحل والمنتجات والصور، ثم تسجيل الموافقة أو الرفض مباشرة من الرابط التالي: ${url}`
        : `Bonjour, voici l’aperçu de votre commerce sur Mobile Morocco. Vérifiez le nom, les produits et les photos, puis confirmez votre accord ou refus directement ici : ${url}`;
      whatsappWindow.location.href = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
      toast({ title: ar ? 'تم إنشاء الرابط وفتح واتساب برسالة المعاينة' : 'Lien créé, WhatsApp ouvert avec le message' });
    } else {
      toast({
        title: ar ? 'تم إنشاء رابط المعاينة' : 'Lien d’aperçu créé',
        description: ar ? 'أضف رقم واتساب للمحل في بيانات التواصل، أو انسخ الرابط الظاهر أدناه وأرسله يدوياً.' : 'Ajoutez le numéro WhatsApp du commerce ou copiez le lien affiché ci-dessous.',
      });
    }
  };

  const removeCandidate = async (candidateId: string) => {
    if (!window.confirm(ar ? 'حذف هذا العنصر من المعاينة؟' : 'Supprimer cet élément de l’aperçu ?')) return;
    const { error } = await supabase.from('catalog_import_candidates').delete().eq('id', candidateId);
    if (error) toast({ title: t.remove, description: error.message, variant: 'destructive' });
    else await load();
  };

  return (
    <div className="space-y-3 rounded-xl bg-muted/30 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h4 className="text-sm font-semibold">{t.title} ({rows.length})</h4><p className="mt-1 text-xs text-muted-foreground">{t.rightsNotice}</p></div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className="mr-1 h-3 w-3" />{ar ? 'تحديث' : 'Actualiser'}</Button>
          <Button type="button" size="sm" onClick={() => setShowForm(value => !value)}><Plus className="mr-1 h-3 w-3" />{t.add}</Button>
        </div>
      </div>

      {showForm && <form onSubmit={addCandidate} className="grid grid-cols-1 gap-2 rounded-lg border bg-card p-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs"><span>{t.type}</span><select value={kind} onChange={e => setKind(e.target.value as CandidateType)} className="h-9 w-full rounded-md border bg-background px-2"><option value="item">{t.item}</option><option value="repair_service">{t.service}</option><option value="store">{t.store}</option><option value="repair_shop">{t.repair}</option></select></label>
        <label className="space-y-1 text-xs"><span>{t.itemTitle} *</span><input required value={itemTitle} onChange={e => setItemTitle(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.source} *</span><input required type="url" value={sourceUrl} onChange={e => setSourceUrl(e.target.value)} placeholder="https://" className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.sourceName}</span><input value={sourceName} onChange={e => setSourceName(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.price}</span><input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.city}</span><input value={city} onChange={e => setCity(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.brand}</span><input value={brand} onChange={e => setBrand(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.model}</span><input value={model} onChange={e => setModel(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs"><span>{t.condition}</span><input value={condition} onChange={e => setCondition(e.target.value)} className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <label className="space-y-1 text-xs sm:col-span-2"><span>{t.description}</span><textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} className="w-full rounded-md border bg-background px-2 py-2" /></label>
        <label className="space-y-1 text-xs sm:col-span-2"><span>{t.specs}</span><textarea rows={2} value={specs} onChange={e => setSpecs(e.target.value)} className="w-full rounded-md border bg-background px-2 py-2" /></label>
        <label className="space-y-1 text-xs sm:col-span-2"><span>{t.rights}</span><select value={rights} onChange={e => setRights(e.target.value as RightsStatus)} className="h-9 w-full rounded-md border bg-background px-2">{(['unknown','licensed','permission_granted','public_domain','public_source_reference','original_copy','not_reusable'] as RightsStatus[]).map(value => <option key={value} value={value}>{t[value]}</option>)}</select></label>
        <label className="space-y-1 text-xs sm:col-span-2"><span>{ar ? 'مرجع أو إثبات الحقوق (داخلي)' : 'Référence/preuve des droits (interne)'}</span><textarea rows={2} value={rightsNotes} onChange={e => setRightsNotes(e.target.value)} className="w-full rounded-md border bg-background px-2 py-2" placeholder={ar ? 'مثال: رابط ترخيص الصورة أو تاريخ موافقة التاجر...' : 'Ex. lien de licence ou date de l’autorisation...'} /></label>
        <label className="space-y-1 text-xs sm:col-span-2"><span>{t.image}</span><input type="url" value={imageUrl} onChange={e => setImageUrl(e.target.value)} placeholder="https://" className="h-9 w-full rounded-md border bg-background px-2" /></label>
        <div className="flex items-center gap-2 sm:col-span-2"><Button type="submit" disabled={saving}>{saving ? t.loading : t.save}</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>{ar ? 'إلغاء' : 'Annuler'}</Button></div>
      </form>}

      {loading ? <p className="py-3 text-center text-xs text-muted-foreground">{t.loading}</p> : rows.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">{t.noItems}</p> : (
        <div className="space-y-2">{rows.map(row => <div key={row.id} className="flex flex-col gap-2 rounded-lg border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0"><p className="break-words text-sm font-medium">{String(row.candidate_data.title || row.candidate_data.name || row.candidate_type)}</p><p className="mt-1 break-all text-xs text-muted-foreground">{row.source_name || row.source_url}</p></div>
          <div className="flex items-center gap-2"><Badge variant={row.review_status === 'ready_for_preview' ? 'default' : 'outline'}>{row.review_status === 'ready_for_preview' ? t.ready : t.review}</Badge><Button type="button" size="sm" variant="ghost" onClick={() => void removeCandidate(row.id)}>{t.remove}</Button></div>
        </div>)}</div>
      )}

      <div className="space-y-2 border-t pt-3">
        <Button type="button" size="sm" disabled={loading || !readyForOwnerPreview || ['declined','withdrawn'].includes(prospect.consent_status)} onClick={() => void createPreview()}><Link2 className="mr-2 h-4 w-4" />{prospect.public_contact ? (ar ? 'إنشاء الرابط وإرساله عبر WhatsApp' : 'Créer le lien et envoyer sur WhatsApp') : t.preview}</Button>
        {!prospect.public_contact && <p className="text-xs text-amber-700">{ar ? 'لا يوجد رقم واتساب لهذا المحل. أضف الرقم في خانة «وسيلة التواصل المنشورة» أعلى بيانات المحل، ثم أنشئ الرابط لإرساله مباشرة.' : 'Aucun numéro WhatsApp. Ajoutez-le dans « Contact public » pour envoyer directement le lien.'}</p>}
        {!readyForOwnerPreview && <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-6 text-amber-900">{t.readinessBlocked}</p>}
        <p className="text-xs text-muted-foreground">{t.expires}</p>
        {previewUrl && <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row"><input readOnly value={previewUrl} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-xs" /><Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(previewUrl)}><Copy className="mr-1 h-3 w-3" />{t.copy}</Button><a href={previewUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1 text-xs text-primary underline"><ExternalLink className="h-3 w-3" />{ar ? 'فتح' : 'Ouvrir'}</a></div>
          {prospect.public_contact && <a className="inline-flex h-9 items-center rounded-md bg-green-700 px-3 text-xs font-medium text-white" target="_blank" rel="noreferrer" href={`https://wa.me/${prospect.public_contact.replace(/\D/g, '').replace(/^0/, '212')}?text=${encodeURIComponent(ar ? `السلام عليكم، هذه معاينة صفحة نشاطكم على Mobile Morocco. يرجى مراجعة المعلومات والصور وإخبارنا بالموافقة أو الرفض عبر الرابط: ${previewUrl}` : `Bonjour, voici l’aperçu de votre commerce sur Mobile Morocco. Merci de vérifier les informations et images puis de confirmer votre accord ou refus via ce lien : ${previewUrl}`)}`}>{ar ? 'إرسال رابط المعاينة عبر WhatsApp' : 'Envoyer l’aperçu par WhatsApp'}</a>}
        </div>}
      </div>
    </div>
  );
}
