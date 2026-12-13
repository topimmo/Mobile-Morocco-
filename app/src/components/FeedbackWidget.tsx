import { FormEvent, useState } from 'react';
import { MessageSquareText, Send, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';

const categories = [
  ['account', 'التسجيل أو الحساب'],
  ['listing', 'نشر إعلان أو منتج'],
  ['images', 'الصور ورفع الملفات'],
  ['messages', 'الرسائل والتواصل'],
  ['notifications', 'الإشعارات'],
  ['mobile_design', 'الهاتف والتصميم'],
  ['payments', 'الدفع والاشتراكات'],
  ['other', 'اقتراح أو مشكلة أخرى'],
] as const;

export function FeedbackWidget() {
  const { user } = useAuth();
  const [category, setCategory] = useState('other');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState(user?.email || '');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (message.trim().length < 10) {
      setError('يرجى كتابة وصف لا يقل عن 10 أحرف.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: insertError } = await supabase.from('user_feedback').insert({
      user_id: user?.id ?? null,
      email: email.trim() || null,
      category,
      message: message.trim(),
      page_url: window.location.href,
    });
    setBusy(false);
    if (insertError) {
      setError('تعذر إرسال الملاحظة حالياً. حاول مرة أخرى لاحقاً.');
      return;
    }
    setSent(true);
    setMessage('');
  };

  return (
    <section id="user-feedback" dir="rtl" className="container mx-auto px-4 py-10">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E7E2D9] bg-white p-5 shadow-sm sm:p-7">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D65B2A]/10 text-[#D65B2A]"><MessageSquareText className="h-5 w-5" /></div>
          <div>
            <h2 className="text-xl font-bold text-[#17212B]">رأيك يساعدنا على تحسين Mobile Morocco</h2>
            <p className="mt-1 text-sm text-[#71808D]">أخبرنا عن أي مشكلة أو اقتراح واجهك أثناء الاستخدام.</p>
          </div>
        </div>
        {sent ? (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 p-4 text-emerald-800"><CheckCircle2 className="h-5 w-5" /> شكراً! تم إرسال ملاحظتك إلى فريق Mobile Morocco.</div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="feedback-category" className="mb-1.5 block text-sm font-semibold text-[#17212B]">نوع الملاحظة</label>
              <select id="feedback-category" value={category} onChange={(e) => setCategory(e.target.value)} className="h-11 w-full rounded-lg border border-[#D9D3C9] bg-white px-3 text-sm text-[#17212B]">
                {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="feedback-message" className="mb-1.5 block text-sm font-semibold text-[#17212B]">اشرح المشكلة أو اقتراحك</label>
              <textarea id="feedback-message" required minLength={10} maxLength={3000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="ماذا حدث؟ وما الخطوة التي كنت تقوم بها؟" className="w-full rounded-lg border border-[#D9D3C9] bg-white p-3 text-sm text-[#17212B] outline-none focus:border-[#D65B2A]" />
            </div>
            <div>
              <label htmlFor="feedback-email" className="mb-1.5 block text-sm font-semibold text-[#17212B]">البريد الإلكتروني (اختياري للرد عليك)</label>
              <input id="feedback-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className="h-11 w-full rounded-lg border border-[#D9D3C9] bg-white px-3 text-sm text-[#17212B]" />
            </div>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full bg-[#D65B2A] text-white hover:bg-[#B94A20] sm:w-auto"><Send className="ml-2 h-4 w-4" />{busy ? 'جارٍ الإرسال...' : 'إرسال الملاحظة'}</Button>
          </form>
        )}
      </div>
    </section>
  );
}
