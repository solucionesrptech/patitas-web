import { pruebasCatalogo } from "./helpers/catalogo";

pruebasCatalogo({
  entidad: "doctores",
  ruta: "/configuracion/doctores",
  tituloNuevo: "Nuevo doctor",
  textoCrear: "Agregar doctor",
  singular: "Doctor",
  creado: "Doctor creado.",
  duplicado: "Ya existe un doctor con ese nombre",
  etiquetaInactivo: "Inactivo",
  activos: "activos",
  extras: [],
});
