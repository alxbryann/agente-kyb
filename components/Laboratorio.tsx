"use client";
import { useEffect, useMemo, useState } from "react";
import Comparacion, { type LoQueDiceElAgente } from "./Comparacion";
import Diagrama from "./Diagrama";
import Pasos from "./Pasos";
import { useReproduccion } from "./useReproduccion";
import { CASOS, REGLAS, REGLAS_DEL_WEBINAR, mismasReglas } from "@/lib/casos";
import { recorrer } from "@/lib/motor";
import type { Busqueda, Cliente, Reglas, Veredicto } from "@/lib/tipos";

type Estado = { enVivo: boolean; puedeGuardar: boolean };
type EnVivo = { cliente: Cliente; texto: string; veredicto: Veredicto | null; busquedas: Busqueda[] };

export default function Laboratorio({ instruccionesIniciales }: { instruccionesIniciales: string }) {
  const [reglas, setReglas] = useState<Reglas>(REGLAS);
  const [instrucciones, setInstrucciones] = useState(instruccionesIniciales);
  const [casoId, setCasoId] = useState(CASOS[0].id);
  const [estado, setEstado] = useState<Estado>({ enVivo: false, puedeGuardar: false });
  const [propio, setPropio] = useState<Cliente>({ nombre: "", pais: "", fecha: "" });
  const [vivo, setVivo] = useState<EnVivo | null>(null);
  const [cargando, setCargando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { fetch("/api/estado").then((r) => r.json()).then(setEstado).catch(() => {}); }, []);

  const c = CASOS.find((x) => x.id === casoId);
  const cliente = vivo?.cliente ?? c!.cliente;
  const busquedas = vivo?.busquedas ?? c!.busquedas;
  const recorrido = useMemo(
    () => (busquedas.length ? recorrer(cliente, busquedas, reglas) : undefined),
    [cliente, busquedas, reglas],
  );
  const { hasta, reproducir, terminado } = useReproduccion(recorrido);

  const reglasCambiaron = !mismasReglas(reglas, REGLAS_DEL_WEBINAR) || instrucciones !== instruccionesIniciales;
  const agente: LoQueDiceElAgente = vivo
    ? { tipo: "vivo", veredicto: vivo.veredicto, texto: vivo.texto }
    : !reglasCambiaron
      ? { tipo: "grabado", veredicto: c!.agenteGrabado.veredicto, texto: c!.agenteGrabado.resumen }
      : { tipo: "nada", texto: estado.enVivo
          ? "Cambiaste las reglas. Corre el caso en vivo para ver qué diría el agente con ellas."
          : "Cambiaste las reglas: el diagrama ya se recalculó. Para saber qué diría el agente con ellas, córrelo en vivo en tu máquina (ver README)." };

  const poner = <K extends keyof Reglas>(k: K, v: Reglas[K]) => { setReglas((r) => ({ ...r, [k]: v })); setMensaje(""); };

  async function correrEnVivo(cl: Cliente) {
    setError("");
    if (!cl.nombre.trim()) { setError("Escribe un nombre primero."); return; }
    setCargando(true);
    try {
      const res = await fetch("/api/agente", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cliente: cl, reglas, instrucciones }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falló la llamada.");
      setVivo({ cliente: { nombre: cl.nombre.trim(), pais: cl.pais || undefined, fecha: cl.fecha || undefined }, ...data });
    } catch (e) { setError((e as Error).message); } finally { setCargando(false); }
  }

  async function guardar() {
    const res = await fetch("/api/reglas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reglas, instrucciones }) });
    const data = await res.json();
    setMensaje(res.ok ? "Guardado en reglas/reglas.json y reglas/instrucciones.md." : data.error);
  }

  async function copiar() {
    try { await navigator.clipboard.writeText(JSON.stringify(reglas, null, 2)); setMensaje("Copiado. Pégalo en reglas/reglas.json."); }
    catch { setMensaje("No se pudo copiar: selecciona el texto a mano."); }
  }

  return (
    <div className="lab">
      <div>
        <div className="tarjeta">
          <p className="etiqueta" style={{ marginTop: 0 }}>Reglas · reglas/reglas.json</p>
          <div className="control">
            <label htmlFor="corte">Corte de puntaje: <b>{reglas.corte.toFixed(2)}</b></label>
            <input id="corte" type="range" min={0.7} max={1} step={0.01} value={reglas.corte} onChange={(e) => poner("corte", +e.target.value)} />
            <span className="suave">Cambia la etiqueta automática. Fíjate cuánto cambia el veredicto.</span>
          </div>
          <div className="control">
            <span className="etiqueta">Máximo de búsquedas</span>
            <div className="chips">
              {[1, 2, 3].map((n) => (
                <button key={n} className="chip" aria-pressed={reglas.maxBusquedas === n} onClick={() => poner("maxBusquedas", n)}>{n}</button>
              ))}
            </div>
          </div>
          <div className="control">
            <label><input type="checkbox" checked={reglas.puntajeExactoConfirma} onChange={(e) => poner("puntajeExactoConfirma", e.target.checked)} />
              Nombre exacto (puntaje 1) confirma</label>
            <span className="suave">Apágala y mira a Peña Nieta. ¿Un &ldquo;Juan Pérez&rdquo; con 1 sería la misma persona?</span>
          </div>
          <div className="control">
            <label><input type="checkbox" checked={reglas.exigirNombreIdentico} onChange={(e) => poner("exigirNombreIdentico", e.target.checked)} />
              Exigir nombre idéntico (el bug)</label>
            <span className="suave">Enciéndela y mira a Ebrard.</span>
          </div>
          <pre className="json">{JSON.stringify(reglas, null, 2)}</pre>
          <div className="chips">
            {estado.puedeGuardar && <button className="boton lleno" onClick={guardar}>Guardar en el repo</button>}
            <button className="boton" onClick={copiar}>Copiar JSON</button>
            <button className="boton" onClick={() => { setReglas(REGLAS_DEL_WEBINAR); setInstrucciones(instruccionesIniciales); setMensaje(""); }}>Restablecer</button>
          </div>
          {mensaje && <p className="suave" role="status">{mensaje}</p>}
        </div>
        <details className="tarjeta">
          <summary>Instrucciones del agente · reglas/instrucciones.md</summary>
          <p className="suave">Los <code>{"{{marcadores}}"}</code> se llenan con los valores de arriba. Solo afectan al agente en vivo.</p>
          <textarea className="campo" value={instrucciones} onChange={(e) => setInstrucciones(e.target.value)} aria-label="Instrucciones del agente" />
        </details>
      </div>

      <div>
        <div className="chips" style={{ marginBottom: 12 }}>
          {CASOS.map((x) => (
            <button key={x.id} className="chip" aria-pressed={!vivo && x.id === casoId} onClick={() => { setVivo(null); setCasoId(x.id); }}>{x.titulo}</button>
          ))}
          <button className="boton" onClick={reproducir} disabled={!recorrido}>Reproducir</button>
        </div>
        <div className="tarjeta"><Diagrama reglas={reglas} recorrido={recorrido} hasta={hasta} /></div>
        <div className="tarjeta">
          <p className="etiqueta" style={{ marginTop: 0 }}>Tu propio caso · en vivo</p>
          {estado.enVivo ? (
            <form onSubmit={(e) => { e.preventDefault(); correrEnVivo(propio); }}>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr) minmax(0,1fr)", gap: 8 }}>
                <input className="campo" placeholder="Nombre" value={propio.nombre} onChange={(e) => { setPropio({ ...propio, nombre: e.target.value }); setError(""); }} aria-label="Nombre" />
                <input className="campo" placeholder="País (mx)" value={propio.pais} onChange={(e) => setPropio({ ...propio, pais: e.target.value })} aria-label="País" />
                <input className="campo" placeholder="AAAA-MM-DD" value={propio.fecha} onChange={(e) => setPropio({ ...propio, fecha: e.target.value })} aria-label="Fecha de nacimiento" />
              </div>
              <div className="chips" style={{ marginTop: 10 }}>
                <button className="boton lleno" type="submit" disabled={cargando}>{cargando ? "El agente está revisando…" : "Correr agente"}</button>
                {c && !vivo && <button className="boton" type="button" disabled={cargando} onClick={() => correrEnVivo(c.cliente)}>Correr &ldquo;{c.titulo}&rdquo; en vivo</button>}
              </div>
              {error && <p className="suave" style={{ color: "#b42318" }} role="alert">{error}</p>}
              <p className="suave">Usa figuras públicas o datos inventados. No busques a personas privadas.</p>
            </form>
          ) : (
            <p className="suave" style={{ margin: 0 }}>Apagado en esta versión. Para buscar cualquier nombre con el agente real, clona el repo, pon tus llaves en <code>.env</code> y activa <code>MODO_EN_VIVO=1</code>. Instrucciones en el README.</p>
          )}
        </div>
      </div>

      <div>
        {recorrido ? (
          <>
            <Comparacion recorrido={recorrido} terminado={terminado} agente={agente} pepReal={!vivo && !!c?.pepReal} />
            <div className="tarjeta"><p className="etiqueta" style={{ marginTop: 0 }}>Paso a paso</p><Pasos recorrido={recorrido} hasta={hasta} /></div>
            {terminado && recorrido.ultima && (
              <div className="tarjeta">
                <span className="etiqueta">Evidencia en OpenSanctions</span>
                <p style={{ margin: "6px 0 0", fontSize: 14 }}>{recorrido.ultima.coincidencia} · {recorrido.ultima.cargo || "sin cargo en la fuente"}<br />
                  <a href={recorrido.ultima.fuente} target="_blank" rel="noopener">Ver la ficha</a></p>
              </div>
            )}
          </>
        ) : (
          <div className="tarjeta"><p className="suave" style={{ margin: 0 }}>{vivo ? "El agente no hizo búsquedas." : ""}</p>{vivo && <pre className="salida">{vivo.texto}</pre>}</div>
        )}
      </div>
    </div>
  );
}
