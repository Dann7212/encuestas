
# Plan de Desarrollo: Plataforma de Encuestas Políticas 2026-2031

## 1. Resumen del Proyecto

El objetivo es construir una plataforma web de encuestas políticas de alta disponibilidad y resistente al fraude para el ciclo electoral 2026-2031. La plataforma permitirá a los usuarios votar por su candidato preferido, visualizar resultados en tiempo real y ofrecerá un modelo de monetización a través de votos adicionales patrocinados por anuncios. Se implementará un panel de administración completo para la gestión y monitoreo.

**Stack Tecnológico Propuesto:**
- **Frontend:** Next.js (React)
- **Backend:** Nest.js (Node.js, TypeScript)
- **Base de Datos:** PostgreSQL (con `postgres.js` para el cliente)
- **Servidor Web / Proxy Inverso:** Nginx

---

## 2. Características Principales

### 2.1. Plataforma de Votación para Usuarios
- Los usuarios pueden ver una lista de candidatos.
- Cada usuario puede emitir **un voto gratuito por día**.
- El sistema debe identificar a un "usuario" a nivel de dispositivo, no de navegador o sesión.
- Interfaz limpia, rápida y adaptable a móviles.

### 2.2. Dashboard de Usuario en Tiempo Real
- Gráficos (ej. barras o pastel) que muestran la distribución de votos en tiempo real.
- Un contador regresivo visible que indique el tiempo restante para el cierre de la votación diaria o del ciclo de encuestas.
- Actualización automática de los datos sin necesidad de recargar la página (se usará WebSockets o SWR/React-Query con polling).

### 2.3. Sistema de Monetización con Votos Adicionales
- Después de usar su voto diario gratuito, el usuario tendrá la opción de seguir votando viendo anuncios de Google Ads.
- La dificultad o duración de los anuncios será progresiva para maximizar la monetización y disuadir el abuso.
  - **Voto extra #1:** Anuncio de 5-10 segundos.
  - **Voto extra #2:** Anuncio de 15-30 segundos.
  - **Voto extra #3 en adelante:** Anuncios de mayor duración (1, 2, 5 minutos), posiblemente con interacciones requeridas.
- El backend controlará la lógica de la progresión de anuncios por dispositivo.

### 2.4. Panel de Administración
- Dashboard con KPIs (Key Performance Indicators):
  - Votos totales por candidato.
  - Votos por hora/día.
  - Número de usuarios únicos (dispositivos) detectados.
  - Ingresos generados por anuncios.
  - Vistas de anuncios totales.
- Gestión de usuarios/dispositivos:
  - Ver dispositivos por huella digital.
  - **Banear/desbanear por IP o huella digital del dispositivo.**
- Gestión de candidatos.
- Configuración de los ciclos de encuestas (fechas de inicio y fin).

---

## 3. Estrategia Anti-Fraude: Voto por Dispositivo

Este es el pilar del sistema. Limitar el voto por IP o cookies es insuficiente. Las IPs cambian (VPNs, redes móviles) y las cookies se borran. La solución es el **Device Fingerprinting (Huella Digital del Dispositivo)**.

### 3.1. ¿Cómo funciona?
Se crea un identificador único (hash) para cada dispositivo combinando múltiples atributos del navegador y hardware que son difíciles de cambiar.

**Atributos a recolectar (Frontend):**
1.  **Canvas Fingerprinting:** Se dibuja una imagen invisible en un elemento `<canvas>` de HTML5. Ligeras variaciones en el hardware de la GPU, drivers y fuentes del sistema operativo hacen que el renderizado sea único para cada máquina.
2.  **WebGL Fingerprinting:** Similar al canvas, pero usando la API de WebGL para consultar atributos del hardware gráfico.
3.  **Audio Fingerprinting:** Se utiliza la API de AudioContext para generar una pequeña muestra de audio. Las características del hardware de audio del dispositivo alteran la señal de forma única.
4.  **Atributos del Navegador:** User Agent, resolución de pantalla, profundidad de color, zona horaria, idioma, fuentes instaladas, plugins del navegador.

### 3.2. Implementación:
- **Frontend (Next.js):** Usar una librería como **`FingerprintJS`** (versión open source o pro) para recolectar estos atributos y generar un hash único (el `visitorId`).
- **Backend (Nest.js):**
  1.  Cuando un usuario intenta votar, el frontend envía el `candidateId` y el `visitorId` (hash de la huella digital) a la API.
  2.  El backend busca este `visitorId` en la base de datos.
  3.  **Lógica de Voto:**
      - **Si el `visitorId` no existe:** Es un dispositivo nuevo. Se registra el voto, se guarda el `visitorId` en la tabla `DeviceFingerprints` junto con la fecha del voto gratuito.
      - **Si el `visitorId` ya existe:** Se comprueba la fecha del último voto gratuito. Si fue en un día anterior, se permite el voto y se actualiza la fecha. Si fue hoy, se deniega el voto gratuito y se le ofrece la opción de ver un anuncio.

