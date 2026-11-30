# Инструкции для агента

При изменении кода этого приложения (CSS/JS в `index.html`, `css/`, `js/`) соблюдай следующий порядок.

## 1. Инкремент версии ресурсов

После любой правки `css/styles.css` или файлов в `js/` увеличь счётчик `?v=N` во всех тегах `link`/`script` в `index.html`. Изменение одной и той же версии у разных файлов на +1 (например, `?v=19` → `?v=20`) — это нормально.

## 2. Проверка синтаксиса JS

Прогони `node --check` по всем изменённым файлам в `js/`:

```bash
node --check js/parser.js && node --check js/generator.js && node --check js/core.js && node --check js/actions.js && node --check js/main.js && node --check js/shapes.js && node --check js/templates.js
```

## 3. Проверка в браузере

Открой приложение в браузере (`http://localhost:8080/index.html?v=N`) и убедись, что в консоли нет ошибок (`level: "error"`). Прогони разбор/генерацию затронутых типов на примерах из `test-examples/` прямо в странице:

```js
PumlParser.parseSeq(src); PumlGenerator.generateSeq(parsed);   // sequence
PumlParser.parseC4(src);  PumlGenerator.generateC4(parsed);    // c4
PumlParser.parse(src);    PumlGenerator.generate(parsed);      // остальные
```

## 4. Рендер затронутых типов через planttext.com

После правок обязательно создай/обнови **сложные** примеры затронутых типов в `test-examples/` и прогони их рендер через `https://www.planttext.com/plantuml/svg/<encoded>`.

- `<encoded>` = UTF-8 → zlib deflate → custom base64 (алфавит `0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_`).
- Критерий успеха: HTTP `200`, ответ начинается с `<svg`, и в тексте SVG **нет** `syntax error`.
- Для C4 необходим `!include <C4/C4_Container>` (или `C4_Component`).
- C4-библиотека planttext не поддерживает `Actor`/`Database`/`Queue`/`ContainerExt`/`ComponentExt` — своди их к каноническим (`Actor`→`Person`, `Database`→`ContainerDb`, `Queue`→`Container`).
- Кардинальность в class/component ставится **после** узла (`A "1" -->`), а не перед ним.
- Смешивание component и class требует явного объявления (`component "X" as X`) и `allowmixing`.

Скрипт-помощник для кодирования URL находится в `/tmp/opencode/enc.js` (`node enc.js "<src>"`).

Все 8 сложных примеров в `test-examples/` должны оставаться рендероспособными (status=200, без синтаксических ошибок).
