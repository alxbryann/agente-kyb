import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Revisor PEP",
  description: "Cómo decide un agente que revisa si un cliente es Persona Expuesta Políticamente, con las reglas a la vista.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <header className="sitio">
          <div className="envoltura">
            <Link href="/" className="marca">Revisor PEP</Link>
            <Nav />
          </div>
        </header>
        <main><div className="envoltura">{children}</div></main>
        <footer className="sitio">
          <div className="envoltura">
            Hecho para el webinar &ldquo;Construye tu propio agente de Compliance y AML&rdquo; (2 dic 2026). Los casos son figuras públicas buscadas como ejemplo: ninguna es cliente.
            Datos: <a href="https://www.opensanctions.org/" target="_blank" rel="noopener">OpenSanctions</a>, licencia CC BY-NC 4.0 (uso no comercial).
          </div>
        </footer>
      </body>
    </html>
  );
}
