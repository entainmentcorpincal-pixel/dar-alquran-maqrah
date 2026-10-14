import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, CalendarCheck, HeartHandshake, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import logoAsset from "@/assets/dar-alquran-logo.svg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "دار القرآن الكريم — إدارة الحلقات القرآنية" },
      { name: "description", content: "سجّل الحضور والتسميع في ثوانٍ، وتابع إنجاز الطلاب مع أوليائهم في منصة عربية بسيطة." },
      { property: "og:title", content: "دار القرآن الكريم — إدارة الحلقات القرآنية" },
      { property: "og:description", content: "حضور وتسميع ومتابعة أولياء في منصة عربية بسيطة للمدارس القرآنية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  { icon: CalendarCheck, t: "حضور في أقل من دقيقة", d: "الكل حاضر بنقرة، ثم عدّل الاستثناءات." },
  { icon: BookOpen, t: "تسميع السبق والسبقي والمنزل", d: "السورة والآيات والأخطاء والتقدير في ثلاث نقرات." },
  { icon: HeartHandshake, t: "الولي يرى فوراً", d: "إنجاز ابنه اليومي وحضوره لحظة تسجيلها." },
  { icon: ShieldCheck, t: "خصوصية كل مدرسة", d: "بيانات كل مدرسة معزولة تماماً، بلا إعلانات." },
];

function Index() {
  return (
    <div className="min-h-screen">
      <section className="bg-hero pattern-star px-6 pb-16 pt-10 text-primary-foreground">
        <div className="mx-auto max-w-3xl">
          <img src={logoAsset.url} alt="شعار دار القرآن الكريم" className="h-28 w-28 rounded-full bg-card object-contain p-1 shadow-soft" />
          <p className="mt-6 font-quran text-accent text-xl">خَيْرُكُمْ مَنْ تَعَلَّمَ الْقُرْآنَ وَعَلَّمَهُ</p>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">دار القرآن الكريم</h1>
          <p className="mt-4 max-w-xl text-lg opacity-90">منصة بسيطة لإدارة الحلقات القرآنية: الحضور والتسميع ومتابعة الأولياء، مصمّمة للمحفّظ أولاً.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="bg-accent text-accent-foreground hover:bg-accent/90 text-base font-bold">
              <Link to="/dashboard">ابدأ الآن</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 text-base">
              <Link to="/auth">تسجيل الدخول</Link>
            </Button>
          </div>
        </div>
      </section>
      <section className="mx-auto -mt-8 grid max-w-3xl gap-3 px-4 pb-16 sm:grid-cols-2">
        {features.map((f) => (
          <div key={f.t} className="rounded-2xl border bg-card p-5 shadow-soft">
            <f.icon className="h-7 w-7 text-primary" />
            <h3 className="mt-3 text-lg font-bold">{f.t}</h3>
            <p className="mt-1 text-muted-foreground">{f.d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
