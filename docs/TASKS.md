# CleanLens — План ізольованих задач для субагентів

**Версія:** 1.0.0  
**Контрактна база:** [`docs/SPEC.md`](./SPEC.md) та [`docs/CONTRACTS.md`](./CONTRACTS.md)

---

## Протокол Clean-Room брифів для субагентів (ОБОВ'ЯЗКОВО)

Кожен виклик субагента мусить відповідати Конституції проєкту:

1. **Ізоляція контексту:** ЗАБОРОНЕНО передавати історію чату, внутрішні роздуми, брейншторм або невдалі спроби.
2. **Комунікація через версіоновані контракти:** єдині джерела правди — `docs/SPEC.md`, `docs/CONTRACTS.md`, `docs/TASKS.md`.
3. **Обов'язковий формат брифу субагента:**
   - Точний `Task ID` і мета.
   - Список файлів тільки для читання (`docs/SPEC.md`, `docs/CONTRACTS.md`, публічні експорти завершених залежностей).
   - **Дискретна (непересічна) зона запису** — для паралельних задач директорії запису не мають жодного спільного файлу чи теки.
   - Точна команда верифікації (на Windows PowerShell використовуємо **`npm.cmd`**, оскільки `npm.ps1` заблоковано політикою виконання).
4. **Обов'язковий формат відповіді субагента:**
   - Список змінених/створених файлів.
   - Відхилення від контракту (якщо є; зазвичай `none`).
   - Сирий вивід команд верифікації.

---

## Граф залежностей (DAG)

```mermaid
flowchart LR
    T0["TASK-00: Bootstrap монорепозиторію"] --> T1["TASK-01: Фундамент @cleanlens/core"]
    T1 --> T2["TASK-02: 8 правил + Engine + Тести"]
    T2 --> T3["TASK-03: Web Live Demo (packages/web-demo)"]
    T2 --> T4["TASK-04: Chrome MV3 Extension (packages/extension)"]
    T3 --> T5["TASK-05: README.md + Наскрізна верифікація + Browser Audit"]
    T4 --> T5
```

> **Паралельна хвиля:** `TASK-03` (`packages/web-demo/**`) і `TASK-04` (`packages/extension/**`) запускаються **одночасно** після завершення `TASK-02`. Їхні теки запису суворо не перетинаються.

---

## Перелік задач

### `TASK-00` — Workspace Bootstrap (npm workspaces)
- **Мета:** Створити каркас монорепозиторію з 3 workspace-пакетами (`@cleanlens/core`, `@cleanlens/web-demo`, `@cleanlens/extension`), єдиним `tsconfig.base.json` та встановити залежності.
- **Залежності:** немає.
- **Read-Only Inputs:** `docs/CONTRACTS.md` (розділи 1, 7).
- **Writable Ownership:**
  - `package.json`
  - `tsconfig.base.json`
  - `.gitignore`
  - `packages/core/package.json`
  - `packages/core/tsconfig.json`
  - `packages/core/vitest.config.ts`
  - `packages/web-demo/package.json`
  - `packages/web-demo/tsconfig.json`
  - `packages/extension/package.json`
  - `packages/extension/tsconfig.json`
