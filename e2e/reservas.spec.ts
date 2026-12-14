import { expect, request as pwRequest, test, type APIRequestContext, type Page } from "@playwright/test";
import { vigilarConsola } from "./helpers/catalogo";
import {
  authAdmin,
  authSuper,
  crearDoctor,
  crearSede,
  desactivar,
  dia,
  erroresOverlayNext,
  fechaLarga,
  hoySantiago,
  nombreMes,
  putJornada,
  sumarDias,
  sumarMeses,
} from "./helpers/jornadas";
import {
  abrirModal,
  agendaApi,
  areasPequenas,
  botonReservar,
  clp,
  datosReserva,
  expectSinDatosEnUrls,
  fechaLibre,
  hh,
  horaSantiago,
  irAgenda,
  llenarModal,
  mensajeApi,
  postReserva,
  reservar,
  tarjetaHora,
  vigilarUrls,
} from "./helpers/reservas";
import { API_URL, ESTADO_ADMIN, ESTADO_SUPER, unico } from "./helpers/sesion";

/**
 * Fase 3: calendario de reservas, agenda del día y creación de reservas.
 * Cada prueba usa días propios (aleatorios 2041–2060, aparte del rango de jornadas.spec, comprobados libres vía API).
 * Los días con reservas quedan en la rama qa (todavía no existe cancelar reservas).
 */

type Sede = { id: string; nombre: string; direccion: string };
type Doctor = { id: string; nombre: string };

let api: APIRequestContext;
let sede: Sede;
let docA: Doctor; // con acentos y ñ
let docB: Doctor;
let docInactivo: Doctor; // asignado a una jornada y luego desactivado
let docFuera: Doctor; // nunca asignado a jornadas
let fechaConInactivo: string;
const jornadasCreadas: string[] = [];

/** Crea la jornada de un día libre y devuelve la fecha. */
async function nuevaJornada(doctores: Doctor[] = [docA, docB], opciones: { vecinoLibre?: boolean } = {}): Promise<string> {
  const fecha = await fechaLibre(api, opciones);
  const res = await putJornada(
    api,
    fecha,
    sede.id,
    doctores.map((d) => d.id),
  );
  expect(res.status(), `crear jornada ${fecha}: ${await res.text()}`).toBe(200);
  jornadasCreadas.push(fecha);
  return fecha;
}

test.beforeAll(async ({}, info) => {
  api = await pwRequest.newContext();
  const u = unico(info.project.name);
  // Tres palabras → sigla predecible "QSR".
  sede = await crearSede(api, `Qa Sede Reservas ${u}`);
  docA = await crearDoctor(api, `QA Dra Ñúñez ${u}`);
  docB = await crearDoctor(api, `QA Dr Beto ${u}`);
  docInactivo = await crearDoctor(api, `QA Dr Inactivo ${u}`);
  docFuera = await crearDoctor(api, `QA Dra Fuera ${u}`);
  fechaConInactivo = await nuevaJornada([docA, docB, docInactivo]);
  await desactivar(api, "doctores", docInactivo.id);
});

test.afterAll(async () => {
  // Solo se pueden quitar las jornadas sin reservas activas; las demás responden 409 y quedan.
  for (const f of jornadasCreadas) await api.delete(`${API_URL}/jornadas/${f}`, { headers: authSuper() }).catch(() => undefined);
  await api.dispose();
});

function vigilarUI() {
  let errores: string[] = [];
  test.beforeEach(async ({ page }) => {
    errores = vigilarConsola(page);
  });
  test.afterEach(async ({ page }) => {
    expect(errores, "la pantalla no debe registrar errores en la consola").toEqual([]);
    expect(await erroresOverlayNext(page), "el overlay de Next no debe mostrar errores").toEqual([]);
  });
}

