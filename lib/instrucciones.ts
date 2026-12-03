import type { Reglas } from "./tipos";

/** Llena los {{marcadores}} de reglas/instrucciones.md con los valores de reglas.json. */
export function llenarInstrucciones(plantilla: string, r: Reglas) {
  const nombreExacto = r.puntajeExactoConfirma
    ? "Si solo tienes el nombre y el puntaje es exactamente 1, cuenta como confirmación: no busques más."
    : "Si solo tienes el nombre, un puntaje alto no basta para confirmar, aunque sea 1: decide \"No puedo concluir\" y pide el dato que falta.";
  return plantilla
    .replaceAll("{{corte}}", r.corte.toFixed(2))
    .replaceAll("{{maxBusquedas}}", String(r.maxBusquedas))
    .replaceAll("{{reglaNombreExacto}}", nombreExacto);
}
