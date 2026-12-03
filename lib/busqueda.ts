// La herramienta buscar_pep, compartida por el agente (lib/agente.ts) y el servidor MCP (scripts/mcp.ts).
// Busca en OpenSanctions, calcula la etiqueta automática y deja la fila de auditoría.
import { registrarBusqueda } from "./auditoria";
import { etiquetaAutomatica, filtrarPorNombre } from "./motor";
import { buscarEnOpenSanctions } from "./opensanctions";
import type { Busqueda, Coincidencia, Reglas } from "./tipos";

export const DESCRIPCION_HERRAMIENTA =
  "Busca a una persona en OpenSanctions (solo PEP y familiares o allegados) y regresa hasta 3 coincidencias con su puntaje, cargo, temas y fuente, más la etiqueta automática. Usa cadena vacía en país o fecha si no los tienes.";

export type EntradaBusqueda = { nombre: string; pais?: string; fecha?: string };
export type SalidaBusqueda = { etiqueta_automatica: string; coincidencias: Coincidencia[] };

/** Limpia la entrada que manda el modelo: cadenas vacías cuentan como "no lo sé". */
export function leerEntrada(input: unknown): EntradaBusqueda | null {
  const { nombre, pais, fecha_nacimiento } = (input ?? {}) as Record<string, unknown>;
  if (typeof nombre !== "string" || !nombre.trim()) return null;
  const opcional = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
  return { nombre: nombre.trim(), pais: opcional(pais)?.toLowerCase(), fecha: opcional(fecha_nacimiento) };
}

/**
 * Corre una búsqueda. Lanza error si OpenSanctions falla (después de registrarlo).
 * Si se pasa `busquedas`, agrega la búsqueda ahí (el agente las cuenta para el máximo).
 */
export async function buscarPep(e: EntradaBusqueda, reglas: Reglas, busquedas?: Busqueda[]): Promise<SalidaBusqueda> {
  let todas: Coincidencia[];
  try {
    todas = await buscarEnOpenSanctions(e.nombre, e.pais, e.fecha);
  } catch (err) {
    await registrarBusqueda({ ...e, resultado: `Error: ${(err as Error).message}`, mejor: null });
    throw err;
  }
  const b: Busqueda = { nombre: e.nombre, pais: e.pais, fecha: e.fecha, resultado: todas[0] ?? null };
  busquedas?.push(b);
  // Regla con error (opcional): descarta si el nombre no es idéntico. Así se reproduce el bug del webinar.
  const visibles = reglas.exigirNombreIdentico ? todas.filter((c) => filtrarPorNombre({ ...b, resultado: c }, reglas).resultado) : todas;
  const etiqueta = etiquetaAutomatica(visibles[0] ?? null, reglas);
  await registrarBusqueda({ ...e, resultado: etiqueta, mejor: todas[0] ?? null });
  return { etiqueta_automatica: etiqueta, coincidencias: visibles };
}
