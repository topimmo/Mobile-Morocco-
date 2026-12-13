import { useEffect, useState } from 'react';

const LAUNCH_AT = new Date('2027-03-13T00:00:00+01:00').getTime();

function getRemaining() {
  const distance = Math.max(0, LAUNCH_AT - Date.now());
  return {
    days: Math.floor(distance / 86400000),
    hours: Math.floor((distance % 86400000) / 3600000),
    minutes: Math.floor((distance % 3600000) / 60000),
    seconds: Math.floor((distance % 60000) / 1000),
    finished: distance <= 0,
  };
}

export function LaunchCountdown() {
  const [remaining, setRemaining] = useState(getRemaining);

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(getRemaining()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const units = [
    { value: remaining.days, label: 'يوم' },
    { value: remaining.hours, label: 'ساعة' },
    { value: remaining.minutes, label: 'دقيقة' },
    { value: remaining.seconds, label: 'ثانية' },
  ];

  return (
    <section dir="rtl" aria-label="العد التنازلي لإطلاق Mobile Morocco" className="relative overflow-hidden rounded-3xl bg-[#102D50] px-5 py-8 text-white shadow-xl sm:px-8">
      <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#D65B2A]/30 blur-3xl" />
      <div className="relative mx-auto max-w-3xl text-center">
        <p className="mb-2 text-sm font-semibold tracking-wide text-[#FFC857]">العد التنازلي للإطلاق الرسمي</p>
        <h2 className="text-2xl font-black sm:text-3xl">Mobile Morocco قريباً!</h2>
        <p className="mt-2 text-sm text-white/75">نستعد لإطلاق المنصة رسمياً يوم 13 مارس 2027</p>
        {remaining.finished ? (
          <p className="mt-6 rounded-xl bg-emerald-500/20 px-4 py-4 text-lg font-bold">بدأ الإطلاق الرسمي! مرحباً بكم.</p>
        ) : (
          <div className="mt-6 grid grid-cols-4 gap-2 sm:gap-4">
            {units.map((unit) => (
              <div key={unit.label} className="rounded-2xl border border-white/15 bg-white/10 px-2 py-4 backdrop-blur">
                <div className="font-mono text-3xl font-black tabular-nums sm:text-4xl">{String(unit.value).padStart(2, '0')}</div>
                <div className="mt-1 text-xs text-white/70">{unit.label}</div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-5 text-xs text-white/60">التاريخ المحدد قابل للتعديل من إعدادات الإطلاق قبل الإعلان النهائي.</p>
      </div>
    </section>
  );
}
