# Tutoring

Статический сайт с уроками, конспектами и упражнениями: каталог по предметам / темам / уровням, поиск по тексту уроков, страница «Упражнения» с печатью, «Новое», избранное, отметки «пройдено», история, светлая и тёмная темы, мобильная версия, полноэкранный режим для показа ученику. Без серверной части, регистрации и платных сервисов.

## Запуск

Нужен только Node.js ≥ 18 (зависимостей нет).

```bash
npm run dev      # собрать и открыть http://localhost:8080 (пересборка при изменениях)
npm run build    # собрать в dist/
npm run check    # только проверить метаданные
npm test         # сборка + e2e-тест (нужен Playwright)
```

Готовую папку `dist/` можно открыть и локально (`dist/index.html`), и выложить на любой статический хостинг.

## Как добавить урок

```bash
npm run new -- english/grammar/present-perfect --title "Present Perfect"
```

Команда создаёт `content/english/grammar/present-perfect/` с `lesson.json` и `index.html`. Замените `index.html` своим готовым HTML-уроком (картинки и скрипты кладите рядом, пути — относительные) или добавьте `--md`, чтобы писать в Markdown. Заполните `lesson.json`:

```json
{
  "title": "Present Perfect",
  "description": "Когда использовать Present Perfect, примеры и упражнения.",
  "type": "lesson",
  "level": "B1",
  "lang": "en",
  "tags": ["tenses"],
  "exercises": true,
  "added": "2026-12-11"
}
```

Всё. После `npm run build` урок сам появится в Library, на странице своего уровня, в поиске, New, Practice (если есть упражнения) и в навигации «предыдущий / следующий». Список уроков нигде вручную не ведётся.

**Новый предмет или тема** — просто новая папка `content/<subject>/` или `content/<subject>/<topic>/` с файлом `_meta.json`:

```json
{ "title": "Español", "description": "Испанский с нуля", "order": 5, "color": "#9c36b5", "icon": "ES" }
```

Подробная схема метаданных и правила проекта — в [`CLAUDE.md`](CLAUDE.md).

## Интерактивные упражнения

Общий движок — `src/assets/exercises/`. Урок кладёт рядом `exercises.json` (банк заданий) и в `index.html` размечает места: `<div data-set="имя"></div>`, при желании `<div data-ex-summary></div>` и `<div data-ex-progress></div>`, а перед `</body>` подключает:

```html
<link rel="stylesheet" href="../../assets/exercises/engine.css">
<script src="exercises.js"></script>            <!-- сборка делает его из exercises.json -->
<script src="../../assets/exercises/engine.js"></script>
```

Типы заданий: `choice` (можно с `audio`, `passage`, `chat`), `gap`, `order`, `spot`, `sort`, `match`, `scenario`, `produce`; набор с `timed` — раунд на время. У набора: `draw` — сколько заданий за раунд, `ordered` — не перемешивать. Пример — `content/english/grammar/too-late-past-perfect/`.

Сборка проверяет банк: повторы id и вопросов, ответ вне вариантов, пропущенные объяснения. Результаты хранятся в `localStorage` (`tutoring:v1:lesson:<id>`): сначала выпадают задания с ошибкой, потом новые.

## Адреса

Все страницы — хэш-маршруты, поэтому ссылки работают на статическом хостинге без настройки:

`#/` · `#/catalog?subject=english&level=B1` · `#/subject/english/grammar` · `#/exercises` · `#/new` · `#/favorites` · `#/history` · `#/search?q=passive` · `#/lesson/<id>` (+ `?print=1` — открыть и сразу вызвать печать).
Прямая страница урока без оболочки: `lessons/<id>/`. ID урока = имя его папки, поэтому адрес не меняется, пока папку не переименуют.

## Публикация

- **GitHub Pages:** в настройках репозитория *Settings → Pages → Source: GitHub Actions*. Workflow `.github/workflows/pages.yml` собирает и публикует сайт при каждом пуше в `main`.
- **Cloudflare Pages:** build command `npm run build`, output directory `dist`.

## Прогресс и данные

Отметки «пройдено», избранное, история и тема хранятся в `localStorage` браузера (ключи `tutoring:v1:*`); на другом устройстве они не появятся. Кнопка Reset progress — внизу страницы.

## Управление

`/` — поиск · `Esc` — закрыть полноэкранный режим / меню. В уроке: «На весь экран» (с кнопками «назад / далее / пройдено»), «Печать», «Отдельно» (урок без оболочки).

## Уроки в простом тексте

`lesson.txt` — самый быстрый способ добавить урок в общем дизайне: см. [docs/LESSON-FORMAT.md](docs/LESSON-FORMAT.md).
Интерфейс сайта английский; разделы: Library (уровни A0–C1+ и навыки), Word banks, Practice, Saved.
Teacher view открывает заметки преподавателя и добавляет ключ ответов в печатную версию.
