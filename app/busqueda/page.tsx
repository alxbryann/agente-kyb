import { Siguiente } from "@/components/Nav";
import { CASOS, REGLAS_DEL_WEBINAR } from "@/lib/casos";
import { puntaje } from "@/lib/motor";

export default function PantallaB() {
  const corte = REGLAS_DEL_WEBINAR.corte;
  const filas = CASOS.map((c) => ({ buscado: c.busquedas[0].nombre, r: c.busquedas[0].resultado! }));
  return (
    <div>
      <p className="etiqueta">B · La búsqueda</p>
      <h1>El puntaje dice si es la misma persona, no qué tan riesgosa es</h1>
      <p className="entrada">El agente busca en <a href="https://www.opensanctions.org/" target="_blank" rel="noopener">OpenSanctions</a>, una base abierta con miles de PEPs de todo el mundo. Por cada búsqueda regresa a la persona más parecida y un puntaje de 0 a 1.</p>

      <div className="tarjeta">
        <p className="etiqueta">Primera búsqueda de cada caso · la línea punteada es el corte de {corte.toFixed(2)}</p>
        <div className="barras">
          {filas.map(({ buscado, r }) => (
            <div className="barra" key={buscado}>
              <span>{buscado}<br /><span className="suave">→ {r.coincidencia}</span></span>
              <span className="riel">
                <span className="relleno" style={{ width: `${r.puntaje * 100}%` }} />
                <span className="corte" style={{ left: `${corte * 100}%` }} />
              </span>
              <span className="num">{puntaje(r.puntaje)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="texto">
        <h2>Cómo leerlo</h2>
        <ul>
          <li><b>1.00</b>: el nombre coincide por completo. Aun así puede ser un homónimo.</li>
          <li><b>0.91</b> (Santiago Taboada → Santiago Taboada <i>Cortina</i>): muy parecido, pero no idéntico.</li>
          <li><b>0.79</b> (Celia Cruz → Mauro Celio <i>da</i> Cruz): otra persona, de otro país.</li>
        </ul>
        <h2>La etiqueta automática</h2>
        <p>Una regla fija pone una etiqueta: si el puntaje pasa el corte, &ldquo;Posible PEP&rdquo;; si no, &ldquo;Revisar&rdquo;. El corte vive en el código, en <code>reglas/reglas.json</code> → <code>&quot;corte&quot;: {corte}</code>. El agente ve esa etiqueta, pero decide con más contexto. Ahí empieza lo interesante.</p>
        <Siguiente href="/reglas" texto="C · Las reglas" />
      </div>
    </div>
  );
}
