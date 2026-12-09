"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestDeletion } from "@/app/actions/deletions";
import { Alert, Button, FieldError, inputClass } from "@/components/ui";

export function DeletionRequestForm({ transactionId }: { transactionId: string }) {
  const [state, action, pending] = useActionState(requestDeletion, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="transactionId" value={transactionId} />
      <div>
        <label htmlFor="reason" className="mb-1.5 block text-sm font-medium text-zinc-800">
          Motivo <span className="font-normal text-zinc-500">(opcional)</span>
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          maxLength={300}
          placeholder="Ej.: Lo registré dos veces"
          aria-describedby="reason-error"
          className={inputClass}
        />
        <FieldError id="reason-error" errors={state?.errors?.reason} />
      </div>
      {state?.message && <Alert kind="error">{state.message}</Alert>}
      <div className="flex items-center justify-end gap-2">
        <Link href="/panel/movimientos" className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100">
          Cancelar
        </Link>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Enviando…" : "Solicitar eliminación"}
        </Button>
      </div>
    </form>
  );
}
