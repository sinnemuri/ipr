# Платформа для обмена мемами — безопасный REST API

Индивидуальная работа: **разработка безопасного REST API** для курсового проекта (лайки, рейтинг, категории).

Стек: **Node.js + Express.js + PostgreSQL + Sequelize + JWT**.

Документация эндпоинтов: [API.md](./API.md) и Swagger UI `/api-docs`.  
Postman-коллекция: [postman/Meme-Exchange-API.postman_collection.json](./postman/Meme-Exchange-API.postman_collection.json).

## Быстрый старт

```bash
cp .env.example .env
```

Задай в `.env` уникальные `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` и `ADMIN_EMAIL`/`ADMIN_PASSWORD` для локального seed. Затем собери и запусти PostgreSQL, seed и API одной командой:

```bash
docker compose up --build
```

После запуска:

- API: http://localhost:3000
- Swagger: http://localhost:3000/api-docs
- Liveness: http://localhost:3000/health
- Readiness (включая PostgreSQL): http://localhost:3000/ready
- PostgreSQL из локальных приложений: `localhost:5433` (в контейнерах API использует внутренний адрес `postgres:5432`)

Seed запускается автоматически после готовности PostgreSQL только в локальном Compose-профиле. Перед запуском заполни локальные `ADMIN_EMAIL` и `ADMIN_PASSWORD` в `.env`; учётные данные demo-модератора и пользователя задаются отдельно через `MODERATOR_*` и `DEMO_USER_*`. Seed запрещён в production и не меняет пароли уже существующих пользователей. Для фонового запуска используй `docker compose up --build -d`; логи API смотри командой `docker compose logs -f api`.

Остановка: `Ctrl+C` для foreground-запуска или `docker compose down` для фонового. Данные PostgreSQL сохраняются в Docker volume; `docker compose down -v` удалит базу.

Для запуска без Docker можно использовать локальный PostgreSQL, затем `npm install`, `npm run seed` и `npm run dev`.

Учетные данные локальных demo-аккаунтов задаются владельцем проекта в `.env`; не используйте production-пароли и не публикуйте их. В `.env` значения с символом `#` нужно брать в кавычки, иначе dotenv обрежет строку как комментарий.

Без Docker можно указать `DATABASE_URL` облачной БД (Neon).

## React-клиент и CI

Клиент находится в `client/` и использует API из корня репозитория. Установка и запуск из корня:

```bash
npm ci
npm ci --prefix client
cp client/.env.example client/.env
npm run dev --prefix client
```

Для первоначального создания приложения и установки его зависимостей:

```bash
npm create vite@latest client -- --template react
npm --prefix client install
npm --prefix client install axios tailwindcss @tailwindcss/vite
```

`client/.env` задаёт `VITE_API_URL` (локально `http://localhost:3000`, в Netlify — URL Render API). API разрешает `http://localhost:5173` и origin, заданные в `CLIENT_URL` или `CORS_ORIGINS`.

### Контрольная работа № 2

Клиент организован по модулям:

- `client/src/pages/` — лента, детали мема, авторизация, форма создания/редактирования, профиль, модерация, панель администратора и 404.
- `client/src/components/` — общая навигация, карточки мемов и состояния загрузки/ошибок.
- `client/src/api/` — Axios-инстанс и сервисы авторизации, мемов и категорий.
- `client/src/context/` и `client/src/hooks/` — состояние авторизации и переиспользуемые React-хуки.

Маршруты: `/` и `/memes` — лента; `/memes/:id` — детали, похожие мемы и жалоба на публикацию; `/memes/new` — создание; `/memes/:id/edit` — редактирование; `/login` и `/register` — авторизация; `/forgot-password` и `/reset-password` — восстановление доступа; `/profile` — профиль, опубликованные мемы и статистика; `/moderation` — публикации, категории и очередь жалоб; `/admin` — управление пользователями, ролями и блокировками. Неизвестные маршруты показывают страницу 404. Сервер повторно проверяет права для каждой операции.

Реализованные оптимизации: ленивые route chunks через `React.lazy`/`Suspense`, debounce поиска 450 мс, lazy loading изображений карточек, `React.memo` для карточки и `useMemo` для производных данных/проверки прав. Форма создания сохраняет черновик в `localStorage` и удаляет его после успешного создания. Проверить разделение чанков можно по выводу `npm run build --prefix client`.

Файл `client/public/_redirects` настраивает SPA fallback для Netlify: прямое открытие и обновление вложенных маршрутов возвращает клиентский `index.html`.

Для локальной разработки в первом терминале запусти backend с настроенной PostgreSQL:

```bash
npm install
npm run dev
```

Во втором терминале установи клиентские зависимости и запусти Vite:

```bash
npm ci --prefix client
cp client/.env.example client/.env
npm run dev --prefix client
```

