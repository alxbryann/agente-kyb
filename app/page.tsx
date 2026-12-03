import { Siguiente } from "@/components/Nav";

export default function PantallaA() {
  return (
    <div className="texto">
      <p className="etiqueta">A · El problema</p>
      <h1>¿Este cliente es una persona expuesta políticamente?</h1>
      <p className="entrada">Cada vez que un banco o una fintech abre una cuenta, tiene que revisarlo. Aquí ves cómo lo hace un agente de IA, qué reglas sigue y dónde puede equivocarse.</p>

      <h2>Qué es un PEP</h2>
      <p>Una Persona Expuesta Políticamente es alguien que tiene o tuvo un cargo público importante: presidentes, legisladores, jueces, directivos de empresas del Estado. También cuentan sus familiares y allegados cercanos.</p>

      <h2>Por qué importa</h2>
      <p>Ser PEP no es malo ni ilegal. Pero el riesgo de corrupción o lavado de dinero es mayor, así que la ley pide <b>debida diligencia reforzada</b>: preguntar más sobre el origen del dinero y el propósito de la cuenta.</p>

      <h2>Qué hace el agente</h2>
      <ol>
        <li><b>Busca</b> al cliente en una base pública de PEPs.</li>
        <li><b>Decide si investigar más</b>: si el resultado no es claro, busca otra vez con una variante.</li>
        <li><b>Prepara el siguiente paso</b>: un veredicto con evidencia y un borrador para el cliente.</li>
      </ol>

      <h2>Qué nunca hace</h2>
      <p>Aprobar o rechazar al cliente. Eso lo decide una persona: el oficial de cumplimiento.</p>

      <p className="nota">Los casos de esta página son figuras públicas buscadas como ejemplo durante un webinar. Ninguna es cliente de nadie.</p>
      <Siguiente href="/busqueda" texto="B · La búsqueda" />
    </div>
  );
}
