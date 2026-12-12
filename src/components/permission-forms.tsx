"use client";

import { useActionState } from "react";
import { grantAccess, requestAccess } from "@/app/actions/permissions";
import { Alert, Button, inputClass } from "@/components/ui";
import { useT } from "@/i18n/client";

type Person = { userId: string; name: string };

/**
 * mode "request": pido ver los movimientos de otra persona.
 * mode "grant":   doy acceso a mis movimientos a otra persona.
 * mode "admin":   un padre/madre concede acceso entre dos integrantes.
 */
export function PermissionForm({
  mode,
  owners = [],
  grantees = [],
}: {
  mode: "request" | "grant" | "admin";
  owners?: Person[];
  grantees?: Person[];
}) {
  const [state, action, pending] = useActionState(mode === "request" ? requestAccess : grantAccess, undefined);
  const id = (k: string) => `${mode}-${k}`;
  const P = useT().privacy;
  const t = useT();

  return (
    <form action={action} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {(mode === "request" || mode === "admin") && (
          <div>
            <label htmlFor={id("owner")} className="mb-1 block text-xs font-medium text-zinc-600">
              {mode === "request" ? P.wantToSee : P.movementsOfLabel}
            </label>
            <select id={id("owner")} name="ownerUserId" defaultValue="" required className={inputClass}>
              <option value="" disabled>
                {P.chooseMember}
              </option>
              {owners.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {(mode === "grant" || mode === "admin") && (
          <div>
            <label htmlFor={id("grantee")} className="mb-1 block text-xs font-medium text-zinc-600">
              {mode === "grant" ? P.giveAccessTo : P.canSee}
            </label>
            <select id={id("grantee")} name="granteeUserId" defaultValue="" required className={inputClass}>
              <option value="" disabled>
                {P.chooseMember}
              </option>
              {grantees.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor={id("expires")} className="mb-1 block text-xs font-medium text-zinc-600">
            {P.duration}
          </label>
          <select id={id("expires")} name="expiresIn" defaultValue="30" className={inputClass}>
            <option value="7">{P.days(7)}</option>
            <option value="30">{P.days(30)}</option>
            <option value="90">{P.days(90)}</option>
            <option value="">{P.noExpiry.charAt(0).toUpperCase() + P.noExpiry.slice(1)}</option>
          </select>
        </div>
      </div>

      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-zinc-700">
        <legend className="sr-only">{P.whatCanSee}</legend>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="canViewMovements" defaultChecked className="size-4 accent-emerald-600" />
          {P.seeMovements}
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="canViewReports" defaultChecked className="size-4 accent-emerald-600" />
          {P.seeReports}
        </label>
      </fieldset>

      {state?.message && <Alert kind="error">{state.message}</Alert>}
      {state?.success && <Alert kind="success">{state.success}</Alert>}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? t.common.sending : mode === "request" ? P.requestAccess : P.grantAccess}
        </Button>
      </div>
    </form>
  );
}
