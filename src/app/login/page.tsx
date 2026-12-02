import { Huella } from "@/components/huella";
import { FormularioLogin } from "./formulario-login";

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <Huella className="h-14 w-14 text-turquesa" />
          <h1 className="mt-2 text-2xl font-extrabold">Patitas Callejeras</h1>
          <p className="text-sm font-semibold text-azul">Reservas de castración · Acceso interno</p>
        </div>
        <FormularioLogin />
      </div>
    </main>
  );
}
