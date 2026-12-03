// Corre el agente en vivo. Apagado salvo que MODO_EN_VIVO=1 (ver .env.example).
import { correrAgente } from "@/lib/agente";
import { llenarInstrucciones } from "@/lib/instrucciones";
import { enVivo, validarReglas } from "@/lib/servidor";

export const maxDuration = 120;

export async function POST(req: Request) {
  if (!enVivo()) return Response.json({ error: "El modo en vivo está apagado. Ver README." }, { status: 403 });
  const { cliente, reglas, instrucciones } = await req.json();
  const r = validarReglas(reglas);
  const nombre = typeof cliente?.nombre === "string" ? cliente.nombre.trim() : "";
  if (!r || !nombre || nombre.length > 120 || typeof instrucciones !== "string" || instrucciones.length > 20000) {
    return Response.json({ error: "Datos inválidos." }, { status: 400 });
  }
  const limpio = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : undefined);
  try {
    const resultado = await correrAgente(
      { nombre, pais: limpio(cliente.pais, 2)?.toLowerCase(), fecha: limpio(cliente.fecha, 10) },
      r,
      llenarInstrucciones(instrucciones, r),
    );
    return Response.json(resultado);
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
