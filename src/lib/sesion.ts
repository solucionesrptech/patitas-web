import "server-only";
import { cookies } from "next/headers";

/** Cookie httpOnly con el token de acceso que emite patitas-api. */
export const COOKIE_SESION = "patitas_token";

export async function leerToken(): Promise<string | undefined> {
  return (await cookies()).get(COOKIE_SESION)?.value;
}

export async function guardarToken(token: string, expiraEnSegundos: number) {
  (await cookies()).set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: expiraEnSegundos,
  });
}

export async function borrarToken() {
  (await cookies()).delete(COOKIE_SESION);
}
