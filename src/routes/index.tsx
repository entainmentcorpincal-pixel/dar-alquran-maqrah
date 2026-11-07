import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { BadgeCheck, BookOpen, CalendarCheck, FileText, GraduationCap, HeartHandshake, Mic, ScrollText, ShieldCheck, Sprout, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import logoAsset from "@/assets/dar-alquran-logo.svg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "دار القرآن الكريم — إدارة الحلقات القرآنية" },
      { name: "description", content: "مدرسة قرآنية مجانية: حلقات الحفظ والتجويد والإجازة، مع منصة لمتابعة الحضور والتسميع والتحقق من الشهادات." },
      { property: "og:title", content: "دار القرآن الكريم — إدارة الحلقات القرآنية" },
      { property: "og:description", content: "حلقات حفظ وتجويد وإجازة مجانية، ومتابعة رقمية للأولياء." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const programs = [
  { icon: Sprout, t: "حلقات البراعم والتلقين", d: "للصغار والمبتدئين: ضبط النطق وحفظ قصار السور." },
  { icon: BookOpen, t: "الحفظ المنهجي والتثبيت", d: "حفظ تراكمي بالسبق والسبقي والمنزل مع خطة مراجعة." },
  { icon: Mic, t: "التجويد ومخارج الحروف", d: "أحكام التلاوة بالروايات المعتمدة كورش وحفص." },
  { icon: ScrollText, t: "الإجازة بالسند المتصل", d: "للطلبة المتقنين، بإشراف مجيزين معتمدين." },
];

const features = [
  { icon: CalendarCheck, t: "حضور في أقل من دقيقة", d: "الكل حاضر بنقرة، ثم عدّل الاستثناءات." },
  { icon: BookOpen, t: "تسميع على المصحف المعتمد", d: "نص مجمع الملك فهد، وتسجيل الخطأ بلمسة على الكلمة." },
  { icon: HeartHandshake, t: "الولي يتابع فوراً", d: "إنجاز ابنه وحضوره وخطة مراجعة أسبوعية." },
  { icon: FileText, t: "تقارير وشهادات PDF", d: "كشوف رسمية وشهادات برمز تحقق QR." },
  { icon: WifiOff, t: "يعمل بدون إنترنت", d: "التسجيلات تُحفظ على الجهاز وتُرسل عند عودة الاتصال." },
  { icon: ShieldCheck, t: "خصوصية تامة", d: "بيانات المدرسة معزولة، بلا إعلانات." },
];

const faq = [
  { q: "هل الدراسة مجانية؟", a: "نعم، التعليم في دار القرآن الكريم مجاني لوجه الله تعالى." },
  { q: "كيف أسجّل ابني؟", a: "اطلب رابط استمارة الانضمام من إدارة المدرسة، وتُملأ دون الحاجة لإنشاء حساب." },
  { q: "كيف أتابع إنجاز ابني؟", a: "بعد قبول الطالب، تسجّل الدخول ببريدك المسجّل لدى المدرسة فتظهر لك صفحة ولي الأمر." },
  { q: "كيف أتحقق من شهادة؟", a: "امسح رمز QR المطبوع على الشهادة أو أدخل رمزها في خانة التحقق أعلاه." },
];

function Index() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  function verify(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim();
    if (c) navigate({ to: "/verify/$code", params: { code: c } });
  }
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-2">
          <a href="#top" className="flex items-center gap-2 font-extrabold text-primary">
            <img src={logoAsset.url} alt="" className="h-9 w-9 rounded-full object-contain" />
            دار القرآن الكريم
          </a>
          <nav className="hidden gap-4 text-sm sm:flex">
            <a href="#programs" className="hover:text-primary">البرامج</a>
            <a href="#verify" className="hover:text-primary">التحقق من الشهادات</a>
            <a href="#faq" className="hover:text-primary">الأسئلة الشائعة</a>
          </nav>
          <Button asChild size="sm" className="font-bold"><Link to="/auth">تسجيل الدخول</Link></Button>
        </div>
      </header>

      <section id="top" className="bg-hero pattern-star px-6 pb-16 pt-10 text-primary-foreground">
        <div className="mx-auto max-w-4xl">
          <img src={logoAsset.url} alt="شعار دار القرآن الكريم" className="h-28 w-28 rounded-full bg-card object-contain p-1 shadow-soft" />
          <span className="mt-5 inline-block rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground">مدرسة قرآنية مجانية ومفتوحة للجميع</span>
          <p className="mt-4 font-quran text-accent text-xl">خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">دار القرآن الكريم</h1>
          <p className="mt-4 max-w-xl text-lg opacity-90">حلقات للحفظ والتجويد والإجازة، ومنصة تربط المحفّظ بولي الأمر يوماً بيوم.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 text-base font-bold">
              <Link to="/dashboard">دخول المنصة</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 text-base">
              <a href="#verify">التحقق من شهادة</a>
            </Button>
          </div>
        </div>
      </section>

      <section id="verify" className="mx-auto -mt-8 max-w-4xl scroll-mt-20 px-4">
        <form onSubmit={verify} className="rounded-2xl border bg-card p-5 shadow-soft">
          <h2 className="flex items-center gap-2 text-lg font-bold"><BadgeCheck className="h-6 w-6 text-primary" /> التحقق من صحة شهادة</h2>
          <p className="mt-1 text-sm text-muted-foreground">أدخل رمز التحقق المطبوع على الشهادة.</p>
          <div className="mt-3 flex gap-2">
            <Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} placeholder="رمز الشهادة" className="h-12" />
            <Button type="submit" className="h-12 px-6 font-bold">تحقّق</Button>
          </div>
        </form>
      </section>

      <section id="programs" className="mx-auto max-w-4xl scroll-mt-20 px-4 pt-12">
        <h2 className="flex items-center gap-2 text-2xl font-extrabold text-primary"><GraduationCap className="h-7 w-7" /> البرامج القرآنية</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {programs.map((f) => (
            <div key={f.t} className="rounded-2xl border bg-card p-5 shadow-soft">
              <f.icon className="h-7 w-7 text-accent" />
              <h3 className="mt-3 text-lg font-bold">{f.t}</h3>
              <p className="mt-1 text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 pt-12">
        <h2 className="text-2xl font-extrabold text-primary">ما تقدّمه المنصة</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {features.map((f) => (
            <div key={f.t} className="rounded-2xl border bg-card p-4">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-2 font-bold">{f.t}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-4xl scroll-mt-20 px-4 py-12">
        <h2 className="text-2xl font-extrabold text-primary">الأسئلة الشائعة</h2>
        <div className="mt-4 space-y-2">
          {faq.map((f) => (
            <details key={f.q} className="rounded-2xl border bg-card p-4">
              <summary className="cursor-pointer font-bold">{f.q}</summary>
              <p className="mt-2 text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className="border-t bg-card px-4 py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} دار القرآن الكريم — جميع الحقوق محفوظة
      </footer>
    </div>
  );
}
