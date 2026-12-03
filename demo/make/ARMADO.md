# Escenario "Revisar PEP" en Make · guía de armado

**Qué hace:** Claude recibe un nombre → llama al escenario de Make → Make consulta OpenSanctions (solo PEP y familiares/allegados) → escribe una fila en Google Sheets → le regresa el resultado a Claude → Claude lo explica con el formato de siempre.

**Estado:** diseño verificado contra la documentación de OpenSanctions y de Make (2 dic). **Aún no se ha corrido.** Lo que no está probado está marcado con ⚠️.

---

## 0 · Antes de empezar (10 min)

1. **Llave de OpenSanctions.** Créala en https://www.opensanctions.org/account/ (con correo de trabajo dan 2,000 créditos gratis de prueba). Sin llave el API responde `401 No API key provided` (probado). **Pégala solo dentro de Make, nunca en el chat.**
2. **Google Sheet** nuevo, "Revisor PEP · registro", con estos encabezados en la fila 1:

   | A | B | C | D | E | F | G | H | I | J |
   |---|---|---|---|---|---|---|---|---|---|
   | Fecha | Nombre buscado | País | Fecha nac. | Resultado | Mejor coincidencia | Puntaje | Cargo | Temas | Fuente |

3. En Make, crea un escenario nuevo: **"Revisar PEP"**, en tu org personal.

---

## 1 · Entradas del escenario

En el editor: botón **Scenario inputs and outputs** (barra de abajo) → **Inputs** → agrega:

| Nombre | Tipo | Obligatorio | Descripción (Claude la lee) |
|---|---|---|---|
| `nombre` | Text | Sí | Nombre completo de la persona a revisar |
| `pais` | Text | No | País o nacionalidad, en inglés o código ISO (ej. "Mexico" o "mx") |
| `fecha_nacimiento` | Text | No | Fecha de nacimiento AAAA-MM-DD, o solo el año |

**Outputs** → agrega (todos Text salvo el puntaje):
`resultado`, `coincidencia`, `puntaje` (Number), `cargo`, `fecha_nac_encontrada`, `pais_encontrado`, `temas`, `fuente`, `total_resultados` (Number).

---

## 2 · Módulo 1 · HTTP → Make a request

| Campo | Valor |
|---|---|
| URL | `https://api.opensanctions.org/match/default` |
| Method | `POST` |
| Headers | `Authorization` = `ApiKey TU_LLAVE` |
| Query String | `topics` = `role.pep` · `topics` = `role.rca` · `limit` = `3` · `algorithm` = `logic-v2` |
| Body type | Raw · Content type `JSON (application/json)` |
| Parse response | **Yes** |

Body (mapea los tres campos desde las entradas del escenario):

```json
{
  "queries": {
    "q": {
      "schema": "Person",
      "properties": {
        "name": ["{{nombre}}"],
        "nationality": ["{{pais}}"],
        "birthDate": ["{{fecha_nacimiento}}"]
      }
    }
  }
}
```

Notas:
- `topics=role.pep` y `role.rca` limitan la búsqueda a PEPs y a sus familiares o allegados, no a sanciones. Es la forma documentada; no existe un dataset "solo PEP" confirmado.
- ⚠️ **Campos vacíos:** si `pais` o `fecha_nacimiento` llegan vacíos se manda `[""]`. No está probado si OpenSanctions lo ignora. Prueba primero con un nombre solo (paso 6). Si da error, borra esas dos líneas del body y deja solo `name`.
- Umbral: por defecto `match = true` cuando el puntaje es ≥ 0.70. El puntaje es **confianza de que es la misma persona**, no nivel de riesgo.

---

## 3 · Módulo 2 · Tools → Set multiple variables

Calcula el resultado para no repetir fórmulas. (En el selector, `results[1]` es el primer resultado: Make cuenta desde 1.)

| Variable | Valor |
|---|---|
| `n` | `length(1.data.responses.q.results)` |
| `resultado` | `if(n = 0; "Sin indicios en OpenSanctions"; if(1.data.responses.q.results[1].match; "Posible PEP"; "Revisar: coincidencia débil"))` |

