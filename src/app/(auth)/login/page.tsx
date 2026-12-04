import type { Metadata } from "next";
import { login } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Iniciar sesión · FamilyFinance" };

export default function LoginPage() {
  return (
    <>
      <h1 className="mb-5 text-lg font-semibold text-zinc-900">Iniciar sesión</h1>
      <AuthForm mode="login" action={login} />
    </>
  );
}
