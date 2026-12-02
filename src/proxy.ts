import { NextResponse, type NextRequest } from "next/server";

const COOKIE_SESION = "patitas_token";

/**
 * Chequeo optimista: sin cookie de sesión, los paneles redirigen al login.
 * La validación real (token y rol) la hacen las páginas y, sobre todo, la API.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has(COOKIE_SESION)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/configuracion/:path*", "/reservas/:path*"],
};
