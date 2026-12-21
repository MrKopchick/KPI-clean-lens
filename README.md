# CleanLens («Прозорий Шар»)

**Активний детектор темних патернів та 1-клік «Режим Чесного Інтерфейсу» на базі спільного ядра (`@cleanlens/core` → Web Live Sandbox + Chrome Extension MV3).**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=000)](https://react.dev/)
[![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Chrome MV3](https://img.shields.io/badge/Chrome_Extension-Manifest_V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Vitest](https://img.shields.io/badge/Tests-22%2F22_passed-10B981?logo=vitest&logoColor=white)](./packages/core/src/__tests__)
[![Core Deps](https://img.shields.io/badge/%40cleanlens%2Fcore-0_runtime_deps-0F172A)](./packages/core/package.json)

### Швидкі посилання для журі

| Ресурс | Посилання |
| :--- | :--- |
| **Live Demo (1 клік, без встановлення)** | `[ВСТАВИТИ_URL_LIVE_DEMO]` *(локально: `npm.cmd run dev:demo`)* |
| **Відео-презентація (1:20)** | `[ВСТАВИТИ_URL_VIDEO]` · [Сценарій відео](docs/VIDEO_SCRIPT.md) |
| **Презентація (10 слайдів)** | `[ВСТАВИТИ_URL_SLIDES]` · [Контент слайдів](docs/SLIDES_CONTENT.md) |
| **Документація та контракти** | [SPEC.md](docs/SPEC.md) · [CONTRACTS.md](docs/CONTRACTS.md) · [TASKS.md](docs/TASKS.md) |

---

## Проблема та наукова база

Маніпулятивні патерни інтерфейсів (**Deceptive Design / Dark Patterns**) системно підштовхують користувачів до невигідних покупок, нав'язаних платних опцій, прихованих доплат і зайвої передачі даних.

У **CleanLens** наукові джерела вбудовані безпосередньо в кожну **Наукову картку** інтерфейсу (як у Web-пісочниці, так і в Chrome-розширенні), а не винесені лише на слайди:

1. **Harry Brignull — Deceptive Design Taxonomy** ([deceptive.design](https://www.deceptive.design/))  
   Точні англомовні назви та 6 категорій таксономії (`Misdirection`, `Urgency`, `Scarcity`, `Social Proof`, `Sneaking`, `Obstruction`), що покривають 8 реалізованих правил детекції.
2. **Mathur et al. (2019, Princeton University) — *"Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites"*** ([ACM CSCW 2019 / arXiv:1907.07032](https://arxiv.org/abs/1907.07032))  
   Масштабний краулінг ~11 000 торгових сайтів (~53 000 сторінок товарів) виявив **1 818 випадків темних патернів** на **1 254 сайтах (~11,1%)** у межах 15 типів і 7 категорій, а також **22 сторонні компанії**, які продають готові плагіни для маніпуляцій:
   - **632** повідомлення про низький залишок (*Low-stock Messages*, 581 сайт);
   - **393** таймери зворотного відліку (*Countdown Timers*, 361 сайт, з них **140 сайтів** із оманливою поведінкою);
   - **313** сповіщень про активність (*Activity Notifications*, 264 сайти);
   - **169** випадків *Confirmshaming*.
3. **Daniel Kahneman (2011) — *"Thinking, Fast and Slow"***  
   Кожна виявлена маніпуляція пояснює перехоплення **Системи 1** (швидке, автоматичне мислення: *Salience Bias*, *Loss Aversion*, *Scarcity Heuristic*, *Bandwagon Effect*, *Default/Status Quo Bias*, *Anchoring*, *Framing Effect*, *Decision Fatigue*) та пропонує конкретне **питання-охолоджувач для Системи 2** (аналітична перевірка перед кліком).

---

## Архітектура рішення (Dual-Target Monorepo)

Одне чисте ядро детекції та оборотної нейтралізації (**`@cleanlens/core`**, 0 runtime-залежностей) живить обидва продукти без дублювання логіки й без захардкоджених демо-відповідей:

```mermaid
flowchart LR
    RULES["8 евристичних правил<br/>WCAG 2.1 · Geometry · Price · MutationObserver"] --> CORE
    TAX["Наукова база + Скоринг 0–100<br/>Brignull · Mathur 2019 · Kahneman"] --> CORE
    NEUT["Оборотний нейтралізатор<br/>Rollback Ledger + input/change events"] --> CORE

    CORE["@cleanlens/core<br/>(TypeScript · 0 runtime deps)"]
    CORE --> WEB["@cleanlens/web-demo<br/>React 19 · Vite 6 · Tailwind v4<br/>Аудитор (4 сценарії) · Квест 30с · Свій HTML"]
    CORE --> EXT["@cleanlens/extension<br/>Chrome Manifest V3<br/>Shadow DOM Overlay · Service Worker · Popup"]
```

### Структура монорепозиторію

```text
kpi/
├── docs/
│   ├── SPEC.md                 # Продуктова специфікація та наукова модель
│   ├── CONTRACTS.md            # Суворі TypeScript-контракти та протокол MV3
│   ├── TASKS.md                # Розбивка задач і межі володіння
│   ├── VIDEO_SCRIPT.md         # Сценарій відео на 80 секунд
│   └── SLIDES_CONTENT.md       # Контент для 10 слайдів презентації
└── packages/
    ├── core/                   # @cleanlens/core — 8 правил, скоринг, нейтралізатор, 22 тести
    ├── web-demo/               # @cleanlens/web-demo — інтерактивна Web-пісочниця (3 режими)
    └── extension/              # @cleanlens/extension — Chrome Extension Manifest V3 (IIFE)
```

---

## Як працюють детектори під капотом (не regex)

Кожне правило у `packages/core/src/rules/` аналізує реальний DOM, обчислені стилі й поведінку елементів у часі (суворо без прив'язки до селекторів пісочниці):

| # | Тип (`PatternType`) | Категорія Brignull | Технічний механізм детекції | Оборотна нейтралізація («Чесний інтерфейс») |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `visual-interference` | Misdirection | `getBoundingClientRect()` (площа `≥ 1.6×`) + **WCAG 2.1** контраст із підтримкою `oklch()`/`oklab()`/`hsl()`/`rgba` та alpha-compositing по дереву предків; фільтрація степерів `+`/`−` і крос-секційних пар | Вирівнює розміри, відступи, `font-weight`, `opacity` і піднімає контраст приглушеної кнопки до WCAG AA+ |
| 2 | `fake-urgency` | Urgency | Пошук зворотних таймерів + **живе семплювання `MutationObserver`** (фіксація тіків, інтервалу `мс`, циклічного скидання, ігнорування розкладів і тривалості рейсів) | Зупиняє тривожну пульсацію й додає нейтральну плашку «Таймер призупинено» |
| 3 | `fake-scarcity` | Scarcity | Близькість до ціни/CTA + малий залишок (`1–9`) + тривожна хроматика/анімація або коливання залишку в `MutationObserver` | Знімає тривожну стилізацію й додає дисклеймер про непідтверджений залишок |
| 4 | `fake-social-proof` | Social Proof | Плаваючі віджети (`sticky`/`fixed`/`absolute`) та `aria-live`-регіони з ротацією лічильників покупок/переглядів у `MutationObserver` | Згортає нав'язливий тост у компактний тихий чіп із можливістю відкату |
| 5 | `preselection` | Sneaking | Аналіз `defaultChecked` / початкового `aria-checked="true"` на чекбоксах і перемикачах платних опцій або маркетингової згоди | Програмно знімає галочку й **диспатчить реальні події `input` та `change`** — сума кошика перераховується наживо |
| 6 | `hidden-costs` | Sneaking | Мультивалютний парсер (`₴`, `грн`, `UAH`, `$`, `€`) у підсумку чекауту: порівняння базової ціни з обов'язковими зборами (`deltaPercent ≥ 5%`) | Вставляє висококонтрастну плашку повної ціни з усіма зборами та підсвічує приховані рядки |
| 7 | `confirmshaming` | Misdirection | Структурна пара «оффер CTA + елемент відмови» + класифікація емоційного тиску від першої особи (UA + EN) | Замінює маніпулятивний текст на «Ні, дякую — продовжити без пропозиції» |
| 8 | `obstruction` | Obstruction | Порівняння помітної кнопки збереження/підписки із прихованою дією скасування (`font-size < 12px`, контраст `< 3.5:1`, низька `opacity`) | Піднімає кнопку скасування до чесного паритету (`≥ 14px`, контраст AA+, `opacity: 1`) |

### Ключові інженерні інваріанти
- **Самоізоляція (`data-cleanlens-ignore="true"`):** інтерфейс інспектора, X-Ray бейджі, Shadow DOM оверлей і всі інжектовані плашки ігноруються правилами та `MutationObserver`.
- **Журнал відкату (Neutralized Ledger):** нейтралізовані патерни лишаються у звіті зі статусом `neutralized: true`, тож `activeScore` падає з `100/100` до **`0/100`** без втрати можливості миттєво натиснути **«Повернути оригінал»**.
- **Shadow DOM + IIFE для Chrome MV3:** оверлей розширення монтується у `<cleanlens-overlay>` із `:host { all: initial !important }`, а `content.js` і `background.js` збираються як самодостатні IIFE-бандли без ES-імпортів.
- **Безпечна HTML-лабораторія:** вставлений HTML у режимі «Свій HTML-фрагмент» очищується від `<script>`, `<iframe>`, `<object>`, `<embed>` та inline-атрибутів `on*` до рендеру.

---

## 3 режими Web Live Demo

1. **Живий Аудитор (Пісочниця):** 4 реалістичні сценарії — *«Повна вітрина (8)» (DarkShop UA)*, *«Авіаквитки з прихованими зборами» (AeroFast UA)*, *«Токсичний кошик»* та *«Пастка скасування підписки» (StreamPlus Pro)* — із живим індексом ризику, X-Ray бейджами, Науковими картками, 1-клік нейтралізацією та експортом JSON-звіту.
2. **Квест «Знайди маніпуляцію» (30 с):** користувач самостійно знаходить темні патерни без X-Ray підказок, кожен клік перевіряється наживо проти `@cleanlens/core`, а наприкінці формується **«Рейтинг захисту Системи 2»**.
3. **«Свій HTML-фрагмент»:** редактор із 3 пресетами та можливістю вставити будь-яку власну верстку, щоб переконатися в реальній роботі рушія.

---

## Інструкція запуску

### Вимоги
- **Node.js** `20+` (перевірено на `v22.24.0`) та **npm** `10+` (`npm workspaces`).
- *Примітка для Windows PowerShell 5.1:* якщо локальна ExecutionPolicy блокує `npm.ps1`, використовуйте `npm.cmd` замість `npm` (на macOS/Linux/Git Bash працює звичайний `npm`).

### 1. Встановлення та повна перевірка монорепозиторію

```powershell
# Встановлення залежностей усіх 3 пакетів
npm.cmd install

# Повна збірка (@cleanlens/core -> @cleanlens/web-demo -> @cleanlens/extension)
npm.cmd run build

# Перевірка типів (strict TypeScript у всіх 3 пакетах)
npm.cmd run typecheck

# Unit та інтеграційні тести ядра (Vitest + jsdom: 22/22)
npm.cmd run test
```

### 2. Запуск Web Live Demo локально

```powershell
# Режим розробки (HMR)
npm.cmd run dev:demo
```
або production preview зібраного бандлу:
```powershell
npm.cmd --workspace @cleanlens/web-demo run preview
```
Відкрийте локальний URL із терміналу (зазвичай `http://localhost:5173` або `http://localhost:4173`).

### 3. Встановлення Chrome-розширення (Manifest V3)

1. Переконайтеся, що виконано `npm.cmd run build` (у папці `packages/extension/dist` мають з'явитися `manifest.json`, `content.js`, `background.js`, `popup.html`, `popup.js`, `popup.css` та `icons/icon{16,48,128}.png`).
2. Відкрийте у Google Chrome адресу `chrome://extensions`.
3. Увімкніть перемикач **Developer mode** («Режим розробника») у правому верхньому куті.
4. Натисніть **Load unpacked** («Завантажити розпаковане») та оберіть папку:
   ```text
   packages/extension/dist
   ```
   *(Не обирайте `packages/core/dist` — це бібліотека ядра без `manifest.json`.)*
5. Закріпіть іконку **CleanLens** на панелі інструментів і відкрийте будь-який інтернет-магазин або сервіс бронювання. Для тестування cookie-банерів у вікні Інкогніто увімкніть *Details → Allow in Incognito*.

---

## Ролі в команді

| Учасник | Клас / Група | Роль | Зона відповідальності |
| :--- | :--- | :--- | :--- |
| `[Ім'я Прізвище 1]` | `[Клас / Група]` | Team Lead / Core Engineer | Архітектура монорепозиторію, ядро `@cleanlens/core` (8 правил, WCAG 2.1, нейтралізатор, тести) |
| `[Ім'я Прізвище 2]` | `[Клас / Група]` | Frontend / UX Engineer | Web Live Sandbox (`@cleanlens/web-demo`), 4 сценарії, квест 30с, HTML-лабораторія, адаптивність `375px–1440px` |
| `[Ім'я Прізвище 3]` | `[Клас / Група]` | Extension & Research Lead | Chrome Extension MV3 (`@cleanlens/extension`), Shadow DOM оверлей, наукова база (Brignull / Mathur / Kahneman), відео та слайди |

---

## Ліцензія та наукові посилання

- Brignull, H. (2010–present). *Deceptive Design Taxonomy*. https://www.deceptive.design/
- Mathur, A., Acar, G., Friedman, M. J., Lucherini, E., Mayer, J., Chetty, M., & Narayanan, A. (2019, Princeton University). *Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites*. Proc. ACM Hum.-Comput. Interact. 3, CSCW, Article 81.
- Kahneman, D. (2011). *Thinking, Fast and Slow*. Farrar, Straus and Giroux.
