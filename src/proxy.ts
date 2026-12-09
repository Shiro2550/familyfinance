import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { safeNext } from "@/lib/safe-next";

// Comprobación optimista: solo redirige según exista una sesión válida.
// La autorización real se hace en el servidor (src/lib/dal.ts).

const PROTECTED = ["/panel"];
const AUTH_PAGES = ["/login", "/registro"];

async function hasValidSession(token: string | undefined) {
  if (!token || !process.env.SESSION_SECRET) return false;
  try {
    await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), {
      algorithms: ["HS256"],
    });
    return true;
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const loggedIn = await hasValidSession(request.cookies.get("ff_session")?.value);

  if (PROTECTED.some((p) => pathname.startsWith(p)) && !loggedIn) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (AUTH_PAGES.includes(pathname) && loggedIn) {
    const next = safeNext(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(new URL(next, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
