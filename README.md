# PlantUML_GUI
Visual Editor for PlantUML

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
