import Link from "next/link";
import { getT } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-16">
      <div className="max-w-sm text-center">
        <p className="text-5xl font-semibold text-zinc-300">404</p>
        <h1 className="mt-3 text-lg font-semibold text-zinc-900">{t.notFound.title}</h1>
        <p className="mt-1 text-sm text-zinc-600">{t.notFound.body}</p>
        <Link
          href="/panel"
          className="mt-5 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          {t.notFound.back}
        </Link>
      </div>
    </main>
  );
}
