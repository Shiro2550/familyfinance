import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/dal";
import { getPendingCounts } from "@/services/pending";

// Cuántas solicitudes esperan una decisión del usuario (para el número del
// engranaje de Ajustes). El menú lo pide al cambiar de página, cada minuto y
// al volver a la pestaña: los layouts no se vuelven a renderizar al navegar.
export async function GET() {
  const none = { deletions: 0, permissions: 0, total: 0 };
  const headers = { "Cache-Control": "no-store" };
  const userId = await getSessionUserId();
  if (!userId) return Response.json(none, { status: 401, headers });

  const m = await prisma.familyMember.findUnique({
    where: { userId },
    select: { familyId: true, role: true, status: true },
  });
  if (!m || m.status !== "ACTIVE") return Response.json(none, { headers });

  const c = await getPendingCounts(m.familyId, userId, m.role);
  return Response.json({ ...c, total: c.deletions + c.permissions }, { headers });
}
