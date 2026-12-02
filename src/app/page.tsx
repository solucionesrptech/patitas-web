import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Cargando } from "@/components/cargando";
import { exigirUsuario, panelDe } from "@/lib/auth";

/** La raíz solo deriva al panel del rol (o al login). */
export default function Inicio() {
  return (
    <Suspense fallback={<Cargando />}>
      <Derivar />
    </Suspense>
  );
}

async function Derivar(): Promise<null> {
  const usuario = await exigirUsuario();
  redirect(panelDe(usuario.rol));
}
