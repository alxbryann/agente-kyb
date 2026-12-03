// Corre un caso con el agente en vivo y entrega el formato completo.
//   npm run caso -- "Marcelo Ebrard Casaubón" --pais mx
//   npm run caso -- "Celia Cruz" --fecha 1925-10-21
// Cada búsqueda queda en el registro de auditoría (registro/auditoria.csv).
import { parseArgs } from "node:util";
import { cargarReglas, exigirLlaves, prepararEntorno } from "./_comun";
import { correrAgente, modelo } from "../lib/agente";
import { rutaRegistro } from "../lib/auditoria";

prepararEntorno();

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    pais: { type: "string" },
    fecha: { type: "string" },
    json: { type: "boolean", default: false },
    ayuda: { type: "boolean", short: "h", default: false },
  },
});

const nombre = positionals.join(" ").trim();
if (values.ayuda || !nombre) {
  console.log('Uso: npm run caso -- "<nombre>" [--pais mx] [--fecha AAAA-MM-DD|AAAA] [--json]');
  process.exit(nombre ? 0 : 1);
}
exigirLlaves();

async function main() {
  const { reglas, instrucciones } = await cargarReglas();
  const cliente = { nombre, pais: values.pais?.trim().toLowerCase() || undefined, fecha: values.fecha?.trim() || undefined };
  const resultado = await correrAgente(cliente, reglas, instrucciones);

  if (values.json) {
    console.log(JSON.stringify({ cliente, reglas, ...resultado }, null, 2));
  } else {
    console.log(resultado.texto);
    console.log(`\n— ${modelo()} · ${resultado.busquedas.length} búsqueda(s) · veredicto leído: ${resultado.veredicto ?? "no se pudo leer"} · registro: ${rutaRegistro()}`);
  }
}

main().catch((e) => {
  console.error(`Error: ${(e as Error).message}`);
  process.exit(1);
});
