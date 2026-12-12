import type { Metadata } from "next";
import { login } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/safe-next";
import { getT } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: `${t.auth.loginTitle} · FamilyFinance` };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const { t } = await getT();
  const nextPath = typeof next === "string" ? safeNext(next, "") : "";
  return (
    <>
      <h1 className="mb-5 text-lg font-semibold text-zinc-900">{t.auth.loginTitle}</h1>
      <AuthForm mode="login" action={login} next={nextPath || undefined} />
    </>
  );
}
