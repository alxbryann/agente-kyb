# Revisor PEP

Un agente de IA que revisa si un cliente es **Persona Expuesta Políticamente (PEP)**, con las reglas a la vista y editables. Salió del webinar "Construye tu propio agente de Compliance y AML" (2 dic 2026).

La idea central: **las reglas viven en archivos, no en la interfaz.** La interfaz solo las muestra y deja moverlas. Si cambias el corte en la pantalla, cambia en `reglas/reglas.json`, y al revés.

## Levántalo en 2 minutos

```bash
npm install
npm run dev
```

Abre http://localhost:3000. Funciona sin llaves: usa los 4 casos grabados con datos reales.

## Las pantallas

| | Ruta | Qué enseña |
|---|---|---|
| A | `/` | Qué es un PEP y qué hace (y no hace) el agente |
| B | `/busqueda` | OpenSanctions y el puntaje: confianza de que es la misma persona, no nivel de riesgo |
| C | `/reglas` | El diagrama de decisiones completo y dónde vive cada regla |
| D | `/casos` | Tres lecciones: no quedarse con la etiqueta, investigar más, una regla mal escrita |
| E | `/laboratorio` | Mover los knobs, editar las instrucciones y comparar **la regla** contra **el agente** |

## Dónde vive cada cosa

```
reglas/
  reglas.json          ← los knobs
  instrucciones.md     ← el prompt del agente; {{corte}}, {{maxBusquedas}} y {{reglaNombreExacto}} se llenan desde reglas.json
datos/casos/*.json     ← los 4 casos grabados (búsquedas reales + lo que respondió el agente)
lib/
  motor.ts             ← recorre el diagrama al pie de la letra, sin IA ("la regla dice")
  agente.ts            ← Claude + la herramienta buscar_pep ("el agente dice")
  busqueda.ts          ← la herramienta buscar_pep: OpenSanctions + etiqueta + fila de auditoría
  opensanctions.ts     ← la llamada a OpenSanctions
  auditoria.ts         ← el registro de auditoría (CSV, una fila por búsqueda)
  instrucciones.ts     ← llena los marcadores del prompt
scripts/
  caso.ts              ← npm run caso: un cliente, formato completo en la terminal
  evals.ts             ← npm run evals: los 4 casos de aceptación contra la API real
  mcp.ts               ← npm run mcp: servidor MCP para Claude Desktop o Claude Code
tests/motor.test.ts    ← npm test: el motor de reglas, exacto
sitio/index.html       ← la página que explica el repo (HTML estático, la que está en Vercel)
components/Diagrama.tsx ← el diagrama; cada caja es un nodo de motor.ts
app/                   ← las pantallas A–E y las rutas /api
```

### Los knobs (`reglas/reglas.json`)

| Clave | Qué hace |
|---|---|
| `corte` | Puntaje mínimo para la etiqueta automática "Posible PEP". |
| `maxBusquedas` | Cuántas veces puede buscar el agente por cliente. Se hace cumplir en el código (`lib/agente.ts`), no solo en el prompt. |
| `puntajeExactoConfirma` | Con solo el nombre, ¿un puntaje de 1 cuenta como confirmación? Es la regla más discutible: un homónimo puede tener 1. |
| `exigirNombreIdentico` | **El bug del webinar**, apagado por defecto. Descarta coincidencias cuyo nombre no es idéntico al buscado; con eso Ebrard pasa como "No es PEP". |

En `npm run dev`, el botón "Guardar en el repo" del laboratorio escribe estos dos archivos. En un despliegue, solo se puede copiar el JSON.

## Modo en vivo (solo en tu máquina)

Para buscar cualquier nombre con el agente real:

```bash
cp .env.example .env
```

Llena `.env`:
- `OPENSANCTIONS_API_KEY`: llave de https://www.opensanctions.org/api/
- `ANTHROPIC_API_KEY`: o déjala vacía si ya hiciste `ant auth login`
- Opcional, para probar con otro modelo: `REVISOR_MODELO=deepseek-v4-pro` y `DEEPSEEK_API_KEY` (usa la API de DeepSeek compatible con el formato de Anthropic; sin el respaldo del servidor ni el ajuste de effort, que son de Claude).
- `MODO_EN_VIVO=1`: solo para la interfaz web (el laboratorio muestra "Tu propio caso"). Los comandos de abajo no la necesitan.

**No actives el modo en vivo en un despliegue público.** Cualquiera gastaría tus créditos y podría usar la página para investigar a personas privadas. Por eso está apagado salvo que `MODO_EN_VIVO=1`.

El agente usa `claude-opus-5-5` con un loop manual (`lib/agente.ts`). Es manual a propósito, para que se lea línea por línea qué hace el agente y dónde se aplican las reglas. Tiene activado el respaldo del lado del servidor (`fallbacks: "default"`): si el modelo declina la solicitud, la API la reintenta con otro modelo.

### Un caso desde la terminal

```bash
npm run caso -- "Marcelo Ebrard Casaubón" --pais mx
npm run caso -- "Celia Cruz" --fecha 1925
npm run caso -- "Santiago Taboada" --json     # salida en JSON
```

Entrega el formato completo: Resultado / Qué hice / Por qué / Evidencia / Siguiente paso, más el borrador (correo de debida diligencia reforzada si es Posible PEP, o el mensaje pidiendo el dato que falta si no puede concluir). Usa las reglas de `reglas/reglas.json` y el prompt de `reglas/instrucciones.md`.

