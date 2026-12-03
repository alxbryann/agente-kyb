# Revisor PEP como repo: brief para ingeniería

> **Actualización:** la v1 ya existe en `revisor-pep/`. Para empezar, ve a `revisor-pep/README.md` (sección "Para ingeniería: qué sigue"). Este brief queda como contexto del comportamiento esperado.

**De:** Nicolle · **Fecha:** 2026-12-02 · **Origen:** demo del webinar "Construye tu propio agente de Compliance y AML"

## Qué queremos

Un repo en GitHub que haga lo mismo que el agente del webinar, pero en código y sin Make ni Google Sheets. Le das un cliente (nombre, y si los tienes, país y fecha de nacimiento) y te devuelve:

1. un veredicto: **No es PEP**, **Posible PEP** o **No puedo concluir**;
2. qué buscó, por qué concluyó eso y la evidencia con link;
3. un borrador listo para copiar: correo de debida diligencia reforzada si es Posible PEP, o un mensaje pidiendo el dato que falta si no puede concluir.

Además, cada búsqueda deja un registro de auditoría.

**Tú decides la forma:** lenguaje, estructura, si es CLI, API o servidor MCP, y dónde se guarda el registro. Abajo está el comportamiento que tiene que cumplir, no la implementación.

## Cómo funciona hoy (la referencia)

```
Claude (agente) ──▶ Make "Revisar PEP" ──▶ OpenSanctions
                                       └──▶ fila en Google Sheet
Claude lee la fila del Sheet ──▶ veredicto + borrador
```

El paso por el Sheet fue un parche, porque Make no le regresaba la respuesta a Claude. **En el repo la herramienta puede regresar el resultado directo** y el registro queda como efecto secundario.

Archivos fuente, en `demo/make/`:

| Archivo | Para qué |
|---|---|
| `instrucciones-agente.txt` | **Prompt del agente.** Úsalo casi tal cual, pero quita el paso "lee el Sheet". |
| `../conocimiento-pep.md` | Contexto PEP que el agente usa como conocimiento. |
| `prompt-maia.txt` | Cómo se arma la llamada a OpenSanctions y qué columnas tiene el registro. |
| `casos-agente.md` | Casos de demo y lo que debería pasar. |
| `ESTADO-PARA-INGENIERIA.md` | Historial técnico del escenario de Make. Es contexto y quedó parcialmente desactualizado. |

## La herramienta: buscar en OpenSanctions

- Recibe `nombre` (obligatorio), `pais` (código ISO, opcional) y `fecha_nacimiento` (AAAA-MM-DD o solo el año, opcional).
- Llamada:
  - `POST https://api.opensanctions.org/match/default?topics=role.pep&topics=role.rca&limit=3&algorithm=logic-v2`
  - Header `Authorization: ApiKey <llave>`
  - Body: `{"queries":{"q":{"schema":"Person","properties":{"name":[…],"nationality":[…],"birthDate":[…]}}}}`
  - Los campos opcionales vacíos funcionan bien.
- Regresa los resultados en `responses.q.results`: caption, score, position, topics, birthDate, country y el link `https://www.opensanctions.org/entities/<id>/`.
- Cada llamada escribe una fila con estas columnas: Fecha | Nombre buscado | País | Fecha nac. | Resultado | Mejor coincidencia | Puntaje | Cargo | Temas | Fuente. Se escribe aunque no haya resultados.

## Reglas que ya aprendimos (no romper)

1. **El puntaje es confianza de que sea la misma persona, no nivel de riesgo.**
2. **No compares el nombre buscado con el caption.** "Marcelo Ebrard Casaubón" ≠ "Marcelo Ebrard" nos dio falsos negativos. Usa solo el puntaje.
3. La etiqueta automática (≥ 0.9 → Posible PEP; < 0.9 → Revisar; sin resultados → Sin indicios) es una pista. **El agente decide con todo el contexto** y puede contradecirla (ver Santiago Taboada).
4. Máximo 3 búsquedas por cliente, nunca dos idénticas, y sin inventar datos del cliente para buscar.
5. `role.rca` (familiar o allegado) también cuenta.
6. El agente nunca aprueba ni rechaza: eso lo decide el oficial de cumplimiento.
7. Que no aparezca nada no prueba que no sea PEP, y el agente tiene que decirlo así.
8. El agente no usa su memoria ni la web como evidencia. Solo vale lo que regresó OpenSanctions.
9. Recorta el Cargo (por ejemplo a 200 caracteres): hay PEPs con listas de cargos enormes.

## Casos de aceptación

Corren contra la API real. Son evals, no tests exactos, porque el veredicto lo da un LLM.

| Entrada | Esperado | Por qué |
|---|---|---|
| Marcelo Ebrard Casaubón, mx | **Posible PEP**, cargo actual (Secretario de Economía, 2024-) y correo de debida diligencia reforzada | Puntaje 1, entidad Q1396586 |
| Enrique Peña Nieta (con typo) | **Posible PEP** | Encuentra a Peña Nieto a pesar del error |
| Celia Cruz, sin más datos | **No puedo concluir** y pide la fecha de nacimiento | La mejor coincidencia es otra persona (Brasil, ~0.79) |
| Santiago Taboada, sin más datos | **No puedo concluir** | 0.91 apenas pasa el corte y solo hay nombre: el agente no se queda con la etiqueta automática |

## Fuera de alcance

- Listas de sanciones y otras listas: solo PEP y familiares/allegados (`role.pep`, `role.rca`).
- Interfaz gráfica.
- Datos reales de clientes. Para pruebas y demo los datos son inventados o de figuras públicas.

## Llaves y licencia

- Las llaves (OpenSanctions y Anthropic) van en variables de entorno. Agrega un `.env.example` y nunca subas el `.env`.
- **La llave de OpenSanctions que usamos es de prueba (no comercial).** Si esto lo va a usar Kira, hay que conseguir licencia comercial antes.

## Listo cuando

- El README explica en menos de 5 minutos cómo correrlo: clonar, poner llaves y lanzar un caso.
- Un comando corre un caso y entrega el formato completo: Resultado / Qué hice / Por qué / Evidencia / Siguiente paso + borrador.
- Un script de evals corre los 4 casos de arriba y muestra cuáles cuadran.
- El registro de auditoría guarda una fila por búsqueda.
- Opcional, pero nos gustaría: exponerlo como servidor MCP para conectarlo a Claude Desktop o Claude Code sin Make. Así se cierra el círculo del webinar.
