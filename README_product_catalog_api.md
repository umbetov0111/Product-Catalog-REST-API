# Product Catalog REST API

**Тема курсовой работы:** «Разработка REST API каталога товаров — товары, категории, характеристики и остатки».

Серверное приложение демонстрирует REST, Express.js, PostgreSQL, Prisma ORM, валидацию входных данных, централизованные ошибки, Argon2id, JWT и роли `user`/`admin`.

## 1. Возможности

- публичное чтение каталога, категорий, характеристик и остатков;
- полный CRUD товаров;
- CRUD категорий;
- добавление, изменение и удаление характеристик;
- чтение и изменение остатков товара;
- регистрация с принудительной ролью `user`;
- вход с выдачей JWT access token;
- middleware `requireAuth` и `requireRole('admin')`;
- хеширование паролей Argon2id, без хранения исходного пароля;
- JSON-ответы и единый формат ошибок;
- Prisma `include` возвращает категорию, характеристики и остаток товара;
- Helmet, CORS и rate limit;
- Docker Compose для PostgreSQL;
- ER-диаграмма и seed-данные.

## 2. Стек и требования

- Node.js 20+;
- PostgreSQL 14+ или Docker;
- npm;
- Node.js ES Modules;
- Express 5, Prisma 6, `@prisma/client`, `argon2`, `jsonwebtoken`, `zod`.

## 3. Быстрый запуск

```bash
git clone <URL_ВАШЕГО_GITHUB_РЕПОЗИТОРИЯ>
cd product-catalog-api
npm install
cp .env.example .env
```

Запустите PostgreSQL локально или через Docker:

```bash
docker compose up -d
```

Проверьте `.env`:

```env
DATABASE_URL="postgresql://catalog_user:catalog_password@localhost:5432/product_catalog?schema=public"
JWT_SECRET="change-this-to-a-long-random-secret-at-least-32-chars"
PORT=3000
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000
```

Подготовьте Prisma и базу:

```bash
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

Проверка:

```bash
curl http://localhost:3000/health
```

Ожидаемый ответ:

```json
{
  "status": "ok",
  "service": "product-catalog-api",
  "timestamp": "2026-01-01T12:00:00.000Z"
}
```

Для production после установки используйте `npx prisma migrate deploy` и `npm start`.

## 4. Тестовые учётные записи

Seed создаёт пользователей только для локальной демонстрации:

| Роль | Email | Password |
|---|---|---|
| admin | `admin@catalog.local` | `Admin123!` |
| user | `user@catalog.local` | `User123!` |

Не используйте эти пароли в опубликованном или production окружении.

## 5. Структура базы данных

В проекте пять связанных/предметных моделей: `User`, `Category`, `Product`, `ProductCharacteristic`, `Stock`. Модель `User` нужна для обязательной аутентификации и ролей. `Product` связан с `Category` через внешний ключ `categoryId`, с характеристиками связью 1:N и с остатком связью 0..1.

![ER-диаграмма базы данных](docs/erd.svg)

Исходная схема находится в [`prisma/schema.prisma`](prisma/schema.prisma).

## 6. Архитектура проекта

```text
src/
  app.js                 # Express application
  server.js              # запуск и graceful shutdown
  config/                # env и Prisma Client
  routes/                # HTTP маршруты
  controllers/           # HTTP-слой
  services/              # бизнес-логика и Prisma-запросы
  middleware/            # JWT, роли, валидация, ошибки
  validators/            # Zod-схемы
  utils/                 # AppError, serializers, asyncHandler
prisma/
  schema.prisma
  seed.js
docs/
  erd.svg
  coursework-outline.md
```

Поток запроса: `Route → Middleware → Controller → Service → Prisma → PostgreSQL`.

## 7. Единый формат ошибок

Ошибки возвращаются как JSON:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      { "path": "price", "message": "Number must be greater than or equal to 0" }
    ]
  }
}
```

Используются статусы `200`, `201`, `204`, `400`, `401`, `403`, `404`, `409`, `500`.

## 8. API endpoints

Во всех запросах с JSON-телом используется заголовок `Content-Type: application/json`. Защищённые запросы дополнительно используют `Authorization: Bearer <accessToken>`.

