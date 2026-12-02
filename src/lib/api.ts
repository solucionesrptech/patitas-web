import "server-only";

const API_URL = process.env.API_URL ?? "http://localhost:3001";

/** Llamada a patitas-api desde el servidor de Next (el navegador nunca ve el token). */
export async function apiFetch(ruta: string, init: RequestInit & { token?: string } = {}) {
  const { token, headers, ...resto } = init;
  return fetch(`${API_URL}${ruta}`, {
    ...resto,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
}
