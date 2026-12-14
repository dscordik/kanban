# Kanban Tracker — Misha's Kanban

[![CI](https://github.com/dscordik/kanban/actions/workflows/ci.yml/badge.svg)](https://github.com/dscordik/kanban/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19-20232a?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?logo=reactquery&logoColor=white)
![dnd-kit](https://img.shields.io/badge/dnd--kit-drag_&_drop-1f2937)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white)
![WebSocket](https://img.shields.io/badge/WebSocket-realtime-d68c2f)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white)

Трекер задач в стиле Trello: доски с ролями, колонки и карточки с перетаскиванием, комментарии, история действий и **обновления в реальном времени** между участниками доски. Права проверяет сервер, порядок карточек остаётся верным даже при одновременной работе нескольких людей.

[**Демо**](https://kanban-omega-ivory.vercel.app) · [**Swagger API**](https://kanban-production-551ac331.up.railway.app/docs)

> [!NOTE]
> Бэкенд лежит на бесплатном тарифе и может «засыпать» после простоя. Первая загрузка демо иногда занимает до минуты.

![Демо: два окна, карточка переезжает в реальном времени](docs/demo.gif)

## Попробовать

Войдите под любым демо-аккаунтом. Чтобы увидеть реальное время, откройте две вкладки (или два браузера) под разными аккаунтами на одной доске и подвигайте карточку.

| Роль | Email | Пароль | Что можно |
|------|-------|--------|-----------|
| Владелец | `owner@kanban.demo` | `Demo12345` | всё, включая участников и удаление доски |
| Редактор | `editor@kanban.demo` | `Demo12345` | менять колонки, карточки, метки, комментарии |
| Наблюдатель | `viewer@kanban.demo` | `Demo12345` | только смотреть |

Аккаунты общие, поэтому данные на демо могут быть изменены другими посетителями.

## Возможности

**Доски и роли**
- Доски, приглашение участников по email, роли владелец / редактор / наблюдатель
- Права проверяет сервер: посторонний получает `404`, слабая роль получает `403`
- Нельзя остаться без владельца

**Колонки и карточки**
- Колонки и карточки: описание, исполнитель, срок, метки
- Drag-and-drop внутри колонки, между колонками и колонок между собой
- Оптимистичные обновления: карточка двигается мгновенно, при ошибке откатывается
- Наблюдателю перетаскивание недоступно

**Обсуждение и история**
- Комментарии с пагинацией (писать могут редакторы, править только свои, владелец удаляет любые)
- Лента истории по доске и по карточке: кто, что и когда сделал (имена и названия сохраняются на момент события)

**Реальное время**
- Любое изменение сразу видят все участники доски (WebSocket)
- Если вас убрали с доски, она закрывается сразу; смена роли применяется на лету
- Автопереподключение и полная синхронизация после обрыва связи

**Фильтры и «Мои задачи»**
- Фильтры по исполнителю («я», «не назначено»), метке, сроку («просрочено», «на этой неделе», «без срока») и тексту
- Фильтры хранятся в адресе (`?assignee=me&due=week`): ссылкой можно поделиться, обновление страницы их не сбрасывает
- Счётчик «3 из 7» в заголовке колонки
- Страница «Мои задачи»: мои карточки со всех досок, где я участник, просроченные выделены; клик открывает нужную карточку (`/boards/1?card=5`)

## Стек

| Слой | Технологии |
|------|-----------|
| Фронтенд | React 19, TypeScript, Vite, TanStack Query, React Router 7, dnd-kit, архитектура FSD, BEM |
| Бэкенд | FastAPI, SQLAlchemy 2, Alembic, Pydantic v2, JWT, WebSocket |
| База данных | PostgreSQL (SQLite для локальной разработки и тестов) |
| Качество | pytest, Vitest, ESLint, GitHub Actions |
| Инфраструктура | Docker Compose, Railway (бэкенд и PostgreSQL), Vercel (фронтенд) |

## Как это устроено

### Реальное время

Все действия пишутся **одной функцией** `record_event`: она сохраняет запись в историю в той же транзакции, что и само изменение, и ставит сообщение в очередь сессии. Рассылка уходит только **после** `commit()`, а при откате очередь очищается. Поэтому подписчики никогда не получают событие об изменении, которого не случилось.

```mermaid
sequenceDiagram
    participant A as Клиент A
    participant API as FastAPI
    participant DB as PostgreSQL
    participant WS as Менеджер WebSocket
    participant B as Клиент B

    A->>API: POST /cards/5/move
    API->>DB: изменить позицию + записать историю (одна транзакция)
    API->>DB: commit()
    DB-->>API: after_commit
    API->>WS: broadcast(board_id, message)
    WS->>DB: кто сейчас участник доски?
    WS-->>B: {"type": "card.moved", ...}
    API-->>A: 200 OK
    B->>B: обновить данные доски
```

Подключение: `wss://<host>/api/ws/boards/{board_id}?token=<JWT>`. Получатели берутся из базы в момент рассылки, так что убранный участник событий уже не получает. При ошибке токена или отсутствии доступа соединение закрывается с кодом `1008`.

<details>
<summary>Формат сообщения и типы событий</summary>

```json
{
  "type": "card.moved",
  "board_id": 1,
  "actor_id": 2,
  "card_id": 5,
  "column_id": 3,
  "activity_id": 41,
  "data": {"card_title": "Тёмная тема", "from_column": "К выполнению", "to_column": "В работе"},
  "created_at": "2026-12-14T07:00:00+00:00"
}
```

| Тип | Когда |
|-----|-------|
| `card.created`, `card.updated`, `card.moved`, `card.deleted` | действия с карточками (перемещение внутри колонки рассылается, но в историю не пишется) |
| `column.created`, `column.renamed`, `column.deleted` | действия с колонками |
| `comment.added`, `comment.edited`, `comment.deleted` | комментарии |
| `member.added`, `member.role_changed`, `member.removed`, `member.left` | участники (удалённый получает событие и теряет доступ) |
| `label.changed` | метки |
| `board.deleted` | доска удалена, соединения закрываются |

Клиент игнорирует собственные события, откладывает перерисовку на время перетаскивания и перезапрашивает данные после восстановления соединения.

</details>

> [!WARNING]
> Менеджер соединений хранится в памяти процесса, поэтому приложение рассчитано на **один процесс** (одна реплика). Для масштабирования нужна общая шина, например Redis pub/sub.

### Как хранится порядок

У колонок и карточек есть дробное поле `position`. Новые элементы получают `последний + 1000`, начальные значения 1000, 2000, 3000.

Клиент при перемещении отправляет не индекс, а **соседей**: `column_id`, `after_id`, `before_id`. Сервер считает новую позицию как среднее между соседями. Если зазор стал меньше `0.001`, колонка перебалансируется: позиции переписываются с равным шагом 1000.

Почему так:
- Перемещение меняет **одну** строку в базе, а не сдвигает все остальные, как при целочисленных индексах.
- Индекс устаревает, когда кто-то другой уже подвинул карточки; соседи остаются верными, а при конфликте сервер отвечает `409` и клиент обновляет доску.
- Соседи проверяются на принадлежность одной доске, поэтому подделанным запросом карточку на чужую доску не переложить.
- Перемещение идёт в транзакции с блокировкой `SELECT ... FOR UPDATE` по затронутым колонкам.

Фильтры применяются только при отрисовке: локальная копия колонок остаётся полной, поэтому перетаскивание при включённом фильтре не теряет скрытые карточки.

### «Мои задачи»

`GET /api/me/cards` возвращает только карточки, где исполнитель я **и** я участник доски. Проверка прав встроена в сам запрос (`JOIN` на `board_members`), а не делается в Python после выборки. Сортировка по сроку, карточки без срока в конце, для запроса есть индекс `(assignee_id, due_date)`.

### Модель данных

```mermaid
erDiagram
    USER ||--o{ BOARD_MEMBER : "участвует"
    BOARD ||--o{ BOARD_MEMBER : "имеет"
    BOARD ||--o{ COLUMN : "содержит"
    BOARD ||--o{ LABEL : "имеет"
    BOARD ||--o{ ACTIVITY : "история"
    COLUMN ||--o{ CARD : "содержит"
    CARD }o--o{ LABEL : "card_labels"
    CARD ||--o{ COMMENT : "имеет"
    USER ||--o{ COMMENT : "автор"
    USER ||--o{ CARD : "исполнитель"
    USER ||--o{ ACTIVITY : "актор"
```

### Матрица прав

| Действие | Наблюдатель | Редактор | Владелец |
|----------|:-----------:|:--------:|:--------:|
| Видеть доску, карточки, комментарии, историю | ✅ | ✅ | ✅ |
| Создавать, менять, удалять и перемещать колонки и карточки | ❌ | ✅ | ✅ |
| Метки: создавать, менять, удалять | ❌ | ✅ | ✅ |
| Писать комментарии | ❌ | ✅ | ✅ |
| Править комментарии | ❌ | свои | свои |
| Удалять комментарии | ❌ | свои | любые |
| Переименовать и удалить доску | ❌ | ❌ | ✅ |
| Добавлять участников и менять роли | ❌ | ❌ | ✅ |
| Убрать другого участника | ❌ | ❌ | ✅ |
| Выйти с доски | ✅ | ✅ | ✅, если есть другой владелец |

## API

Все пути с префиксом `/api`, авторизация `Authorization: Bearer <JWT>`. Интерактивная документация: [`/docs`](https://kanban-production-551ac331.up.railway.app/docs).

| Метод и путь | Описание |
|--------------|----------|
| `POST /auth/register`, `POST /auth/login` | регистрация, вход |
| `GET /me`, `GET /me/cards` | текущий пользователь, мои карточки по всем доскам |
| `GET/POST /boards`, `GET/PATCH/DELETE /boards/{id}` | доски |
| `GET /boards/{id}/content` | вся доска: колонки, карточки, метки (без N+1) |
| `GET/POST /boards/{id}/members`, `PATCH/DELETE /boards/{id}/members/{user_id}`, `POST /boards/{id}/leave` | участники |
| `POST /boards/{id}/columns`, `PATCH/DELETE /columns/{id}`, `POST /columns/{id}/move` | колонки |
| `POST /columns/{id}/cards`, `PATCH/DELETE /cards/{id}`, `POST /cards/{id}/move` | карточки |
| `POST /boards/{id}/labels`, `PATCH/DELETE /labels/{id}` | метки |
| `GET/POST /cards/{id}/comments`, `PATCH/DELETE /comments/{id}` | комментарии |
| `GET /boards/{id}/activity`, `GET /cards/{id}/activity` | история (свежие сверху, `limit` и `before_id`) |
| `WS /ws/boards/{id}?token=` | события доски |

## Структура проекта

```
kanban/
├── backend/
│   ├── app/
│   │   ├── routes/          # эндпоинты по сущностям
│   │   ├── models.py        # SQLAlchemy-модели
│   │   ├── schemas.py       # Pydantic-схемы
│   │   ├── permissions.py   # проверка ролей на доске
│   │   ├── activity.py      # record_event: история + очередь рассылки
│   │   ├── realtime.py      # менеджер WebSocket
│   │   ├── ordering.py      # расчёт позиций и перебалансировка
│   │   ├── move_service.py  # перемещение по соседям
│   │   └── seed.py          # демо-данные (идемпотентно)
│   ├── alembic/             # миграции
│   ├── tests/               # pytest
│   └── Dockerfile
├── frontend/
│   └── src/
│       ├── App/             # провайдеры, роутер
│       ├── Pages/           # страницы
│       ├── Features/        # сценарии: комментарии, лента истории, участники...
│       ├── Entities/        # доменные сущности: доска, карточка, комментарий...
│       └── Shared/          # UI-кит, API, утилиты, WebSocket-менеджер
├── .github/workflows/ci.yml
└── docker-compose.yml
```

## Запуск

### Через Docker (одной командой)

```bash
docker compose up --build
```

Поднимутся PostgreSQL и бэкенд (`http://localhost:8000`, документация на `/docs`). Миграции и демо-данные применяются при старте автоматически. Демо-данные создаются один раз и не затирают существующие. Затем фронтенд:

```bash
cd frontend
npm install
npm run dev
```

Откройте `http://localhost:5173`. Остановить и стереть данные: `docker compose down -v`.

### Локально без Docker

Бэкенд:

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows; на macOS/Linux: source venv/bin/activate
pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env           # задайте DATABASE_URL и SECRET_KEY
alembic upgrade head
uvicorn app.main:app --reload
```

Для быстрого старта подойдёт `DATABASE_URL=sqlite:///./kanban.db`. Демо-данные: `SEED_DEMO=true` и `python -m app.seed`.

Фронтенд: `cd frontend`, `npm install`, `npm run dev`.

### Переменные окружения

| Переменная | Где | Назначение |
|------------|-----|-----------|
| `DATABASE_URL` | бэкенд | адрес базы (`postgresql://...` или `sqlite:///...`) |
| `SECRET_KEY` | бэкенд | ключ подписи JWT |
| `ACCESS_TOKEN` | бэкенд | время жизни токена в минутах (по умолчанию 30) |
| `CORS_ORIGINS` | бэкенд | разрешённые источники через запятую |
| `SEED_DEMO` | бэкенд | `true`: создать демо-данные при старте |
| `VITE_API_URL` | фронтенд | адрес API, например `https://example.up.railway.app/api` (по умолчанию `http://localhost:8000/api`) |

## Тесты и CI

```bash
cd backend && pytest -q
cd frontend && npm test
```

- **Бэкенд (pytest):** права доступа (viewer не меняет, посторонний получает 404, нельзя убрать последнего владельца), история (перемещение пишет событие, пустое изменение нет), «Мои задачи» (только мои доски), порядок и перемещение, каскадное удаление.
- **Фронтенд (Vitest):** расчёт соседей и перемещение, фильтры, группировка задач, тексты истории (52 теста на чистых функциях).
- **GitHub Actions:** на каждый пуш запускаются тесты бэкенда, линт, тесты и сборка фронтенда.

## Деплой

| Часть | Платформа |
|-------|-----------|
| Бэкенд и PostgreSQL | Railway (Dockerfile из `backend/`, миграции и сид при старте) |
| Фронтенд | Vercel (`frontend/vercel.json` с SPA-rewrite) |

## Автор

**Misha** — [github.com/dscordik](https://github.com/dscordik)
