import { pruebasCatalogo } from "./helpers/catalogo";

pruebasCatalogo({
  entidad: "sedes",
  ruta: "/configuracion/sedes",
  tituloNuevo: "Nueva sede",
  textoCrear: "Agregar sede",
  singular: "Sede",
  creado: "Sede creada.",
  duplicado: "Ya existe una sede con ese nombre",
  etiquetaInactivo: "Inactiva",
  activos: "activas",
  extras: [{ etiqueta: "Dirección", vacio: "La dirección es obligatoria", valor: (s) => `Calle ${s} 123` }],
});
