import { cookies } from "next/headers";
import { CheckApp } from "@/components/CheckApp";
import type { Lang } from "@/lib/types";

export default async function Home() {
  const jar = await cookies();
  const lang: Lang = jar.get("ca_lang")?.value === "pcm" ? "pcm" : "en";
  return <CheckApp initialLang={lang} botUsername={process.env.NEXT_PUBLIC_TELEGRAM_BOT || undefined} />;
}
