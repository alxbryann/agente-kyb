// El motor de reglas: recorre el diagrama de decisiones al pie de la letra.
// No usa IA. Sirve para comparar "lo que dice la regla" contra "lo que dice el agente".
import type { Busqueda, Cliente, Coincidencia, Paso, Recorrido, Reglas } from "./tipos";

const norm = (s: string) => s.trim().toLowerCase();
export const puntaje = (s: number) => (s === 1 ? "1.00" : s.toFixed(3).replace(/0+$/, "").padEnd(4, "0"));

/** La etiqueta fija que escribía Make en el Sheet. */
export function etiquetaAutomatica(r: Coincidencia | null, reglas: Reglas) {
  if (!r) return "Sin indicios en OpenSanctions";
  return r.puntaje >= reglas.corte ? "Posible PEP" : "Revisar: coincidencia débil";
}

/** Aplica la regla con error del webinar: si el nombre no es idéntico, la coincidencia se descarta. */
export function filtrarPorNombre(b: Busqueda, reglas: Reglas): { resultado: Coincidencia | null; descartada: boolean } {
  if (reglas.exigirNombreIdentico && b.resultado && norm(b.resultado.coincidencia) !== norm(b.nombre)) {
    return { resultado: null, descartada: true };
  }
  return { resultado: b.resultado, descartada: false };
}

export function recorrer(cliente: Cliente, busquedas: Busqueda[], reglas: Reglas): Recorrido {
  const pasos: Paso[] = [];
  const add = (p: Paso) => pasos.push(p);
  const datos = [cliente.pais && `país ${cliente.pais.toUpperCase()}`, cliente.fecha && `fecha ${cliente.fecha}`].filter(Boolean);
  add({ nodo: "inicio", arista: null, texto: `Cliente: ${cliente.nombre}${datos.length ? ` (${datos.join(", ")})` : ". Solo el nombre."}` });

  let entrada: string | null = "a-inicio";
  let k = 0;
  let alguna = false;
  let ultima: Coincidencia | null = null;
  let etiqueta = "Sin indicios en OpenSanctions";

  const fin = (nodoFinal: Recorrido["nodoFinal"], veredicto: Recorrido["veredicto"]): Recorrido =>
    ({ pasos, veredicto, nodoFinal, busquedasHechas: k, etiquetaAutomatica: etiqueta, ultima });

  while (true) {
    const b = busquedas[k];
    k++;
    add({
      nodo: "busqueda", arista: entrada,
      texto: `Búsqueda ${k}: "${b.nombre}"${b.pais ? ` + ${b.pais.toUpperCase()}` : ""}${b.variante ? ` (${b.variante})` : ""}.`,
      busqueda: { n: k, nombre: b.nombre, pais: b.pais },
    });
    const { resultado: r, descartada } = filtrarPorNombre(b, reglas);
    etiqueta = etiquetaAutomatica(r, reglas);

    if (!r) {
      add({ nodo: "hayCoincidencia", arista: "a-busqueda", texto: descartada
        ? `OpenSanctions trajo a "${b.resultado!.coincidencia}", pero la regla de nombre idéntico la descarta.`
        : "Sin coincidencias." });
      entrada = "a-noHay";
    } else {
      alguna = true; ultima = r;
      add({ nodo: "hayCoincidencia", arista: "a-busqueda", texto: `Mejor coincidencia: ${r.coincidencia}, puntaje ${puntaje(r.puntaje)}.` });
      if (r.puntaje < reglas.corte) {
        add({ nodo: "pasaCorte", arista: "a-siHay", texto: `${puntaje(r.puntaje)} es menor que el corte de ${reglas.corte.toFixed(2)}.` });
        entrada = "a-noPasa";
      } else {
        add({ nodo: "pasaCorte", arista: "a-siHay", texto: `${puntaje(r.puntaje)} pasa el corte de ${reglas.corte.toFixed(2)}.` });
        const paisOk = !!(cliente.pais && r.pais && cliente.pais === r.pais);
        const fechaOk = !!(cliente.fecha && r.fechaNacimiento && r.fechaNacimiento.startsWith(cliente.fecha));
        const exacto = reglas.puntajeExactoConfirma && r.puntaje === 1;
        if (paisOk || fechaOk || exacto) {
          add({ nodo: "confirman", arista: "a-siPasa", texto: paisOk ? `El país coincide (${r.pais!.toUpperCase()}).`
            : fechaOk ? "La fecha de nacimiento coincide." : "Nombre exacto: puntaje 1." });
          add({ nodo: "vPosible", arista: "a-siConfirman", texto: "Posible PEP." });
          return fin("vPosible", "Posible PEP");
        }
        add({ nodo: "confirman", arista: "a-siPasa", texto: "Ningún dato del cliente confirma que sea la misma persona." });
        entrada = "a-noConfirman";
      }
    }

    if (k < reglas.maxBusquedas && busquedas[k]) {
      add({ nodo: "quedaBusqueda", arista: entrada, texto: `Quedan búsquedas (${k} de ${reglas.maxBusquedas}) y hay una variante útil.` });
      add({ nodo: "variante", arista: "a-siQueda", texto: "Busca otra vez con la variante." });
      entrada = null; // la siguiente búsqueda se dibuja dentro de la misma caja, sin flecha hacia atrás
      continue;
    }
    add({ nodo: "quedaBusqueda", arista: entrada, texto: k >= reglas.maxBusquedas
      ? `Ya usó ${k} de ${reglas.maxBusquedas} búsquedas.`
      : "No hay otra variante útil sin inventar datos del cliente." });

    if (!alguna) {
      add({ nodo: "algunaCoincidencia", arista: "a-noQueda", texto: "Ninguna búsqueda trajo coincidencias." });
      add({ nodo: "vSinIndicios", arista: "a-ninguna", texto: "No es PEP, sin indicios. Ojo: no encontrar no prueba que no lo sea." });
      return fin("vSinIndicios", "No es PEP");
    }
    add({ nodo: "algunaCoincidencia", arista: "a-noQueda", texto: `Sí: ${ultima!.coincidencia}.` });
    const descarta = !!(cliente.pais && ultima!.pais && cliente.pais !== ultima!.pais);
    if (descarta) {
      add({ nodo: "datoDescarta", arista: "a-alguna", texto: `El cliente es de ${cliente.pais!.toUpperCase()} y la coincidencia de ${ultima!.pais!.toUpperCase()}.` });
      add({ nodo: "vOtraPersona", arista: "a-siDescarta", texto: "No es PEP: es otra persona." });
      return fin("vOtraPersona", "No es PEP");
    }
    add({ nodo: "datoDescarta", arista: "a-alguna", texto: "Ningún dato del cliente la descarta: es un posible homónimo." });
    add({ nodo: "vNoConcluye", arista: "a-noDescarta", texto: "No puedo concluir." });
    return fin("vNoConcluye", "No puedo concluir");
  }
}
