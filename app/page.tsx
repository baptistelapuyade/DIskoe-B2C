import { t } from "@/lib/i18n";
import { getLang } from "@/lib/i18n/server";

// Placeholder start page: what `/` shows is not decided yet (no Figma frame).
export default async function Home() {
  const lang = await getLang();

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center px-6 py-16">
      <section className="border-border w-full border-y py-12">
        <p className="text-muted-foreground mb-4 text-sm font-medium tracking-[0.16em] uppercase">
          {t(lang, "Z37.home.eyebrow")}
        </p>
        <h1 className="max-w-3xl text-4xl leading-tight font-bold tracking-tight sm:text-6xl">
          {t(lang, "Z37.home.title")}
        </h1>
        <p className="text-muted-foreground mt-6 max-w-2xl text-lg leading-8">
          {t(lang, "Z37.home.lead")}
        </p>
      </section>
    </main>
  );
}
