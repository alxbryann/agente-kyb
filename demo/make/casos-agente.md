# Casos de demo · versión agente

Usa el Proyecto de Claude con `instrucciones-agente.txt` + `conocimiento-pep.md` y la herramienta "Revisar PEP" conectada.

**Cómo obtiene los datos (desde 2 dic, 16:20):** Make no le regresa datos a Claude, así que el agente llama "Revisar PEP" y luego lee su fila en el Google Sheet "Revisor PEP" con el conector de Google Drive. Requisito: el conector de Google Drive activado en el chat. Probado en Claude Code; en Claude.ai falta confirmar que el conector lee Sheets.
⚠️ **Sin probar end to end.** Lo "esperado" sale de lo que OpenSanctions ya regresó en el Sheet, no de una corrida del agente.

---

## Caso 1 · El homónimo (el agente investiga)

**Pega en el chat:**
> Nuevo cliente: Celia Cruz. No tengo más datos todavía. ¿Es PEP?

**Qué debería pasar:**
1. Busca "Celia Cruz" → mejor coincidencia *Mauro Celio da Cruz* (Brasil), puntaje ~0.79 → débil.
2. Como el puntaje es menor a 0.9 y el nombre no cuadra, busca otra vez con una variante y no encuentra a una "Celia Cruz" PEP.
3. Concluye **"No puedo concluir"**: el homónimo no se puede descartar sin fecha de nacimiento o documento.
4. Redacta un mensaje corto al cliente pidiendo fecha de nacimiento e identificación.

**Lo que dices en vivo:** "Fíjense: no le dije que buscara dos veces. Vio un puntaje bajo con otro nombre y otro país, y decidió investigar. Y en vez de inventar, me dice qué dato le falta y me deja el mensaje listo."

---

## Caso 2 · El PEP real (el agente prepara el trabajo)

**Pega en el chat:**
> Nuevo cliente: Marcelo Ebrard Casaubón, mexicano. ¿Es PEP?

**Qué debería pasar:**
1. Busca con nombre + `mx` → *Marcelo Ebrard*, puntaje 1, temas `role.pep`, `role.pol`. Fuente: https://www.opensanctions.org/entities/Q1396586/
2. Puntaje alto y país correcto: no busca más.
3. Concluye **"Posible PEP"**, con cargo **actual**: Secretario de Economía (2024-). Antes, Canciller (2018-2023) y Jefe de Gobierno de la CDMX (2006-2012).
4. Redacta el correo al cliente pidiendo la información de debida diligencia reforzada.

**Lo que dices en vivo:** "Esto es lo que le ahorra la tarde al analista: no solo me dice 'es PEP', me deja el expediente y el correo listos. Pero ojo: no aprobó ni rechazó a nadie. Eso lo decido yo."

---

## Si algo falla en vivo
- La herramienta tarda o no regresa datos → abre el Sheet "Revisor PEP" y muestra la fila: "Make sí hizo la búsqueda y quedó registrada."
- Claude busca más de 3 veces o inventa datos → es un buen momento para enseñar por qué las reglas van en las instrucciones.