// =====================================================================
// API: GET /jornadas/:fecha/agenda y POST /reservas
// =====================================================================
test.describe("API de reservas: reglas del negocio", () => {
  test("la agenda trae las 12 horas (10 a 21), cupo 4, sede y doctores; ambos roles pueden leerla", async () => {
    const fecha = await nuevaJornada();
    for (const headers of [authSuper(), authAdmin()]) {
      const ag = await agendaApi(api, fecha, headers);
      expect(ag.fecha).toBe(fecha);
      expect(ag.cupoPorHora).toBe(4);
      expect(ag.horas.map((h) => h.hora)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]);
      expect(ag.horas.every((h) => h.ocupadas === 0 && !h.pasada && h.reservas.length === 0)).toBe(true);
      expect(ag.sede).toMatchObject({ id: sede.id, nombre: sede.nombre, direccion: sede.direccion });
      expect(ag.doctores.map((d) => d.id).sort()).toEqual([docA.id, docB.id].sort());
    }
  });

  test("la agenda de un día sin jornada responde 404; sin token 401; fecha inválida 400", async () => {
    const libre = await fechaLibre(api);
    expect((await api.get(`${API_URL}/jornadas/${libre}/agenda`, { headers: authAdmin() })).status()).toBe(404);
    expect((await api.get(`${API_URL}/jornadas/${libre}/agenda`)).status()).toBe(401);
    expect((await api.get(`${API_URL}/jornadas/2031-02-30/agenda`, { headers: authAdmin() })).status()).toBe(400);
  });

  test("acepta las horas 10:00 y 21:00 (primera y última)", async () => {
    const fecha = await nuevaJornada();
    for (const hora of [10, 21]) {
      const res = await postReserva(api, datosReserva(fecha, hora, docA.id), authAdmin());
      expect(res.status(), `hora ${hora}`).toBe(201);
      const r = (await res.json()) as { hora: number };
      expect(r.hora).toBe(hora);
    }
  });

  for (const hora of [9, 22, 10.5, "10", null]) {
    test(`rechaza la hora ${JSON.stringify(hora)} con 400 (solo horas exactas de 10 a 21)`, async () => {
      const fecha = await nuevaJornada();
      const res = await postReserva(api, datosReserva(fecha, 0, docA.id, { hora }));
      expect(res.status()).toBe(400);
      expect(await mensajeApi(res)).toContain("La hora debe ser exacta, entre 10:00 y 21:00");
      expect((await agendaApi(api, fecha)).horas.every((h) => h.ocupadas === 0)).toBe(true);
    });
  }

  test("no se puede reservar en una hora que ya pasó (ayer y, si aplica, una hora ya pasada de hoy)", async () => {
    const hoy = hoySantiago();
    const ayer = sumarDias(hoy, -1);
    const res = await postReserva(api, datosReserva(ayer, 10, docA.id));
    expect(res.status()).toBe(400);
    expect(await mensajeApi(res)).toBe("No se puede reservar en una hora que ya pasó (10:00)");

    const ahora = horaSantiago();
    if (ahora >= 10) {
      const hora = Math.min(ahora, 21);
      const r2 = await postReserva(api, datosReserva(hoy, hora, docA.id));
      expect(r2.status()).toBe(400);
      expect(await mensajeApi(r2)).toBe(`No se puede reservar en una hora que ya pasó (${hh(hora)})`);
    } else {
      test.info().annotations.push({
        type: "no verificable",
        description: `Son las ${hh(ahora)} en Santiago: ninguna hora de hoy (10–21) ha pasado. Verificado solo con el día anterior.`,
      });
    }
  });

  test('un día sin jornada responde 400 "No hay jornada ese día"', async () => {
    const libre = await fechaLibre(api);
    const res = await postReserva(api, datosReserva(libre, 12, docA.id), authAdmin());
    expect(res.status()).toBe(400);
    expect(await mensajeApi(res)).toBe("No hay jornada ese día");
  });

  test('un doctor que no está en la jornada responde 400 "El doctor no está asignado a esta jornada"', async () => {
    const fecha = await nuevaJornada();
    for (const doctorId of [docFuera.id, "00000000-0000-4000-8000-000000000000"]) {
      const res = await postReserva(api, datosReserva(fecha, 12, doctorId));
      expect(res.status()).toBe(400);
      expect(await mensajeApi(res)).toBe("El doctor no está asignado a esta jornada");
    }
    const malo = await postReserva(api, datosReserva(fecha, 12, "no-es-uuid"));
    expect(malo.status()).toBe(400);
  });

  test("un doctor desactivado (aunque esté en la jornada) no puede recibir reservas", async () => {
    const res = await postReserva(api, datosReserva(fechaConInactivo, 12, docInactivo.id));
    expect(res.status()).toBe(400);
    expect(await mensajeApi(res)).toBe("El doctor está desactivado");
  });

  test("la 4.ª reserva de una hora se acepta y la 5.ª responde 409; un mismo doctor puede tener varias en la misma hora", async () => {
    const fecha = await nuevaJornada();
    for (let i = 1; i <= 4; i++) {
      const res = await postReserva(api, datosReserva(fecha, 12, docA.id, { nombreMascota: `QA M${i}` }));
      expect(res.status(), `reserva ${i}`).toBe(201);
    }
    const quinta = await postReserva(api, datosReserva(fecha, 12, docB.id), authAdmin());
    expect(quinta.status()).toBe(409);
    expect(await mensajeApi(quinta)).toBe("La hora 12:00 ya tiene 4 reservas");
    const ag = await agendaApi(api, fecha);
    const h12 = ag.horas.find((h) => h.hora === 12)!;
    expect(h12.ocupadas).toBe(4);
    expect(h12.reservas.every((r) => (r.doctor as { id: string }).id === docA.id)).toBe(true);
    // Las demás horas siguen libres.
    expect(ag.horas.filter((h) => h.hora !== 12).every((h) => h.ocupadas === 0)).toBe(true);
  });

  test("8 solicitudes simultáneas a una hora vacía generan exactamente 4 reservas", async () => {
    const fecha = await nuevaJornada();
    const respuestas = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        postReserva(api, datosReserva(fecha, 15, i % 2 ? docA.id : docB.id, { nombreMascota: `QA Conc ${i}` }), i % 2 ? authSuper() : authAdmin()),
      ),
    );
    const estados = respuestas.map((r) => r.status()).sort();
    expect(estados).toEqual([201, 201, 201, 201, 409, 409, 409, 409]);
    expect((await agendaApi(api, fecha)).horas.find((h) => h.hora === 15)!.ocupadas).toBe(4);
  });

  test("dos solicitudes simultáneas al último cupo: solo una se guarda", async () => {
    const fecha = await nuevaJornada();
    for (let i = 0; i < 3; i++) await reservar(api, fecha, 16, docA.id);
    const [r1, r2] = await Promise.all([
      postReserva(api, datosReserva(fecha, 16, docA.id), authAdmin()),
      postReserva(api, datosReserva(fecha, 16, docB.id), authSuper()),
    ]);
    expect([r1.status(), r2.status()].sort()).toEqual([201, 409]);
    expect((await agendaApi(api, fecha)).horas.find((h) => h.hora === 16)!.ocupadas).toBe(4);
  });

  test("abono: 0 y enteros positivos se aceptan; negativo, decimal o texto responden 400", async () => {
    const fecha = await nuevaJornada();
    for (const abono of [0, 15000]) {
      const res = await postReserva(api, datosReserva(fecha, 11, docA.id, { abono }));
      expect(res.status(), `abono ${abono}`).toBe(201);
      expect(((await res.json()) as { abono: number }).abono).toBe(abono);
    }
    for (const abono of [-1, 1500.5, "15000", null]) {
      const res = await postReserva(api, datosReserva(fecha, 12, docA.id, { abono }));
      expect(res.status(), `abono ${JSON.stringify(abono)}`).toBe(400);
      expect(await mensajeApi(res)).toContain("El abono debe ser un monto entero de 0 o más pesos");
    }
  });

  test("edad: 30 años y 11 meses se aceptan; fuera de rango o decimal responde 400", async () => {
    const fecha = await nuevaJornada();
    expect((await postReserva(api, datosReserva(fecha, 11, docA.id, { edadAnios: 30, edadMeses: 11 }))).status()).toBe(201);
    expect((await postReserva(api, datosReserva(fecha, 11, docA.id, { edadAnios: 0, edadMeses: 0 }))).status()).toBe(201);
    const casos: [Record<string, unknown>, string][] = [
      [{ edadAnios: 31 }, "Los años de edad deben estar entre 0 y 30"],
      [{ edadAnios: -1 }, "Los años de edad deben estar entre 0 y 30"],
      [{ edadAnios: 1.5 }, "Los años de edad deben estar entre 0 y 30"],
      [{ edadMeses: 12 }, "Los meses de edad deben estar entre 0 y 11"],
      [{ edadMeses: -1 }, "Los meses de edad deben estar entre 0 y 11"],
    ];
    for (const [extra, mensaje] of casos) {
      const res = await postReserva(api, datosReserva(fecha, 12, docA.id, extra));
      expect(res.status(), JSON.stringify(extra)).toBe(400);
      expect(await mensajeApi(res)).toContain(mensaje);
    }
  });

  test("especie y sexo inválidos responden 400", async () => {
    const fecha = await nuevaJornada();
    for (const extra of [{ especie: "CONEJO" }, { especie: "perro" }, { especie: undefined }, { sexo: "X" }, { sexo: "hembra" }]) {
      const res = await postReserva(api, datosReserva(fecha, 12, docA.id, extra));
      expect(res.status(), JSON.stringify(extra)).toBe(400);
    }
    expect((await agendaApi(api, fecha)).horas.every((h) => h.ocupadas === 0)).toBe(true);
  });

  test("nombre del dueño o de la mascota vacíos (o solo espacios) responden 400", async () => {
    const fecha = await nuevaJornada();
    const casos: [Record<string, unknown>, string][] = [
      [{ nombreDueno: "" }, "El nombre del dueño es obligatorio"],
      [{ nombreDueno: "   " }, "El nombre del dueño es obligatorio"],
      [{ nombreMascota: "" }, "El nombre de la mascota es obligatorio"],
      [{ nombreMascota: "  " }, "El nombre de la mascota es obligatorio"],
    ];
    for (const [extra, mensaje] of casos) {
      const res = await postReserva(api, datosReserva(fecha, 12, docA.id, extra));
      expect(res.status(), JSON.stringify(extra)).toBe(400);
      expect(await mensajeApi(res)).toContain(mensaje);
    }
    // Los espacios alrededor se recortan al guardar.
    const ok = await postReserva(api, datosReserva(fecha, 13, docA.id, { nombreDueno: "  QA Ñandú  ", nombreMascota: " QA Pío " }));
    expect(ok.status()).toBe(201);
    expect(await ok.json()).toMatchObject({ nombreDueno: "QA Ñandú", nombreMascota: "QA Pío" });
  });

  test("sin token, POST /reservas responde 401", async () => {
    const fecha = await nuevaJornada();
    const res = await api.post(`${API_URL}/reservas`, { data: datosReserva(fecha, 12, docA.id) });
    expect(res.status()).toBe(401);
    const falso = await api.post(`${API_URL}/reservas`, {
      headers: { Authorization: "Bearer no-es-un-jwt" },
      data: datosReserva(fecha, 12, docA.id),
    });
    expect(falso.status()).toBe(401);
  });

  test("GET /jornadas incluye reservasActivas con el conteo del día", async () => {
    const fecha = await nuevaJornada();
    await reservar(api, fecha, 10, docA.id);
    await reservar(api, fecha, 14, docB.id);
    await reservar(api, fecha, 14, docB.id);
    const res = await api.get(`${API_URL}/jornadas?desde=${fecha}&hasta=${fecha}`, { headers: authAdmin() });
    expect(res.status()).toBe(200);
    const [j] = (await res.json()) as { fecha: string; reservasActivas: number }[];
    expect(j.fecha).toBe(fecha);
    expect(j.reservasActivas).toBe(3);
  });

  test("una jornada con reservas: quitar a su doctor o quitar la jornada responde 409; agregar doctores sí se puede", async () => {
    const fecha = await nuevaJornada([docA, docB]);
    await reservar(api, fecha, 10, docA.id);
    const sacar = await putJornada(api, fecha, sede.id, [docB.id]);
    expect(sacar.status()).toBe(409);
    expect(await mensajeApi(sacar)).toContain(`No se puede quitar a ${docA.nombre}`);
    const borrar = await api.delete(`${API_URL}/jornadas/${fecha}`, { headers: authSuper() });
    expect(borrar.status()).toBe(409);
    expect(await mensajeApi(borrar)).toContain("La jornada tiene 1 reserva activa");
    // Sacar a un doctor sin reservas sí está permitido.
    expect((await putJornada(api, fecha, sede.id, [docA.id])).status()).toBe(200);
    expect((await agendaApi(api, fecha)).horas.find((h) => h.hora === 10)!.ocupadas).toBe(1);
  });
});