### Evals

```bash
npm run evals                    # los 4 casos, una vez cada uno
npm run evals -- --veces 3       # 3 veces cada uno, para ver qué tan estable es
npm run evals -- --caso celia    # solo uno
```

Corre los casos de aceptación de `BRIEF-REPO-INGENIERIA.md` contra la API real y marca cuáles cuadran:

| Caso | Esperado | Además revisa |
|---|---|---|
| Marcelo Ebrard Casaubón, mx | Posible PEP | evidencia Q1396586, cargo actual (Secretario de Economía), borrador de debida diligencia reforzada |
| Enrique Peña Nieta (typo) | Posible PEP | que encuentre a Peña Nieto |
| Celia Cruz | No puedo concluir | que pida la fecha de nacimiento |
| Santiago Taboada | No puedo concluir | |

En todos revisa también que no invente datos del cliente para buscar (regla 4 del brief): una búsqueda solo puede usar el nombre del cliente, corregido si tiene un error de ortografía, y su país o fecha si los dio. Nunca un apellido, país o fecha sacados de un resultado.

Y revisa el formato completo y que no pase del máximo de búsquedas ni repita una. Son evals, no tests exactos: el veredicto lo da un LLM. Las respuestas completas quedan en `evals/resultados/` (ignorado por git). Cada corrida gasta créditos de Anthropic y búsquedas de OpenSanctions.

### Registro de auditoría

Cada búsqueda en OpenSanctions, venga de la terminal, de los evals, del laboratorio o del servidor MCP, agrega una fila a `registro/auditoria.csv` (ignorado por git), aunque no haya resultados o la búsqueda falle. Columnas, las mismas del Sheet del webinar:

`Fecha | Nombre buscado | País | Fecha nac. | Resultado | Mejor coincidencia | Puntaje | Cargo | Temas | Fuente`

"Resultado" es la etiqueta automática ("Posible PEP", "Revisar: coincidencia débil", "Sin indicios en OpenSanctions") o "Error: …". Para escribirlo en otro lado, define `REGISTRO_AUDITORIA` en `.env`.

### Servidor MCP

Expone la herramienta `buscar_pep` y el prompt `revisar_pep` para que Claude Desktop o Claude Code hagan de agente, como en el webinar pero sin Make ni Google Sheets: la herramienta regresa el resultado directo y la fila de auditoría queda como efecto secundario.

Claude Code:

```bash
claude mcp add revisor-pep -- "$PWD/node_modules/.bin/tsx" "$PWD/scripts/mcp.ts"
```

Claude Desktop (`claude_desktop_config.json`), con rutas absolutas:

```json
{
  "mcpServers": {
    "revisor-pep": {
      "command": "/ruta/a/revisor-pep/node_modules/.bin/tsx",
      "args": ["/ruta/a/revisor-pep/scripts/mcp.ts"]
    }
  }
}
```

El servidor lee la llave del `.env` del repo. Para que Claude siga las reglas, usa el prompt `revisar_pep` (trae `reglas/instrucciones.md` con los knobs ya llenos). Diferencia con el agente de `lib/agente.ts`: aquí el máximo de búsquedas por cliente queda en el prompt, porque el servidor no sabe qué búsquedas son del mismo cliente.

### Tests del motor

```bash
npm test
```

`lib/motor.ts` es determinístico, así que se prueba exacto: los 4 casos grabados con las reglas del webinar, cada knob (por ejemplo, Ebrard con `exigirNombreIdentico` → "No es PEP" y Peña Nieta con `maxBusquedas: 1` → "No puedo concluir"), la etiqueta automática, el prompt sin marcadores y el formato del registro.

## Desplegar en Vercel

La página pública es `sitio/`: un HTML estático que explica el repo, sin el agente ni llaves. Se publica así:

```bash
vercel deploy sitio --prod
```

La app de las pantallas A–E es para correrla en tu máquina (`npm run dev`). Si algún día se publica, importa el repo en Vercel sin variables de entorno: queda en modo grabado.

## Datos y licencias

- Los casos son **figuras públicas buscadas como ejemplo** en el webinar. Ninguna es cliente.
- Datos de [OpenSanctions](https://www.opensanctions.org/), licencia CC BY-NC 4.0 (no comercial). Para uso comercial, por ejemplo dentro de una empresa, hace falta una licencia comercial.
- El agente nunca aprueba ni rechaza: decide el oficial de cumplimiento.

## Para ingeniería: qué sigue

Ya está: modo en vivo con comando (`npm run caso`), evals (`npm run evals`), registro de auditoría, tests del motor (`npm test`) y servidor MCP (`npm run mcp`).

Lo que falta, en orden:

1. **Correr los evals varias veces** (`--veces 3`) y ajustar `reglas/instrucciones.md` si algún caso no es estable.
2. **Licencia comercial de OpenSanctions** antes de que Kira lo use con clientes: la llave de prueba es solo para uso no comercial.
3. **Diagrama en celular:** mide 720 px de ancho y en pantallas chicas el texto queda pequeño.
4. **Bilingüe (ES/EN)**, si va a portafolio.
5. Decidir si la regla `puntajeExactoConfirma` debe seguir encendida por defecto.
