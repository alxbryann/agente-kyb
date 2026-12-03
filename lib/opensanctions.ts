// Consulta a OpenSanctions. Solo corre en el servidor: la llave nunca llega al navegador.
import type { Coincidencia } from "./tipos";

const URL_MATCH = "https://api.opensanctions.org/match/default?topics=role.pep&topics=role.rca&limit=3&algorithm=logic-v2";

type Entidad = {
  id: string; caption: string; score: number;
  properties: { position?: string[]; topics?: string[]; country?: string[]; nationality?: string[]; citizenship?: string[]; birthDate?: string[] };
};

export async function buscarEnOpenSanctions(nombre: string, pais?: string, fecha?: string): Promise<Coincidencia[]> {
  const apiKey = process.env.OPENSANCTIONS_API_KEY;
  if (!apiKey) throw new Error("Falta OPENSANCTIONS_API_KEY en .env");
  const propiedades: Record<string, string[]> = { name: [nombre] };
  if (pais) propiedades.nationality = [pais];
  if (fecha) propiedades.birthDate = [fecha];

  const res = await fetch(URL_MATCH, {
    method: "POST",
    headers: { Authorization: `ApiKey ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ queries: { q: { schema: "Person", properties: propiedades } } }),
  });
  if (!res.ok) throw new Error(`OpenSanctions respondió ${res.status}`);
  const data = await res.json();
  const resultados: Entidad[] = data?.responses?.q?.results ?? [];
  return resultados.map((e) => ({
    coincidencia: e.caption,
    puntaje: e.score,
    // OpenSanctions pone el país en citizenship (Wikidata) o en nationality/country según la fuente.
    pais: (e.properties.nationality?.[0] ?? e.properties.citizenship?.[0] ?? e.properties.country?.[0])?.toLowerCase(),
    fechaNacimiento: e.properties.birthDate?.[0],
    cargo: (e.properties.position ?? []).join(", ").slice(0, 200), // hay PEPs con listas enormes de cargos
    temas: e.properties.topics ?? [],
    fuente: `https://www.opensanctions.org/entities/${e.id}/`,
  }));
}
