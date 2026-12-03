# Revisor PEP en Make: estado técnico y problema abierto

**Fecha:** 2026-12-02, ~20:45 CDMX · **Para:** el ingeniero que nos ayude a destrabarlo · **Contexto:** demo del webinar "Construye tu propio agente de Compliance y AML" de hoy a las 18:00. No es producción y no toca sistemas de Kira: es la org personal de Make de Nicolle.

## Qué es

Claude (cliente MCP) llama a un escenario de Make expuesto como herramienta a través de un **MCP Toolbox**. El escenario consulta OpenSanctions (solo PEP y familiares/allegados), escribe una fila de auditoría en Google Sheets y debería devolverle a Claude el resultado.

```
Claude ──MCP──▶ Make Toolbox ──▶ Escenario "Revisar PEP"
                                   1. HTTP  POST api.opensanctions.org/match/default
                                   2. Set variables ("Prepare Results")
                                   3. Google Sheets › Add a Row
                                   4. Scenarios › Return output  ──▶ (debería volver a Claude)
```

## Configuración

**Escenario:** programación On demand, estado Active.
- Entradas: `nombre` (requerida), `pais` (ISO, ej. `mx`) y `fecha_nacimiento` (AAAA-MM-DD o año).
- Salidas (definidas en la interfaz I/O): `resultado`, `coincidencia`, `puntaje` (número), `cargo`, `fecha_nac_encontrada`, `pais_encontrado`, `temas`, `fuente` y `total_resultados` (número).

**Módulo 1 · HTTP**
- `POST https://api.opensanctions.org/match/default?topics=role.pep&topics=role.rca&limit=3&algorithm=logic-v2`
- Header `Authorization: ApiKey <llave>`. La llave vive solo en Make.
- Body:
  ```json
  {"queries":{"q":{"schema":"Person","properties":{"name":["{{nombre}}"],"nationality":["{{pais}}"],"birthDate":["{{fecha_nacimiento}}"]}}}}
  ```
- Con `nationality` o `birthDate` vacíos el API responde bien; hay corridas en el Sheet que lo confirman.

**Módulo 2 · Prepare Results.** Fórmula actual, corregida a las 20:40:
```
resultado = if(length(results) = 0; "Sin indicios en OpenSanctions";
             if(results[1].score >= 0.9; "Posible PEP"; "Revisar: coincidencia débil"))
coincidencia = results[1].caption
```

**Módulo 3 · Google Sheets.** Sheet "Revisor PEP", hoja "Revisor PEP · registro", columnas A–J: Fecha | Nombre buscado | País | Fecha nac. | Resultado | Mejor coincidencia | Puntaje | Cargo | Temas | Fuente (link a `opensanctions.org/entities/<id>/`).

**Módulo 4 · Return output.** Según Maia (el asistente de Make), existe como último módulo y mapea las 9 salidas desde `4.*`.

**Cliente MCP (Claude Code).** Dos Toolboxes conectados, a nivel usuario en `~/.claude.json`, con header `Authorization: Bearer <llave del Toolbox>`:

| Nombre del servidor | URL | Herramienta |
|---|---|---|
| `make-revisar-pep-9439-key` | `https://us2.make.com/mcp/server/72b392c7-…` | `t12864_revisar_pep` |
| `make-revisar-pep-2-9446-key` | (Toolbox "Revisar PEP 2") | `t12869_revisar_pep` |

Hay además una tercera entrada, "Pep review" (Toolbox `7e30bb4a-…`), que viene de un conector de Claude.ai y no está autenticada.

## Qué ya funciona (verificado)

- La conexión MCP con llave del Toolbox: `claude mcp list` → ✔ Connected. Un primer intento dio 401 porque la llave era de otro Toolbox; con la correcta quedó.
- Claude ve la herramienta con su esquema de entradas (`nombre`, `pais`, `fecha_nacimiento`).
- Llamar la herramienta **sí ejecuta el escenario**: cada llamada escribe su fila en el Sheet en segundos.
- OpenSanctions devuelve datos correctos. Ejemplo: Marcelo Ebrard Casaubón / mx → entidad `Q1396586`, puntaje 1, Secretario de Economía (2024-).
- Bug corregido: la fórmula original exigía que `caption` fuera igual al nombre buscado. Eso daba falsos negativos, por ejemplo "Marcelo Ebrard Casaubón" ≠ "Marcelo Ebrard". Se quitó esa comparación y la fila de las 20:40 ya sale "Posible PEP".

## Problema abierto: la herramienta no devuelve salida a Claude

**Síntoma:** cada llamada responde `Tool executed successfully, but no outputs were returned.`, aunque la fila sí se escribe. Pasa igual en los dos Toolboxes.

**Para reproducir:**
1. Llamar `t12869_revisar_pep` con `{"nombre":"Marcelo Ebrard Casaubón","pais":"mx"}`.
2. Se escribe una fila nueva en el Sheet.
3. La respuesta MCP llega sin contenido.

**Hipótesis, sin verificar:**
1. **El Toolbox guardó la definición vieja de la herramienta.** El escenario se agregó al Toolbox antes de tener salidas o el módulo Return output. Prueba: quitar el escenario del Toolbox y volver a agregarlo, y revisar si la herramienta tiene alguna opción para devolver salidas. Después hay que reconectar, porque el cliente carga las herramientas al iniciar sesión.
2. **Return output corre con valores vacíos.** Revisar en Scenario → History, en la última ejecución, la burbuja de Return output. Si las salidas están vacías, el mapeo `4.*` apunta mal, por ejemplo al número de módulo equivocado.
3. **Return output no se alcanza.** Que un filtro o una ruta se lo salte; también se ve en History.
4. **El MCP de Make no devuelve las salidas** en este modo (Toolbox con llave). Comparar con el MCP general de Make (`https://mcp.make.com`, OAuth), que documenta que los escenarios on demand devuelven sus salidas.

**Lo más útil de revisar primero:** History → última ejecución → Return output (hipótesis 2 y 3). Descarta o confirma el escenario en un minuto.

## Otras notas

- Hay ~4 corridas duplicadas en el Sheet porque se probó en los dos Toolboxes. Para la demo hay que dejar uno solo.
- Hay homónimos con puntaje alrededor de 0.79: "Pablo Escobar" → Juan Carlos Arias Escobar, y "Celia Cruz" → Mauro Celio da Cruz. Con el corte nuevo de 0.9 quedan como "Revisar: coincidencia débil", que es lo correcto. Esas filas son anteriores al cambio y siguen diciendo "Posible PEP".
- Límite de tiempo del MCP de Make: 25 s con OAuth y 40 s con llave. El escenario termina en pocos segundos.
- Licencia: la llave de OpenSanctions es de prueba (no comercial).
- **Plan B para la demo** si no se arregla: Claude dispara el escenario y se muestra la fila en el Sheet.

## Archivos

En `~/Documents/Kira/webinar-agente-compliance-2026-12-02/demo/make/`:
- `ARMADO.md`: guía paso a paso del escenario.
- `prompt-maia.txt`: prompt con el que se generó el escenario.
- `instrucciones-make.txt`: instrucciones del proyecto de Claude para interpretar la salida.
