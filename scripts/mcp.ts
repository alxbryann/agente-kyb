// Servidor MCP: la herramienta buscar_pep para Claude Desktop o Claude Code, sin Make ni Google Sheets.
// Claude es el agente (como en el webinar); este servidor solo le da la herramienta y el prompt.
//   Claude Code:    claude mcp add revisor-pep -- <ruta>/node_modules/.bin/tsx <ruta>/scripts/mcp.ts
//   Claude Desktop: ver README, sección "Servidor MCP".
// Cada búsqueda queda en el registro de auditoría. Ojo: aquí nada escribe en stdout, que es el canal MCP.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { cargarReglas, prepararEntorno } from "./_comun";
import { buscarPep, DESCRIPCION_HERRAMIENTA, leerEntrada } from "../lib/busqueda";

prepararEntorno();

async function main() {
  const servidor = new McpServer({ name: "revisor-pep", version: "0.2.0" });

  servidor.registerTool(
    "buscar_pep",
    {
      title: "Buscar PEP en OpenSanctions",
      description: DESCRIPCION_HERRAMIENTA,
      inputSchema: {
        nombre: z.string().describe("Nombre completo a buscar"),
        pais: z.string().optional().describe('Código ISO del país, ej. "mx". Vacío si no se sabe.'),
        fecha_nacimiento: z.string().optional().describe("AAAA-MM-DD o año. Vacío si no se sabe."),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (args) => {
      const entrada = leerEntrada(args);
      if (!entrada) return { content: [{ type: "text", text: "Falta el nombre." }], isError: true };
      if (!process.env.OPENSANCTIONS_API_KEY) {
        return { content: [{ type: "text", text: "Falta OPENSANCTIONS_API_KEY en el .env del repo revisor-pep." }], isError: true };
      }
      try {
        // Se leen en cada llamada para que un cambio en reglas/reglas.json aplique sin reiniciar.
        const { reglas } = await cargarReglas();
        return { content: [{ type: "text", text: JSON.stringify(await buscarPep(entrada, reglas)) }] };
      } catch (e) {
        return { content: [{ type: "text", text: `La búsqueda falló: ${(e as Error).message}` }], isError: true };
      }
    },
  );

  servidor.registerPrompt(
    "revisar_pep",
    {
      title: "Revisar si un cliente es PEP",
      description: "Las instrucciones del agente (reglas/instrucciones.md con los knobs de reglas.json) más el cliente a revisar.",
      argsSchema: {
        nombre: z.string().describe("Nombre completo del cliente"),
        pais: z.string().optional().describe("Código ISO del país, si se sabe"),
        fecha_nacimiento: z.string().optional().describe("AAAA-MM-DD o año, si se sabe"),
      },
    },
    async ({ nombre, pais, fecha_nacimiento }) => {
      const { instrucciones } = await cargarReglas();
      const datos = [pais && `país: ${pais}`, fecha_nacimiento && `fecha de nacimiento: ${fecha_nacimiento}`].filter(Boolean);
      const pedido = `Nuevo cliente: ${nombre}.${datos.length ? ` Datos: ${datos.join(", ")}.` : " No tengo más datos todavía."} ¿Es PEP?`;
      return {
        messages: [{ role: "user", content: { type: "text", text: `${instrucciones}\n\n---\n\n${pedido}` } }],
      };
    },
  );

  await servidor.connect(new StdioServerTransport());
}

main().catch((e) => {
  console.error(`revisor-pep MCP: ${(e as Error).message}`);
  process.exit(1);
});
