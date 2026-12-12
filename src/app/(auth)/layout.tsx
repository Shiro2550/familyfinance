import { LanguagePicker } from "@/components/language-picker";
import { getT } from "@/i18n/server";

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const { t } = await getT();
  return (
    <main className="flex flex-1 items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="text-2xl font-semibold tracking-tight text-zinc-900">
            Family<span className="text-emerald-600">Finance</span>
          </p>
          <p className="mt-1 text-sm text-zinc-500">{t.common.tagline}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">{children}</div>
        <div className="mt-4 flex justify-center">
          <LanguagePicker compact />
        </div>
      </div>
    </main>
  );
}
