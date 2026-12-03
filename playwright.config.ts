import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * El video necesita el ffmpeg de Playwright (no se descarga automáticamente).
 * Si no está, se desactiva el video en vez de fallar todas las pruebas; para habilitarlo:
 * `npx playwright install ffmpeg`.
 */
function hayFfmpeg(): boolean {
  try {
    const navegadores = JSON.parse(
      fs.readFileSync(path.join(require.resolve("playwright-core/package.json"), "..", "browsers.json"), "utf8"),
    ) as { browsers: { name: string; revision: string }[] };
    const rev = navegadores.browsers.find((b) => b.name === "ffmpeg")?.revision;
    const base =
      process.env.PLAYWRIGHT_BROWSERS_PATH ??
      (process.platform === "win32"
        ? path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright")
        : path.join(os.homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache", "ms-playwright"));
    return !!rev && fs.existsSync(path.join(base, `ffmpeg-${rev}`));
  } catch {
    return false;
  }
}

/**
 * Pruebas e2e de patitas-web.
 * Los servidores (web :3000 y API :3001) se levantan aparte, apuntando a la base de PRUEBAS.
 * No se descargan navegadores: se usa el Chrome instalado (channel "chrome").
 */

const sufijo = process.env.PW_SUFIJO ? `-${process.env.PW_SUFIJO}` : "";
// Con PW_SLOWMO (navegador visible y lento) cada acción espera más: se amplían los límites de tiempo.
const lento = Number(process.env.PW_SLOWMO ?? 0) > 0;

export default defineConfig({
  testDir: "./e2e",
  // Secuencial: las pruebas comparten la base de pruebas y verifican conteos de la lista.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: lento ? 180_000 : 60_000, // por prueba
  expect: { timeout: 10_000 },
  globalTimeout: (lento ? 90 : 15) * 60_000, // toda la ejecución
  // PW_SUFIJO=movil guarda informe y artefactos aparte (playwright-report-movil, test-results-movil)
  // para que una ejecución por proyecto no borre la anterior.
  outputDir: `test-results${sufijo}`,
  reporter: [["html", { open: "never", outputFolder: `playwright-report${sufijo}` }], ["list"]],
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    locale: "es-CL",
    timezoneId: "America/Santiago",
    trace: "on",
    video: hayFfmpeg() ? "on" : "off",
    screenshot: "on",
    // Para seguir las pruebas en vivo: PW_SLOWMO=400 npx playwright test --headed
    launchOptions: { slowMo: Number(process.env.PW_SLOWMO ?? 0) },
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "escritorio",
      use: { ...devices["Desktop Chrome"], channel: "chrome" },
      dependencies: ["setup"],
    },
    {
      name: "movil",
      use: { ...devices["Pixel 7"], channel: "chrome" },
      dependencies: ["setup"],
    },
  ],
});
