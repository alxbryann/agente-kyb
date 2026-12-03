// El agente en vivo: Claude + una herramienta (buscar_pep) que consulta OpenSanctions.
// Loop manual a propósito: así se ve, línea por línea, qué hace el agente y dónde se aplican las reglas.
import Anthropic from "@anthropic-ai/sdk";
import { buscarEnOpenSanctions } from "./opensanctions";
import { etiquetaAutomatica, filtrarPorNombre } from "./motor";
import type { Busqueda, Cliente, Reglas, Veredicto } from "./tipos";

const MODELO = "claude-opus-5-5";
const client = new Anthropic();

const herramienta = {
  name: "buscar_pep",
  description:
    "Busca a una persona en OpenSanctions (solo PEP y familiares o allegados) y regresa hasta 3 coincidencias con su puntaje, cargo, temas y fuente, más la etiqueta automática. Usa cadena vacía en país o fecha si no los tienes.",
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
    const respuesta = await client.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: instrucciones,
      tools: [herramienta],
      messages,
    } as Anthropic.Beta.MessageCreateParamsNonStreaming);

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
  const { nombre, pais, fecha_nacimiento } = (input ?? {}) as Record<string, string>;
  if (typeof nombre !== "string" || !nombre.trim()) return { content: "Falta el nombre.", is_error: true };
  // Regla: máximo de búsquedas. Se hace cumplir aquí, no solo en el prompt.
  if (busquedas.length >= reglas.maxBusquedas) {
    return { content: `Ya usaste el máximo de ${reglas.maxBusquedas} búsquedas. Decide con lo que tienes.`, is_error: true };
  }
  try {
    const todas = await buscarEnOpenSanctions(nombre, pais || undefined, fecha_nacimiento || undefined);
    const b: Busqueda = { nombre, pais: pais || undefined, fecha: fecha_nacimiento || undefined, resultado: todas[0] ?? null };
    busquedas.push(b);
    // Regla con error (opcional): descarta si el nombre no es idéntico. Así se reproduce el bug del webinar.
    const visibles = reglas.exigirNombreIdentico ? todas.filter((c) => filtrarPorNombre({ ...b, resultado: c }, reglas).resultado) : todas;
    return { content: JSON.stringify({ etiqueta_automatica: etiquetaAutomatica(visibles[0] ?? null, reglas), coincidencias: visibles }) };
  } catch (e) {
    return { content: `La búsqueda falló: ${(e as Error).message}`, is_error: true };
  }
}

function leerVeredicto(texto: string): Veredicto | null {
  const linea = texto.split("\n").find((l) => l.toLowerCase().startsWith("resultado:"))?.toLowerCase() ?? "";
  if (linea.includes("posible pep")) return "Posible PEP";
  if (linea.includes("no puedo concluir")) return "No puedo concluir";
  if (linea.includes("no es pep")) return "No es PEP";
  return null;
}
