# Claude Wrapped

Tu año con Claude, contado como un Wrapped y en español. Escribes `/claude-wrapped` en Claude Code y el historial que ya está en tu computador se convierte en una historia: tus horas, tu modelo más usado, tus skills más usadas, tu día de más actividad y tu personalidad, con música propia y una tarjeta para compartir.

Proyecto independiente, sin relación con Anthropic ni con Spotify.

## Qué recibes

Unas 16 láminas a pantalla completa que pasas con el dedo, cada una con su paleta. Al final, una tarjeta de 1080x1920 en seis tonos que no muestra tus prompts ni los nombres de tus proyectos, así que la puedes publicar tranquilo.

Para verla con datos de muestra, sin leer nada tuyo:

```bash
node ~/.claude/skills/claude-wrapped/wrapped.mjs --demo
```

## Instalación

Necesitas [Claude Code](https://claude.com/claude-code) y Node 18 o más nuevo (`node --version`).

**Con git (lo más rápido)**

Mac o Linux:

```bash
git clone https://github.com/LitoHub/claude-wrapped ~/.claude/skills/claude-wrapped
```

Windows (PowerShell):

```powershell
git clone https://github.com/LitoHub/claude-wrapped "$env:USERPROFILE\.claude\skills\claude-wrapped"
```

**Sin git**

1. [Descarga el zip](https://github.com/LitoHub/claude-wrapped/archive/refs/heads/main.zip) y descomprímelo. Te queda una carpeta llamada `claude-wrapped-main`.
2. Cámbiale el nombre a `claude-wrapped`.
3. Muévela a la carpeta de skills de Claude Code: `~/.claude/skills/` en Mac o Linux, `%USERPROFILE%\.claude\skills\` en Windows.

Al final debe existir el archivo `~/.claude/skills/claude-wrapped/SKILL.md`.

Para actualizar más adelante: `git -C ~/.claude/skills/claude-wrapped pull`.

## Uso

Abre un chat nuevo en Claude Code (si ya tenías uno abierto, ciérralo y abre otro para que cargue el skill) y escribe:

```
/claude-wrapped
```

También funciona sin Claude:

```bash
node ~/.claude/skills/claude-wrapped/wrapped.mjs
```

Opciones: `--anio 2025`, `--nombre Ana`, `--chats <zip del export>`, `--salida <carpeta>`, `--no-abrir`, `--demo`.

La página queda en `~/mi-claude-wrapped/claude-wrapped-<año>.html`. Es un solo archivo y funciona sin internet.

## ¿También usas la app de Claude?

Tu historial de Claude Code vive en tu computador, pero tus chats de la app viven en claude.ai. Para sumarlos:

1. En claude.ai o Claude Desktop entra a Ajustes > Privacidad y pide "Exportar datos".
2. Te llega un correo con un enlace. Descarga el zip pronto, porque vence a las 24 horas.
3. Corre `/claude-wrapped` y dile a Claude dónde quedó el zip.

## Privacidad

Todo corre en tu computador y nada se sube. La página muestra tu primer prompt del año, los nombres de tus carpetas de proyecto y el título de tu chat más largo. La tarjeta para compartir deja todo eso por fuera.

## ¿Quieres el año completo la próxima vez?

Claude Code borra las sesiones de más de 30 días por defecto. Para conservar un año entero, agrega esto en `~/.claude/settings.json`:

```json
{ "cleanupPeriodDays": 400 }
```

## Si algo falla

- **"No encontré sesiones"**: casi no has usado Claude Code en este computador. Suma tus chats de la app con el export, o prueba otro año con `--anio`.
- **`/claude-wrapped` no aparece**: revisa que la carpeta esté en `~/.claude/skills/claude-wrapped/` y abre un chat nuevo.
- **La música no suena**: toca el botón de sonido arriba a la derecha. El navegador solo deja sonar después del primer toque.
- **Quiero probar que todo funciona**: `npm test` dentro de la carpeta genera un historial falso y revisa el resultado.

## Estructura

- `wrapped.mjs`: punto de entrada. Busca el historial, reparte el trabajo y escribe la página.
- `lib/obrero.mjs`: lee las transcripciones de Claude Code.
- `lib/chats.mjs`: lee el export de claude.ai.
- `lib/texto.mjs`: conteo de palabras, trato y usos en español e inglés.
- `lib/calculo.mjs`: horas, rachas, valor, ranking.
- `lib/perfiles.mjs`: las 12 personalidades.
- `lib/precios.mjs`: precios de lista por modelo.
- `plantilla/historia.html`: la historia, la música y la tarjeta.
- `pruebas/historial-falso.mjs`: genera un historial inventado para probar.
- `pruebas/humo.mjs`: prueba de punta a punta con ese historial (`npm test`).

## Licencia

MIT. Las tipografías Anybody e Inter Tight se distribuyen bajo la SIL Open Font License; sus licencias están en `plantilla/fuentes/`.
