"use client";
import { useMemo, useState } from "react";
import Comparacion from "@/components/Comparacion";
import Diagrama from "@/components/Diagrama";
import { Siguiente } from "@/components/Nav";
import Pasos from "@/components/Pasos";
import { useReproduccion } from "@/components/useReproduccion";
import { caso, REGLAS_DEL_WEBINAR } from "@/lib/casos";
import { recorrer } from "@/lib/motor";
import type { Reglas } from "@/lib/tipos";

const LECCIONES: { id: string; titulo: string; caso: string; reglas: Reglas; idea: string; agente: (grabado: string) => string }[] = [
  {
    id: "etiqueta", titulo: "1 · No se queda con la etiqueta", caso: "taboada", reglas: REGLAS_DEL_WEBINAR,
    idea: "La etiqueta automática dice \"Posible PEP\" porque 0.91 pasa el corte. Pero el cliente solo dio su nombre, y la coincidencia tiene un apellido más. El agente no puede confirmar que sea la misma persona: escala y pide la fecha de nacimiento.",
    agente: (g) => g,
  },
  {
    id: "investiga", titulo: "2 · Investiga en vez de rendirse", caso: "pena", reglas: REGLAS_DEL_WEBINAR,
    idea: "El nombre venía con un error de dedo. La primera búsqueda dio 0.90 y nada lo confirmaba. En vez de quedarse ahí, el agente buscó otra vez corrigiendo la ortografía, y esa vez salió con puntaje 1.",
    agente: (g) => g,
  },
  {
    id: "bug", titulo: "3 · Una regla mal escrita", caso: "ebrard", reglas: { ...REGLAS_DEL_WEBINAR, exigirNombreIdentico: true },
    idea: "Así estaba la fórmula en el webinar: exigía que el nombre encontrado fuera idéntico al buscado. \"Marcelo Ebrard Casaubón\" no es idéntico a \"Marcelo Ebrard\", así que la coincidencia se descartaba. Resultado: un Secretario de Estado en funciones pasaba como \"No es PEP\".",
    agente: () => "En el webinar este error hizo que la etiqueta dijera \"sin coincidencia\" para Ebrard. Lo encontramos porque el resultado no tenía sentido, y lo corregimos quitando la comparación de nombres.",
  },
];

export default function PantallaD() {
  const [id, setId] = useState(LECCIONES[0].id);
  const l = LECCIONES.find((x) => x.id === id)!;
  const c = caso(l.caso);
  const recorrido = useMemo(() => recorrer(c.cliente, c.busquedas, l.reglas), [c, l.reglas]);
  const { hasta, reproducir, terminado } = useReproduccion(recorrido);

  return (
    <div>
      <p className="etiqueta">D · Tres casos</p>
      <h1>Tres casos reales, tres lecciones</h1>
      <p className="entrada">Son búsquedas reales del webinar. Elige una lección y reprodúcela para ver por dónde pasa en el diagrama.</p>
      <div className="chips" style={{ marginBottom: 20 }}>
        {LECCIONES.map((x) => (
          <button key={x.id} className="chip" aria-pressed={x.id === id} onClick={() => setId(x.id)}>{x.titulo}</button>
        ))}
        <button className="boton" onClick={reproducir} style={{ marginLeft: "auto" }}>Reproducir paso a paso</button>
      </div>
      <div className="dos">
        <div className="tarjeta"><Diagrama reglas={l.reglas} recorrido={recorrido} hasta={hasta} /></div>
        <div>
          <div className="tarjeta">
            <span className="etiqueta">Caso: {c.titulo}</span>
            <p style={{ margin: "6px 0 0" }}>{l.idea}</p>
          </div>
          <div style={{ marginTop: 16 }}>
            <Comparacion recorrido={recorrido} terminado={terminado} pepReal={c.pepReal}
              agente={{ tipo: l.id === "bug" ? "nada" : "grabado", veredicto: c.agenteGrabado.veredicto, texto: l.agente(c.agenteGrabado.resumen) }} />
          </div>
          <div className="tarjeta"><p className="etiqueta" style={{ marginTop: 0 }}>Paso a paso</p><Pasos recorrido={recorrido} hasta={hasta} /></div>
          <Siguiente href="/laboratorio" texto="E · Prueba tú las reglas" />
        </div>
      </div>
    </div>
  );
}
