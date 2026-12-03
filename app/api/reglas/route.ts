// Guarda los knobs y el prompt en los archivos del repo. Solo en desarrollo.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { puedeGuardar, validarReglas } from "@/lib/servidor";

export async function POST(req: Request) {
  if (!puedeGuardar()) return Response.json({ error: "Guardar solo funciona con npm run dev en tu máquina." }, { status: 403 });
  const { reglas, instrucciones } = await req.json();
  const r = validarReglas(reglas);
  if (!r || typeof instrucciones !== "string" || instrucciones.length > 20000) {
    return Response.json({ error: "Reglas o instrucciones inválidas." }, { status: 400 });
  }
  const dir = path.join(process.cwd(), "reglas");
  await writeFile(path.join(dir, "reglas.json"), JSON.stringify(r, null, 2) + "\n");
  await writeFile(path.join(dir, "instrucciones.md"), instrucciones);
  return Response.json({ ok: true });
}
