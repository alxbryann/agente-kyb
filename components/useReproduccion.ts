"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Recorrido } from "@/lib/tipos";

/** Reproduce un recorrido paso a paso. `reproducir()` lo anima; si no, se muestra completo. */
export function useReproduccion(recorrido: Recorrido | undefined, ms = 700) {
  const [hasta, setHasta] = useState(recorrido?.pasos.length ?? 0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const parar = () => { if (timer.current) clearInterval(timer.current); timer.current = null; };

  useEffect(() => { parar(); setHasta(recorrido?.pasos.length ?? 0); }, [recorrido]);
  useEffect(() => parar, []);

  const reproducir = useCallback(() => {
    if (!recorrido) return;
    parar();
    const sinMovimiento = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (sinMovimiento) { setHasta(recorrido.pasos.length); return; }
    let i = 1;
    setHasta(1);
    timer.current = setInterval(() => {
      i++;
      setHasta(i);
      if (i >= recorrido.pasos.length) parar();
    }, ms);
  }, [recorrido, ms]);

  return { hasta, reproducir, terminado: !!recorrido && hasta >= recorrido.pasos.length };
}
