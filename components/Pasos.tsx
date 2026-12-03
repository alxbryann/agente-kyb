"use client";
import type { Recorrido } from "@/lib/tipos";

export default function Pasos({ recorrido, hasta }: { recorrido: Recorrido; hasta: number }) {
  return (
    <ol className="pasos">
      {recorrido.pasos.map((p, i) => (
        <li key={i} className={i < hasta ? "visto" : ""}>{p.texto}</li>
      ))}
    </ol>
  );
}
