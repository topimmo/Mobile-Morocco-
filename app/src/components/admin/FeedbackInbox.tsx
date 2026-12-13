import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

type Feedback = { id: string; email: string | null; category: string; message: string; page_url: string | null; status: string; created_at: string };
const categoryLabels: Record<string, string> = { account: 'التسجيل والحساب', listing: 'الإعلانات والمنتجات', images: 'الصور والملفات', messages: 'الرسائل', notifications: 'الإشعارات', mobile_design: 'الهاتف والتصميم', payments: 'الدفع والاشتراكات', other: 'أخرى' };

export function FeedbackInbox() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase.from('user_feedback').select('id,email,category,message,page_url,status,created_at').order('created_at', { ascending: false }).limit(200);
    if (queryError) setError('تعذر تحميل الملاحظات. تحقق من تطبيق ترحيل قاعدة البيانات وصلاحيات الإدارة.');
    else { setItems((data || []) as Feedback[]); setError(''); }
    setLoading(false);
  };

  useEffect(() => { void load(); }, []);

  const updateStatus = async (id: string, status: string) => {
    const { error: updateError } = await supabase.from('user_feedback').update({ status, updated_at: new Date().toISOString() }).eq('id', id);
    if (updateError) setError('تعذر تحديث حالة الملاحظة.');
    else await load();
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex items-center justify-between"><p className="text-sm text-muted-foreground">آخر 200 ملاحظة مرسلة من الزوار والمستخدمين</p><Button variant="outline" size="sm" onClick={() => void load()}>تحديث</Button></div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">جارٍ تحميل الملاحظات...</p> : items.length === 0 ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">لا توجد ملاحظات بعد.</p> : items.map((item) => (
        <article key={item.id} className="rounded-xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-semibold">{categoryLabels[item.category] || item.category}</span>
            <span className="rounded-full bg-muted px-3 py-1 text-xs">{item.status === 'new' ? 'جديدة' : item.status === 'in_progress' ? 'قيد المعالجة' : 'تم الحل'}</span>
          </div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{item.message}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{item.email || 'بدون بريد'} · {new Date(item.created_at).toLocaleString('ar-MA')}</span>
            {item.page_url && <a href={item.page_url} target="_blank" rel="noreferrer" className="underline">الصفحة التي ظهرت فيها المشكلة</a>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => void updateStatus(item.id, 'in_progress')}>قيد المعالجة</Button>
            <Button size="sm" onClick={() => void updateStatus(item.id, 'resolved')}>تم الحل</Button>
            <Button size="sm" variant="ghost" onClick={() => void updateStatus(item.id, 'new')}>إعادة فتح</Button>
          </div>
        </article>
      ))}
    </div>
  );
}
