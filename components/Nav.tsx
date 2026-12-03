"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export const PANTALLAS = [
  { href: "/", letra: "A", titulo: "El problema" },
  { href: "/busqueda", letra: "B", titulo: "La búsqueda" },
  { href: "/reglas", letra: "C", titulo: "Las reglas" },
  { href: "/casos", letra: "D", titulo: "Tres casos" },
  { href: "/laboratorio", letra: "E", titulo: "Laboratorio" },
];

export default function Nav() {
  const ruta = usePathname();
  return (
    <nav className="pasos-nav" aria-label="Pantallas">
      {PANTALLAS.map((p) => (
        <Link key={p.href} href={p.href} className={ruta === p.href ? "activo" : ""} aria-current={ruta === p.href ? "page" : undefined}>
          {p.letra} · {p.titulo}
        </Link>
      ))}
    </nav>
  );
}

export function Siguiente({ href, texto }: { href: string; texto: string }) {
  return <Link className="siguiente" href={href}>{texto} →</Link>;
}
