import { Headset, Mail, ShieldCheck, Store } from 'lucide-react';

const supportEmail = 'info@mobilemorocco.com';

const supportTopics = [
  {
    icon: ShieldCheck,
    title: 'الحساب والتسجيل',
    description: 'مساعدة في إنشاء الحساب أو تسجيل الدخول.',
    subject: 'مساعدة بخصوص الحساب',
  },
  {
    icon: Store,
    title: 'المتاجر والمنتجات',
    description: 'مساعدة في عرض متجر أو إضافة منتج وإدارته.',
    subject: 'مساعدة بخصوص المتاجر والمنتجات',
  },
  {
    icon: Headset,
    title: 'مشكلة تقنية',
    description: 'أبلغنا عن خلل واجهك أثناء استخدام الموقع.',
    subject: 'الإبلاغ عن مشكلة تقنية',
  },
] as const;

export function FeedbackWidget() {
  return (
    <section id="help-support" dir="rtl" className="container mx-auto px-4 py-10">
      <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white shadow-sm">
        <div className="bg-gradient-to-l from-[#D65B2A]/10 to-white p-5 sm:p-7">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#D65B2A]/10 text-[#D65B2A]">
              <Headset className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#17212B]">مركز المساعدة والدعم</h2>
              <p className="mt-1 text-sm text-[#71808D]">نحن هنا لمساعدتك في استخدام Mobile Morocco.</p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-7">
          {supportTopics.map(({ icon: Icon, title, description, subject }) => (
            <a
              key={title}
              href={`mailto:${supportEmail}?subject=${encodeURIComponent(subject)}`}
              className="group rounded-xl border border-[#E7E2D9] p-4 transition-colors hover:border-[#D65B2A] hover:bg-[#D65B2A]/5 focus:outline-none focus:ring-2 focus:ring-[#D65B2A] focus:ring-offset-2"
            >
              <Icon className="mb-3 h-5 w-5 text-[#D65B2A]" />
              <h3 className="font-semibold text-[#17212B]">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-[#71808D]">{description}</p>
              <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-[#D65B2A]">
                تواصل بشأن هذا الموضوع <Mail className="h-4 w-4" />
              </span>
            </a>
          ))}
        </div>

        <div className="flex flex-col gap-2 border-t border-[#E7E2D9] px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <p className="text-[#71808D]">للاستفسارات العامة، راسل فريق Mobile Morocco.</p>
          <a href={`mailto:${supportEmail}`} className="font-semibold text-[#D65B2A] hover:underline">
            {supportEmail}
          </a>
        </div>
      </div>
    </section>
  );
}