### 3.3. Capas Adicionales de Seguridad:
- **Rate Limiting por IP (Nginx/Nest.js):** Limitar el número de peticiones desde una misma IP en un corto periodo para mitigar bots simples.
- **Google reCAPTCHA v3:** Implementarlo de forma transparente. Analiza el comportamiento del usuario y asigna una puntuación de riesgo. El backend puede rechazar peticiones con puntuaciones muy bajas (claramente bots).

---

## 4. Arquitectura Técnica y Base de Datos

### 4.1. Flujo de la Aplicación
1.  El usuario entra a la web. **Nginx** sirve la aplicación **Next.js**.
2.  La aplicación Next.js se renderiza y ejecuta el script de Fingerprinting para obtener el `visitorId`.
3.  Todas las llamadas a la API (ej. `/api/vote`) son dirigidas por **Nginx** al backend de **Nest.js**.
4.  **Nest.js** se comunica con la base de datos **PostgreSQL** para validar la huella, registrar el voto y obtener los resultados.
5.  Los resultados se envían al frontend, que actualiza los gráficos.

### 4.2. Esquema de la Base de Datos (PostgreSQL)

```sql
-- Tabla para los candidatos
CREATE TABLE candidates (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    party VARCHAR(255),
    photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla para almacenar las huellas digitales de los dispositivos y su estado de voto
CREATE TABLE device_fingerprints (
    id SERIAL PRIMARY KEY,
    fingerprint_hash VARCHAR(255) UNIQUE NOT NULL,
    ip_address INET,
    last_free_vote_date DATE,
    daily_ad_votes_count INT DEFAULT 0,
    is_banned BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla para registrar cada voto
CREATE TABLE votes (
    id BIGSERIAL PRIMARY KEY,
    candidate_id INT NOT NULL REFERENCES candidates(id),
    fingerprint_id INT NOT NULL REFERENCES device_fingerprints(id),
    vote_type VARCHAR(20) NOT NULL, -- 'free' o 'ad_sponsored'
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla para administradores
CREATE TABLE admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL
);
```

---

## 5. API Endpoints (Diseño REST en Nest.js)

- `GET /api/candidates`: Obtiene la lista de todos los candidatos.
- `GET /api/results`: Obtiene los conteos de votos actuales para los gráficos.
- `GET /api/poll/status`: Devuelve el estado de la encuesta (ej. tiempo restante).
- `POST /api/vote`: Endpoint principal para votar.
  - **Body:** `{ "candidateId": number, "fingerprint": "string", "recaptchaToken": "string" }`
  - **Respuesta:** Éxito, o error si el voto gratuito ya fue usado.
- `POST /api/vote/ad`: Endpoint para votos patrocinados.
  - **Body:** `{ "candidateId": number, "fingerprint": "string" }`
  - **Lógica:** Verifica que el dispositivo es elegible para un voto por anuncio y registra el voto.
- `/admin/*`: Rutas protegidas para el panel de administración (login, stats, ban, etc.).

---

## 6. Pasos para la Implementación (Roadmap)

1.  **Fase 1: Configuración Inicial**
    - Iniciar proyectos de Next.js y Nest.js.
    - Configurar Docker y Docker Compose para la base de datos PostgreSQL y los servicios.
    - Implementar el esquema de la base de datos.

2.  **Fase 2: Lógica de Votación Básica**
    - Crear los endpoints para listar candidatos y recibir votos.
    - Construir la interfaz de usuario básica en Next.js para mostrar candidatos y permitir votar (sin restricciones aún).

3.  **Fase 3: Implementación del Sistema Anti-Fraude**
    - Integrar `FingerprintJS` en el frontend.
    - Modificar el backend para que reciba y procese la huella digital.
    - Implementar la lógica de "un voto gratuito por día por dispositivo".
    - Añadir reCAPTCHA v3.

4.  **Fase 4: Dashboard en Tiempo Real**
    - Implementar el endpoint `/api/results`.
    - Usar WebSockets (con Nest.js Gateways) para empujar actualizaciones en tiempo real al frontend.
    - Integrar una librería de gráficos (como Chart.js o D3) en React.

5.  **Fase 5: Monetización**
    - Crear una cuenta de Google AdSense/Ad Manager.
    - Implementar la lógica en el frontend para mostrar anuncios cuando se intente un voto extra.
    - Usar los callbacks del SDK de anuncios de Google para habilitar el botón de voto después de que el anuncio se complete.
    - Implementar la lógica de duración progresiva en el backend.

6.  **Fase 6: Panel de Administración**
    - Desarrollar la autenticación para administradores.
    - Crear las interfaces y endpoints para visualizar estadísticas y gestionar el sistema (baneos, etc.).

7.  **Fase 7: Despliegue**
    - Configurar Nginx como proxy inverso.
    - Preparar los archivos de Docker para producción.
    - Desplegar en un VPS (DigitalOcean, Vultr, AWS) o una plataforma como Vercel (para Next.js) y Heroku/Render (para Nest.js).
