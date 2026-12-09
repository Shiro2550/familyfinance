import type { Metadata } from "next";
import { signup } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Crear cuenta · FamilyFinance" };

export default async function SignupPage({ searchParams }: PageProps<"/registro">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? safeNext(next, "") : "";
  return (
    <>
      <h1 className="mb-5 text-lg font-semibold text-zinc-900">Crear cuenta</h1>
      <AuthForm mode="signup" action={signup} next={nextPath || undefined} />
    </>
  );
}
