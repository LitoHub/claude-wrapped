---
name: claude-wrapped
description: Úsalo cuando alguien diga "claude wrapped", "/claude-wrapped", "mi wrapped de Claude", "mi año con Claude" o pida un resumen tipo Wrapped de cómo usó Claude. Lee el historial local de Claude Code de este computador (y un export de claude.ai si lo entregan) y arma una historia en español para pasar con el dedo, con música, personalidad y una tarjeta 1080x1920 para compartir. Nada se sube a internet.
argument-hint: [ruta al zip del export de claude.ai] [--anio 2026] [--nombre Ana]
---

# Claude Wrapped

Un comando convierte el historial de Claude de una persona en una historia tipo Wrapped: unas 16 láminas a pantalla completa con música y, al final, una tarjeta para guardar y publicar. Todo corre en su computador. Sin API key, sin instalar dependencias, sin subir nada.

Lee dos fuentes:

- **El historial de Claude Code** de este computador. Siempre, y es la fuente principal.
- **Un export de claude.ai**, solo si la persona lo entrega. Suma sus chats de la app y agrega una lámina propia.

## Cómo correrlo

1. Revisa que haya Node 18 o más nuevo con `node --version`. Si falta, pide que instalen Node LTS desde nodejs.org y detente.

2. Decide si hay export de chats:
   - Si dieron una ruta (un `.zip`, la carpeta descomprimida o `conversations.json`), pásala con `--chats`.
   - Si dicen que ya lo descargaron pero no dan ruta, busca el `data-*.zip` más reciente en Descargas, di cuál encontraste y confirma antes de usarlo. Ahí van sus chats privados.
   - Si no, corre sin `--chats`. No preguntes por el export a menos que el paso 3 no encuentre historial.

3. Genera la historia. Pasa los demás argumentos que hayan dado (`--anio`, `--nombre`). El script va contando el avance y al final imprime la ruta de la página y la abre en el navegador.

   ```bash
   node "<carpeta de este skill>/wrapped.mjs" [--chats "<ruta del export>"]
   ```

   - Historiales grandes tardan uno o dos minutos. Córrelo en segundo plano si puedes y avisa que está leyendo.
   - `--no-abrir` evita abrir el navegador. `--salida <carpeta>` cambia el destino (por defecto `~/mi-claude-wrapped/`).
   - `--anio 2025` arma un año anterior si el historial llega hasta allá.
   - `--demo` muestra la historia con datos inventados, sin leer nada.
   - Si termina diciendo que no hay historial, esa persona casi no ha usado Claude Code aquí. Si usa sobre todo la app, guíala con el export: en claude.ai o Claude Desktop, Ajustes > Privacidad > Exportar datos. Llega un correo con un enlace que vence a las 24 horas. Luego corre de nuevo con `--chats`.
   - Si dice que no pudo usar el export, igual arma la historia con Claude Code cuando hay datos. Cuenta qué falló.

4. Lee el JSON que queda junto a la página (`claude-wrapped-<año>.json`) y da un adelanto corto sin dañar las sorpresas: sus horas, su modelo de cabecera y que al final hay una personalidad esperando. Entrega la ruta de la página y sugiere subir el volumen.

5. Si `cobertura.parcial` es verdadero, dilo en una línea: Claude Code borra las sesiones de más de 30 días por defecto, así que la parte de Claude Code empieza en `cobertura.desdeCode`. Agregar `"cleanupPeriodDays": 400` en `~/.claude/settings.json` conserva el año completo para la próxima. No cambies su configuración sin que lo pidan.

## Qué trae la historia

Portada, primer prompt del año, días activos con la mejor racha, el año en números (horas, prompts y palabras), modelo más usado, la app (solo con export), skills más usadas, herramientas, en qué se usó Claude, hora pico, el día de más actividad, cómo le habló a Claude (por favor, gracias, groserías, quejas), el valor del año a precio de API, un estimado de ranking, la personalidad (12 tipos, con su mezcla) y la tarjeta para compartir con horas y tokens.

Las láminas sin datos se saltan. Una historia hecha solo con chats no trae modelo, skills, herramientas, valor ni ranking, porque el export no incluye esa información.

Controles: toque a la derecha para avanzar, a la izquierda para volver, toque sostenido para pausar. En escritorio sirven las flechas, espacio, `p` (pausa) y `m` (silencio).

## Privacidad

- Lee `~/.claude/projects/**.jsonl` y `~/.claude/history.jsonl` (o `CLAUDE_CONFIG_DIR` si existe), más el export que le indiquen. Nada sale del computador.
- La página muestra el primer prompt del año, los nombres de las carpetas de proyecto y el título del chat más largo. La tarjeta para compartir no muestra nada de eso.

## Cómo se calculan las cifras

- **Horas:** tiempo de reloj con actividad. Una pausa de más de 5 minutos corta la cuenta. Las sesiones en paralelo se cuentan una sola vez; el total sumado aparece como "horas de Claude".
- **Valor:** tokens de Claude Code por el precio de lista de cada modelo (`lib/precios.mjs`). No es lo que pagó un suscriptor y la lámina lo aclara.
- **Ranking:** estimado con una curva log-normal ajustada a las cifras públicas de Anthropic (unos 13 USD por día activo en promedio, menos de 30 USD para el 90% de usuarios). Es una aproximación y la lámina lo dice.
- **Usos y trato:** conteo de palabras clave en español e inglés (`lib/texto.mjs`).

