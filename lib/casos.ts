import type { Caso, Reglas } from "./tipos";
import ebrard from "@/datos/casos/ebrard.json";
import pena from "@/datos/casos/pena.json";
import celia from "@/datos/casos/celia.json";
import taboada from "@/datos/casos/taboada.json";
import reglasArchivo from "@/reglas/reglas.json";

/** Casos grabados el 2 dic 2026 con datos reales de OpenSanctions. Son figuras públicas, no clientes. */
export const CASOS = [taboada, pena, ebrard, celia] as Caso[];
export const caso = (id: string) => CASOS.find((c) => c.id === id)!;

/** Las reglas con las que corrió el agente en el webinar. */
export const REGLAS_DEL_WEBINAR: Reglas = { corte: 0.9, maxBusquedas: 3, exigirNombreIdentico: false, puntajeExactoConfirma: true };

/** Las reglas actuales del repo (reglas/reglas.json). */
export const REGLAS: Reglas = reglasArchivo;

export const mismasReglas = (a: Reglas, b: Reglas) =>
  a.corte === b.corte && a.maxBusquedas === b.maxBusquedas &&
  a.exigirNombreIdentico === b.exigirNombreIdentico && a.puntajeExactoConfirma === b.puntajeExactoConfirma;
