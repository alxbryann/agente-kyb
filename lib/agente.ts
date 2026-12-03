// El agente en vivo: Claude + una herramienta (buscar_pep) que consulta OpenSanctions.
// Loop manual a propósito: así se ve, línea por línea, qué hace el agente y dónde se aplican las reglas.
import Anthropic from "@anthropic-ai/sdk";
import { buscarPep, DESCRIPCION_HERRAMIENTA, leerEntrada } from "./busqueda";
import type { Busqueda, Cliente, Reglas, Veredicto } from "./tipos";

/**
 * Claude por defecto. Para probar con DeepSeek (su API compatible con el formato de Anthropic):
 * REVISOR_MODELO=deepseek-v4-pro y DEEPSEEK_API_KEY en .env.
 */
export const modelo = () => process.env.REVISOR_MODELO || "claude-opus-5-5";
export const esClaude = () => modelo().startsWith("claude");
const URL_DEEPSEEK = "https://api.deepseek.com/anthropic";
let cliente_: Anthropic | null = null;
/** Se crea al primer uso. Claude: ANTHROPIC_API_KEY o el perfil de `ant auth login`. DeepSeek: DEEPSEEK_API_KEY. */
const client = () => (cliente_ ??= esClaude()
  ? new Anthropic()
  : new Anthropic({ baseURL: URL_DEEPSEEK, apiKey: process.env.DEEPSEEK_API_KEY }));

const herramienta = {
  name: "buscar_pep",
  description: DESCRIPCION_HERRAMIENTA,
  strict: true,
  input_schema: {
    type: "object" as const,
    properties: {
      nombre: { type: "string", description: "Nombre completo a buscar" },
      pais: { type: "string", description: 'Código ISO del país, ej. "mx". Cadena vacía si no se sabe.' },
      fecha_nacimiento: { type: "string", description: "AAAA-MM-DD o año. Cadena vacía si no se sabe." },
    },
    required: ["nombre", "pais", "fecha_nacimiento"],
    additionalProperties: false,
  },
};

export type ResultadoAgente = { texto: string; veredicto: Veredicto | null; busquedas: Busqueda[] };

export async function correrAgente(cliente: Cliente, reglas: Reglas, instrucciones: string): Promise<ResultadoAgente> {
  const busquedas: Busqueda[] = [];
  const datos = [cliente.pais && `país: ${cliente.pais}`, cliente.fecha && `fecha de nacimiento: ${cliente.fecha}`].filter(Boolean);
  const messages: Anthropic.Beta.BetaMessageParam[] = [{
    role: "user",
    content: `Nuevo cliente: ${cliente.nombre}.${datos.length ? ` Datos: ${datos.join(", ")}.` : " No tengo más datos todavía."} ¿Es PEP?`,
  }];

  for (let vuelta = 0; vuelta < 8; vuelta++) {
    const base = { model: modelo(), max_tokens: 16000, system: instrucciones, tools: [herramienta], messages };
    const respuesta = esClaude()
      ? await client().beta.messages.create({
        ...base,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      } as Anthropic.Beta.MessageCreateParamsNonStreaming)
      // DeepSeek no tiene los parámetros beta de Claude (respaldo del servidor, effort): va al endpoint normal.
      : (await client().messages.create(base as Anthropic.MessageCreateParamsNonStreaming)) as unknown as Anthropic.Beta.BetaMessage;

    if (respuesta.stop_reason === "refusal") throw new Error("El modelo declinó la solicitud.");
    messages.push({ role: "assistant", content: respuesta.content });

    const llamadas = respuesta.content.filter((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === "tool_use");
    if (llamadas.length === 0) {
      const texto = respuesta.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.Beta.BetaTextBlock).text).join("\n").trim();
      return { texto, veredicto: leerVeredicto(texto), busquedas };
    }

    const resultados: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const llamada of llamadas) {
      resultados.push({ type: "tool_result", tool_use_id: llamada.id, ...(await ejecutarBusqueda(llamada.input, reglas, busquedas)) });
    }
    messages.push({ role: "user", content: resultados });
  }
  throw new Error("El agente no terminó en 8 vueltas.");
}

async function ejecutarBusqueda(input: unknown, reglas: Reglas, busquedas: Busqueda[]) {
  const entrada = leerEntrada(input);
  if (!entrada) return { content: "Falta el nombre.", is_error: true };
  // Regla: máximo de búsquedas. Se hace cumplir aquí, no solo en el prompt.
  if (busquedas.length >= reglas.maxBusquedas) {
    return { content: `Ya usaste el máximo de ${reglas.maxBusquedas} búsquedas. Decide con lo que tienes.`, is_error: true };
  }
  try {
    return { content: JSON.stringify(await buscarPep(entrada, reglas, busquedas)) };
  } catch (e) {
    return { content: `La búsqueda falló: ${(e as Error).message}`, is_error: true };
  }
}

export function leerVeredicto(texto: string): Veredicto | null {
  const linea = texto.split("\n").find((l) => l.toLowerCase().startsWith("resultado:"))?.toLowerCase() ?? "";
  if (linea.includes("posible pep")) return "Posible PEP";
  if (linea.includes("no puedo concluir")) return "No puedo concluir";
  if (linea.includes("no es pep")) return "No es PEP";
  return null;
}
