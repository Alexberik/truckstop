# Truck Stop

Интернет-магазин аксессуаров и товаров для водителей грузовиков. Тбилиси, Грузия.
Сайт: https://alexberik.github.io/truckstop/

## Языки
| Язык | Адрес | Файл |
|---|---|---|
| English (главная) | `/truckstop/` | `index.html` |
| Русский | `/truckstop/ru/` | `ru/index.html` |
| ქართული | `/truckstop/ka/` | `ka/index.html` |

Первый заход на английскую главную из браузера с русским или грузинским языком открывает нужную версию автоматически (выбор запоминается).

## Структура
```
index.html, ru/index.html, ka/index.html   — страницы (статический HTML, каталог виден поисковикам без JS)
assets/style.css, assets/app.js            — стили и скрипт (поиск, фильтры, подбор по марке, корзина → WhatsApp)
assets/fonts/                              — шрифты (self-hosted)
data/catalog.json                          — ЦЕНЫ, НАЛИЧИЕ, 12V/24V, марки грузовиков, характеристики (редактируется вручную)
truckstop-images/brand/                    — логотип, Макс, фон главного экрана, превью для соцсетей
truckstop-images/products/clean/           — чистые фото товаров (используются на сайте)
truckstop-images/products/                 — оригинальные фото
truckstop-images/incoming/                 — папка для новых оригиналов (не удалять)
google0afb946164473d6a.html                — подтверждение Google Search Console (держать в корне)
robots.txt, sitemap.xml                    — для поисковиков
```

## Как поменять цену, наличие, 12V/24V, марку
Открой `data/catalog.json` на GitHub (значок карандаша) и правь поля нужного товара:
- `"price": 45` — цена в ₾ (пусто = `null`). Когда цены есть, на карточках появится цена, в корзине итог, а в каталоге сортировка по цене.
- `"stock": "in"` — «В наличии», `"order"` — «Под заказ».
- `"volt": "24V"` — бейдж напряжения (`"12V"`, `"12/24V"` или пусто).
- `"brands": ["all"]` — подходит всем; или `["DAF"]`, `["MAN","Scania"]` и т. д. (DAF, MAN, Volvo, Scania, Mercedes).
- `"specs": {"en":["Power: 150 W"],"ru":["Мощность: 150 Вт"],"ka":[]}` — характеристики, показываются в окне товара.

## Публикация
Settings → Pages → Deploy from a branch → `main` / `(root)`.