В `client/.env` укажи `VITE_API_URL=http://localhost:3000`. После запуска клиент доступен по адресу http://localhost:5173. Для локальной базы предварительно настрой `DATABASE_URL` в корневом `.env`; альтернативно можно запустить инфраструктуру проекта через `docker compose up --build`.

Основные проверки для КР № 2:

```bash
npm run lint --prefix client
npm test --prefix client
npm run build --prefix client
npm test
npm run test:integration
```

`npm run test:integration` использует только отдельную тестовую базу, указанную в `TEST_DATABASE_URL`, и очищает её схему. Не указывай там production `DATABASE_URL`. GitHub Actions поднимает временный PostgreSQL и выполняет backend integration tests.

Workflow `.github/workflows/deploy.yml` запускает проверки на `ipr22` и `kr22`, включая PostgreSQL integration tests, frontend component tests, lint и сборку. После успешного CI workflow `.github/workflows/deploy-after-ci.yml` вызывает deploy hooks нужной ветки и ждёт успешных ответов readiness/frontend. Перед этим отключи независимый auto-deploy в Render/Netlify и добавь GitHub secrets `RENDER_DEPLOY_HOOK_IPR22`, `RENDER_DEPLOY_HOOK_KR22`, `NETLIFY_DEPLOY_HOOK_IPR22`, `NETLIFY_DEPLOY_HOOK_KR22`; соответствующие hooks должны быть настроены на свою ветку. В repository variables задай `BACKEND_READY_URL_IPR22`, `BACKEND_READY_URL_KR22`, `FRONTEND_URL_IPR22`, `FRONTEND_URL_KR22`. Для Telegram уведомлений CI по-прежнему нужны secrets `TELEGRAM_TO` и `TELEGRAM_TOKEN`. Если hooks или URLs не настроены, post-CI deploy workflow завершится с явной ошибкой, а не будет делать незаметный skip.

`/health` проверяет, что процесс запущен; `/ready` дополнительно проверяет подключение PostgreSQL и возвращает 503, если база недоступна. Для UptimeRobot, workflow uptime и health check Render используй именно `/ready`. Workflow `.github/workflows/uptime-telegram.yml` проверяет backend и frontend каждые 5 минут и уведомляет о смене состояния; требуются variables `BACKEND_HEALTH_URL` и `FRONTEND_URL`, а также Telegram secrets.

В Render задайте `NODE_ENV=production`, `DATABASE_URL` от Neon, JWT-секреты, `CLIENT_URL` (полный frontend origin), `SENTRY_DSN`, `LOGTAIL_TOKEN`, `LOGTAIL_INGESTING_HOST`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` и SMTP настройки (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`). Если `DATABASE_URL` использует Neon pooler (hostname содержит `-pooler`), также задайте `MIGRATION_DATABASE_URL` прямым, непулируемым URL из Neon. API использует `DATABASE_URL`, а миграции — прямой адрес; production startup отклонит pooled URL для миграций. Восстановление пароля в production возвращает 503, пока SMTP не настроен. Секреты хранить только в Environment/Secrets, не в коде и не в GitHub variables.

Для production сначала выполни `npm run db:migrate`; приложение также запускает неприменённые миграции перед тем, как начать принимать запросы. Команда и сервер используют `MIGRATION_DATABASE_URL`, если он задан, иначе `DATABASE_URL`. Для существующей базы начальная миграция проверяет основные таблицы и принимает уже созданную схему; неполную схему она отклоняет, чтобы не выполнять опасное автосоздание поверх неё. Для первой учётной записи администратора задай секреты `BOOTSTRAP_ADMIN_EMAIL` и `BOOTSTRAP_ADMIN_PASSWORD` в защищённом окружении и один раз запусти `npm run bootstrap:admin`. Пароль должен содержать не менее 12 символов, цифру и спецсимвол; команда откажется создавать второго администратора. `npm run seed` предназначен только для разработки и завершится ошибкой при `NODE_ENV=production`.

Восстановление пароля использует одноразовый токен с TTL один час. SMTP-письмо содержит URL клиента из `CLIENT_URL`; при SMTP-ошибке токен аннулируется. В dev без SMTP API возвращает токен, чтобы проверить поток локально. Для production SMTP обязателен для endpoint восстановления.

Для Sentry backend DSN задаётся в Render как `SENTRY_DSN`. Для frontend создайте проект React в Sentry и задайте его DSN в Netlify как `VITE_SENTRY_DSN`. В настройках сборки Netlify дополнительно задайте `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` и `SENTRY_PROJECT`: Vite плагин загрузит source maps в Sentry и удалит карты из собранного `dist`. Не добавляйте `SENTRY_AUTH_TOKEN` к переменным с префиксом `VITE_`. React Error Boundary показывает безопасную страницу ошибки и отправляет исключение в Sentry. Если параметры загрузки карт не заданы, production source maps не генерируются.

Для проверки логов задайте `LOGTAIL_TOKEN` и `LOGTAIL_INGESTING_HOST` из настроек Better Stack source. Тестовый маршрут Sentry удалён после backend-проверки; его не следует открывать на production.