### 8.1 Health

#### `GET /health`

Проверка доступности сервера. Доступ: публичный. Тело запроса отсутствует.

- `200 OK` — сервис работает.

### 8.2 Authentication

#### `POST /api/auth/register`

Регистрация. Доступ: публичный. Роль всегда создаётся как `user`; переданное клиентом поле `role` схемой не принимается.

Request body:

```json
{
  "name": "Ivan Petrov",
  "email": "ivan@example.com",
  "password": "StrongPass123!"
}
```

`201 Created`:

```json
{
  "data": {
    "id": "8e1b1d45-0e4a-4d59-a5c7-7c6f7d4c0b83",
    "name": "Ivan Petrov",
    "email": "ivan@example.com",
    "role": "user",
    "createdAt": "2026-01-01T12:00:00.000Z"
  }
}
```

Ошибки: `400` — неверные поля; `409` — email уже зарегистрирован.
`passwordHash` в ответ не попадает.

#### `POST /api/auth/login`

Вход и выдача JWT. Доступ: публичный.

Request body:

```json
{
  "email": "admin@catalog.local",
  "password": "Admin123!"
}
```

`200 OK`:

```json
{
  "data": {
    "user": {
      "id": "8e1b1d45-0e4a-4d59-a5c7-7c6f7d4c0b83",
      "name": "Catalog Admin",
      "email": "admin@catalog.local",
      "role": "admin",
      "createdAt": "2026-01-01T12:00:00.000Z"
    },
    "accessToken": "<JWT>"
  }
}
```

`401 Unauthorized` для неизвестного email и неверного пароля использует одно внешнее сообщение:

```json
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Invalid email or password" } }
```

#### `GET /api/auth/me`

Профиль текущего пользователя. Доступ: `user`, `admin`; требуется Bearer JWT. Тело отсутствует.

- `200 OK` — публичные поля текущего пользователя;
- `401 Unauthorized` — нет или недействителен JWT.

### 8.3 Categories

#### `GET /api/categories`

Список категорий с количеством товаров. Публичный, тело отсутствует.

`200 OK`:

```json
{
  "data": [
    { "id": 1, "name": "Смартфоны", "slug": "smartphones", "description": "Мобильные устройства", "_count": { "products": 1 } }
  ]
}
```

#### `GET /api/categories/:id`

Категория и связанные товары. Публичный. `:id` — положительное целое число.

- `200 OK` — категория с массивом `products`;
- `400` — некорректный id;
- `404` — категория не найдена.

#### `POST /api/categories`

Создание категории. Только `admin`.

Request:

```json
{ "name": "Мониторы", "slug": "monitors", "description": "Мониторы для дома и офиса" }
```

- `201 Created` — созданная категория;
- `400` — ошибка валидации;
- `401` — отсутствует/недействителен JWT;
- `403` — роль не `admin`;
- `409` — дубликат `name` или `slug`.

#### `PATCH /api/categories/:id`

Частичное изменение категории. Только `admin`.

Request:

```json
{ "description": "Обновлённое описание" }
```

Успешный ответ `200 OK` — обновлённая категория. Возможные ошибки: `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/categories/:id`

Удаление категории. Только `admin`, тело отсутствует.

- `204 No Content` — категория удалена;
- `409` — у категории есть товары;
- `401`, `403`, `404` — ошибки доступа/поиска.

### 8.4 Products

#### `GET /api/products`

Список товаров с пагинацией, категорией, характеристиками и остатками. Публичный, тело отсутствует.

Query-параметры:

- `search` — поиск по `name` и `sku`;
- `categoryId` — фильтр по категории;
- `isActive=true|false`;
- `page` — страница, по умолчанию `1`;
- `limit` — размер страницы `1..100`, по умолчанию `20`;
- `sort=createdAt|price|name`, по умолчанию `createdAt`;
- `order=asc|desc`, по умолчанию `desc`.

Пример:

```bash
curl "http://localhost:3000/api/products?search=nova&page=1&limit=10"
```

`200 OK`:

