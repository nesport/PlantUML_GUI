# PlantUML_GUI
Visual Editor for PlantUML

Визуальный редактор UML/PlantUML-диаграмм на базе Electron. Позволяет рисовать диаграммы мышью на SVG-холсте и одновременно редактировать PlantUML-код — изменения синхронизируются в обе стороны.

## Возможности

- **Двусторонний редактор: код ↔ холст.** Диаграмма раскладывается в узлы и связи на SVG-холсте; любые правки в панели кода или на холсте мгновенно отражаются с другой стороны.
- **Большой набор фигур.** class, interface, enum, component, actor, usecase, database, node, rectangle, object, state, cloud, folder, frame, artifact, card, file, queue, stack, storage и др.
- **Гибкие связи.** Направленные, пунктирные, наследование/реализация, композиция, агрегация, двунаправленные, а также кардинальности ER (crow's foot: один-ко-многим, многие-ко-многим и т.д.).
- **Панель свойств.** Заголовок и направление диаграммы; для узлов — название, alias, тип (фигура), стереотип и цвет; для связей — подпись и тип стрелки.
- **Редактирование на холсте.** Перетаскивание узлов, зум колесом мыши, переименование двойным кликом, удаление клавишей `Del`, режим создания связей, авто-«Разложить».
- **Отмена/повтор** (`Ctrl+Z` / `Ctrl+Shift+Z`), масштабирование и кнопка «Вписать».
- **Импорт и экспорт.** Загрузка `.puml`-файлов, скачивание `.puml` и `.svg`, копирование PlantUML-кода в буфер.
- **Превью через PlantUML-сервер.** Вкладка «Preview» рендерит диаграмму на внешнем сервере (по умолчанию plantuml.com); адрес сервера можно заменить в настройках превью. При недоступности сервера локальный редактор продолжает работать.
- **Шаблоны типов диаграмм.** Быстрая загрузка готового примера из списка «Шаблон типа…».
- **Layout-хинты.** Опция добавляет скрытые связи, помогающие PlantUML расставить узлы.
- **Автоопределение типа диаграммы** по тегу `@start...` и синтаксису; для специализированных типов включается режим «только код».

## Поддерживаемые типы диаграмм

Тип определяется автоматически по тегу `@start...` и синтаксису диаграммы. Базовый тег `@startuml` даёт обычный UML-режим.

**Визуальное редактирование** — диаграмма раскладывается в узлы и связи на холсте:

| Тип | Как выглядит |
|-----|--------------|
| **Class / UML** | классы, интерфейсы, enum, сущности, связи (в т.ч. наследование, композиция) |
| **Sequence** | участники/системы и обмен сообщениями между ними |
| **Use Case** | акторы и прецеденты |
| **Object** | диаграммы объектов и их связей |
| **Component** | компоненты, базы данных, артефакты, брокеры сообщений |
| **Deployment** | узлы развёртывания, артефакты, окружение |
| **ER (crow's foot)** | `entity`/`relationship` с кардинальностями |

Для большей части этих типов в выпадающем списке «Шаблон типа…» есть готовые заготовки (Class, Use Case, Object, Component, Deployment, Sequence). ER-диаграмма собирается из кода `entity`/`relationship`.

**Режим «только код»** — специализированные диаграммы, которые редактируются текстом PlantUML в панели кода (превью и экспорт работают без ограничений):

- Gantt, MindMap, WBS, Ditaa, Network (nwdiag), BPM, Timing, Activity, State, ArchiMate, Salt / UI;
- текстовые/утилитарные теги: JSON, YAML, Regex, EBNF, Files & Folders, Chart, Git, Math, Graphviz (dot), LaTeX и др.

## Скриншоты

*Sequence-диаграмма «процесс оплаты» (участники и сообщения):*

![Sequence — процесс оплаты](assets/screenshots/sequence.png)

*Class-диаграмма (классы, поля и связи):*

![Class-диаграмма](assets/screenshots/class.png)

*Component-диаграмма (компоненты и база данных):*

![Component-диаграмма](assets/screenshots/component.png)

*Use Case-диаграмма (актор и прецедент):*

![Use Case-диаграмма](assets/screenshots/usecase.png)

## Структура проекта

Приложение — это Electron (`main.js` + `package.json` в `resources/app/`). Веб-часть редактора лежит в `resources/app/www/` и **1:1 соответствует корню репозитория**:

```
resources/app/www/
├── index.html
├── css/
├── js/
├── assets/
└── test-examples/
```

То есть любые правки в `index.html`, `css/styles.css`, `js/*`, `assets/shapes/*`, `test-examples/*.puml` — это правки и в собираемом AppImage. Внутри AppImage исполняемый файл Electron лежит в `usr/lib/plantuml-gui/electron`, а запуск обеспечивает `AppRun` (он автоматически перезапускается с `--no-sandbox`, если песочница Chromium недоступна).

## Сборка AppImage

Сборка заключается в том, чтобы подменить `resources/app/www/` в готовом AppImage и переупаковать его заново.

### Предусловия

- Исходный (заранее собранный) AppImage — например `old.AppImage`, который распаковывается как корневая файловая система. Внутри него никакие `program`/`main.js` не пересобираются.
- Утилита **`appimagetool`** (QEMU и `mksquashfs` в системе могут отсутствовать — `appimagetool` уже содержит `mksquashfs`). Скачать можно с GitHub releases: `continuous`/`AppImage/appimagetool`.

### Порядок сборки

```bash
# 1. Кладём исходный AppImage и распаковываем его в squashfs-root
mkdir -p build_src && cd build_src
cp old.AppImage . && chmod +x old.AppImage
./old.AppImage --appimage-extract

# 2. Подменяем www на актуальные файлы репозитория
WWW=squashfs-root/usr/lib/plantuml-gui/resources/app/www
rm -rf "$WWW" && mkdir -p "$WWW"
cp -r /path/to/repo/index.html \
      /path/to/repo/css \
      /path/to/repo/js \
      /path/to/repo/assets \
      /path/to/repo/test-examples \
      "$WWW"/

# 3. Проверяем, что www совпадает с корнем репозитория
diff -rq "$WWW" /path/to/repo --exclude=.git

# 4. Переупаковываем
ARCH=x86_64 appimagetool squashfs-root PlantUML-GUI-x86_64.AppImage
```

Чтобы после пересборки была видна новая версия ресурсов — заранее увеличь `?v=N` в `index.html` (см. `AGENTS.md`).

### Проверка собранного AppImage (SELFTEST)

В приложение встроен SELFTEST-режим: он открывает окно, парсит все 8 сложных примеров из `test-examples/`, гоняет их по round-trip и возвращает JSON. Критерий успеха — `allOk: true` и `consoleErrors: []`.

```bash
cd build_src
export DISPLAY=:0 PLANTUML_GUI_SELFTEST=1
./PlantUML-GUI-x86_64.AppImage --appimage-extract-and-run --no-sandbox | grep -o 'SELFTEST_RESULT.*'
```

### Готовый артефакт

Собранный файл `PlantUML-GUI-x86_64.AppImage` кладётся в корень репозитория. Он находится в `.gitignore` (`*.AppImage`) и **не попадает в git**.
