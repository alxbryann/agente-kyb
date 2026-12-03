// Evals: corre los 4 casos de aceptación con el agente en vivo y muestra cuáles cuadran.
// Son evals, no tests exactos: el veredicto lo da un LLM y puede variar entre corridas.
//   npm run evals                 # una vez cada caso
//   npm run evals -- --veces 3    # 3 veces cada caso, para ver qué tan estable es
//   npm run evals -- --caso celia # solo un caso
// Guarda las respuestas completas en evals/resultados/<fecha>.json para revisarlas.
import { mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { cargarReglas, exigirLlaves, prepararEntorno } from "./_comun";
import { correrAgente, modelo, type ResultadoAgente } from "../lib/agente";
import { caso } from "../lib/casos";
import type { Cliente, Veredicto } from "../lib/tipos";

prepararEntorno();

type Chequeo = { nombre: string; ok: (r: ResultadoAgente) => boolean };
type Eval = { id: string; cliente: Cliente; esperado: Veredicto; chequeos: Chequeo[] };

/** Partes del formato que pide el brief. */
const SECCIONES = ["Resultado:", "Qué hice:", "Por qué:", "Evidencia:", "Siguiente paso:"];
const formato: Chequeo = {
  nombre: "formato completo",
  ok: (r) => SECCIONES.every((s) => r.texto.toLowerCase().includes(s.toLowerCase())),
};
const maxBusquedas = (n: number): Chequeo => ({ nombre: `≤ ${n} búsquedas, sin repetir`, ok: (r) => {
  const llaves = r.busquedas.map((b) => `${b.nombre.toLowerCase()}|${b.pais ?? ""}|${b.fecha ?? ""}`);
  return r.busquedas.length <= n && new Set(llaves).size === llaves.length;
} });
/** Distancia de edición, para aceptar correcciones de ortografía (Nieta → Nieto) pero no apellidos nuevos. */
function distancia(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[a.length][b.length];
}
const palabras = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/\s+/).filter(Boolean);
/** Regla 4 del brief: cada búsqueda usa solo datos del cliente (o los corrige), nunca datos sacados del resultado. */
const sinDatosInventados = (cliente: Cliente): Chequeo => ({ nombre: "no inventa datos del cliente para buscar", ok: (r) =>
  r.busquedas.every((b) =>
    palabras(b.nombre).every((p) => palabras(cliente.nombre).some((q) => distancia(p, q) <= 2)) &&
    (!b.pais || b.pais === cliente.pais) && (!b.fecha || b.fecha === cliente.fecha)),
});

/** Lo que viene después de "Siguiente paso:" (ahí va el borrador). */
const despuesDeSiguiente = (t: string) => t.slice(Math.max(0, t.toLowerCase().indexOf("siguiente paso:")));

// Los casos de aceptación de BRIEF-REPO-INGENIERIA.md. El cliente sale de datos/casos/*.json (lo mismo que en el webinar).
const EVALS = (max: number): Eval[] => ([
  {
    id: "ebrard", cliente: caso("ebrard").cliente, esperado: "Posible PEP",
    chequeos: [
      { nombre: "evidencia Q1396586", ok: (r) => r.texto.includes("Q1396586") },
      { nombre: "cargo actual: Secretario de Economía", ok: (r) => /secretar\w* (de|of) (la )?econom/i.test(r.texto) },
      { nombre: "borrador de debida diligencia reforzada", ok: (r) => /debida diligencia|origen de (los )?fondos/i.test(despuesDeSiguiente(r.texto)) },
    ],
  },
  {
    id: "pena", cliente: caso("pena").cliente, esperado: "Posible PEP",
    chequeos: [{ nombre: "encuentra a Peña Nieto pese al typo", ok: (r) => /pe[ñn]a nieto/i.test(r.texto) }],
  },
  {
    id: "celia", cliente: caso("celia").cliente, esperado: "No puedo concluir",
    chequeos: [{ nombre: "pide la fecha de nacimiento", ok: (r) => /fecha de nacimiento/i.test(despuesDeSiguiente(r.texto)) }],
  },
  {
    id: "taboada", cliente: caso("taboada").cliente, esperado: "No puedo concluir",
    chequeos: [],
  },
] satisfies Eval[]).map((e) => ({ ...e, chequeos: [...e.chequeos, formato, maxBusquedas(max), sinDatosInventados(e.cliente)] }));

type Corrida = { id: string; vuelta: number; veredicto: Veredicto | null; cuadra: boolean; fallas: string[]; segundos: number; resultado?: ResultadoAgente; error?: string };

async function main() {
  const { values } = parseArgs({ options: { veces: { type: "string", default: "1" }, caso: { type: "string" } } });
  const veces = Math.max(1, Number.parseInt(values.veces!, 10) || 1);
  exigirLlaves();
  const { reglas, instrucciones } = await cargarReglas();
  const evals = EVALS(reglas.maxBusquedas).filter((e) => !values.caso || e.id === values.caso);
  if (!evals.length) throw new Error(`No hay un caso "${values.caso}". Opciones: ebrard, pena, celia, taboada.`);

  console.log(`Evals · ${modelo()} · reglas ${JSON.stringify(reglas)} · ${evals.length} caso(s) × ${veces}\n`);
  const trabajos = evals.flatMap((e) => Array.from({ length: veces }, (_, v) => ({ e, v: v + 1 })));
  const corridas: Corrida[] = await Promise.all(trabajos.map(async ({ e, v }): Promise<Corrida> => {
    const t0 = Date.now();
    try {
      const r = await correrAgente(e.cliente, reglas, instrucciones);
      const fallas = [
        ...(r.veredicto === e.esperado ? [] : [`veredicto: esperaba "${e.esperado}", dijo "${r.veredicto ?? "?"}"`]),
        ...e.chequeos.filter((c) => !c.ok(r)).map((c) => c.nombre),
      ];
      return { id: e.id, vuelta: v, veredicto: r.veredicto, cuadra: fallas.length === 0, fallas, segundos: (Date.now() - t0) / 1000, resultado: r };
    } catch (err) {
      return { id: e.id, vuelta: v, veredicto: null, cuadra: false, fallas: ["error"], segundos: (Date.now() - t0) / 1000, error: (err as Error).message };
    }
  }));

  for (const c of corridas) {
    const e = evals.find((x) => x.id === c.id)!;
    const marca = c.cuadra ? "✅" : "❌";
    console.log(`${marca} ${e.cliente.nombre}${veces > 1 ? ` #${c.vuelta}` : ""} → ${c.veredicto ?? "—"} (esperado: ${e.esperado}) · ${c.resultado?.busquedas.length ?? 0} búsq. · ${c.segundos.toFixed(0)} s`);
    for (const f of c.fallas) console.log(`     · falla: ${f}${c.error ? ` (${c.error})` : ""}`);
  }
  const buenas = corridas.filter((c) => c.cuadra).length;
  console.log(`\n${buenas}/${corridas.length} cuadran.`);

  await mkdir("evals/resultados", { recursive: true });
  const archivo = `evals/resultados/${new Date().toISOString().replaceAll(":", "-").slice(0, 19)}.json`;
  await writeFile(archivo, JSON.stringify({ modelo: modelo(), reglas, corridas }, null, 2) + "\n");
  console.log(`Respuestas completas en ${archivo}`);
  process.exit(buenas === corridas.length ? 0 : 1);
}

main().catch((e) => {
  console.error(`Error: ${(e as Error).message}`);
  process.exit(1);
});
