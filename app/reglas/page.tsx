import Diagrama from "@/components/Diagrama";
import { Siguiente } from "@/components/Nav";
import { REGLAS_DEL_WEBINAR } from "@/lib/casos";

const reglas = [
  { t: "Corte de puntaje", d: "Desde qué puntaje la etiqueta automática dice \"Posible PEP\".", donde: "reglas/reglas.json → corte" },
  { t: "Confirmar con datos", d: "Un puntaje alto no basta: tiene que cuadrar el país o la fecha de nacimiento.", donde: "lib/motor.ts → confirman" },
  { t: "Nombre exacto cuenta como confirmación", d: "Con solo el nombre, un puntaje de 1 confirma. Es la regla más discutible: un \"Juan Pérez\" con 1 podría ser otra persona.", donde: "reglas/reglas.json → puntajeExactoConfirma" },
  { t: "Máximo de búsquedas", d: "Cuántas veces puede buscar otra vez con una variante. Sin inventar datos del cliente.", donde: "reglas/reglas.json → maxBusquedas" },
  { t: "No encontrar no prueba nada", d: "Si no hay coincidencias, dice \"No es PEP\" pero aclara que puede no estar en la base.", donde: "reglas/instrucciones.md" },
  { t: "Nunca aprueba ni rechaza", d: "Propone y deja listo el siguiente paso. Decide una persona.", donde: "reglas/instrucciones.md" },
  { t: "Exigir nombre idéntico (apagada)", d: "El error que tuvimos en el webinar: descartaba coincidencias cuyo nombre no era idéntico. La puedes encender en el laboratorio.", donde: "reglas/reglas.json → exigirNombreIdentico" },
];

export default function PantallaC() {
  return (
    <div>
      <p className="etiqueta">C · Las reglas</p>
      <h1>Todo el recorrido cabe en un diagrama</h1>
      <p className="entrada">Se lee de arriba abajo. Los óvalos son preguntas; las cajas negras, los tres veredictos posibles. Cada regla vive en un archivo del repo que puedes editar.</p>
      <div className="dos">
        <div className="tarjeta"><Diagrama reglas={REGLAS_DEL_WEBINAR} /></div>
        <div>
          <ul className="lista-reglas">
            {reglas.map((r) => (
              <li key={r.t}><b>{r.t}</b><span className="suave">{r.d}</span><br /><code>{r.donde}</code></li>
            ))}
          </ul>
          <Siguiente href="/casos" texto="D · Tres casos" />
        </div>
      </div>
    </div>
  );
}
