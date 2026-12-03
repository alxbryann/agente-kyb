// Lo que comparten los scripts (caso, evals, mcp): ubicarse en la raíz del repo, leer .env y las reglas.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { llenarInstrucciones } from "../lib/instrucciones";
import { validarReglas } from "../lib/servidor";
import type { Reglas } from "../lib/tipos";

/** La raíz del repo, sin importar desde dónde se lance el script (Claude Desktop no deja elegir carpeta). */
export const RAIZ = path.resolve(__dirname, "..");

/** Se para en la raíz y carga .env si existe. Llamar antes de todo lo demás. */
export function prepararEntorno() {
  process.chdir(RAIZ);
  if (existsSync(".env")) process.loadEnvFile(".env");
}

/** Lee reglas/reglas.json y reglas/instrucciones.md, y llena los marcadores del prompt. */
export async function cargarReglas(): Promise<{ reglas: Reglas; instrucciones: string }> {
  const reglas = validarReglas(JSON.parse(await readFile("reglas/reglas.json", "utf8")));
  if (!reglas) throw new Error("reglas/reglas.json no es válido.");
  const plantilla = await readFile("reglas/instrucciones.md", "utf8");
  return { reglas, instrucciones: llenarInstrucciones(plantilla, reglas) };
}

/** Falla con un mensaje claro si falta la llave de OpenSanctions. */
export function exigirLlaves() {
  if (!process.env.OPENSANCTIONS_API_KEY) {
    console.error("Falta OPENSANCTIONS_API_KEY. Copia .env.example a .env y llénala (ver README).");
    process.exit(2);
  }
  const modelo = process.env.REVISOR_MODELO || "claude-opus-5-5";
  if (!modelo.startsWith("claude") && !process.env.DEEPSEEK_API_KEY) {
    console.error(`REVISOR_MODELO=${modelo} usa la API de DeepSeek: falta DEEPSEEK_API_KEY en .env.`);
    process.exit(2);
  }
}
