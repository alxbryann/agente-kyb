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
  opensanctions.ts     ← la llamada a OpenSanctions
  instrucciones.ts     ← llena los marcadores del prompt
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
- `MODO_EN_VIVO=1`
- `OPENSANCTIONS_API_KEY`: llave de https://www.opensanctions.org/api/
- `ANTHROPIC_API_KEY`: o déjala vacía si ya hiciste `ant auth login`

Reinicia `npm run dev`. En el laboratorio aparece "Tu propio caso".

**No actives el modo en vivo en un despliegue público.** Cualquiera gastaría tus créditos y podría usar la página para investigar a personas privadas. Por eso está apagado salvo que `MODO_EN_VIVO=1`.

El agente usa `claude-opus-5-5` con un loop manual (`lib/agente.ts`). Es manual a propósito, para que se lea línea por línea qué hace el agente y dónde se aplican las reglas. Tiene activado el respaldo del lado del servidor (`fallbacks: "default"`): si el modelo declina la solicitud, la API la reintenta con otro modelo.

## Desplegar en Vercel

Importa el repo en Vercel y no definas variables de entorno: queda en modo grabado, que es el que va al público.

## Datos y licencias

- Los casos son **figuras públicas buscadas como ejemplo** en el webinar. Ninguna es cliente.
- Datos de [OpenSanctions](https://www.opensanctions.org/), licencia CC BY-NC 4.0 (no comercial). Para uso comercial, por ejemplo dentro de una empresa, hace falta una licencia comercial.
- El agente nunca aprueba ni rechaza: decide el oficial de cumplimiento.

## Para ingeniería: qué sigue

Esto es una v1 funcional. Lo que falta, en orden:

1. **Probar el modo en vivo de punta a punta** con llaves reales. El modo grabado está verificado; el en vivo compila, pero no se ha corrido.
2. **Evals:** correr los 4 casos en vivo y comparar contra `agenteGrabado` en `datos/casos/*.json`. Son evals, no tests exactos, porque el veredicto lo da un LLM.
3. **Tests del motor** (`lib/motor.ts`): es determinístico, así que sí se puede probar exacto. Ejemplos: Ebrard con `exigirNombreIdentico` → "No es PEP"; Peña Nieta con `maxBusquedas: 1` → "No puedo concluir".
4. **Diagrama en celular:** mide 720 px de ancho y en pantallas chicas el texto queda pequeño.
5. **Bilingüe (ES/EN)**, si va a portafolio.
6. Decidir si la regla `puntajeExactoConfirma` debe seguir encendida por defecto.
