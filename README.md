# <p align="center"><img width="100%" src="https://dummyimage.com/1080x300/141414/ffffff&text=Twitter+%E2%9E%A1%EF%B8%8F+Discord+Bot"></p>

<h1 align="center">🐦➡️🤖 Twitter → Discord Bot</h1>

<p align="center">
  <strong>Notificador avanzado de tweets con soporte multi-servidor, scheduler optimizado y comandos slash profesionales.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18+-green">
  <img src="https://img.shields.io/badge/discord.js-v14-blue">
  <img src="https://img.shields.io/badge/Twitter%20API-v2-black">
  <img src="https://img.shields.io/badge/SQLite-fast-brightgreen">
  <img src="https://img.shields.io/badge/license-MIT-yellow">
</p>

---

# 📌 Descripción

Este bot de Discord monitorea cuentas de **Twitter/X** y publica automáticamente nuevos tweets en canales seleccionados con:

✅ Imágenes  
✅ Videos  
✅ GIFs  
✅ Filtrado de retweets y replies  
✅ Comandos avanzados  
✅ Base de datos optimizada  
✅ Scheduler por servidor  
✅ Debug tools para desarrolladores  

Ideal para:  
Noticias, streamers, proyectos, servidores personales o comunidades grandes.

---

# 🧠 Características Principales

- ✅ Suscripciones por servidor y canal  
- ✅ Filtrado de retweets y respuestas  
- ✅ Intervalos configurables con `/tw settings`  
- ✅ Scheduler avanzado con backoff automático  
- ✅ Comando admin para probar tweets reales o mock: `/tw debugtweet`  
- ✅ Comando para revisión inmediata: `/tw forcecheck`  
- ✅ Multi-cuenta, multi-servidor, multi-canal  
- ✅ DB local ultra rápida (better-sqlite3)  
- ✅ Código modular y extensible  
- ✅ Compatible con Docker, PM2, servidores Linux o Render  

---

# 🧩 Comandos disponibles

| Comando | Descripción |
|--------|-------------|
| `/tw subscribe` | Suscribir un canal a una cuenta de Twitter |
| `/tw unsubscribe` | Eliminar suscripción |
| `/tw list` | Listar suscripciones del servidor |
| `/tw settings` | Configurar intervalo |
| `/tw test` | Verificar existencia de cuenta |
| `/tw debugtweet` | Tweet de prueba (local o real) |
| `/tw forcecheck` | Forzar revisión inmediata |

---

# 🖼 Ejemplo de mensaje enviado por el bot

<img src="https://dummyimage.com/700x350/1b1b1b/ffffff&text=Embed+de+Tweet+%28imagen+o+video%29" width="600">

---

# 🛠 Instalación

```bash
git clone https://github.com/tu-usuario/tu-repo.git
cd tu-repo
npm install
```

---

# 🔧 Configuración (.env)

```
DISCORD_TOKEN=tu_token
DISCORD_CLIENT_ID=xxxx
DISCORD_GUILD_ID=opcional
TWITTER_BEARER_TOKEN=xxxx
DEFAULT_FETCH_INTERVAL=60
```

---

# ▶️ Iniciar el bot

```
npm start
```

---

# 🗂 Estructura del Proyecto

```
src/
 ├── commands.js
 ├── scheduler.js
 ├── index.js
 ├── twitter.js
 ├── store.js
 ├── utils.js
 └── deploy-commands.js
data/
 └── bot.db
.env
README.md
.gitignore
package.json
```

---

# ⚙️ Deploy 24/7 (Modo Pro)

## ✅ Opción 1: Render.com (Gratis)

1. Crear servicio Web  
2. Subir repo  
3. Configurar variables de entorno  
4. Start command:  
   ```
   npm start
   ```

## ✅ Opción 2: Railway.app  
Mismo proceso: repo + `.env` → deploy automático.

## ✅ Opción 3: PM2 (Servidor local)

```bash
npm install -g pm2
pm2 start src/index.js --name twitter-bot
pm2 save
pm2 startup
```

## ✅ Opción 4: Docker

Dockerfile:

```dockerfile
FROM node:18
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
CMD ["npm","start"]
```

Construir:

```bash
docker build -t twitterbot .
docker run -d twitterbot
```

---

# 🧠 Versión PRO para Desarrolladores (Technical Deep Dive)

## 🧱 Arquitectura

```
Command Layer  → Slash Command Handler
Scheduler      → Cron-like poll engine
Twitter Layer  → Fetcher + media expander + ID resolver
DB Layer       → better-sqlite3 (atomic writes, instant lookups)
Discord Layer  → Rich embed builder
```

Flujo general:

```
Discord Slash Command
        │
        ▼
Command Handler
        │
        ▼
Database (subscriptions + accounts)
        │
        ▼
Scheduler (polling engine)
        │
        ▼
Twitter API v2
        │
        ▼
Discord Embeds
```

---

# 📡 Integración con Twitter API

Consulta principal utilizada:

```
GET /2/users/:id/tweets
tweet.fields=created_at,text,attachments
expansions=author_id,attachments.media_keys
media.fields=url,preview_image_url,type
```

Normalización:

```js
{
  id,
  text,
  created_at,
  media: [photos, videos, gifs]
}
```

---

# 💾 Base de Datos (better-sqlite3)

### Tabla `accounts`

| campo | descripción |
|-------|-------------|
| id | twitter user ID |
| username | handle sincronizado |
| last_tweet_id | último tweet visto |

### Tabla `subscriptions`

| campo | descripción |
|-------|-------------|
| guild_id | servidor |
| channel_id | canal |
| account_id | cuenta de twitter |
| include_retweets | boolean |
| include_replies | boolean |

---

# 🔍 Debug Tools

### ✅ Tweet local mock
```
/tw debugtweet modo:local texto:"Hola mundo"
```

### ✅ Tweet real por ID
```
/tw debugtweet modo:id tweet_id:123465789
```

### ✅ Forzar revisión
```
/tw forcecheck
```

---

# 🧯 Troubleshooting

### ❌ No aparecen comandos
- Falta `DISCORD_CLIENT_ID`
- Ejecutar:  
  ```
  node src/deploy-commands.js
  ```

### ❌ Twitter da error 401/403
- Bearer Token inválido  
- La cuenta es privada  
- La API lleva límite diario exceeded  

### ❌ El bot no envía tweets
- No hay tweets nuevos mayores a `last_tweet_id`  
- Twitter retornó tweets fuera de orden (pasa mucho)  
- Canal borrado → limpia la suscripción  

---

# 🤝 Contribuciones

Las PRs y sugerencias son bienvenidas.  
Puedes abrir issues para mejoras o nuevas funciones.

---

# 📜 Licencia

MIT License — completamente libre para modificar o usar incluso en proyectos comerciales.

---
