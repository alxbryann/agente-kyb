import { enVivo, puedeGuardar } from "@/lib/servidor";

export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({ enVivo: enVivo(), puedeGuardar: puedeGuardar() });
}
