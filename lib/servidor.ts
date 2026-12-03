// Utilidades que solo corren en el servidor.
import type { Reglas } from "./tipos";

/** El modo en vivo se enciende a propósito, nunca por accidente en un despliegue público. */
export const enVivo = () => process.env.MODO_EN_VIVO === "1" && !!process.env.OPENSANCTIONS_API_KEY;
/** Guardar archivos desde la interfaz solo tiene sentido corriendo en tu máquina. */
export const puedeGuardar = () => process.env.NODE_ENV === "development";

export function validarReglas(r: unknown): Reglas | null {
  const x = r as Partial<Reglas>;
  if (!x || typeof x !== "object") return null;
  if (typeof x.corte !== "number" || x.corte < 0 || x.corte > 1) return null;
  if (!Number.isInteger(x.maxBusquedas) || x.maxBusquedas! < 1 || x.maxBusquedas! > 5) return null;
  if (typeof x.exigirNombreIdentico !== "boolean" || typeof x.puntajeExactoConfirma !== "boolean") return null;
  return { corte: Math.round(x.corte * 100) / 100, maxBusquedas: x.maxBusquedas!, exigirNombreIdentico: x.exigirNombreIdentico, puntajeExactoConfirma: x.puntajeExactoConfirma };
}
