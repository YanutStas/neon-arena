Original prompt: Create and repeat a playable web game in this workspace, checking for changes through a replay loop. The game and menu must be entirely in Russian. and look modern

## 2026-02-17
- Инициализация проекта: пустой workspace, добавляем статический web-игровой прототип (canvas + русское меню).
- Добавлены файлы: index.html, styles.css, main.js, replay-actions.json, replay.sh (обёртка для Playwright replay loop).
- Установлен Chromium для Playwright: `npx playwright install chromium`.
- Replay loop прогнан: `./replay.sh` (3 итерации). Артефакты: `output/web-game/shot-*.png` и `output/web-game/state-*.json`.
- Исправлено: Space больше не "жмёт" кнопку старта в фоне (overlay теперь `inert`, фокус уходит на canvas).
- Добавлено: `README.md`, `output/` добавлен в `.gitignore`, `fullscreenchange -> resize()` для корректного полного экрана.
- Улучшено: `replay.sh` теперь автоматически выбирает свободный порт и гарантированно останавливает локальный сервер.
- TODO: добавить отдельный автопрогон для проверки экранов меню/настроек (клиент сейчас снимает только canvas).

## 2026-02-18
- Добавлена страница сравнения источников бесплатных ассетов: `assets.html`, `assets-page.css`, `assets-page.js`.
- В меню добавлена кнопка: «Библиотеки ассетов» (открывает страницу сравнения).
- TODO: при выборе конкретной библиотеки скачать 1-2 набора (игрок/враги/UI) и заменить примитивы в игре на спрайты.
- Добавлен отдельный replay-прогон страницы сравнения: `replay-assets.sh` (+ `replay-assets-actions.json`). Артефакты: `output/assets-page/`.
- Исправлено на `assets.html`: включён скролл (mouse wheel/клавиши) и контент растянут на весь экран.
- Добавлены локальные примеры ассетов (без регистрации/оплаты): Kenney Space Shooter Redux (CC0) скачан в `assets/samples/kenney/space-shooter-redux/` + `assets-samples.json` для превью.
- Игра переведена на Kenney Space Shooter Redux: добавлены `assets_kenney.js`, локальные спрайты/звуки подключены в `main.js`.
- Воспроизводимый прогон `./replay.sh` успешно отрисовывает корабль/врагов/лазеры (см. `output/web-game/shot-*.png`).
- Фон теперь из Kenney (`Backgrounds/darkPurple.png`) + взрывы на кадрах `PNG/Effects/fire00..07.png`.
- Прицел улучшен: анимированные кольца + Kenney cursor поверх.
- Подготовлен деплой на GitHub Pages через Actions: `.github/workflows/pages.yml` (деплоит только нужные файлы в `_site`, чтобы не тащить временные/редакторные файлы).
