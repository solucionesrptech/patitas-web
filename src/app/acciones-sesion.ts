"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { panelDe, type Usuario } from "@/lib/auth";
import { borrarToken, guardarToken } from "@/lib/sesion";

export interface EstadoLogin {
  error?: string;
  usuario?: string;
}

export async function iniciarSesion(_previo: EstadoLogin | undefined, formData: FormData): Promise<EstadoLogin> {
  const usuario = String(formData.get("usuario") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!usuario || !password) return { error: "Ingresa tu usuario y contraseña.", usuario };

  let res: Response;
  try {
    res = await apiFetch("/auth/login", { method: "POST", body: JSON.stringify({ usuario, password }) });
  } catch {
    return { error: "No se pudo conectar con el servidor. Intenta de nuevo.", usuario };
  }

  if (res.status === 401) return { error: "Usuario o contraseña incorrectos.", usuario };
  if (res.status === 429) return { error: "Demasiados intentos. Espera un minuto e intenta de nuevo.", usuario };
  if (!res.ok) return { error: "Ocurrió un error al iniciar sesión.", usuario };

  const datos = (await res.json()) as { accessToken: string; expiresIn: number; usuario: Usuario };
  await guardarToken(datos.accessToken, datos.expiresIn);
  redirect(panelDe(datos.usuario.rol));
}

export async function cerrarSesion() {
  await borrarToken();
  redirect("/login");
}
