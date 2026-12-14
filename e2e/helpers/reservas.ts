import { expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";
import { authSuper, ZONA } from "./jornadas";
import { API_URL } from "./sesion";

/**
 * Utilidades para las pruebas de reservas (fase 3).
 * Las fechas de prueba son días aleatorios de 2041–2060 que se comprueban libres vía API,
 * porque los días con reservas activas ya no se pueden limpiar (aún no existe cancelar).
 */

const dd = (n: number) => String(n).padStart(2, "0");

/** Hora actual (0–23) en Santiago. */
export function horaSantiago(ahora: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: ZONA, hour: "2-digit", hourCycle: "h23" }).format(ahora));
}

export const hh = (hora: number) => `${dd(hora)}:00`;

/** Formato esperado del abono: 15000 → "$15.000". Se calcula a mano, sin Intl, para no depender de la app. */
export function clp(monto: number): string {
  return `$${String(monto).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

const tomadas = new Set<string>();

/** Día aleatorio 2041–2060 sin jornada (según la API) y no usado antes en esta ejecución. */
export async function fechaLibre(api: APIRequestContext, opciones: { vecinoLibre?: boolean } = {}): Promise<string> {
  for (let intento = 0; intento < 30; intento++) {
    const anio = 2041 + Math.floor(Math.random() * 20); // 2041–2060: aparte del rango 2031–2040 de jornadas.spec
    const mes = 1 + Math.floor(Math.random() * 12);
    const dia = 2 + Math.floor(Math.random() * 26); // 2..27: siempre hay un día anterior y uno siguiente en el mismo mes
    const fecha = `${anio}-${dd(mes)}-${dd(dia)}`;
    const vecino = `${anio}-${dd(mes)}-${dd(dia + 1)}`;
    if (tomadas.has(fecha) || (opciones.vecinoLibre && tomadas.has(vecino))) continue;
    const hasta = opciones.vecinoLibre ? vecino : fecha;
    const res = await api.get(`${API_URL}/jornadas?desde=${fecha}&hasta=${hasta}`, { headers: authSuper() });
    expect(res.status()).toBe(200);
    if (((await res.json()) as unknown[]).length > 0) continue;
    tomadas.add(fecha);
    if (opciones.vecinoLibre) tomadas.add(vecino);
    return fecha;
  }
  throw new Error("No se encontró una fecha libre para la prueba");
}

export interface DatosReserva {
  fecha: string;
  hora: unknown;
  doctorId: string;
  nombreDueno: unknown;
  nombreMascota: unknown;
  especie: unknown;
  sexo: unknown;
  edadAnios: unknown;
  edadMeses: unknown;
  abono: unknown;
}

export function datosReserva(fecha: string, hora: number, doctorId: string, extra: Partial<DatosReserva> = {}): DatosReserva {
  return {
    fecha,
    hora,
    doctorId,
    nombreDueno: "QA Dueño Prueba",
    nombreMascota: "QA Mascota",
    especie: "PERRO",
    sexo: "MACHO",
    edadAnios: 1,
    edadMeses: 0,
    abono: 0,
    ...extra,
  };
}

export function postReserva(api: APIRequestContext, datos: DatosReserva, headers: Record<string, string> = authSuper()) {
  return api.post(`${API_URL}/reservas`, { headers, data: datos });
}

/** Crea una reserva vía API y exige 201. */
export async function reservar(api: APIRequestContext, fecha: string, hora: number, doctorId: string, extra: Partial<DatosReserva> = {}) {
  const res = await postReserva(api, datosReserva(fecha, hora, doctorId, extra));
  expect(res.status(), `reservar ${fecha} ${hh(hora)}: ${await res.text()}`).toBe(201);
  return res.json();
}

export interface AgendaApi {
  fecha: string;
  sede: { id: string; nombre: string; direccion: string };
  doctores: { id: string; nombre: string; activo: boolean }[];
  cupoPorHora: number;
  /** Máximo de reservas del día (30). */
  cupoPorDia: number;
  /** Reservas activas del día (suma de ocupadas por hora). */
  ocupadasDia: number;
  /** true cuando ocupadasDia >= cupoPorDia. */
  diaCompleto: boolean;
  /** Suma (CLP, entero) del abono de las reservas activas del día. */
  totalAbonos: number;
  /** Reservas activas del día con especie PERRO (entero). */
  perros: number;
  /** Reservas activas del día con especie GATO (entero). */
  gatos: number;
  horas: { hora: number; ocupadas: number; pasada: boolean; reservas: Record<string, unknown>[] }[];
}

export async function agendaApi(api: APIRequestContext, fecha: string, headers = authSuper()): Promise<AgendaApi> {
  const res = await api.get(`${API_URL}/jornadas/${fecha}/agenda`, { headers });
  expect(res.status()).toBe(200);
  return res.json();
}

export async function mensajeApi(res: { json(): Promise<unknown> }): Promise<string> {
  const cuerpo = (await res.json()) as { message?: string | string[] };
  return Array.isArray(cuerpo.message) ? cuerpo.message.join(" | ") : String(cuerpo.message ?? "");
}

// ---------- UI ----------

export function tarjetaHora(page: Page, hora: number): Locator {
  return page.locator(`ol[aria-label="Horas del día"] > li`).nth(hora - 10);
}

export function botonReservar(page: Page, hora: number): Locator {
  return page.getByRole("button", { name: `Reservar ${hh(hora)}`, exact: true });
}

export async function irAgenda(page: Page, fecha: string) {
  await page.goto(`/reservas/${fecha}`);
  await expect(page.getByRole("list", { name: "Horas del día" })).toBeVisible();
}

export async function abrirModal(page: Page, hora: number): Promise<Locator> {
  await botonReservar(page, hora).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo).toBeVisible();
  return dialogo;
}

export interface FormReserva {
  doctor?: string;
  dueno?: string;
  mascota?: string;
  especie?: "Perro" | "Gato";
  sexo?: "Macho" | "Hembra";
  anios?: string;
  meses?: string;
  abono?: string;
}

export async function llenarModal(dialogo: Locator, f: FormReserva) {
  if (f.doctor) await dialogo.getByLabel("Doctor").selectOption({ label: f.doctor });
  if (f.dueno !== undefined) await dialogo.getByLabel("Nombre del dueño").fill(f.dueno);
  if (f.mascota !== undefined) await dialogo.getByLabel("Nombre de la mascota").fill(f.mascota);
  if (f.especie) await dialogo.getByRole("group", { name: "Especie" }).getByRole("radio", { name: f.especie }).check();
  if (f.sexo) await dialogo.getByRole("group", { name: "Sexo" }).getByRole("radio", { name: f.sexo }).check();
  if (f.anios !== undefined) await dialogo.getByLabel("Años").fill(f.anios);
  if (f.meses !== undefined) await dialogo.getByLabel("Meses").fill(f.meses);
  if (f.abono !== undefined) await dialogo.getByLabel("Abono (pesos)").pressSequentially(f.abono);
}

/** Registra todas las URLs que pide la página (navegación, fetch, server actions, recursos). */
export function vigilarUrls(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (r) => urls.push(r.url()));
  page.on("framenavigated", (f) => urls.push(f.url()));
  return urls;
}

/** Comprueba que ningún texto aparezca (tal cual o codificado) en las URLs registradas ni en la actual. */
export function expectSinDatosEnUrls(page: Page, urls: string[], textos: string[]) {
  const todas = [...urls, page.url()];
  for (const t of textos) {
    const variantes = [t, encodeURIComponent(t), encodeURIComponent(t).replace(/%20/g, "+"), t.replace(/ /g, "+")];
    const fugas = todas.filter((u) => variantes.some((v) => u.includes(v) || decodeURIComponent(u).includes(t)));
    expect(fugas, `"${t}" no debe aparecer en ninguna URL`).toEqual([]);
  }
}

/** Elementos interactivos visibles con menos de 44 px; radios/casillas se miden por su etiqueta. */
export async function areasPequenas(page: Page, raiz = "body"): Promise<string[]> {
  return page.evaluate((sel) => {
    const base = document.querySelector(sel) ?? document.body;
    const malos: string[] = [];
    for (const el of Array.from(base.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [role=button]"))) {
      let objetivo: HTMLElement = el;
      if (el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox")) objetivo = el.closest("label") ?? el;
      const r = objetivo.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.height < 44 || r.width < 44) {
        const nombre = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("name") || "").trim().slice(0, 50);
        malos.push(`<${el.tagName.toLowerCase()}> "${nombre}" ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
    }
    return malos;
  }, raiz);
}
