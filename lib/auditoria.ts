// Registro de auditoría: una fila por búsqueda en OpenSanctions, haya o no resultados.
// Mismas columnas que el Google Sheet del webinar. Es un CSV para que se abra en Excel o Sheets.
import { appendFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import type { Coincidencia } from "./tipos";

export const COLUMNAS = [
  "Fecha", "Nombre buscado", "País", "Fecha nac.", "Resultado",
  "Mejor coincidencia", "Puntaje", "Cargo", "Temas", "Fuente",
] as const;

/** Dónde se escribe. Por defecto registro/auditoria.csv en la raíz del repo (ignorado por git). */
export const rutaRegistro = () => process.env.REGISTRO_AUDITORIA || path.join(process.cwd(), "registro", "auditoria.csv");

export type FilaAuditoria = {
  nombre: string;
  pais?: string;
  fecha?: string;
  /** La etiqueta automática, o "Error: …" si la búsqueda falló. */
  resultado: string;
  mejor: Coincidencia | null;
};

const celda = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);

export function filaCsv(f: FilaAuditoria, ahora = new Date()) {
  const m = f.mejor;
  return [
    ahora.toISOString(), f.nombre, f.pais ?? "", f.fecha ?? "", f.resultado,
    m?.coincidencia ?? "", m ? String(m.puntaje) : "", m?.cargo ?? "", m?.temas.join(" ") ?? "", m?.fuente ?? "",
  ].map(celda).join(",");
}

/**
 * Agrega la fila al CSV. Nunca rompe la búsqueda: si no se puede escribir
 * (por ejemplo, un disco de solo lectura), lo avisa en consola y sigue.
 */
export async function registrarBusqueda(f: FilaAuditoria) {
  const ruta = rutaRegistro();
  try {
    await mkdir(path.dirname(ruta), { recursive: true });
    const nuevo = await stat(ruta).then(() => false, () => true);
    await appendFile(ruta, (nuevo ? COLUMNAS.join(",") + "\n" : "") + filaCsv(f) + "\n", "utf8");
  } catch (e) {
    console.error(`No pude escribir el registro de auditoría en ${ruta}: ${(e as Error).message}`);
  }
}