Sentry backend инициализируется до загрузки модулей через `instrument.mjs`; команды `npm start` и `npm run dev` подключают его автоматически. Frontend SDK инициализируется до рендера React в `client/src/main.jsx`.

## Production ссылки и уведомления

- Frontend (Netlify): https://memehubci.netlify.app
- Backend (Render): https://memehub-api.onrender.com
- Liveness: https://memehub-api.onrender.com/health
- Readiness: https://memehub-api.onrender.com/ready
- Metrics: https://memehub-api.onrender.com/metrics
- Публичная status page UptimeRobot: https://stats.uptimerobot.com/xyxPttnCmP/804577303
- Better Stack Logs: https://telemetry.betterstack.com/team/t634444/tail?s=l2835439
- Sentry: https://bsuir-dy.sentry.io/projects/node/?project=4512385509097552 и https://bsuir-dy.sentry.io/projects/memehub-frontend/?project=4512424910323792 (необходима авторизация)
- Контакт по проекту: https://github.com/sinnemuri/ipr/issues
- Телеграм-бот с уведомлениями: @MemeHubCIBot (уведомления поступают в личный чат владельца)

Не публикуйте bot token, Sentry auth token, chat ID или другие секреты. Ссылка на бота публична, но бот отправляет уведомления только в настроенный личный чат.

## Структура

```
client/           # React + Vite frontend
src/
  config/          # env, Sequelize
  models/          # User, Category, Meme, Like
  middleware/      # auth, roleGuard, validate, rate limit, errors
  controllers/     # бизнес-логика
  routes/          # маршруты
  validators/      # Joi-схемы
  utils/           # JWT, sanitize, logger
  docs/            # OpenAPI
postman/           # коллекция для тестов
```

## Ролевая модель

- `user` — создаёт мемы, ставит лайки, правит свои записи  
- `moderator` — просматривает все публикации, скрывает/возвращает их в ленту, создаёт и редактирует категории
- `admin` — все права модератора, обрабатывает жалобы, удаляет пользователей/мемы и категории, меняет роли и приостанавливает/восстанавливает аккаунты в панели `/admin`

Middleware: `roleGuard(requiredRole)` сравнивает иерархию `user < moderator < admin`.
Последнего активного администратора нельзя понизить, удалить или приостановить; пользователь не может менять собственную роль, приостанавливать себя или удалять себя. Приостановленные аккаунты немедленно теряют доступ к API и не могут обновить сессию.

## Обязательные меры защиты

| Мера | Реализация |
|------|------------|
| Helmet | CSP, `X-Frame-Options: DENY`, скрытие `X-Powered-By` |
| Rate limiting | глобальный лимит + отдельный на `/auth/login` |
| Валидация | Joi на всех телах, params и query |
| SQL-инъекции | только Sequelize (параметризованные запросы, `Op.iLike`) |
| XSS | `sanitize-html` удаляет теги на входе |
| JWT + bcrypt | access 15 мин, пароли `bcrypt.hash` / `bcrypt.compare` |
| Логи подозрительных действий | `logs/security-*.log`: неудачный вход, блокировка, чужие ресурсы, 403, rate limit |
| Audit log администратора | `logs/security-*.log`: все изменяющие запросы с токеном администратора, включая отклонённые попытки |

## Дополнительные меры (таблица задания)

Выбраны как наиболее актуальные для публичной платформы с аккаунтами и пользовательским контентом:

3. Сложность пароля (8+ символов, цифра, спецсимвол)  
5. JWT + refresh в **httpOnly** cookie  
6. 5 неудачных входов → блокировка на 15 минут  
7. Audit log действий администратора в отдельном security-логе  
9. Защита от mass assignment (`pick` разрешённых полей, Joi `stripUnknown`)  
12. Лимит размера тела запроса (`express.json({ limit })`)  
13. Content Security Policy через helmet  
15. Валидация `Content-Type: application/json`  
16. Токен сброса пароля, TTL 1 час  
17. `bcrypt.compare` (устойчивость к timing-атакам)  
18. `X-Frame-Options: DENY`  
19. Санитизация HTML  
22. CORS white list  
24. Generic errors в production  
25. Rate limit по `userId`  
30. Логи ошибок в отдельный файл с ротацией (`winston-daily-rotate-file`)

Секреты только в `.env` (файл в git не попадает).

## Примеры

Регистрация:

```bash
curl -X POST http://localhost:3000/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@memes.local","username":"demo","password":"Passw0rd!"}'
```

Вход (сохраняет cookie):

```bash
curl -c cookies.txt -X POST http://localhost:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"EMAIL_FROM_LOCAL_ENV","password":"PASSWORD_FROM_LOCAL_ENV"}'
```

Список топ-мемов:

```bash
curl 'http://localhost:3000/memes?sort=top'
```

## Git

Рабочие ветки: `ipr22` (ИПР № 2) и `kr22` (КР № 2).
