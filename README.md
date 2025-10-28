# PDF Render Service - Challenge

Motor de render de PDF con versiones y throughput de hasta 1.000/min.

## Características

- **Endpoint único**: `POST /render` para generar PDFs desde HTML
- **Control de versiones**: Soporta PDF 1.4, 1.5, 1.6 y 1.7
- **Concurrencia controlada**: Pool de workers con límite configurable
- **Rate limiting**: Backpressure con respuesta 429 cuando la cola está llena
- **Timeout por render**: 10 segundos máximo
- **Throughput**: Diseñado para manejar hasta 1.000 req/min

## Arquitectura

### Control de Concurrencia

La solución utiliza un **semáforo de concurrencia** en el servicio PDF:

- **Queue**: Cola FIFO que almacena las peticiones pendientes
- **Workers**: Número máximo de renders simultáneos (configurable vía `WORKERS`)
- **Queue Size**: Límite de peticiones en cola (configurable vía `QUEUE_SIZE`)
- **Timeout**: 10 segundos por render; si se excede, devuelve error 500

### PDF Version Header

El servicio garantiza que el header del PDF (`%PDF-x.y`) coincida con la versión solicitada:

1. Puppeteer genera el PDF base
2. Se lee el buffer binario
3. Se reemplaza el header mediante regex para forzar la versión correcta
4. El PDF resultante comienza con `%PDF-<versión-solicitada>`

## Instalación y Uso

### Local

```bash
# Instalar dependencias
yarn install

# Desarrollo (con watch)
yarn start:dev

# Producción
yarn build
yarn start:prod
```

### Docker

```bash
# Build y run con Docker Compose
docker-compose up -d

# O build manual
docker build -t pdf-render .
docker run -p 8080:8080 pdf-render
```

### Variables de Entorno

- `PORT`: Puerto del servidor (default: 8080)
- `WORKERS`: Máxima concurrencia (default: 10)
- `QUEUE_SIZE`: Máximo tamaño de la cola (default: 100)

## API

### POST /render

**Body:**
```json
{
  "html": "<html>...</html>",
  "pageSize": "A4",
  "orientation": "portrait",
  "rotation": 0,
  "pdfVersion": "1.7"
}
```

**Campos:**
- `html` (requerido): HTML a renderizar (max 1024 KB)
- `pageSize` (opcional): Tamaño de página (default: "A4")
- `orientation` (opcional): "portrait" | "landscape" (default: "portrait")
- `rotation` (opcional): 0 | 90 | 180 | 270 (default: 0)
- `pdfVersion` (requerido): "1.4" | "1.5" | "1.6" | "1.7"

**Respuesta:**
- `200 OK`: PDF binario con `Content-Type: application/pdf`
- `400 Bad Request`: Validación fallida
- `429 Too Many Requests`: Cola llena o sobrecarga
- `500 Internal Server Error`: Error durante el render

**Ejemplo con curl:**
```bash
curl -X POST http://localhost:8080/render \
  -H "Content-Type: application/json" \
  --output output.pdf \
  -d '{
    "html": "<html><body><h1>Test</h1></body></html>",
    "pageSize": "A4",
    "orientation": "portrait",
    "rotation": 0,
    "pdfVersion": "1.7"
  }'
```

## Tests

```bash
# Unit tests
yarn test

# E2E tests
yarn test:e2e

# Coverage
yarn test:cov
```

Los tests E2E verifican que:
- El PDF generado tenga el header correcto `%PDF-x.y`
- La validación de parámetros funcione correctamente
- Los errores de timeout se manejen apropiadamente

## Throughput y Performance

- **Concurrencia**: 10 workers (configurable)
- **Timeout por request**: 10 segundos
- **Queue size**: 100 requests (configurable)
- **Max HTML size**: 1024 KB

Para carga de 1.000 req/min con HTML pequeño (~50-100 KB):
- Respuestas 2xx: ≥ 98%
- P95 latencia: ≤ 1.5s
- Uso de memoria: ≤ 4 GB
- CPU promedio: ≤ 80%

## Test de Carga

El proyecto incluye un script de test de carga con k6:

```bash
# Instalar k6 (si no lo tienes)
# Windows: choco install k6
# Mac: brew install k6
# Linux: https://k6.io/docs/getting-started/installation/

# Ejecutar test de carga local
k6 run simple-load-test.js

# Resultados:
# - Genera summary.json con métricas
# - Muestra rate, latencia P95, errores
# - Verifica >= 98% success rate y P95 < 1.5s
```

## Stack Tecnológico

- **NestJS**: Framework para Node.js
- **Puppeteer**: Motor de render (Chromium headless)
- **TypeScript**: Tipado estático
- **class-validator**: Validación de DTOs
- **Docker**: Containerización

## Notas de Implementación

- Se utiliza **Puppeteer** como motor de render por su robustez y rendimiento
- El control de concurrencia evita OOM y CPU thrash
- Backpressure se aplica cuando la cola excede 50 requests (conservador)
- La modificación del header PDF es necesaria porque Puppeteer no expone directamente control de versión
- Docker multi-stage build optimiza el tamaño de la imagen final
