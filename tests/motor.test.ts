// Tests del motor de reglas (lib/motor.ts). Es determinístico, así que se prueba exacto.
// Corre con: npm test
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { caso, CASOS, REGLAS_DEL_WEBINAR } from "../lib/casos";
import { etiquetaAutomatica, recorrer } from "../lib/motor";
import { llenarInstrucciones } from "../lib/instrucciones";
import { validarReglas } from "../lib/servidor";
import { filaCsv } from "../lib/auditoria";
import { leerEntrada } from "../lib/busqueda";
import type { Coincidencia, Reglas } from "../lib/tipos";

const R = REGLAS_DEL_WEBINAR;
const con = (cambios: Partial<Reglas>): Reglas => ({ ...R, ...cambios });
const correr = (id: string, reglas: Reglas = R) => {
  const c = caso(id);
  return recorrer(c.cliente, c.busquedas, reglas);
};
const coincidencia = (puntaje: number): Coincidencia => ({ coincidencia: "X", puntaje, cargo: "", temas: [], fuente: "" });

describe("los 4 casos grabados con las reglas del webinar", () => {
  it("Ebrard: puntaje 1 y país MX → Posible PEP", () => {
    const r = correr("ebrard");
    assert.equal(r.veredicto, "Posible PEP");
    assert.equal(r.nodoFinal, "vPosible");
    assert.equal(r.busquedasHechas, 1);
  });

  it("Peña Nieta (typo): 0.90 sin datos que confirmen, corrige el nombre y llega a 1 → Posible PEP en la 2.ª búsqueda", () => {
    const r = correr("pena");
    assert.equal(r.veredicto, "Posible PEP");
    assert.equal(r.busquedasHechas, 2);
  });

  it("Celia Cruz: la mejor coincidencia es otra persona (0.79) → No puedo concluir", () => {
    const r = correr("celia");
    assert.equal(r.veredicto, "No puedo concluir");
    assert.equal(r.nodoFinal, "vNoConcluye");
  });

  it("Taboada: 0.91 pasa el corte pero solo hay nombre → No puedo concluir (no se queda con la etiqueta)", () => {
    const r = correr("taboada");
    assert.equal(r.etiquetaAutomatica, "Posible PEP");
    assert.equal(r.veredicto, "No puedo concluir");
  });

  it("con las reglas del webinar, la regla coincide con lo que dijo el agente en los 4 casos", () => {
    for (const c of CASOS) assert.equal(recorrer(c.cliente, c.busquedas, R).veredicto, c.agenteGrabado.veredicto, c.id);
  });
});

describe("los knobs cambian el resultado", () => {
  it("el bug del webinar: exigirNombreIdentico hace que Ebrard pase como No es PEP (falso negativo)", () => {
    const r = correr("ebrard", con({ exigirNombreIdentico: true }));
    assert.equal(r.veredicto, "No es PEP");
    assert.equal(r.nodoFinal, "vSinIndicios");
    assert.ok(caso("ebrard").pepReal);
  });

  it("Peña Nieta con maxBusquedas 1 no alcanza a corregir el typo → No puedo concluir", () => {
    const r = correr("pena", con({ maxBusquedas: 1 }));
    assert.equal(r.veredicto, "No puedo concluir");
    assert.equal(r.busquedasHechas, 1);
  });

  it("puntajeExactoConfirma apagado: Peña Nieta con solo el nombre ya no se confirma", () => {
    assert.equal(correr("pena", con({ puntajeExactoConfirma: false })).veredicto, "No puedo concluir");
  });

  it("puntajeExactoConfirma apagado no afecta a Ebrard: el país sí confirma", () => {
    assert.equal(correr("ebrard", con({ puntajeExactoConfirma: false })).veredicto, "Posible PEP");
  });

  it("subir el corte a 0.95: Taboada ya no pasa el corte y sigue sin concluir", () => {
    const r = correr("taboada", con({ corte: 0.95 }));
    assert.equal(r.etiquetaAutomatica, "Revisar: coincidencia débil");
    assert.equal(r.veredicto, "No puedo concluir");
  });

  it("un país distinto descarta la coincidencia → No es PEP: es otra persona", () => {
    const c = caso("celia");
    const r = recorrer({ ...c.cliente, pais: "cu" }, c.busquedas, R);
    assert.equal(r.veredicto, "No es PEP");
    assert.equal(r.nodoFinal, "vOtraPersona");
  });

  it("sin coincidencias en ninguna búsqueda → No es PEP, sin indicios", () => {
    const r = recorrer({ nombre: "Nadie" }, [{ nombre: "Nadie", resultado: null }], R);
    assert.equal(r.veredicto, "No es PEP");
    assert.equal(r.nodoFinal, "vSinIndicios");
  });
});

describe("piezas sueltas", () => {
  it("etiqueta automática: el corte es inclusivo", () => {
    assert.equal(etiquetaAutomatica(coincidencia(0.9), R), "Posible PEP");
    assert.equal(etiquetaAutomatica(coincidencia(0.8999), R), "Revisar: coincidencia débil");
    assert.equal(etiquetaAutomatica(null, R), "Sin indicios en OpenSanctions");
  });

  it("las instrucciones quedan sin marcadores {{ }}", () => {
    const plantilla = "corte {{corte}}, máx {{maxBusquedas}}. {{reglaNombreExacto}}";
    const lleno = llenarInstrucciones(plantilla, R);
    assert.doesNotMatch(lleno, /\{\{/);
    assert.match(lleno, /corte 0\.90, máx 3/);
  });

  it("validarReglas rechaza valores fuera de rango", () => {
    assert.ok(validarReglas(R));
    assert.equal(validarReglas({ ...R, corte: 1.5 }), null);
    assert.equal(validarReglas({ ...R, maxBusquedas: 0 }), null);
    assert.equal(validarReglas({ ...R, maxBusquedas: 2.5 }), null);
    assert.equal(validarReglas({ ...R, exigirNombreIdentico: "no" }), null);
  });

  it("la fila de auditoría escapa comas y comillas", () => {
    const fila = filaCsv(
      { nombre: 'Ana "La" Pérez', resultado: "Posible PEP", mejor: { ...coincidencia(1), cargo: "Senadora, 2020-", temas: ["role.pep", "role.rca"] } },
      new Date("2026-12-03T00:00:00Z"),
    );
    assert.equal(fila, '2026-12-03T00:00:00.000Z,"Ana ""La"" Pérez",,,Posible PEP,X,1,"Senadora, 2020-",role.pep role.rca,');
  });

  it("leerEntrada: cadenas vacías cuentan como 'no lo sé' y el país va en minúsculas", () => {
    assert.deepEqual(leerEntrada({ nombre: " Ana ", pais: "MX", fecha_nacimiento: "" }), { nombre: "Ana", pais: "mx", fecha: undefined });
    assert.equal(leerEntrada({ nombre: "  " }), null);
  });
});
