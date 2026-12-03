// Tipos compartidos por el motor, el agente y las pantallas.

/** Los knobs. Viven en reglas/reglas.json. */
export type Reglas = {
  /** Puntaje mínimo para la etiqueta automática "Posible PEP". */
  corte: number;
  /** Cuántas búsquedas puede hacer el agente por cliente. */
  maxBusquedas: number;
  /** EL BUG DEL WEBINAR: descarta coincidencias cuyo nombre no es idéntico al buscado. */
  exigirNombreIdentico: boolean;
  /** Con solo el nombre, ¿un puntaje de 1 cuenta como confirmación? */
  puntajeExactoConfirma: boolean;
};

export type Cliente = { nombre: string; pais?: string; fecha?: string };

export type Coincidencia = {
  coincidencia: string;
  puntaje: number;
  pais?: string;
  fechaNacimiento?: string;
  cargo: string;
  temas: string[];
  fuente: string;
};

export type Busqueda = {
  nombre: string;
  pais?: string;
  fecha?: string;
  /** Por qué se hizo esta búsqueda, si es una variante. */
  variante?: string;
  /** Mejor coincidencia que regresó OpenSanctions, o null si no hubo. */
  resultado: Coincidencia | null;
};

export type Veredicto = "Posible PEP" | "No puedo concluir" | "No es PEP";

export type Caso = {
  id: string;
  titulo: string;
  cliente: Cliente;
  /** Si es un PEP conocido: sirve para marcar un falso negativo. */
  pepReal: boolean;
  busquedas: Busqueda[];
  /** Lo que respondió el agente real el 2 dic 2026, con las reglas por defecto. */
  agenteGrabado: { veredicto: Veredicto; resumen: string };
};

/** Nodos del diagrama de decisiones. Los ids coinciden con components/Diagrama.tsx. */
export type Nodo =
  | "inicio" | "busqueda" | "hayCoincidencia" | "pasaCorte" | "confirman"
  | "quedaBusqueda" | "variante" | "algunaCoincidencia" | "datoDescarta"
  | "vPosible" | "vSinIndicios" | "vOtraPersona" | "vNoConcluye";

export type Paso = {
  nodo: Nodo;
  /** Flecha por la que se llegó a este nodo (id en el diagrama). */
  arista: string | null;
  texto: string;
  /** Solo en pasos de búsqueda. */
  busqueda?: { n: number; nombre: string; pais?: string };
};

export type Recorrido = {
  pasos: Paso[];
  veredicto: Veredicto;
  nodoFinal: Nodo;
  busquedasHechas: number;
  etiquetaAutomatica: string;
  ultima: Coincidencia | null;
};
