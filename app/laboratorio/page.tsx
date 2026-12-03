import { readFile } from "node:fs/promises";
import path from "node:path";
import Laboratorio from "@/components/Laboratorio";

export default async function PantallaE() {
  const instrucciones = await readFile(path.join(process.cwd(), "reglas", "instrucciones.md"), "utf8");
  return (
    <div>
      <p className="etiqueta">E · Laboratorio</p>
      <h1>Mueve las reglas y mira qué cambia</h1>
      <p className="entrada">Cada control es un valor de <code>reglas/reglas.json</code>. Cambia uno, elige un caso y compara lo que dice la regla con lo que dijo el agente.</p>
      <Laboratorio instruccionesIniciales={instrucciones} />
    </div>
  );
}
