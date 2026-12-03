import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { API_URL, tokenDe } from "./sesion";

/**
 * Utilidades para las pruebas del calendario de jornadas.
 * Las fechas se manejan como texto 'YYYY-MM-DD' y los meses como 'YYYY-MM', igual que la app.
 * Se reimplementan aquí (no se importan de src/) para que la prueba no dependa del código bajo prueba.
 */

export const ZONA = "America/Santiago";

export function hoySantiago(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ZONA, year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

const dd = (n: number) => String(n).padStart(2, "0");

export function sumarMeses(mes: string, n: number): string {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${dd((total % 12) + 1)}`;
}

export function sumarDias(fecha: string, n: number): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "martes, 15 de diciembre de 2026" */
export function fechaLarga(fecha: string): string {
  return new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${fecha}T00:00:00Z`),
  );
}

/** "diciembre de 2026" */
export function nombreMes(mes: string): string {
  return new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${mes}-01T00:00:00Z`));
}

/** Sigla esperada de una sede ("Viña del Mar" → "VDM"). */
export function siglaSede(nombre: string): string {
  const p = nombre.trim().split(/\s+/);
  return (p.length > 1 ? p.slice(0, 3).map((x) => x[0]).join("") : p[0].slice(0, 3)).toUpperCase();
}

/**
 * Mes lejano y aleatorio (2031–2040) para que cada ejecución use días propios
 * y no choque con jornadas creadas a mano o por otras ejecuciones.
 */
export function mesLejano(): string {
  const anio = 2031 + Math.floor(Math.random() * 10);
  const mes = 1 + Math.floor(Math.random() * 12);
  return `${anio}-${dd(mes)}`;
}

// ---------- API ----------

export const authSuper = () => ({ Authorization: `Bearer ${tokenDe("superusuario")}` });
export const authAdmin = () => ({ Authorization: `Bearer ${tokenDe("administradora")}` });

export interface JornadaApi {
  id: string;
  fecha: string;
  sede: { id: string; nombre: string; activa: boolean };
  doctores: { id: string; nombre: string; activo: boolean }[];
}

export async function crearSede(request: APIRequestContext, nombre: string): Promise<{ id: string; nombre: string; direccion: string }> {
  const res = await request.post(`${API_URL}/sedes`, { headers: authSuper(), data: { nombre, direccion: `Calle ${nombre} 123` } });
  expect(res.status(), `crear sede ${nombre}`).toBe(201);
  return res.json();
}

export async function crearDoctor(request: APIRequestContext, nombre: string): Promise<{ id: string; nombre: string }> {
  const res = await request.post(`${API_URL}/doctores`, { headers: authSuper(), data: { nombre } });
  expect(res.status(), `crear doctor ${nombre}`).toBe(201);
  return res.json();
}

export async function desactivar(request: APIRequestContext, entidad: "sedes" | "doctores", id: string) {
  const res = await request.patch(`${API_URL}/${entidad}/${id}`, {
    headers: authSuper(),
    data: entidad === "sedes" ? { activa: false } : { activo: false },
  });
  expect(res.ok(), `desactivar ${entidad}`).toBe(true);
}

export function putJornada(request: APIRequestContext, fecha: string, sedeId: string, doctorIds: string[], headers = authSuper()) {
  return request.put(`${API_URL}/jornadas/${fecha}`, { headers, data: { sedeId, doctorIds } });
}

/** Deja la fecha sin jornada (ignora el 404 si ya estaba vacía). */
export async function limpiarFecha(request: APIRequestContext, fecha: string) {
  const res = await request.delete(`${API_URL}/jornadas/${fecha}`, { headers: authSuper() });
  expect([204, 404], `limpiar ${fecha}`).toContain(res.status());
}

export async function jornadasDe(request: APIRequestContext, desde: string, hasta = desde): Promise<JornadaApi[]> {
  const res = await request.get(`${API_URL}/jornadas?desde=${desde}&hasta=${hasta}`, { headers: authSuper() });
  expect(res.status()).toBe(200);
  return res.json();
}

// ---------- UI ----------

export function dia(page: Page, fecha: string): Locator {
  return page.locator(`main button[data-fecha="${fecha}"]`);
}

export function modal(page: Page): Locator {
  return page.getByRole("dialog");
}

export function aviso(page: Page): Locator {
  return page.getByRole("status").filter({ hasText: /^Jornada del / });
}

export function leyenda(page: Page): Locator {
  return page.getByText("Sedes en este período:").locator("..");
}

/** Abre el calendario mostrando el mes de la fecha y espera que cargue. */
export async function irAlMes(page: Page, fecha: string) {
  await page.goto(`/configuracion/jornadas?desde=${fecha.slice(0, 7)}`);
  await expect(page.getByRole("heading", { level: 1, name: "Jornadas" })).toBeVisible();
  await expect(dia(page, fecha)).toBeVisible();
}

export async function abrirDia(page: Page, fecha: string) {
  await dia(page, fecha).click();
  await expect(modal(page)).toBeVisible();
  await expect(modal(page).getByRole("heading", { name: fechaLarga(fecha) })).toBeVisible();
}

export async function elegirSede(page: Page, sede: { nombre: string; direccion: string }) {
  await modal(page).getByLabel("Sede").selectOption({ label: `${sede.nombre} — ${sede.direccion}` });
}

export function casilla(page: Page, nombreDoctor: string): Locator {
  return modal(page).getByRole("checkbox", { name: nombreDoctor, exact: true });
}

/** Indicadores de error del overlay de Next en modo dev ("1 Issue", "Unhandled Runtime Error"). */
export async function erroresOverlayNext(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const textos: string[] = [];
    for (const portal of Array.from(document.querySelectorAll("nextjs-portal"))) {
      const t = (portal.shadowRoot?.textContent ?? "").replace(/\s+/g, " ");
      const m = t.match(/\d+\s+Issues?|Unhandled Runtime Error|Runtime Error|Build Error|Console Error/g);
      if (m) textos.push(...m);
    }
    return textos;
  });
}
