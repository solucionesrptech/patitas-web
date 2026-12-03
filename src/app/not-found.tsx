import Link from "next/link";
import { Huella } from "@/components/huella";

/** Página 404 en español. */
export default function NoEncontrada() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <Huella className="h-12 w-12 text-turquesa" />
      <h1 className="text-2xl font-extrabold">Página no encontrada</h1>
      <p className="text-azul">La dirección no existe o la fecha no es válida.</p>
      <Link
        href="/"
        className="inline-flex min-h-11 items-center rounded-lg bg-marino px-4 font-bold text-white hover:bg-azul focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-azul"
      >
        Ir al inicio
      </Link>
    </main>
  );
}