```json
{
  "data": {
    "items": [
      {
        "id": "f8c0b4d2-72a4-4ace-9dd4-40f3a6d20e91",
        "name": "Nova X1",
        "slug": "nova-x1",
        "sku": "NOVA-X1-256",
        "description": "Смартфон с OLED-дисплеем",
        "price": 249990,
        "isActive": true,
        "category": { "id": 1, "name": "Смартфоны", "slug": "smartphones" },
        "characteristics": [{ "id": "...", "name": "memory", "value": "256 GB" }],
        "stock": { "quantity": 24, "reserved": 0, "available": 24, "warehouse": "Main warehouse" },
        "createdAt": "2026-01-01T12:00:00.000Z",
        "updatedAt": "2026-01-01T12:00:00.000Z"
      }
    ],
    "meta": { "page": 1, "limit": 10, "total": 1, "pages": 1 }
  }
}
```

#### `GET /api/products/:id`

Получение товара по UUID. Публичный, тело отсутствует. В ответе используется Prisma `include`: `category`, `characteristics`, `stock`.

- `200 OK` — товар со связанными данными;
- `400` — некорректный UUID;
- `404` — товар не найден.

#### `POST /api/products`

Создание товара. Только `admin`.

Request:

```json
{
  "name": "Nova X2",
  "slug": "nova-x2",
  "sku": "NOVA-X2-256",
  "description": "Новая модель смартфона",
  "price": 299990,
  "categoryId": 1,
  "isActive": true,
  "characteristics": [
    { "name": "memory", "value": "256 GB" },
    { "name": "color", "value": "Black" }
  ],
  "stock": { "quantity": 15, "reserved": 0, "warehouse": "Main warehouse" }
}
```

- `201 Created` — товар со связанными данными;
- `400` — валидация;
- `401` — нет/неверен JWT;
- `403` — роль `user`;
- `409` — повтор `slug`, `sku` или характеристики.

#### `PATCH /api/products/:id`

Частичное изменение товара. Только `admin`.

Request:

```json
{ "price": 289990, "isActive": true }
```

Можно также передать полный новый массив `characteristics` или объект `stock`; массив характеристик заменяется целиком.

- `200 OK` — обновлённый товар;
- `400`, `401`, `403`, `404`, `409` — ошибки валидации, доступа, поиска или уникальности.

#### `DELETE /api/products/:id`

Удаление товара и связанных характеристик/остатка через `onDelete: Cascade`. Только `admin`, тело отсутствует.

- `204 No Content` — товар удалён;
- `401`, `403`, `404` — ошибки доступа/поиска.

### 8.5 Characteristics

#### `GET /api/products/:id/characteristics`

Список характеристик товара. Публичный.

- `200 OK` — массив `{ id, productId, name, value }`;
- `400` — некорректный UUID;
- `404` — товар не найден.

#### `POST /api/products/:id/characteristics`

Добавление характеристики. Только `admin`.

Request:

```json
{ "name": "weight", "value": "190 g" }
```

- `201 Created` — созданная характеристика;
- `400`, `401`, `403`, `404`, `409` — ошибки валидации, доступа, поиска или дубликата имени.

#### `PATCH /api/products/:id/characteristics/:characteristicId`

Изменение характеристики. Только `admin`. В текущей реализации схема валидации требует **оба поля** `name` и `value`, поэтому передаётся полный объект характеристики.

Request:

```json
{ "name": "weight", "value": "185 g" }
```

`200 OK` — обновлённая характеристика. Возможны `400`, `401`, `403`, `404`, `409`.

#### `DELETE /api/products/:id/characteristics/:characteristicId`

Удаление характеристики. Только `admin`.

- `204 No Content`;
- `401`, `403`, `404`.

### 8.6 Stock

#### `GET /api/products/:id/stock`

Получение остатка товара. Публичный. Если товар существует, но запись об остатке ещё не создана, поле `data` будет равно `null`. Если сам товар не найден, возвращается `404`.

`200 OK`:

```json
{
  "data": {
    "id": "b98b2bc3-4c77-4e73-8d5e-f0f3ce0e0c8e",
    "productId": "f8c0b4d2-72a4-4ace-9dd4-40f3a6d20e91",
    "quantity": 24,
    "reserved": 2,
    "warehouse": "Main warehouse",
    "updatedAt": "2026-01-01T12:00:00.000Z"
  }
}
```

