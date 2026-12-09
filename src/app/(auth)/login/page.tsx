import type { Metadata } from "next";
import { login } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Iniciar sesión · FamilyFinance" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? safeNext(next, "") : "";
  return (
    <>
      <h1 className="mb-5 text-lg font-semibold text-zinc-900">Iniciar sesión</h1>
      <AuthForm mode="login" action={login} next={nextPath || undefined} />
    </>
  );
}