- **Deliverables / Acceptance Criteria:**
  - Root `package.json` налаштовує `"workspaces": ["packages/*"]` і скрипти `test`, `typecheck`, `build` згідно з `docs/CONTRACTS.md`.
  - `@cleanlens/core` має **0 runtime dependencies**.
  - `@cleanlens/web-demo` підключає React 19, Vite 6, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` та `@cleanlens/core`.
  - `@cleanlens/extension` підключає Vite 6, TypeScript, `@types/chrome` та `@cleanlens/core`.
  - `.gitignore` ігнорує `node_modules/`, `dist/`, `.env*`, тимчасові логи.
  - `npm.cmd install` створює `package-lock.json` без конфліктів peer-залежностей.
- **Команда верифікації:**
  ```powershell
  npm.cmd install; npm.cmd ls --depth=0
  ```
- **Очікуваний сигнал успіху:** Exit code `0`, усі 3 workspace-пакети (`@cleanlens/core`, `@cleanlens/web-demo`, `@cleanlens/extension`) коректно розпізнані в `npm.cmd ls`.

---

### `TASK-01` — Фундамент `@cleanlens/core` (типи, таксономія, утиліти, скоринг, нейтралізатор)
- **Мета:** Реалізувати всі контракти типів, константи, верифіковану наукову таксономію (Brignull + Mathur et al. 2019 + Kahneman 2011), математику кольору/контрасту WCAG 2.1, DOM- та цінові утиліти, модель оцінки ризику та фабрики оборотних `NeutralizeAction` для всіх 8 патернів.
- **Залежності:** `TASK-00`.
- **Read-Only Inputs:** `docs/SPEC.md`, `docs/CONTRACTS.md` (розділи 2, 4, 5).
- **Writable Ownership:**
  - `packages/core/src/types.ts`
  - `packages/core/src/constants.ts`
  - `packages/core/src/taxonomy.ts`
  - `packages/core/src/scoring.ts`
  - `packages/core/src/utils/color.ts`
  - `packages/core/src/utils/dom.ts`
  - `packages/core/src/utils/price.ts`
  - `packages/core/src/neutralize/actions.ts`
- **Deliverables / Acceptance Criteria:**
  - Усі типи з розділу 2 `docs/CONTRACTS.md` експортовані без `any`.
  - `taxonomy.ts` містить усі 8 `PatternType` із точними англійськими назвами Brignull, тригерами Kahneman (Система 1 / Система 2) українською та **виключно верифікованими фактами** Mathur et al. (2019) із `docs/SPEC.md`.
  - `utils/color.ts`: парсинг `rgb/rgba/hex`, alpha-compositing фону вгору по DOM-дереву, обчислення relative luminance та contrast ratio за WCAG 2.1.
  - `utils/price.ts`: парсинг сум `₴`, `грн`, `UAH`, `$`, `€` (пробіли, коми, крапки як десяткові/тисячні роздільники) та обчислення `deltaAmount`/`deltaPercent`.
  - `utils/dom.ts`: `isIgnored()` із перевіркою `[data-cleanlens-ignore="true"]`, перевірка видимості, стабільний детермінований `getSelector()`.
  - `scoring.ts`: розрахунок `rawScore`, `activeScore`, `RiskLevel`, `countsByType`, `countsByCategory`.
  - `neutralize/actions.ts`: оборотні фабрики для всіх 8 патернів; `preselection` реально диспатчить спливаючі `input`/`change` події при знятті та відкаті; кожен інжектований бейдж/плашка має `data-cleanlens-ignore="true"`.
- **Команда верифікації:**
  ```powershell
  npm.cmd --workspace @cleanlens/core run typecheck
  ```
- **Очікуваний сигнал успіху:** Exit code `0`, `0` помилок TypeScript у strict-режимі.

---

### `TASK-02` — 8 евристичних правил, `CleanLensEngine` та повний набір тестів
- **Мета:** Реалізувати всі 8 правил детекції (`HeuristicRule`), клас `CleanLensEngine` із живою підтримкою `MutationObserver`, журналом нейтралізації та експортом JSON-звіту, зібрати `@cleanlens/core` і покрити все юніт- та інтеграційними тестами (Vitest + jsdom).
- **Залежності:** `TASK-01`.
- **Read-Only Inputs:** `docs/SPEC.md`, `docs/CONTRACTS.md`, файли з `TASK-01`.
- **Writable Ownership:**
  - `packages/core/src/rules/**`
  - `packages/core/src/engine.ts`
  - `packages/core/src/index.ts`
  - `packages/core/src/__tests__/**`
- **Deliverables / Acceptance Criteria:**
  - Реалізовані всі 8 правил (суворо без прив'язки до демо-селекторів):
    1. `visualInterference.ts` (`visual-interference`)
    2. `fakeUrgency.ts` (`fake-urgency`, включаючи `observe()` для тіків/скидання)
    3. `fakeScarcity.ts` (`fake-scarcity`, включаючи `observe()` для коливань залишку)
    4. `fakeSocialProof.ts` (`fake-social-proof`, включаючи `observe()` для ротації сповіщень)
    5. `preselection.ts` (`preselection`)
    6. `hiddenCosts.ts` (`hidden-costs`)
    7. `confirmshaming.ts` (`confirmshaming`)
    8. `obstruction.ts` (`obstruction`)
  - `CleanLensEngine` точно відповідає публічному API із розділу 3 `docs/CONTRACTS.md`.
  - Нейтралізовані патерни лишаються у звіті з `neutralized: true` після повторних `scan()`, `activeScore` стає `0`, `restoreAll()` повністю відновлює DOM та `activeScore === rawScore`.
  - `JSON.stringify(engine.scan())` і `JSON.parse(engine.exportReportJson())` працюють без DOM-посилань та помилок серіалізації.
  - Тести покривають кожне з 8 правил (позитивний + негативний кейси, перевірка відсутності false positive на чистому UI), WCAG-математику, ціновий парсер, самоізоляцію `data-cleanlens-ignore`, `MutationObserver`-оновлення та повний цикл `neutralizeAll()` → `activeScore === 0` → `restoreAll()`.
- **Команда верифікації (PowerShell 5.1):**
  ```powershell
  npm.cmd --workspace @cleanlens/core run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd --workspace @cleanlens/core run test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd --workspace @cleanlens/core run build
  ```
- **Очікуваний сигнал успіху:** Exit code `0`, усі Vitest-тести зелені, `packages/core/dist/` містить зібраний JS і `.d.ts` файли.

---

### `TASK-03` — Інтерактивна Web-пісочниця Live Demo (`@cleanlens/web-demo`) *(паралельно з TASK-04)*
- **Мета:** Створити безвідмовне, адаптивне (360px–1440px+) україномовне Live Demo «Прозорий Шар» (React 19 + Vite 6 + Tailwind v4), яке підключає `@cleanlens/core` і дозволяє журі протестувати всі 8 патернів, 1-клік «Режим Чесного Інтерфейсу», наукові картки, лабораторію власного HTML та експорт JSON-звіту.
- **Залежності:** `TASK-02`.
- **Read-Only Inputs:** `docs/SPEC.md`, `docs/CONTRACTS.md`, публічний експорт `@cleanlens/core`.
- **Writable Ownership:**
  - `packages/web-demo/**` (окрім уже створених `package.json` і `tsconfig.json`, за винятком потрібного оновлення `tsconfig.json` лише за явної потреби)
- **Deliverables / Acceptance Criteria:**
  - Власний UI CleanLens (хедер, вкладки, інспектор, наукова картка, плаваючі бейджі, лабораторія) обов'язково має `data-cleanlens-ignore="true"`.
  - Вкладка за замовчуванням **«Повна вітрина (8)»** рендерить реалістичний український магазин **«DarkShop UA»** і детектує **усі 8 патернів** одразу після відкриття (із живими тікаючим таймером, коливанням залишку та social-proof тостом).
  - Кнопка **«Режим Чесного Інтерфейсу»** нейтралізує всі 8 патернів на льоту: `activeScore` падає до **`0/100`**, платіжна страховка знімається і **підсумкова сума кошика зменшується**, приховані збори розкриваються в плашці повної ціни; повторний клік відновлює оригінал.
  - Реалізовані 5 сценаріїв (`Повна вітрина (8)`, `Cookie + Підписка`, `Картка товару`, `Чекаут`, `Скасування підписки`) + вкладка **«Лабораторія / Свій HTML»** із 3 пресетами та санітизацією HTML (`<script>` і `on*` видаляються).
  - **Нуль мертвих кнопок:** кожен контрол вітрини й інспектора виконує реальну логіку (кошик, кількість, модалка замовлення, cookie-рішення, модалка скасування, індивідуальна нейтралізація/відкат, фокус + scroll, експорт JSON-звіту).
  - **Наукова картка** для кожного патерну показує Brignull + Kahneman (Система 1 → Система 2) + Mathur et al. (2019) + сиру телеметрію.
  - Адаптивна верстка (desktop split-view `>= 1024px`, мобільний stacked-режим від `360px`).
- **Команда верифікації (PowerShell 5.1):**
  ```powershell
  npm.cmd --workspace @cleanlens/web-demo run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd --workspace @cleanlens/web-demo run build
  ```
- **Очікуваний сигнал успіху:** Exit code `0`, `packages/web-demo/dist/index.html` і бандли створено без помилок TypeScript/Vite.

---

### `TASK-04` — Chrome-розширення Manifest V3 (`@cleanlens/extension`) *(паралельно з TASK-03)*
- **Мета:** Створити реальне Chrome-розширення Manifest V3 на базі того самого `@cleanlens/core` із Shadow DOM overlay, service worker badge-індикатором та україномовним popup-інспектором.
- **Залежності:** `TASK-02`.
- **Read-Only Inputs:** `docs/SPEC.md`, `docs/CONTRACTS.md` (розділ 6), публічний експорт `@cleanlens/core`.
- **Writable Ownership:**
  - `packages/extension/**`
- **Deliverables / Acceptance Criteria:**
  - `manifest.json` (MV3) з мінімальними правами (`activeTab`, `scripting`, або host/content script згідно з архітектурою — без зайвих небезпечних дозволів).
  - `content/index.ts` монтує `<cleanlens-overlay data-cleanlens-ignore="true">` із `attachShadow({ mode: 'open' })` та ізольованими стилями з `overlayStyles.ts`.
  - Протокол повідомлень суворо відповідає `ExtensionMessage` / `ExtensionResponse` / `ExtensionUiState` із розділу 6 `docs/CONTRACTS.md`.
  - `background/serviceWorker.ts` оновлює текст і колір action badge за `activeScore` / кількістю активних патернів.
  - `popup.html` + `popup/main.ts` реалізують український UI: шкала `activeScore` / `rawScore`, тумблер **«Режим Чесного Інтерфейсу»**, тумблер видимості підсвіток, кнопка повторного сканування, список патернів із розкривною **Науковою карткою** (Brignull + Kahneman + Mathur + телеметрія), індивідуальна нейтралізація/відкат та кнопка «Показати на сторінці».
  - Коректна обробка системних вкладок (`chrome://`, `chrome-extension://`, `edge://`, Chrome Web Store) без помилок у консолі.
  - Валідні PNG-іконки (`16x16`, `48x48`, `128x128`) згенеровані та скопійовані до `packages/extension/dist/icons/`.
- **Команда верифікації (PowerShell 5.1):**
  ```powershell
  npm.cmd --workspace @cleanlens/extension run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd --workspace @cleanlens/extension run build
  ```
- **Очікуваний сигнал успіху:** Exit code `0`, у `packages/extension/dist/` присутні `manifest.json`, `background.js`, `content.js`, `popup.html`, `popup.js`, `icons/icon16.png`, `icons/icon48.png`, `icons/icon128.png`.

---

### `TASK-05` — Україномовний `README.md`, наскрізна верифікація та Live Browser Audit
- **Мета:** Написати якісний український `README.md` для журі (з інструкціями запуску Web Demo, встановлення розширення в Chrome Developer Mode, науковою базою та таблицею 8 патернів), прогнати фінальні збірки/тести та перевірити Live Demo у браузері на відсутність консольних помилок і «мертвих» кнопок.
- **Залежності:** `TASK-03`, `TASK-04`.
- **Read-Only Inputs:** `docs/SPEC.md`, `docs/CONTRACTS.md`, `packages/*/package.json`.
- **Writable Ownership:**
  - `README.md`
  - *(за потреби точкові виправлення дефектів, знайдених під час верифікації — окремою задачею власності)*
- **Deliverables / Acceptance Criteria:**
  - `README.md` українською мовою: опис проблеми, архітектурна діаграма Mermaid, таблиця 8 патернів (Brignull / Kahneman / Mathur et al. 2019), інструкції запуску Live Demo (`npm.cmd --workspace @cleanlens/web-demo run dev`) та локального завантаження `packages/extension/dist` у `chrome://extensions`, команди тестування/збірки.
  - Пройдено повний конвеєр `typecheck` + `test` + `build` на корені монорепозиторію.
  - Жива перевірка у браузері (desktop і mobile viewport `360px`):
    - на дефолтній вкладці виявлено всі **8** патернів;
    - «Режим Чесного Інтерфейсу» опускає `activeScore` до **`0/100`** і перераховує суму замовлення;
    - відкат повертає початковий DOM і `activeScore === rawScore`;
    - вкладка «Лабораторія / Свій HTML» реально знаходить патерни у вставленій розмітці;
    - експорт JSON-звіту спрацьовує без помилок;
    - **0** помилок у консолі браузера.
- **Команда верифікації (PowerShell 5.1):**
  ```powershell
  npm.cmd run typecheck; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd run test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; npm.cmd run build
  ```
- **Очікуваний сигнал успіху:** Exit code `0` для всіх трьох команд та підтверджений browser-аудит без консольних помилок.