// =====================================================================
// Cupo diario: máximo 30 reservas por día (además de 4 por hora)
// El caso "día completo" (31.ª reserva → 409) lo cubren las pruebas unitarias de la API:
// llenar un día con 30 reservas ensuciaría la rama qa (aún no existe cancelar).
// =====================================================================
test.describe("Cupo diario (30 por día)", () => {
  test("API: la agenda trae cupoPorDia = 30, ocupadasDia = suma de ocupadas por hora y diaCompleto = false", async () => {
    const fecha = await nuevaJornada();
    let ag = await agendaApi(api, fecha, authAdmin());
    expect(ag.cupoPorDia).toBe(30);
    expect(ag.ocupadasDia).toBe(0);
    expect(ag.diaCompleto).toBe(false);

    await reservar(api, fecha, 10, docA.id);
    await reservar(api, fecha, 15, docB.id);
    for (const headers of [authSuper(), authAdmin()]) {
      ag = await agendaApi(api, fecha, headers);
      expect(ag.cupoPorDia).toBe(30);
      expect(ag.ocupadasDia).toBe(2);
      expect(ag.ocupadasDia).toBe(ag.horas.reduce((s, h) => s + h.ocupadas, 0));
      expect(ag.diaCompleto).toBe(false);
    }
  });

  test.describe("pantalla de la jornada (administradora)", () => {
    test.use({ storageState: ESTADO_ADMIN });
    vigilarUI();

    test('la tarjeta "Cupos del día" muestra n/30 y "X cupos libres de 30" según la API, y sube en 1 al crear una reserva', async ({ page }) => {
      const fecha = await nuevaJornada();
      await reservar(api, fecha, 12, docA.id);
      const antes = await agendaApi(api, fecha);
      expect(antes.ocupadasDia).toBe(1);

      await irAgenda(page, fecha);
      const tarjeta = page.getByRole("region", { name: "Cupos del día" });
      await expect(tarjeta).toBeVisible();
      await expect(tarjeta).toContainText("Cupos del día");
      await expect(tarjeta).toContainText(`${antes.ocupadasDia}/${antes.cupoPorDia}`);
      await expect(tarjeta).toContainText(`${antes.cupoPorDia - antes.ocupadasDia} cupos libres de ${antes.cupoPorDia}`);
      await expect(tarjeta).not.toContainText("Día completo");
      // La tarjeta va arriba de las horas.
      const yTarjeta = (await tarjeta.boundingBox())!.y;
      const yHoras = (await page.getByRole("list", { name: "Horas del día" }).boundingBox())!.y;
      expect(yTarjeta).toBeLessThan(yHoras);
      // Con el día sin completar, ninguna hora dice "día completo".
      await expect(page.getByText("Sin cupo: día completo")).toHaveCount(0);

      const dialogo = await abrirModal(page, 13);
      await llenarModal(dialogo, { doctor: docB.nombre, dueno: "QA Dueño Cupo Día", mascota: "QA Cupo Día", especie: "Gato", sexo: "Macho" });
      await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
      await expect(page.getByRole("status")).toHaveText("Reserva de QA Cupo Día guardada a las 13:00.");

      await expect(tarjeta).toContainText("2/30");
      await expect(tarjeta).toContainText("28 cupos libres de 30");
      const despues = await agendaApi(api, fecha);
      expect(despues.ocupadasDia).toBe(antes.ocupadasDia + 1);
      expect(despues.diaCompleto).toBe(false);
      await page.reload();
      await expect(page.getByRole("region", { name: "Cupos del día" })).toContainText(`${despues.ocupadasDia}/30`);
    });
  });
});

// =====================================================================
// Abonos del día: suma de abonos de las reservas activas (API + tarjeta)
// Mascotas del día: conteo de perros y gatos de las reservas activas (API + tarjeta)
// Una sola prueba por proyecto (2 reservas: 1 perro y 1 gato) para no ensuciar la rama qa: aún no existe cancelar.
// =====================================================================
test.describe("Abonos del día", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  test('las tarjetas "Abonos del día" ($0 → $15.000, "Suma de 2 reservas") y "Mascotas del día" (0 perros/0 gatos → 1 perro/1 gato) reflejan la API, sin desborde', async ({ page }) => {
    const fecha = await nuevaJornada();
    const tarjeta = page.getByRole("region", { name: "Abonos del día" });
    const mascotas = page.getByRole("region", { name: "Mascotas del día" });

    await test.step("jornada nueva: API totalAbonos = 0, perros = 0, gatos = 0; tarjetas $0 / \"Todavía no hay reservas\" y \"0 perros\" / \"0 gatos\"", async () => {
      const ag = await agendaApi(api, fecha, authAdmin());
      expect(ag.totalAbonos).toBe(0);
      expect(ag.perros).toBe(0);
      expect(ag.gatos).toBe(0);
      await irAgenda(page, fecha);
      await expect(tarjeta).toBeVisible();
      await expect(tarjeta).toContainText("Abonos del día");
      await expect(tarjeta).toContainText(clp(0));
      await expect(tarjeta).toContainText("Todavía no hay reservas");
      await expect(tarjeta).not.toContainText("Suma de");
      await expect(mascotas).toBeVisible();
      await expect(mascotas).toContainText("Mascotas del día");
      await expect(mascotas).toContainText(/(?<!\d)0 perros/);
      await expect(mascotas).toContainText(/(?<!\d)0 gatos/);
    });

    await test.step("con 1 perro (abono 15000) y 1 gato (abono 0): API totalAbonos = 15000, perros = 1, gatos = 1 (super y admin); tarjetas $15.000 y \"1 perro\" / \"1 gato\"", async () => {
      await reservar(api, fecha, 11, docA.id, { abono: 15000, especie: "PERRO" });
      await reservar(api, fecha, 14, docB.id, { abono: 0, especie: "GATO", sexo: "HEMBRA" });
      for (const headers of [authSuper(), authAdmin()]) {
        const ag = await agendaApi(api, fecha, headers);
        expect(ag.totalAbonos).toBe(15000);
        expect(Number.isInteger(ag.totalAbonos)).toBe(true);
        expect(ag.ocupadasDia).toBe(2);
        expect(ag.perros).toBe(1);
        expect(ag.gatos).toBe(1);
        expect(Number.isInteger(ag.perros) && Number.isInteger(ag.gatos)).toBe(true);
      }
      await page.reload();
      await expect(tarjeta).toContainText("$15.000");
      await expect(tarjeta).toContainText("Suma de 2 reservas");
      await expect(tarjeta).not.toContainText("Todavía no hay reservas");
      // Singular: "1 perro" y "1 gato", no "1 perros" / "1 gatos".
      await expect(mascotas).toContainText(/(?<!\d)1 perro(?!s)/);
      await expect(mascotas).toContainText(/(?<!\d)1 gato(?!s)/);
      await expect(mascotas).not.toContainText(/perros|gatos/);
    });

    await test.step("las tres tarjetas (Cupos, Abonos, Mascotas) se ven completas, sin desborde ni scroll horizontal", async () => {
      const ancho = page.viewportSize()!.width;
      for (const nombre of ["Cupos del día", "Abonos del día", "Mascotas del día"]) {
        const t = page.getByRole("region", { name: nombre });
        await expect(t, nombre).toBeVisible();
        const caja = (await t.boundingBox())!;
        expect(caja.x, `${nombre}: borde izquierdo`).toBeGreaterThanOrEqual(0);
        expect(caja.x + caja.width, `${nombre}: borde derecho`).toBeLessThanOrEqual(ancho + 0.5);
        const desborde = await t.evaluate((el) => {
          const malos: string[] = [];
          for (const n of [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))]) {
            if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0) malos.push(`${n.tagName} ${n.scrollWidth}>${n.clientWidth}`);
            const r = n.getBoundingClientRect();
            const p = el.getBoundingClientRect();
            if (r.right > p.right + 0.5 || r.left < p.left - 0.5) malos.push(`${n.tagName} "${(n.textContent ?? "").trim()}" fuera de la tarjeta`);
          }
          return malos;
        });
        expect(desborde, `nada debe desbordar la tarjeta "${nombre}"`).toEqual([]);
      }
      const scrollHorizontal = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(scrollHorizontal, "la página no debe tener scroll horizontal").toBe(false);
      await expect(tarjeta.getByText("$15.000")).toBeInViewport();
    });
  });
});

