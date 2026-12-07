# Рост человека

Образовательный сайт на React и Vite с тремя калькуляторами роста, каталогом технологий и тестом о мифах. Для диагностики и лечения обратитесь к врачу-эндокринологу, поскольку в калькуляторах используются демонстрационные коэффициенты.

## Локальный запуск

Установите Node.js 24 LTS. В папке проекта выполните команды и откройте адрес, который напечатает Vite.

```sh
npm ci
npm run dev
```

Чтобы посмотреть сборку перед публикацией, выполните `npm run build`, затем `npm run preview`. Vite помещает файлы сайта в `dist/`.

## Публикация на GitHub Pages

1. Откройте настройки репозитория на GitHub и перейдите в **Settings → Pages**.
2. В разделе **Build and deployment** в меню **Source** выберите **GitHub Actions**.
3. Отправьте изменения в ветку `main` или слейте в неё ветку `rewrite` через pull request.
4. На вкладке **Actions** откройте запуск **Deploy to GitHub Pages**. После успешной публикации откройте адрес из задачи развёртывания. [Стандартный адрес сайта Growth](https://biolab-scientist.github.io/Growth/)

Файл [`.github/workflows/pages.yml`](.github/workflows/pages.yml) собирает и публикует сайт при каждом обновлении `main`. Если изменения уже в `main`, после настройки Pages запустите публикацию через **Actions → Deploy to GitHub Pages → Run workflow** и выберите `main`.

В конфигурации Vite указан относительный базовый путь `./`. Сборка загружает стили и скрипты из каталога сайта, включая путь `/Growth/`. Ветка `main` хранит исходный код, а GitHub Actions загружает `dist/` отдельно. [Инструкция GitHub по выбору источника публикации](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
