"use client";
// El diagrama de decisiones. Cada caja corresponde a un paso de lib/motor.ts.
// Se lee de arriba abajo; "buscar otra vez" sale a un lado (↻) y nunca dibuja una flecha hacia atrás.
import type { Nodo, Recorrido, Reglas } from "@/lib/tipos";

type Props = { reglas: Reglas; recorrido?: Recorrido; hasta?: number };

type Caja = { id: Nodo; x: number; y: number; w: number; h: number; t: string; s?: string; decision?: boolean; veredicto?: boolean; punteada?: boolean };

const flechas: { id: string; d: string; etiqueta?: [string, number, number, "start" | "middle"] }[] = [
  { id: "a-inicio", d: "M300 72 L300 108" },
  { id: "a-busqueda", d: "M300 170 L300 208" },
  { id: "a-siHay", d: "M300 254 L300 288", etiqueta: ["sí", 308, 276, "start"] },
  { id: "a-noHay", d: "M180 232 L110 232 L110 486 L178 486", etiqueta: ["no", 150, 224, "middle"] },
  { id: "a-siPasa", d: "M300 334 L300 368", etiqueta: ["sí", 308, 356, "start"] },
  { id: "a-noPasa", d: "M180 312 L110 312 L110 486 L178 486", etiqueta: ["no", 150, 304, "middle"] },
  { id: "a-siConfirman", d: "M420 396 L478 396", etiqueta: ["sí", 449, 388, "middle"] },
  { id: "a-noConfirman", d: "M300 422 L300 458", etiqueta: ["no", 308, 444, "start"] },
  { id: "a-siQueda", d: "M420 486 L478 486", etiqueta: ["sí", 449, 478, "middle"] },
  { id: "a-noQueda", d: "M300 512 L300 548", etiqueta: ["no", 308, 534, "start"] },
  { id: "a-ninguna", d: "M420 572 L478 572", etiqueta: ["no", 449, 564, "middle"] },
  { id: "a-alguna", d: "M300 594 L300 628", etiqueta: ["sí", 308, 616, "start"] },
  { id: "a-siDescarta", d: "M420 656 L478 656", etiqueta: ["sí", 449, 648, "middle"] },
  { id: "a-noDescarta", d: "M300 682 L300 718", etiqueta: ["no", 308, 704, "start"] },
];

export default function Diagrama({ reglas, recorrido, hasta }: Props) {
  const pasos = recorrido ? recorrido.pasos.slice(0, hasta ?? recorrido.pasos.length) : [];
  const visitados = new Set(pasos.map((p) => p.nodo));
  const actual = pasos.at(-1)?.nodo;
  const encendidas = new Set(pasos.map((p) => p.arista).filter(Boolean) as string[]);
  const busqueda = [...pasos].reverse().find((p) => p.busqueda)?.busqueda;

  const cajas: Caja[] = [
    { id: "inicio", x: 180, y: 20, w: 240, h: 52, t: "Inicio: cliente nuevo", s: "Nombre, país, fecha" },
    { id: "busqueda", x: 180, y: 110, w: 240, h: 60,
      t: busqueda ? `Búsqueda ${busqueda.n} de ${reglas.maxBusquedas}` : "Búsqueda en OpenSanctions",
      s: busqueda ? `"${busqueda.nombre}"${busqueda.pais ? ` + ${busqueda.pais.toUpperCase()}` : ""}` : "Con los datos que hay" },
    { id: "hayCoincidencia", x: 180, y: 210, w: 240, h: 44, t: "¿Hubo coincidencia?", decision: true },
    { id: "pasaCorte", x: 180, y: 290, w: 240, h: 44, t: `¿Puntaje ≥ ${reglas.corte.toFixed(2)}?`, decision: true },
    { id: "confirman", x: 180, y: 370, w: 240, h: 52, t: "¿Los datos lo confirman?", s: reglas.puntajeExactoConfirma ? "País o fecha, o nombre exacto" : "País o fecha", decision: true },
    { id: "quedaBusqueda", x: 180, y: 460, w: 240, h: 52, t: "¿Queda otra búsqueda?", s: `Máx. ${reglas.maxBusquedas}, con una variante útil`, decision: true },
    { id: "algunaCoincidencia", x: 180, y: 550, w: 240, h: 44, t: "¿Hubo alguna coincidencia?", decision: true },
    { id: "datoDescarta", x: 180, y: 630, w: 240, h: 52, t: "¿Un dato la descarta?", s: "Otro país u otra fecha", decision: true },
    { id: "variante", x: 480, y: 460, w: 220, h: 52, t: "↻ Busca con variante", s: "Vuelve a buscar y evalúa", punteada: true },
    { id: "vPosible", x: 480, y: 370, w: 220, h: 52, t: "Posible PEP", s: "Debida diligencia reforzada", veredicto: true },
    { id: "vSinIndicios", x: 480, y: 550, w: 220, h: 44, t: "No es PEP · sin indicios", veredicto: true },
    { id: "vOtraPersona", x: 480, y: 630, w: 220, h: 52, t: "No es PEP", s: "Es otra persona", veredicto: true },
    { id: "vNoConcluye", x: 180, y: 720, w: 240, h: 52, t: "No puedo concluir", s: "Pide el dato que falta", veredicto: true },
  ];

  return (
    <svg viewBox="0 0 720 790" role="img" aria-label="Diagrama de decisiones del agente" className={`diagrama ${recorrido ? "" : "mapa"}`}>
      <defs>
        <marker id="punta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>
      {flechas.map((f) => (
        <g key={f.id}>
          <path className={`flecha ${encendidas.has(f.id) ? "on" : ""}`} d={f.d} markerEnd="url(#punta)" />
          {f.etiqueta && (
            <text className={`etq ${encendidas.has(f.id) ? "on" : ""}`} x={f.etiqueta[1]} y={f.etiqueta[2]} textAnchor={f.etiqueta[3]}>{f.etiqueta[0]}</text>
          )}
        </g>
      ))}
      {cajas.map((c) => {
        const cls = ["caja", c.veredicto && "veredicto", visitados.has(c.id) && "visto", actual === c.id && "actual"].filter(Boolean).join(" ");
        const cx = c.x + c.w / 2;
        return (
          <g key={c.id} className={cls}>
            <rect x={c.x} y={c.y} width={c.w} height={c.h} rx={c.decision ? 22 : 8} strokeDasharray={c.punteada ? "4 4" : undefined} />
            <text className="t" x={cx} y={c.s ? c.y + 21 : c.y + c.h / 2 + 5} textAnchor="middle">{c.t}</text>
            {c.s && <text className="s" x={cx} y={c.y + 40} textAnchor="middle">{c.s}</text>}
          </g>
        );
      })}
    </svg>
  );
}
