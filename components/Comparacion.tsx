"use client";
import type { Recorrido, Veredicto } from "@/lib/tipos";

export type LoQueDiceElAgente =
  | { tipo: "grabado" | "vivo"; veredicto: Veredicto | null; texto: string }
  | { tipo: "nada"; texto: string };

const explicacion: Record<string, string> = {
  vPosible: "Coincidencia fuerte y confirmada. Requiere debida diligencia reforzada.",
  vNoConcluye: "Hay una coincidencia que no puede confirmar ni descartar. Falta un dato.",
  vSinIndicios: "No encontró a nadie. Ojo: eso no prueba que no sea PEP.",
  vOtraPersona: "La coincidencia es otra persona: un dato del cliente la descarta.",
};

export default function Comparacion({ recorrido, terminado, agente, pepReal }:
  { recorrido: Recorrido; terminado: boolean; agente: LoQueDiceElAgente; pepReal: boolean }) {
  const falsoNegativo = terminado && pepReal && recorrido.veredicto === "No es PEP";
  return (
    <div className="tarjeta">
      <div className="compara">
        <div>
          <span className="etiqueta">Etiqueta automática</span>
          <div className="grande">{terminado ? recorrido.etiquetaAutomatica : "…"}</div>
          <span className="suave">La regla fija: solo mira el puntaje.</span>
        </div>
        <div>
          <span className="etiqueta">La regla dice (diagrama)</span>
          <div className="grande">{terminado ? recorrido.veredicto : "…"}</div>
          <span className="suave">{terminado ? explicacion[recorrido.nodoFinal] : "Recorriendo el diagrama."}</span>
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <span className="etiqueta">
          El agente dice {agente.tipo === "grabado" ? "(respuesta real del 2 dic 2026)" : agente.tipo === "vivo" ? "(en vivo)" : ""}
        </span>
        {agente.tipo !== "nada" && agente.veredicto && <div className="grande">{agente.veredicto}</div>}
        {agente.tipo === "vivo" ? <pre className="salida">{agente.texto}</pre> : <p className="suave" style={{ margin: 0 }}>{agente.texto}</p>}
      </div>
      {falsoNegativo && (
        <div className="aviso">Falso negativo: es un PEP conocido y la regla lo deja pasar como &ldquo;No es PEP&rdquo;.</div>
      )}
    </div>
  );
}
