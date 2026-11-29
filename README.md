# Nutri

Compañera personal de nutrición para recomposición corporal: mantener el peso, ganar músculo y
bajar grasa, sin cocinar ni pesar comida. App web instalable (PWA), pensada primero para el celular.

> Nutri da estimaciones orientativas. No reemplaza el consejo de un médico o nutricionista.

**Estado:** la versión en uso es una **app dentro de Claude** (carpeta `claude-app/`), publicada en
https://claude.ai/artifact/5soop7rU37uHPDhEcvdGt5. Usa la cuenta de Claude de cada persona para la IA, sin costo
de API. La versión Next.js + Supabase (hitos M1 y M2) queda pausada en `src/` y `supabase/` (ver
[`docs/decisions.md`](docs/decisions.md), D-019).

## La app dentro de Claude (`claude-app/`)

| Archivo      | Qué tiene                                                                           |
| ------------ | ----------------------------------------------------------------------------------- |
| `nutri.html` | Las pantallas (Hoy, Comida, ¿Qué como?, Progreso, Objetivos, Ajustes)               |
| `logic.js`   | Objetivos, porciones, cardio, validación de lo que responde Claude, regla de ajuste |
| `ideas.js`   | Las 42 ideas sin cocinar y cómo se ordenan                                          |
| `storage.js` | Dónde se guardan los datos (cuenta de Claude o dispositivo) y copias de seguridad   |
| `health.js`  | Lectura del export de Apple Health                                                  |

Tests: `npm test` (cálculos) y `npx playwright test -c playwright.artifact.config.ts` (recorridos en iPhone y
escritorio con un Claude simulado). Para publicar una versión nueva se usa la herramienta de artifacts de Claude
Code con `claude-app/nutri.html` y los cuatro `.js` como archivos.
[`docs/test-plan.md`](docs/test-plan.md) y [`docs/decisions.md`](docs/decisions.md).

## Qué hay en este repo

| Carpeta               | Qué tiene                                                                                                |
| --------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/app`             | Pantallas (Next.js App Router). Las URLs están en español: `/hoy`, `/progreso`, `/objetivos`, `/ajustes` |
| `src/i18n/es.ts`      | **Todos los textos de la interfaz.** Para cambiar un texto, cambialo acá                                 |
| `src/lib/nutrition`   | Lógica de nutrición (objetivos, rangos, regla de ajuste), con sus fuentes científicas comentadas         |
| `supabase/migrations` | Estructura de la base de datos y reglas de seguridad (RLS)                                               |
| `supabase/templates`  | Emails de confirmación y recuperación en español                                                         |
| `tests/db`            | Tests de seguridad con dos usuarios                                                                      |
| `tests/e2e`           | Tests de punta a punta en iPhone y escritorio                                                            |
| `docs/`               | Decisiones, plan de pruebas y checklist manual                                                           |

## Correrla en tu Mac

Necesitás **Node.js 22** y **Docker Desktop** abierto.

```bash
npm install                 # instala dependencias (una sola vez)
npm run db:start            # levanta Supabase local (la primera vez tarda unos minutos)
cp .env.example .env.local  # y completá los valores con: npx supabase status -o env
npm run dev                 # abrí http://localhost:3000
```

- Los emails (confirmación, recuperar contraseña) **no se mandan de verdad** en local: los ves en
  http://127.0.0.1:54324.
- En local podés registrarte con cualquier email que termine en `@example.com` o `@nutri.test`.
- Panel de la base local: http://127.0.0.1:54323.
- `npm run db:reset` borra todo lo local y vuelve a aplicar las migraciones.
- `npm run db:stop` apaga Supabase local.

### La IA en local

- Con `AI_PROVIDER=mock` en `.env.local`, el análisis de fotos usa una **IA de prueba** que
  siempre devuelve pollo, arroz y ensalada. No necesita clave ni gasta plata. Si escribís
  "no-comida" en la nota simula una foto sin comida, y "falla" simula un error.
- Para usar **Claude de verdad**: poné tu clave en `ANTHROPIC_API_KEY`, cambiá a
  `AI_PROVIDER=anthropic` y reiniciá `npm run dev`. Cada foto cuesta unos centavos de dólar.
- `npm run eval:photos` mide qué tan precisa es la estimación con fotos tuyas (ver `eval/README.md`).

## Tests

| Comando                                                       | Qué prueba                                                  | Necesita       |
| ------------------------------------------------------------- | ----------------------------------------------------------- | -------------- |
| `npm test`                                                    | Tests unitarios (cálculos, rangos, fechas, formularios)     | nada           |
| `npm run test:db`                                             | Seguridad: un usuario nunca ve ni toca datos de otro        | Supabase local |
| `npm run test:e2e`                                            | Recorridos completos en iPhone y escritorio + accesibilidad | Supabase local |
| `npm run lint` · `npm run typecheck` · `npm run format:check` | Calidad de código                                           | nada           |

Primera vez con e2e: `npx playwright install chromium webkit`.

GitHub Actions corre todo esto en cada PR contra un Supabase local descartable y con la IA de prueba. **CI nunca llama a
la API real de Anthropic** y no necesita secretos.

## Publicar (Vercel + Supabase)

> Se completa en el hito M6. Resumen de lo que va a hacer falta:

1. **Supabase** → crear proyecto en región São Paulo. Guardá la contraseña de la base en un gestor
   de contraseñas.
2. Aplicar migraciones: `npx supabase link --project-ref <ref>` y `npx supabase db push`.
3. Supabase → Authentication → URL Configuration: `Site URL` = URL de Vercel; agregar
   `https://<tu-app>.vercel.app/**` en Redirect URLs.
4. Supabase → Authentication → Emails: copiar asunto y HTML de `supabase/templates/*.html`.
   Supabase → Authentication → Policies: contraseña mínima 8, "letters and digits", confirmación de
   email activada.
5. **Vercel** → importar el repo de GitHub y cargar las variables de `.env.example` (en Settings →
   Environment Variables). `SUPABASE_SECRET_KEY` y `ANTHROPIC_API_KEY` son secretas: solo ahí,
   nunca en el código ni en el chat.

### Invitar a alguien

Mientras Nutri sea solo con invitación, en Supabase → SQL Editor:

```sql
insert into private.signup_allowlist (pattern, note) values ('email@ejemplo.com', 'invitada');
```

## Para desarrolladores

Código, comentarios, commits y docs técnicas en inglés; interfaz en español rioplatense. Stack:
Next.js 16 (App Router) + TypeScript estricto + Tailwind 4, Supabase (Auth, Postgres con RLS,
Storage privado), Zod, Vitest, Playwright. Ver `AGENTS.md` para notas sobre esta versión de Next.js.
