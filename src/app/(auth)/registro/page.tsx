import type { Metadata } from "next";
import { signup } from "@/app/actions/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Crear cuenta · FamilyFinance" };

export default function SignupPage() {
  return (
    <>
      <h1 className="mb-5 text-lg font-semibold text-zinc-900">Crear cuenta</h1>
      <AuthForm mode="signup" action={signup} />
    </>
  );
}
