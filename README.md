# Manita

Préstamos entre conocidos. App en Next.js, PostgreSQL, OAuth 2.0 y lectura de INE.

## Local

1. Copia `.env.example` a `.env.local` y completa `DATABASE_URL`, `AUTH_SECRET` y `ADMIN_EMAIL`.
2. `npm install`
3. `npx prisma migrate dev`
4. `npx prisma db seed`
5. `npm run dev`

El acceso es con usuario y contraseña. El administrador entra con `ADMIN_USERNAME` y `ADMIN_PASSWORD` después del seed.
Si quieres, también puedes configurar Google OAuth con `AUTH_GOOGLE_ID` y `AUTH_GOOGLE_SECRET`.
Para leer la INE con visión configura `GEMINI_API_KEY` o `OPENAI_API_KEY`. Si no hay llave, se usa el respaldo Tesseract del proyecto OCR.

## Despliegue

- PostgreSQL en Railway
- App en Vercel
- Dominio propio al final
