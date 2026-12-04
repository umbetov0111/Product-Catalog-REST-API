# Матрица соответствия заданиям ПМ4

| Требование | Реализация |
|---|---|
| Node.js + ES Modules | `package.json`, `type: module` |
| Express.js | `src/app.js`, `src/routes/` |
| PostgreSQL + Prisma | `prisma/schema.prisma`, `prisma/migrations/` |
| User с уникальным email и ролью | `prisma/schema.prisma`, `src/services/authService.js` |
| Argon2id | `src/services/authService.js`, `prisma/seed.js` |
| Register без самостоятельного admin | `registerSchema` не принимает role; сервис задаёт `role: user` |
| Login с одинаковой ошибкой | `POST /api/auth/login`, `INVALID_CREDENTIALS`, HTTP 401 |
| JWT access token | `src/services/authService.js`, `src/middleware/auth.js` |
| requireAuth / requireRole | `src/middleware/auth.js` |
| Полный CRUD основной сущности | `src/routes/productRoutes.js` и `productService.js` |
| Связанные данные через Prisma include | `Product` include: category, characteristics, stock |
| Валидация | Zod-схемы в `src/validators/schemas.js` |
| Централизованные ошибки | `src/middleware/errorHandler.js` |
| HTTP 200/201/204/400/401/403/404/409/500 | README и обработчики |
| Разделение routes/controllers/services | `src/routes`, `src/controllers`, `src/services` |
| ER-диаграмма | `docs/erd.svg`, встроена в `README.md` |
| Seed-данные | `prisma/seed.js` |
| README с каждым endpoint | `README.md`, раздел 8 |
| Проверка 401/403 | README, раздел 11; `test/api.test.js` для 401 |
| Не публиковать секреты | `.env.example`, `.gitignore`, README |
| Smoke-тесты | `test/api.test.js`, `npm test` |
| Postman-коллекция | `docs/postman-collection.json` |