#### `PUT /api/products/:id/stock`

Создание или полная замена остатка. Только `admin`.

Request:

```json
{ "quantity": 30, "reserved": 2, "warehouse": "Main warehouse" }
```

- `200 OK` — актуальный остаток;
- `400` — `reserved > quantity` или неверные типы;
- `401`, `403`, `404` — ошибки доступа/поиска.

## 9. Матрица ролей

| Ресурс/операция | Гость | `user` | `admin` |
|---|---:|---:|---:|
| `GET /api/products` | ✓ | ✓ | ✓ |
| `GET /api/products/:id` | ✓ | ✓ | ✓ |
| `GET /api/categories` | ✓ | ✓ | ✓ |
| `GET` характеристик и остатков | ✓ | ✓ | ✓ |
| `POST /api/auth/register` | ✓ | ✓ | ✓ |
| `POST /api/auth/login` | ✓ | ✓ | ✓ |
| `GET /api/auth/me` | — | ✓ | ✓ |
| CRUD products | — | 403 | ✓ |
| CRUD categories | — | 403 | ✓ |
| изменение характеристик/остатков | — | 403 | ✓ |

Проверка роли выполняется на backend через JWT `req.user.role`, а не на frontend.

## 10. Демонстрационный CRUD-сценарий

1. Получить JWT администратора:

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@catalog.local","password":"Admin123!"}' | jq -r '.data.accessToken')
```

2. Создать товар:

```bash
curl -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Demo Monitor","slug":"demo-monitor","sku":"DEMO-MON-01","price":89990,"categoryId":1,"characteristics":[{"name":"size","value":"27 inch"}],"stock":{"quantity":5}}'
```

3. Получить список:

```bash
curl http://localhost:3000/api/products
```

4. Изменить цену:

```bash
curl -X PATCH http://localhost:3000/api/products/<PRODUCT_UUID> \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"price":84990}'
```

5. Удалить товар:

```bash
curl -X DELETE http://localhost:3000/api/products/<PRODUCT_UUID> \
  -H "Authorization: Bearer $TOKEN"
```

## 11. Проверка 401/403

Запрос без JWT:

```bash
curl -i -X POST http://localhost:3000/api/products \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Ожидается `401 Unauthorized`.

Запрос с JWT обычного пользователя:

```bash
USER_TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@catalog.local","password":"User123!"}' | jq -r '.data.accessToken')

curl -i -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

Ожидается `403 Forbidden`.

Успешный запрос администратора получает `201 Created` при корректном теле.

## 12. Автоматические smoke-тесты

В проекте есть smoke-тесты для `GET /health`, ошибки валидации регистрации (`400`), защищённого маршрута без JWT (`401`) и неизвестного маршрута (`404`). Эти проверки не обращаются к PostgreSQL.

В `package.json` команда `npm test` использует Unix-формат задания переменной окружения. В Windows PowerShell запустите Jest напрямую:

```powershell
node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand
```

Полный CRUD и seed-сценарий проверяются отдельно после запуска PostgreSQL командами из разделов 10–11.

## 13. Воспроизводимость и безопасность

- `.env` не коммитится; в репозитории находится только `.env.example`.
- Исходные пароли не сохраняются: используется Argon2id.
- `passwordHash` не возвращается в serializer и HTTP-ответах.
- JWT-секрет берётся только из окружения.
- `helmet`, CORS и rate limit включены в `src/app.js`.
- Уникальные ограничения Prisma преобразуются в `409 Conflict`.
- Приложение корректно завершает Prisma Client по `SIGINT` и `SIGTERM`.

## 14. Git и публикация

```bash
git init
git add .
git commit -m "feat: implement product catalog REST API"
git branch -M main
git remote add origin https://github.com/<username>/product-catalog-api.git
git push -u origin main
```

Перед публикацией убедитесь, что `.env`, пароли, реальные токены и `node_modules` не попали в репозиторий.

## 15. Автор и версия

- Автор: **укажите ФИО и группу перед сдачей**.
- Версия: `1.0.0`.
- Дата: `24.11.2026`.

## Автор и версия

- **Студент:** Умбетов Жалил Кыдырович
- **Группа:** 16РПО/25
- **Дата:** 05.12.2026