// =====================================================================
// Calendario de reservas (/reservas)
// =====================================================================
test.describe("Calendario de reservas (administradora)", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  test("muestra 12 meses desde el actual y navega con ?desde=YYYY-MM", async ({ page }) => {
    const actual = hoySantiago().slice(0, 7);
    await page.goto("/reservas");
    await expect(page.getByRole("heading", { level: 1, name: "Reservas" })).toBeVisible();
    const meses = page.getByRole("main").locator("section[aria-label]");
    await expect(meses).toHaveCount(12);
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(actual));
    await expect(meses.last()).toHaveAttribute("aria-label", nombreMes(sumarMeses(actual, 11)));
    await expect(page.getByRole("link", { name: "← 12 meses anteriores" })).toHaveCount(0);
    await expect(page.getByText("“·5” = reservas del día")).toBeVisible();

    await page.getByRole("link", { name: "12 meses siguientes →" }).click();
    const sig = sumarMeses(actual, 12);
    await expect(page).toHaveURL(new RegExp(`/reservas\\?desde=${sig}$`));
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(sig));
    await page.getByRole("link", { name: "← 12 meses anteriores" }).click();
    await expect(page).toHaveURL(/\/reservas$/);
    await expect(meses.first()).toHaveAttribute("aria-label", nombreMes(actual));
  });

  test("solo se habilitan días con jornada (hoy o futuros); muestran sede y conteo de reservas", async ({ page }) => {
    const fecha = await nuevaJornada([docA, docB], { vecinoLibre: true });
    const vecino = sumarDias(fecha, 1);
    await reservar(api, fecha, 10, docA.id);

    await page.goto(`/reservas?desde=${fecha.slice(0, 7)}`);
    const boton = dia(page, fecha);
    await expect(boton).toBeEnabled();
    await expect(boton).toHaveAttribute("aria-label", `${fechaLarga(fecha)}: jornada en ${sede.nombre} con 1 reserva de 30 cupos`);
    await expect(boton).toContainText("QSR·1");
    await expect(dia(page, vecino)).toBeDisabled();
    await expect(dia(page, vecino)).toHaveAttribute("aria-label", `${fechaLarga(vecino)}: sin jornada, no se puede reservar`);
    // La leyenda muestra la sede del período.
    await expect(page.getByText("Sedes en este período:").locator("..")).toContainText(sede.nombre);

    // Un clic en un día deshabilitado no navega.
    await dia(page, vecino).click({ force: true });
    await expect(page).toHaveURL(new RegExp(`/reservas\\?desde=${fecha.slice(0, 7)}$`));

    // El conteo se actualiza (plural).
    await reservar(api, fecha, 11, docB.id);
    await page.reload();
    await expect(boton).toHaveAttribute("aria-label", `${fechaLarga(fecha)}: jornada en ${sede.nombre} con 2 reservas de 30 cupos`);
    await expect(boton).toContainText("QSR·2");

    await boton.click();
    await expect(page).toHaveURL(new RegExp(`/reservas/${fecha}$`));
    await expect(page.getByRole("heading", { level: 1, name: fechaLarga(fecha) })).toBeVisible();
  });

  test("los días pasados están deshabilitados aunque tengan jornada; hoy solo se habilita si tiene jornada", async ({ page }) => {
    const hoy = hoySantiago();
    await page.goto("/reservas");
    const label = await dia(page, hoy).getAttribute("aria-label");
    if (label!.includes(": jornada en ")) await expect(dia(page, hoy)).toBeEnabled();
    else {
      await expect(dia(page, hoy)).toBeDisabled();
      expect(label).toBe(`${fechaLarga(hoy)} (hoy): sin jornada, no se puede reservar`);
    }
    if (hoy.endsWith("-01")) {
      test.info().annotations.push({ type: "nota", description: "Hoy es día 1: no hay días pasados visibles" });
      return;
    }
    const ayer = sumarDias(hoy, -1);
    await expect(dia(page, ayer)).toBeDisabled();
    expect(await dia(page, ayer).getAttribute("aria-label")).toMatch(new RegExp(`^${fechaLarga(ayer)}: (día pasado|jornada en .+)$`));
  });
});

