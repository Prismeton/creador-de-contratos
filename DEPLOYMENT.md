# Guía de Despliegue — Creador de Contratos (Prismeton)

## 1. Base de datos y Storage (Supabase)
1. Crea un proyecto en [Supabase](https://supabase.com/dashboard).
2. En **SQL Editor**, ejecuta el script completo de `supabase/migrations/001_initial_schema.sql`.
3. En **Authentication → Users**, crea tu cuenta de administrador única (ej. `admin@prismeton.com`).
4. Verifica en **Storage** que existan los 3 buckets privados: `company-assets`, `signatures` y `signed-contracts`.

## 2. Correo electrónico (Resend)
1. Crea una cuenta en [Resend](https://resend.com) y verifica tu dominio (ej. `prismeton.com`).
2. Genera una API key (`RESEND_API_KEY`) y define `EMAIL_FROM` (ej. `Prismeton Contratos <contratos@prismeton.com>`).

## 3. Proveedor de IA (Opcional)
- Define `AI_PROVIDER` con uno de estos valores: `anthropic`, `openai` o `gemini`.
- Agrega únicamente la clave correspondiente (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` o `GEMINI_API_KEY`).

## 4. Despliegue en Vercel
1. Sube el repositorio a GitHub/GitLab/Bitbucket e impórtalo en [Vercel](https://vercel.com).
2. En **Settings → Environment Variables** configura:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_EMAIL` (tu correo único de administrador)
   - `NEXT_PUBLIC_APP_URL` (tu dominio final en Vercel, ej. `https://contratos.prismeton.com`)
   - `RESEND_API_KEY` y `EMAIL_FROM`
   - `AI_PROVIDER` + API key de IA
   - `CRON_SECRET` (una cadena aleatoria larga para proteger `/api/cron/reminders`)
3. El archivo `vercel.json` configura automáticamente un Cron diario (`0 14 * * *`) que llama a `/api/cron/reminders` para expirar enlaces vencidos, enviar recordatorios y alertar al administrador.
4. Ejecuta **Deploy** y verifica el inicio de sesión en `/login`.
