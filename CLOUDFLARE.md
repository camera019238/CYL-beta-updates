# Despliegue en Cloudflare (Workers y Pages)

Esta aplicación está configurada como **Cloudflare App** (compatible tanto con **Cloudflare Workers + Static Assets** como con **Cloudflare Pages**).

## Opción 1: Cloudflare Workers (Wrangler CLI)
```bash
npm install
npm run cf:deploy
```
Despliega `cloudflare/worker.ts` junto con la carpeta compilada `dist/` en tu cuenta de Cloudflare (`wrangler.toml`). Incluye los endpoints en el borde `/api/health` y `/api/daily-challenge`.

Para probar el entorno Worker localmente:
```bash
npm run cf:dev
```

## Opción 2: Cloudflare Pages (CLI o Git)
```bash
npm run cf:pages
```
O conecta el repositorio en Cloudflare Pages con:
- **Build command:** `npm run build`
- **Build output directory:** `dist`

## Opción 3: Subida directa sin CLI (Upload assets)
Desde la propia aplicación (botón **Cloudflare** en la barra superior o en **Ajustes → App de Cloudflare**) puedes descargar:
- **`cifras-y-letras-cloudflare.zip`**: listo para subir arrastrando en *Cloudflare Dashboard → Workers & Pages → Pages → Upload assets*.
- **`cifras-y-letras-cloudflare-worker.zip`**: proyecto completo de Cloudflare Worker con `wrangler.toml`, `cloudflare/worker.ts` y `dist/` listo para ejecutar `npx wrangler deploy`.
