import { expect, test } from "@playwright/test";
import { API_URL, ESTADO_ADMIN, ESTADO_SUPER, tokenDe, unico } from "./helpers/sesion";

test.describe("Administradora: sin acceso a configuración", () => {
  test.use({ storageState: ESTADO_ADMIN });

  for (const ruta of ["/configuracion", "/configuracion/sedes", "/configuracion/doctores", "/configuracion/jornadas"]) {
    test(`al entrar a ${ruta} es redirigida a /reservas`, async ({ page }) => {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/reservas$/);
      await expect(page.getByRole("heading", { name: /Sedes|Doctores|Configuración/ })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Configuración" })).toHaveCount(0);
      await expect(page.getByRole("link", { name: "Volver a Configuración" })).toHaveCount(0);
    });
  }
});

test.describe("Administradora vía API", () => {
  const auth = () => ({ Authorization: `Bearer ${tokenDe("administradora")}` });

  test("no puede crear sedes (POST /sedes → 403) pero sí listarlas (GET /sedes → 200)", async ({ request }, info) => {
    const post = await request.post(`${API_URL}/sedes`, {
      headers: auth(),
      data: { nombre: `QA Admin ${unico(info.project.name)}`, direccion: "Calle 1" },
    });
    expect(post.status()).toBe(403);
    const get = await request.get(`${API_URL}/sedes`, { headers: auth() });
    expect(get.status()).toBe(200);
    expect(Array.isArray(await get.json())).toBe(true);
  });

  test("no puede crear doctores (POST /doctores → 403) pero sí listarlos (GET /doctores → 200)", async ({ request }, info) => {
    const post = await request.post(`${API_URL}/doctores`, {
      headers: auth(),
      data: { nombre: `QA Admin ${unico(info.project.name)}` },
    });
    expect(post.status()).toBe(403);
    const get = await request.get(`${API_URL}/doctores`, { headers: auth() });
    expect(get.status()).toBe(200);
    expect(Array.isArray(await get.json())).toBe(true);
  });

  test("no puede editar ni desactivar sedes ni doctores (PATCH → 403)", async ({ request }) => {
    const sup = { Authorization: `Bearer ${tokenDe("superusuario")}` };
    for (const entidad of ["sedes", "doctores"] as const) {
      const lista = (await (await request.get(`${API_URL}/${entidad}`, { headers: sup })).json()) as { id: string }[];
      expect(lista.length).toBeGreaterThan(0);
      const res = await request.patch(`${API_URL}/${entidad}/${lista[0].id}`, {
        headers: auth(),
        data: entidad === "sedes" ? { activa: false } : { activo: false },
      });
      expect(res.status(), `PATCH /${entidad}`).toBe(403);
    }
  });
});

test.describe("Superusuario vía API", () => {
  test.use({ storageState: ESTADO_SUPER });

  test("puede crear sedes y doctores (201)", async ({ request }, info) => {
    const h = { Authorization: `Bearer ${tokenDe("superusuario")}` };
    const s = await request.post(`${API_URL}/sedes`, {
      headers: h,
      data: { nombre: `QA API ${unico(info.project.name)}`, direccion: "Calle API 1" },
    });
    expect(s.status()).toBe(201);
    const d = await request.post(`${API_URL}/doctores`, { headers: h, data: { nombre: `QA API ${unico(info.project.name)}` } });
    expect(d.status()).toBe(201);
  });
});