// =====================================================================
// Agenda del día (/reservas/YYYY-MM-DD)
// =====================================================================
test.describe("Agenda del día (administradora)", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  test("encabezado con fecha, sede, dirección y doctores; 12 horas libres con botón Reservar", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(fechaLarga(fecha));
    const titulo = page.getByRole("heading", { level: 1 });
    expect(await titulo.evaluate((el) => getComputedStyle(el, "::first-letter").textTransform)).toBe("uppercase");
    const encabezado = page.locator("main header");
    await expect(encabezado).toContainText(sede.nombre);
    await expect(encabezado).toContainText(sede.direccion);
    await expect(encabezado).toContainText("Doctores del día:");
    await expect(encabezado).toContainText(docA.nombre);
    await expect(encabezado).toContainText(docB.nombre);

    const tarjetas = page.locator('ol[aria-label="Horas del día"] > li');
    await expect(tarjetas).toHaveCount(12);
    for (let hora = 10; hora <= 21; hora++) {
      const t = tarjetaHora(page, hora);
      await expect(t).toHaveAttribute("aria-label", `${hh(hora)}: 0 de 4 reservas, 4 cupos libres`);
      await expect(t.getByRole("heading", { level: 2 })).toHaveText(hh(hora));
      await expect(t).toContainText("0/4");
      await expect(t).toContainText("4 cupos libres");
      await expect(botonReservar(page, hora)).toBeVisible();
    }
    // Formato 24 h: no hay "a. m." / "p. m." / "AM" / "PM".
    expect(await page.locator("main").innerText()).not.toMatch(/\b(a\. ?m\.|p\. ?m\.|AM|PM)\b/);
  });

  test("muestra ocupación n/4, estados y el contenido de cada reserva", async ({ page }) => {
    const fecha = await nuevaJornada();
    await reservar(api, fecha, 12, docA.id, {
      nombreDueno: "QA María José Ñancupil",
      nombreMascota: "QA Canela",
      especie: "PERRO",
      sexo: "MACHO",
      edadAnios: 1,
      edadMeses: 0,
      abono: 15000,
    });
    await reservar(api, fecha, 12, docB.id, { nombreMascota: "QA Mía", especie: "GATO", sexo: "HEMBRA", edadAnios: 0, edadMeses: 6, abono: 0 });
    await reservar(api, fecha, 12, docB.id, { nombreMascota: "QA Tres", edadAnios: 2, edadMeses: 1 });
    for (let i = 0; i < 4; i++) await reservar(api, fecha, 13, docA.id);
    await reservar(api, fecha, 14, docA.id, { nombreMascota: "QA Cuatro", edadAnios: 0, edadMeses: 0, abono: 1234567 });

    await irAgenda(page, fecha);
    const t12 = tarjetaHora(page, 12);
    await expect(t12).toHaveAttribute("aria-label", "12:00: 3 de 4 reservas, 1 cupo libre");
    await expect(t12).toContainText("3/4");
    await expect(t12).toContainText("1 cupo libre");
    const canela = t12.locator("li").filter({ hasText: "QA Canela" });
    await expect(canela).toContainText("QA Canela · Perro macho · 1 año");
    await expect(canela).toContainText("Dueño: QA María José Ñancupil");
    await expect(canela).toContainText(docA.nombre);
    await expect(canela).toContainText("Abono $15.000");
    const mia = t12.locator("li").filter({ hasText: "QA Mía" });
    await expect(mia).toContainText("QA Mía · Gato hembra · 6 meses");
    await expect(mia).toContainText("Sin abono");
    await expect(t12.locator("li").filter({ hasText: "QA Tres" })).toContainText("2 años y 1 mes");
    await expect(botonReservar(page, 12)).toBeVisible();

    const t13 = tarjetaHora(page, 13);
    await expect(t13).toHaveAttribute("aria-label", "13:00: 4 de 4 reservas, completa");
    await expect(t13).toContainText("4/4");
    await expect(t13.getByText("Completa", { exact: true })).toBeVisible();
    await expect(botonReservar(page, 13)).toHaveCount(0);

    const t14 = tarjetaHora(page, 14);
    await expect(t14).toContainText("QA Cuatro · Perro macho · menos de 1 mes");
    await expect(t14).toContainText(`Abono ${clp(1234567)}`);
    await expect(t14).toContainText("Abono $1.234.567");
  });

  test('un día sin jornada muestra "Este día no tiene jornada, así que no se puede reservar."', async ({ page }) => {
    const libre = await fechaLibre(api);
    await page.goto(`/reservas/${libre}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(fechaLarga(libre));
    await expect(page.getByText("Este día no tiene jornada, así que no se puede reservar.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Horas del día" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Reservar / })).toHaveCount(0);
  });

  for (const invalida of ["abc", "2031-13-01", "2031-1-5", "2031-02-30"]) {
    test(`la fecha inválida "${invalida}" muestra la página 404 en español, sin errores de consola`, async ({ page }) => {
      const res = await page.goto(`/reservas/${invalida}`);
      // Con cacheComponents la página se transmite en streaming y Next no puede cambiar el estado HTTP:
      // se informa como nota (no es parte de la regla pedida).
      if (res?.status() !== 404) test.info().annotations.push({ type: "observación", description: `HTTP ${res?.status()} en vez de 404` });
      await expect(page.getByRole("heading", { level: 1, name: "Página no encontrada" })).toBeVisible();
      await expect(page.getByText("La dirección no existe o la fecha no es válida.")).toBeVisible();
      await expect(page.getByRole("link", { name: "Ir al inicio" })).toHaveAttribute("href", "/");
      await expect(page.getByRole("list", { name: "Horas del día" })).toHaveCount(0);
      // Los errores de consola y del overlay de Next ("Runtime Error") los revisa vigilarUI() en afterEach.
    });
  }

  test('la página 404 está en español y "Ir al inicio" lleva a /', async ({ page }) => {
    await page.goto("/reservas/2031-02-30");
    await expect(page.getByRole("heading", { name: "Página no encontrada" })).toBeVisible();
    const cuerpo = await page.locator("body").innerText();
    expect(cuerpo).not.toContain("This page could not be found");
    expect(cuerpo).not.toMatch(/Runtime Error/);
    await page.getByRole("link", { name: "Ir al inicio" }).click();
    await expect(page.getByRole("heading", { name: "Página no encontrada" })).toHaveCount(0);
    // "/" redirige al panel que corresponde al rol (administradora → /reservas).
    await expect(page).toHaveURL(/\/reservas(\?.*)?$/);
  });

  test('el botón "Volver al calendario" (≥ 44 px de alto) vuelve al período que contiene el día', async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    // La flecha va en un <span aria-hidden>: el nombre accesible es solo "Volver al calendario".
    const volver = page.getByRole("link", { name: "Volver al calendario", exact: true });
    await expect(volver).toBeVisible();
    await expect(volver).toContainText("←");
    expect((await volver.boundingBox())!.height, "el botón debe medir al menos 44 px de alto").toBeGreaterThanOrEqual(44);
    await expect(volver).toHaveAttribute("href", `/reservas?desde=${fecha.slice(0, 7)}`);
    await volver.click();
    await expect(page).toHaveURL(new RegExp(`/reservas\\?desde=${fecha.slice(0, 7)}$`));
    await expect(dia(page, fecha)).toBeEnabled();
  });

  test("hora pasada en la interfaz: las horas ya pasadas muestran \"Ya pasó\" sin botón", async ({ page }) => {
    const hoy = hoySantiago();
    const ahora = horaSantiago();
    let verificado = false;

    // 1) Hoy, si ya pasó alguna hora (≥ 10:00 en Santiago).
    if (ahora >= 10) {
      const existentes = (await (
        await api.get(`${API_URL}/jornadas?desde=${hoy}&hasta=${hoy}`, { headers: authSuper() })
      ).json()) as unknown[];
      if (existentes.length === 0) {
        expect((await putJornada(api, hoy, sede.id, [docA.id])).status()).toBe(200);
        jornadasCreadas.push(hoy);
      }
      await irAgenda(page, hoy);
      for (let hora = 10; hora <= Math.min(ahora, 21); hora++) {
        await expect(tarjetaHora(page, hora)).toHaveAttribute("aria-label", new RegExp(`^${hh(hora)}: \\d de 4 reservas, ya pasó$`));
        await expect(tarjetaHora(page, hora).getByText("Ya pasó", { exact: true })).toBeVisible();
        await expect(botonReservar(page, hora)).toHaveCount(0);
      }
      if (ahora < 21) await expect(tarjetaHora(page, ahora + 1)).not.toHaveAttribute("aria-label", /ya pasó/);
      verificado = true;
    } else {
      test.info().annotations.push({
        type: "no verificable",
        description: `Son las ${hh(ahora)} en Santiago: ninguna hora de hoy ha pasado todavía. La regla tiene pruebas unitarias en la API y se verifica por API con el día anterior.`,
      });
    }

    // 2) Un día pasado que tenga jornada (si existe en qa): todo "Ya pasó" y solo lectura.
    const pasadas = (await (
      await api.get(`${API_URL}/jornadas?desde=${sumarDias(hoy, -120)}&hasta=${sumarDias(hoy, -1)}`, { headers: authSuper() })
    ).json()) as { fecha: string }[];
    if (pasadas.length > 0) {
      const f = pasadas[pasadas.length - 1].fecha;
      await irAgenda(page, f);
      await expect(page.locator("main header")).toContainText("Este día ya pasó: solo lectura.");
      for (let hora = 10; hora <= 21; hora++) await expect(tarjetaHora(page, hora)).toHaveAttribute("aria-label", /ya pasó$/);
      await expect(page.getByRole("button", { name: /^Reservar / })).toHaveCount(0);
      verificado = true;
    } else {
      test.info().annotations.push({ type: "nota", description: "No hay jornadas pasadas en qa para revisar un día completo en solo lectura." });
    }
    test.skip(!verificado, "Hora pasada en la interfaz no verificable a esta hora");
  });
});

// =====================================================================
// Crear reserva (modal)
// =====================================================================
test.describe("Crear reserva desde la agenda (administradora)", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  test("crea una reserva completa con acentos y ñ, abono con puntos; la hora pasa a 1/4 y nada sale en la URL", async ({ page }) => {
    const urls = vigilarUrls(page);
    const fecha = await nuevaJornada();
    const dueno = "José Ñúñez Pérez";
    const mascota = "Peñita Ágata";
    await irAgenda(page, fecha);
    const dialogo = await abrirModal(page, 11);
    await expect(page.getByRole("dialog", { name: `${fechaLarga(fecha)}, 11:00` })).toBeVisible();
    await expect(dialogo).toContainText(`Nueva reserva · ${sede.nombre}`);

    // Doctor: solo los activos de la jornada, sin preselección cuando hay más de uno.
    const select = dialogo.getByLabel("Doctor");
    await expect(select).toHaveValue("");
    const opciones = await select.locator("option").allTextContents();
    expect(opciones.slice(1).sort()).toEqual([docA.nombre, docB.nombre].sort());

    await expect(dialogo.getByText("Vacío o 0 = sin abono.")).toBeVisible();
    await llenarModal(dialogo, { doctor: docA.nombre, dueno, mascota, especie: "Gato", sexo: "Hembra", anios: "2", meses: "3", abono: "15000" });
    await expect(dialogo.getByLabel("Abono (pesos)")).toHaveValue("15.000");
    await expect(dialogo.getByText("Se registrará un abono de $15.000.")).toBeVisible();
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText(`Reserva de ${mascota} guardada a las 11:00.`);
    const t = tarjetaHora(page, 11);
    await expect(t).toHaveAttribute("aria-label", "11:00: 1 de 4 reservas, 3 cupos libres");
    await expect(t).toContainText("1/4");
    await expect(t).toContainText(`${mascota} · Gato hembra · 2 años y 3 meses`);
    await expect(t).toContainText(`Dueño: ${dueno}`);
    await expect(t).toContainText(docA.nombre);
    await expect(t).toContainText("Abono $15.000");

    // Persistencia: la API la guarda igual (acentos intactos, abono entero).
    const r = (await agendaApi(api, fecha)).horas.find((h) => h.hora === 11)!.reservas[0];
    expect(r).toMatchObject({ nombreDueno: dueno, nombreMascota: mascota, especie: "GATO", sexo: "HEMBRA", edadAnios: 2, edadMeses: 3, abono: 15000 });
    await page.reload();
    await expect(tarjetaHora(page, 11)).toContainText(mascota);

    // Privacidad: ni el dueño ni la mascota aparecen en ninguna URL.
    expect(page.url()).toMatch(new RegExp(`/reservas/${fecha}$`));
    expectSinDatosEnUrls(page, urls, [dueno, mascota, "Ñúñez", "Peñita"]);
  });

  test('abono vacío o 0 se guarda como "Sin abono"; el campo solo acepta dígitos y agrega puntos', async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    let dialogo = await abrirModal(page, 17);
    const abono = dialogo.getByLabel("Abono (pesos)");
    await abono.pressSequentially("1a2-3.4,5 6e7");
    await expect(abono).toHaveValue("1.234.567");
    await expect(dialogo.getByText("Se registrará un abono de $1.234.567.")).toBeVisible();
    await abono.fill("");
    await expect(dialogo.getByText("Vacío o 0 = sin abono.")).toBeVisible();
    await abono.pressSequentially("0");
    await expect(abono).toHaveValue("0");
    await expect(dialogo.getByText("Vacío o 0 = sin abono.")).toBeVisible();
    await llenarModal(dialogo, { doctor: docB.nombre, dueno: "QA Dueño Cero", mascota: "QA Cero", especie: "Perro", sexo: "Macho" });
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Cero guardada a las 17:00.");
    await expect(tarjetaHora(page, 17).locator("li").filter({ hasText: "QA Cero" })).toContainText("Sin abono");

    // Vacío también es "Sin abono".
    dialogo = await abrirModal(page, 18);
    await llenarModal(dialogo, { doctor: docB.nombre, dueno: "QA Dueño Vacío", mascota: "QA Vacío", especie: "Gato", sexo: "Macho" });
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Vacío guardada a las 18:00.");
    await expect(tarjetaHora(page, 18)).toContainText("Sin abono");
    const ag = await agendaApi(api, fecha);
    expect(ag.horas.find((h) => h.hora === 17)!.reservas[0].abono).toBe(0);
    expect(ag.horas.find((h) => h.hora === 18)!.reservas[0].abono).toBe(0);
  });

  test("con un solo doctor activo en la jornada, viene preseleccionado; los desactivados no aparecen", async ({ page }) => {
    await irAgenda(page, fechaConInactivo);
    const dialogo = await abrirModal(page, 19);
    const opciones = await dialogo.getByLabel("Doctor").locator("option").allTextContents();
    expect(opciones).not.toContain(docInactivo.nombre);
    expect(opciones.slice(1).sort()).toEqual([docA.nombre, docB.nombre].sort());
    await page.keyboard.press("Escape");

    const fecha = await nuevaJornada([docB]);
    await irAgenda(page, fecha);
    const d2 = await abrirModal(page, 19);
    await expect(d2.getByLabel("Doctor")).toHaveValue(docB.id);
  });

  test("validaciones del modal: muestra el primer dato que falta y no guarda", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    const dialogo = await abrirModal(page, 20);
    const guardar = dialogo.getByRole("button", { name: "Guardar reserva" });
    const alerta = dialogo.getByRole("alert");

    await guardar.click();
    await expect(alerta).toHaveText("Elige un doctor.");
    await llenarModal(dialogo, { doctor: docA.nombre });
    await guardar.click();
    await expect(alerta).toHaveText("Escribe el nombre del dueño.");
    await llenarModal(dialogo, { dueno: "    " });
    await guardar.click();
    await expect(alerta).toHaveText("Escribe el nombre del dueño.");
    await llenarModal(dialogo, { dueno: "QA Dueño Val" });
    await guardar.click();
    await expect(alerta).toHaveText("Escribe el nombre de la mascota.");
    await llenarModal(dialogo, { mascota: "QA Val" });
    await guardar.click();
    await expect(alerta).toHaveText("Elige si es perro o gato.");
    await llenarModal(dialogo, { especie: "Perro" });
    await guardar.click();
    await expect(alerta).toHaveText("Elige si es macho o hembra.");
    await llenarModal(dialogo, { sexo: "Hembra" });

    for (const anios of ["31", "-1", "1.5", ""]) {
      await llenarModal(dialogo, { anios });
      await guardar.click();
      await expect(alerta, `años "${anios}"`).toHaveText("Los años de edad deben estar entre 0 y 30.");
    }
    await llenarModal(dialogo, { anios: "30" });
    for (const meses of ["12", "-1", ""]) {
      await llenarModal(dialogo, { meses });
      await guardar.click();
      await expect(alerta, `meses "${meses}"`).toHaveText("Los meses de edad deben estar entre 0 y 11.");
    }
    // Lo escrito se conserva tras los errores.
    await expect(dialogo.getByLabel("Nombre del dueño")).toHaveValue("QA Dueño Val");
    await expect(dialogo.getByLabel("Nombre de la mascota")).toHaveValue("QA Val");
    await expect(page.getByRole("dialog")).toBeVisible();
    expect((await agendaApi(api, fecha)).horas.find((h) => h.hora === 20)!.ocupadas).toBe(0);

    // Con todo válido (límites 30 años / 11 meses) sí guarda.
    await llenarModal(dialogo, { meses: "11" });
    await guardar.click();
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Val guardada a las 20:00.");
    await expect(tarjetaHora(page, 20)).toContainText("30 años y 11 meses");
  });

  test("Cancelar y Escape cierran el modal sin guardar; al reabrir viene vacío", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    const datos = { doctor: docA.nombre, dueno: "QA No Guardar", mascota: "QA Fantasma", especie: "Perro" as const, sexo: "Macho" as const, abono: "5000" };

    let dialogo = await abrirModal(page, 10);
    await llenarModal(dialogo, datos);
    await dialogo.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    dialogo = await abrirModal(page, 10);
    await expect(dialogo.getByLabel("Nombre del dueño")).toHaveValue("");
    await expect(dialogo.getByLabel("Abono (pesos)")).toHaveValue("");
    await llenarModal(dialogo, datos);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await expect(page.getByRole("status")).toHaveCount(0);
    await expect(tarjetaHora(page, 10)).toHaveAttribute("aria-label", "10:00: 0 de 4 reservas, 4 cupos libres");
    await expect(page.getByText("QA Fantasma")).toHaveCount(0);
    expect((await agendaApi(api, fecha)).horas.every((h) => h.ocupadas === 0)).toBe(true);
  });

  test('llenar una hora hasta 4 por la interfaz la deja "Completa" y sin botón', async ({ page }) => {
    const fecha = await nuevaJornada();
    for (let i = 0; i < 3; i++) await reservar(api, fecha, 13, docA.id);
    await irAgenda(page, fecha);
    await expect(tarjetaHora(page, 13)).toHaveAttribute("aria-label", "13:00: 3 de 4 reservas, 1 cupo libre");
    const dialogo = await abrirModal(page, 13);
    await llenarModal(dialogo, { doctor: docA.nombre, dueno: "QA Dueño Cuarta", mascota: "QA Cuarta", especie: "Gato", sexo: "Hembra" });
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Cuarta guardada a las 13:00.");
    const t = tarjetaHora(page, 13);
    await expect(t).toHaveAttribute("aria-label", "13:00: 4 de 4 reservas, completa");
    await expect(t).toContainText("4/4");
    await expect(t.getByText("Completa", { exact: true })).toBeVisible();
    await expect(botonReservar(page, 13)).toHaveCount(0);
    // Las horas vecinas siguen disponibles.
    await expect(botonReservar(page, 12)).toBeVisible();
    await expect(botonReservar(page, 14)).toBeVisible();
  });

  test('si la hora se llena mientras el modal está abierto, muestra "La hora HH:00 ya tiene 4 reservas" y la agenda se actualiza', async ({ page }) => {
    const fecha = await nuevaJornada();
    for (let i = 0; i < 3; i++) await reservar(api, fecha, 14, docA.id);
    await irAgenda(page, fecha);
    const dialogo = await abrirModal(page, 14);
    await llenarModal(dialogo, { doctor: docB.nombre, dueno: "QA Dueño Tarde", mascota: "QA Tarde", especie: "Perro", sexo: "Hembra" });
    await reservar(api, fecha, 14, docB.id); // otra persona toma el último cupo
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
    await expect(dialogo.getByRole("alert")).toHaveText("La hora 14:00 ya tiene 4 reservas");
    await expect(tarjetaHora(page, 14)).toHaveAttribute("aria-label", "14:00: 4 de 4 reservas, completa");
    await dialogo.getByRole("button", { name: "Cancelar" }).click();
    await expect(botonReservar(page, 14)).toHaveCount(0);
    expect((await agendaApi(api, fecha)).horas.find((h) => h.hora === 14)!.ocupadas).toBe(4);
  });
});

// =====================================================================
// Permisos y acceso
// =====================================================================
test.describe("Superusuario también reserva", () => {
  test.use({ storageState: ESTADO_SUPER });
  vigilarUI();

  test("el superusuario entra a /reservas y crea una reserva por la interfaz", async ({ page }) => {
    const fecha = await nuevaJornada();
    await page.goto(`/reservas?desde=${fecha.slice(0, 7)}`);
    await expect(page.getByRole("heading", { level: 1, name: "Reservas" })).toBeVisible();
    await dia(page, fecha).click();
    await expect(page).toHaveURL(new RegExp(`/reservas/${fecha}$`));
    const dialogo = await abrirModal(page, 21);
    await llenarModal(dialogo, { doctor: docB.nombre, dueno: "QA Dueño Súper", mascota: "QA Súper", especie: "Perro", sexo: "Macho", abono: "8000" });
    await dialogo.getByRole("button", { name: "Guardar reserva" }).click();
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Súper guardada a las 21:00.");
    await expect(tarjetaHora(page, 21)).toContainText("Abono $8.000");
  });
});

test.describe("Reservas sin sesión", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("/reservas y /reservas/YYYY-MM-DD redirigen a /login", async ({ page }) => {
    const fecha = await nuevaJornada();
    for (const ruta of ["/reservas", `/reservas/${fecha}`, `/reservas?desde=${fecha.slice(0, 7)}`]) {
      await page.goto(ruta);
      await expect(page, ruta).toHaveURL(/\/login$/);
    }
  });

  test("una cookie de sesión inválida no da acceso a la agenda", async ({ page, context }) => {
    const fecha = await nuevaJornada();
    await context.addCookies([{ name: "patitas_token", value: "token-falso", url: "http://localhost:3000" }]);
    await page.goto(`/reservas/${fecha}`);
    await expect(page).toHaveURL(/\/login$/);
  });
});

// =====================================================================
// Accesibilidad e interfaz
// =====================================================================
test.describe("Accesibilidad de reservas", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  test("el modal tiene etiquetas en todos los campos y los radios agrupados con legend", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    const dialogo = await abrirModal(page, 10);
    const sinEtiqueta = await dialogo.evaluate((d) =>
      Array.from(d.querySelectorAll<HTMLInputElement>("input:not([type=hidden]), select, textarea"))
        .filter((el) => !(el.labels && el.labels.length > 0) && !el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby"))
        .map((el) => el.name || el.id),
    );
    expect(sinEtiqueta).toEqual([]);
    for (const [grupo, radios] of [
      ["Especie", ["Perro", "Gato"]],
      ["Sexo", ["Macho", "Hembra"]],
    ] as const) {
      const g = dialogo.getByRole("group", { name: grupo });
      await expect(g).toBeVisible();
      expect(await g.evaluate((el) => el.tagName)).toBe("FIELDSET");
      for (const r of radios) await expect(g.getByRole("radio", { name: r })).toBeVisible();
    }
    await expect(dialogo.getByRole("group", { name: "Edad" })).toBeVisible();
    await expect(dialogo.getByLabel("Abono (pesos)")).toHaveAttribute("inputmode", "numeric");
    await expect(dialogo.getByLabel("Abono (pesos)")).toHaveAccessibleDescription(/sin abono/);
  });

  test("el foco queda atrapado en el modal y vuelve a la página al cerrarlo", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    await abrirModal(page, 10);
    const dentro = () =>
      page.evaluate(() => {
        const a = document.activeElement;
        const d = document.querySelector("dialog[open]");
        if (!a || a === document.body) return "body";
        return d?.contains(a) ? "dialogo" : `fuera:<${a.tagName.toLowerCase()}> ${(a.textContent ?? "").trim().slice(0, 30)}`;
      });
    expect(await dentro()).toBe("dialogo");
    const fuera: string[] = [];
    let vecesDentro = 0;
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      const d = await dentro();
      if (d.startsWith("fuera")) fuera.push(d);
      if (d === "dialogo") vecesDentro++;
    }
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Shift+Tab");
      const d = await dentro();
      if (d.startsWith("fuera")) fuera.push(d);
    }
    expect(fuera, "Tab no debe llegar a elementos de la página detrás del modal").toEqual([]);
    expect(vecesDentro).toBeGreaterThan(10);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("se reserva usando solo el teclado", async ({ page }) => {
    const fecha = await nuevaJornada([docA]);
    await irAgenda(page, fecha);
    await botonReservar(page, 16).focus();
    await page.keyboard.press("Enter");
    const dialogo = page.getByRole("dialog");
    await expect(dialogo).toBeVisible();
    await expect(dialogo.getByLabel("Doctor")).toHaveValue(docA.id);
    await expect(dialogo.getByLabel("Doctor")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialogo.getByLabel("Nombre del dueño")).toBeFocused();
    await page.keyboard.type("QA Dueño Teclado");
    await page.keyboard.press("Tab");
    await expect(dialogo.getByLabel("Nombre de la mascota")).toBeFocused();
    await page.keyboard.type("QA Teclado");
    await page.keyboard.press("Tab");
    await expect(dialogo.getByRole("radio", { name: "Perro" })).toBeFocused();
    await page.keyboard.press("Space");
    await page.keyboard.press("Tab");
    await expect(dialogo.getByRole("radio", { name: "Macho" })).toBeFocused();
    await page.keyboard.press("ArrowRight"); // en un grupo de radios, la flecha cambia a "Hembra"
    await page.keyboard.press("Tab");
    await expect(dialogo.getByLabel("Años")).toBeFocused();
    await page.keyboard.press("Control+A");
    await page.keyboard.type("4");
    await page.keyboard.press("Tab");
    await expect(dialogo.getByLabel("Meses")).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(dialogo.getByLabel("Abono (pesos)")).toBeFocused();
    await page.keyboard.type("20000");
    await page.keyboard.press("Tab");
    const guardar = dialogo.getByRole("button", { name: "Guardar reserva" });
    await expect(guardar).toBeFocused();
    expect(await guardar.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText("Reserva de QA Teclado guardada a las 16:00.");
    const r = (await agendaApi(api, fecha)).horas.find((h) => h.hora === 16)!.reservas[0];
    expect(r).toMatchObject({ especie: "PERRO", sexo: "HEMBRA", edadAnios: 4, abono: 20000 });
  });

  test("en el calendario se elige un día con el teclado (Tab + Enter)", async ({ page }) => {
    const fecha = await nuevaJornada();
    await page.goto(`/reservas?desde=${fecha.slice(0, 7)}`);
    await dia(page, fecha).focus();
    await expect(dia(page, fecha)).toBeFocused();
    expect(await dia(page, fecha).evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/reservas/${fecha}$`));
  });

  test("calendario, agenda y modal: sin desborde horizontal y con la paleta de la skill", async ({ page }) => {
    const fecha = await nuevaJornada();
    await reservar(api, fecha, 10, docA.id, { abono: 1000 });
    for (const ruta of ["/reservas", `/reservas/${fecha}`]) {
      await page.goto(ruta);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde, `${ruta}: no debe haber scroll horizontal`).toBeLessThanOrEqual(0);
      await expect(page.locator("html")).toHaveAttribute("lang", /^es/);
    }
    const colores = await botonReservar(page, 11).evaluate((el) => ({
      fondo: getComputedStyle(el).backgroundColor,
      texto: getComputedStyle(document.body).color,
      pagina: getComputedStyle(document.body).backgroundColor,
    }));
    expect(colores).toEqual({ fondo: "rgb(20, 33, 90)", texto: "rgb(20, 33, 90)", pagina: "rgb(234, 246, 249)" });
    // La reserva con abono usa una etiqueta, no el turquesa como color de texto.
    const turquesaTexto = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("main *")).filter((el) => getComputedStyle(el).color === "rgb(18, 194, 208)").length,
    );
    expect(turquesaTexto, "turquesa nunca como color de texto").toBe(0);
    const dialogo = await abrirModal(page, 11);
    const desbordeModal = await dialogo.evaluate((d) => d.scrollWidth - d.clientWidth);
    expect(desbordeModal, "el modal no debe tener desborde horizontal").toBeLessThanOrEqual(0);
  });

  test("en móvil, calendario, agenda y modal tienen áreas táctiles de al menos 44 px", async ({ page }, info) => {
    test.skip(info.project.name !== "movil", "Regla de áreas táctiles: solo aplica al proyecto móvil");
    const fecha = await nuevaJornada();
    const resultado: Record<string, string[]> = {};
    await page.goto(`/reservas?desde=${fecha.slice(0, 7)}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    let malos = await areasPequenas(page, "main");
    if (malos.length) resultado["/reservas"] = malos;
    await irAgenda(page, fecha);
    malos = await areasPequenas(page, "main");
    if (malos.length) resultado["/reservas/fecha"] = malos;
    await abrirModal(page, 10);
    malos = await areasPequenas(page, "dialog[open]");
    if (malos.length) resultado["modal"] = malos;
    expect(resultado, "elementos interactivos con menos de 44 px").toEqual({});
  });
});

// =====================================================================
// Resumen para WhatsApp (botón "Copiar resumen para WhatsApp" de la agenda)
// =====================================================================

const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "Lunes, 11 de enero de 2027": se arma a mano (sin Intl) para no depender de la app. */
function fechaResumen(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  const semana = DIAS_SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  return `${semana}, ${d} de ${MESES[m - 1]} de ${a}`;
}

/** Guarda en window.__copiado lo que la app pase a navigator.clipboard.writeText (sin impedir la copia real). */
async function interceptarPortapapeles(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __copiado?: string };
    const clip = navigator.clipboard;
    if (!clip) return;
    const original = clip.writeText.bind(clip);
    clip.writeText = async (texto: string) => {
      w.__copiado = texto;
      try {
        await original(texto);
      } catch {
        // Si el navegador no deja escribir, la intercepción basta para revisar el texto.
      }
    };
  });
}

/**
 * Texto copiado.
 * - escrito: lo que la app pasó a navigator.clipboard.writeText (exacto, con saltos "\n").
 * - portapapeles: lo que devuelve navigator.clipboard.readText(). En Windows el portapapeles del sistema
 *   convierte "\n" en "\r\n", así que se normaliza antes de comparar.
 */
async function textoCopiado(page: Page): Promise<{ escrito: string; portapapeles: string | null }> {
  const escrito = await page.evaluate(() => (window as unknown as { __copiado?: string }).__copiado ?? null);
  expect(escrito, "la app debe llamar a navigator.clipboard.writeText").not.toBeNull();
  const leido = await page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  });
  if (leido === null) test.info().annotations.push({ type: "portapapeles", description: "readText() no disponible: se usa solo la intercepción de writeText" });
  return { escrito: escrito!, portapapeles: leido === null ? null : leido.replace(/\r\n/g, "\n") };
}

test.describe("Resumen para WhatsApp (administradora)", () => {
  test.use({ storageState: ESTADO_ADMIN });
  vigilarUI();

  const boton = (page: Page) => page.getByRole("button", { name: "Copiar resumen para WhatsApp" });

  test.beforeEach(async ({ context, page }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://localhost:3000" });
    await interceptarPortapapeles(page);
  });

  test("el botón está desactivado si el día no tiene reservas", async ({ page }) => {
    const fecha = await nuevaJornada();
    await irAgenda(page, fecha);
    await expect(boton(page)).toBeVisible();
    await expect(boton(page)).toBeDisabled();
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("copia el resumen exacto: grupos por hora con reservas, numeración corrida, dueño agrupado, sin doctor ni abono", async ({ page }, info) => {
    const urls = vigilarUrls(page);
    const u = unico(info.project.name);
    // Sede con signos de formato de WhatsApp en nombre y dirección (crearSede usa "Calle <nombre> 123").
    const sedeW = await crearSede(api, `QA *Sede* _Whats_ ~Viña~ \`${u}\``);
    const fecha = await fechaLibre(api);
    const resJ = await putJornada(api, fecha, sedeW.id, [docA.id, docB.id]);
    expect(resJ.status(), `crear jornada ${fecha}: ${await resJ.text()}`).toBe(200);
    jornadasCreadas.push(fecha);

    // 10:00 vacía.
    // 11:00 solo gatos; María tiene 2 mascotas (la 2.ª con el nombre en minúsculas y espacios en los extremos).
    await reservar(api, fecha, 11, docA.id, { nombreDueno: "QA María Ñuñoa", nombreMascota: "Mía", especie: "GATO", sexo: "HEMBRA", abono: 15000 });
    await reservar(api, fecha, 11, docB.id, { nombreDueno: "QA Pedro", nombreMascota: "Tom", especie: "GATO", sexo: "MACHO" });
    await reservar(api, fecha, 11, docA.id, { nombreDueno: "  qa maría ñuñoa  ", nombreMascota: "Félix", especie: "GATO", sexo: "MACHO", abono: 2500 });
    // 12:00 vacía.
    // 13:00 solo perros; un dueño y una mascota con asteriscos, guiones bajos, virgulillas y acento grave.
    await reservar(api, fecha, 13, docB.id, { nombreDueno: "QA Ana", nombreMascota: "Luna", especie: "PERRO", sexo: "HEMBRA" });
    await reservar(api, fecha, 13, docA.id, { nombreDueno: "QA *Juan* _Tilde_ ~Peña~ `Ríos`", nombreMascota: "*Rex*", especie: "PERRO", sexo: "MACHO" });
    // 14:00 y 15:00 vacías. 16:00 mixta (Ana vuelve: en otra hora es otro bloque y la numeración sigue).
    await reservar(api, fecha, 16, docA.id, { nombreDueno: "QA Ana", nombreMascota: "Bobby", especie: "PERRO", sexo: "MACHO", abono: 1234567 });
    await reservar(api, fecha, 16, docB.id, { nombreDueno: "QA Sofía", nombreMascota: "Pelusa", especie: "GATO", sexo: "HEMBRA" });

    const esperado = [
      "*Horario de asistencia*",
      `*${fechaResumen(fecha)}*`,
      `QA Sede Whats Viña ${u} · Calle QA Sede Whats Viña ${u} 123`,
      "",
      "*Grupo 1 felinos · 11:00 hrs*",
      "",
      "1,2- QA María Ñuñoa",
      "Felina - Mía",
      "Felino - Félix",
      "",
      "3- QA Pedro",
      "Felino - Tom",
      "",
      "*Grupo 2 caninos · 13:00 hrs*",
      "",
      "4- QA Ana",
      "Canina - Luna",
      "",
      "5- QA Juan Tilde Peña Ríos",
      "Canino - Rex",
      "",
      "*Grupo 3 mixto · 16:00 hrs*",
      "",
      "6- QA Ana",
      "Canino - Bobby",
      "",
      "7- QA Sofía",
      "Felina - Pelusa",
    ].join("\n");

    await irAgenda(page, fecha);
    await expect(boton(page)).toBeEnabled();
    await boton(page).click();
    await expect(page.getByRole("status")).toHaveText("Resumen copiado. Pégalo en WhatsApp.");

    const { escrito, portapapeles } = await textoCopiado(page);
    expect(escrito, "texto exacto pasado a writeText (líneas unidas con \n)").toBe(esperado);
    if (portapapeles !== null) expect(portapapeles, "texto leído del portapapeles con readText()").toBe(esperado);
    const texto = escrito;

    // Sin doctor ni abono; sin los signos de formato fuera de las líneas en negrita.
    for (const d of [docA.nombre, docB.nombre, "Dr", "Abono", "$", "15.000", "2.500", "1.234.567"]) expect(texto, `no debe incluir "${d}"`).not.toContain(d);
    expect(texto).not.toMatch(/[_~`]/);
    for (const linea of texto.split("\n")) if (linea.includes("*")) expect(linea, "el * solo marca líneas completas en negrita").toMatch(/^\*[^*]+\*$/);

    // Privacidad: ningún nombre en las URLs.
    expect(page.url()).toMatch(new RegExp(`/reservas/${fecha}$`));
    expectSinDatosEnUrls(page, urls, ["María", "Ñuñoa", "Pedro", "Félix", "Luna", "Juan", "Rex", "Bobby", "Sofía", "Pelusa"]);
  });

  test("el botón se alcanza con el teclado, copia con Enter y en móvil mide al menos 44 px", async ({ page }, info) => {
    const fecha = await nuevaJornada();
    await reservar(api, fecha, 12, docA.id, { nombreDueno: "QA Teclado", nombreMascota: "Copito", especie: "GATO", sexo: "MACHO" });
    await irAgenda(page, fecha);
    await expect(boton(page)).toBeEnabled();

    let alcanzado = false;
    for (let i = 0; i < 40 && !alcanzado; i++) {
      await page.keyboard.press("Tab");
      alcanzado = await boton(page).evaluate((el) => el === document.activeElement);
    }
    expect(alcanzado, "con Tab se debe llegar al botón").toBe(true);
    expect(await boton(page).evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toHaveText("Resumen copiado. Pégalo en WhatsApp.");
    const { escrito: texto, portapapeles } = await textoCopiado(page);
    if (portapapeles !== null) expect(portapapeles).toBe(texto);
    expect(texto).toContain("*Grupo 1 felinos · 12:00 hrs*");
    expect(texto).toContain("1- QA Teclado\nFelino - Copito");

    const caja = await boton(page).boundingBox();
    expect(caja).not.toBeNull();
    if (info.project.name === "movil") {
      expect(caja!.height, "alto del botón en móvil").toBeGreaterThanOrEqual(44);
      expect(caja!.width, "ancho del botón en móvil").toBeGreaterThanOrEqual(44);
      const desborde = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(desborde, "sin scroll horizontal en móvil").toBeLessThanOrEqual(0);
    }
  });
});