Más fácil que escribirlo: arma las fórmulas con el selector de funciones (`length`, `if`) y mapea los campos con clic.

---

## 4 · Módulo 3 · Google Sheets → Add a Row

Conecta tu cuenta de Google, elige el Sheet y la hoja. "Table contains headers" = Yes. Mapea:

| Columna | Valor |
|---|---|
| Fecha | `now` (fecha y hora) |
| Nombre buscado | `nombre` (entrada) |
| País | `pais` (entrada) |
| Fecha nac. | `fecha_nacimiento` (entrada) |
| Resultado | `resultado` (módulo 2) |
| Mejor coincidencia | `results[1].caption` |
| Puntaje | `results[1].score` |
| Cargo | `results[1].properties.position` (es lista: usa `join(...; ", ")`) |
| Temas | `join(results[1].properties.topics; ", ")` |
| Fuente | `https://www.opensanctions.org/entities/{{results[1].id}}/` |

Si no hay resultados, las columnas F a J quedan vacías y "Resultado" dice "Sin indicios en OpenSanctions". Así queda registro también de las búsquedas vacías, que es lo que pide una auditoría.

---

## 5 · Módulo 4 · Scenarios → Return output

Mapea cada salida: `resultado`, `coincidencia` = caption, `puntaje` = score, `cargo`, `fecha_nac_encontrada` = `properties.birthDate`, `pais_encontrado` = `properties.country`, `temas`, `fuente` (el link) y `total_resultados` = `n`.

Luego:
- **Scheduling** → **On demand**.
- **Guarda** y prende el escenario (**Active**). Si no está activo y on demand, Claude no lo ve.

---

## 6 · Prueba dentro de Make (antes de conectar Claude)

**Run once** con estas entradas, en este orden:

| # | nombre | pais | fecha_nacimiento | Esperado |
|---|---|---|---|---|
| 1 | Claudia Sheinbaum Pardo | *(vacío)* | *(vacío)* | Posible PEP. Si falla aquí, es el ⚠️ de campos vacíos |
| 2 | Claudia Sheinbaum Pardo | mx | 1962-06-24 | Posible PEP, puntaje más alto |
| 3 | Gustavo Petro | co | | Posible PEP |
| 4 | Laura Patricia Méndez Ruiz | co | 1991-09-02 | Sin indicios o Revisar (nombre inventado) |

Revisa que se escriba una fila por corrida en el Sheet.

---

## 7 · Conectar Claude

1. En Claude.ai: **Settings → Connectors** → agrega el conector de **Make** (servidor `https://mcp.make.com`, inicia sesión con OAuth) y dale permiso para **ver y correr escenarios**.
2. En el chat, confirma que aparece la herramienta "Revisar PEP".
3. Usa el Proyecto con `instrucciones-make.txt` (en esta carpeta) + `conocimiento-pep.md`.
4. Pregunta: **"Revisa si Claudia Sheinbaum Pardo, mexicana, es PEP."**

⚠️ **Tiempo límite:** por OAuth, Make le da al escenario **25 segundos** para responder. Tres módulos sobran, pero si OpenSanctions tarda, Claude recibe un timeout. Plan B: abre el Sheet y muestra la fila.

---

## Lo que dirías en vivo
"El nombre entra por Claude. Make le pregunta a una base real de PEPs, no a Google. Cada búsqueda queda en el Sheet, aunque no encuentre nada. Y Claude no decide: te propone y te dice por qué."

## Licencia
Los 2,000 créditos son de prueba. Para usarlo en serio dentro de una empresa, OpenSanctions pide licencia comercial. Dilo en el webinar.

Fuentes: [OpenSanctions API docs](https://www.opensanctions.org/docs/api/matching/) · [Autenticación](https://www.opensanctions.org/docs/api/authentication/) · [Temas (role.pep, role.rca)](https://www.opensanctions.org/docs/topics/) · [Make MCP server](https://developers.make.com/mcp-server/make-mcp-server) · [Get started with Make MCP server](https://help.make.com/get-started-with-make-mcp-server)
