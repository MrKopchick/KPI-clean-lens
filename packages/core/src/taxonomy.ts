import type { PatternType, ScientificMetadata } from './types.js';

export const ACADEMIC_CITATIONS = {
  brignull:
    'Brignull, H. (2010–present). Deceptive Design (formerly Dark Patterns) Taxonomy. https://www.deceptive.design/',
  mathur2019:
    'Mathur, A., Acar, G., Friedman, M. J., Lucherini, E., Mayer, J., Chetty, M., & Narayanan, A. (2019). Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites. Proc. ACM Hum.-Comput. Interact. 3, CSCW, Article 81.',
  kahneman2011:
    'Kahneman, D. (2011). Thinking, Fast and Slow. Farrar, Straus and Giroux.',
} as const;

const MATHUR_SHORT_CITATION =
  'Mathur et al. (2019, Princeton University), "Dark Patterns at Scale: Findings from a Crawl of 11K Shopping Websites" (ACM CSCW 2019)';

export const SCIENTIFIC_TAXONOMY: Record<PatternType, ScientificMetadata> = {
  'visual-interference': {
    brignullName: 'Visual Interference',
    brignullCategory: 'Misdirection',
    titleUk: 'Візуальна асиметрія',
    shortDescriptionUk:
      'Інтерфейс навмисно робить вигідний для бізнесу варіант більшим і яскравішим, а альтернативу — дрібною, тьмяною або низькоконтрастною.',
    cognitiveBiasName: 'Salience Bias & Cognitive Ease (Ефект візуальної помітності)',
    system1TriggerUk:
      'Система 1 автоматично тягнеться до найбільшої, найконтрастнішої та найпростішої цілі, пропускаючи менш помітну альтернативу без читання.',
    system2PromptUk:
      'Чи обрав би я цей варіант, якби обидві кнопки мали однаковий розмір, колір і контрастність?',
    mathurFactUk:
      'У краулінгу ~11K торгових сайтів (~53K сторінок товарів) категорію Misdirection зафіксовано серед 1 818 випадків темних патернів на 1 254 сайтах (~11,1%) у межах 15 типів і 7 категорій як спосіб візуально спрямовувати вибір користувача.',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  'fake-urgency': {
    brignullName: 'Fake Urgency / Countdown Timers',
    brignullCategory: 'Urgency',
    titleUk: 'Фейкова терміновість (таймер)',
    shortDescriptionUk:
      'Таймер зворотного відліку створює штучний тиск часу, який підштовхує до імпульсивного рішення і може скидатися або не скасовувати акцію після нуля.',
    cognitiveBiasName: 'Loss Aversion & Time Scarcity (Уникнення втрат і дефіцит часу)',
    system1TriggerUk:
      'Система 1 гостро реагує на страх втратити вигоду й поспішає натиснути «Купити», блокуючи спокійне порівняння цін.',
    system2PromptUk:
      'Чи справді пропозиція зникне після нуля, чи таймер запуститься заново?',
    mathurFactUk:
      'У дослідженні ~11K торгових сайтів виявлено 393 таймери зворотного відліку на 361 сайті, причому оманливі таймери (наприклад, скидання або збереження акції після завершення) задокументовано на 140 сайтах.',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  'fake-scarcity': {
    brignullName: 'Fake Scarcity / Low-stock Messages',
    brignullCategory: 'Scarcity',
    titleUk: 'Штучний дефіцит',
    shortDescriptionUk:
      'Повідомлення про критично малий залишок (1–9 одиниць) із тривожною візуальною подачею або коливанням лічильника формують відчуття нестачі товару.',
    cognitiveBiasName: 'Scarcity Heuristic & FOMO (Евристика дефіциту)',
    system1TriggerUk:
      'Система 1 сприймає обмежений товар як цінніший і викликає страх упущеної можливості (FOMO), підштовхуючи до миттєвої покупки.',
    system2PromptUk:
      'Чи справді мені потрібен цей товар зараз, і чи є аналог в інших продавців?',
    mathurFactUk:
      'Повідомлення про низький залишок (low-stock messages) — найпоширеніший окремий тип у краулінгу ~11K магазинів: 632 випадки на 581 сайті.',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  'fake-social-proof': {
    brignullName: 'Fake Social Proof / Activity Messages',
    brignullCategory: 'Social Proof',
    titleUk: 'Сумнівний соціальний доказ',
    shortDescriptionUk:
      'Спливаючі сповіщення або живі лічильники «переглядають зараз» / «щойно купили» без підтвердженого джерела даних тиснуть через поведінку інших.',
    cognitiveBiasName: 'Bandwagon Effect / Social Proof (Ефект приєднання до більшості)',
    system1TriggerUk:
      'Система 1 використовує активність інших людей як швидкий сигнал якості й безпеки, зменшуючи критичну перевірку.',
    system2PromptUk:
      'Чи можна перевірити, що ці покупки й перегляди реальні, а не згенеровані скриптом?',
    mathurFactUk:
      'У межах краулінгу ~11K торгових сайтів зафіксовано 313 сповіщень про активність (activity notifications) на 264 сайтах; також ідентифіковано 22 сторонні компанії/сервіси, що постачають готові плагіни темних патернів.',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  preselection: {
    brignullName: 'Preselection / Sneak into Basket',
    brignullCategory: 'Sneaking',
    titleUk: 'Автовибір платних опцій',
    shortDescriptionUk:
      'Чекбокс або перемикач платних послуг, автоподовження чи маркетингової згоди активований за замовчуванням до взаємодії користувача.',
    cognitiveBiasName: 'Default Bias & Status Quo Bias (Ефект статусу-кво)',
    system1TriggerUk:
      'Система 1 економить когнітивні зусилля та схильна залишати попередньо задані параметри без детальної перевірки.',
    system2PromptUk:
      'Якби ця галочка була порожня, чи натиснув би я її сам і заплатив за це додатково?',
    mathurFactUk:
      'Категорія Sneaking (включно з прихованим додаванням опцій у кошик) задокументована в краулінгу ~11K торгових сайтів (~53K сторінок) серед 1 818 випадків на 1 254 сайтах (~11,1%).',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  'hidden-costs': {
    brignullName: 'Hidden Costs / Drip Pricing',
    brignullCategory: 'Sneaking',
    titleUk: 'Приховані доплати',
    shortDescriptionUk:
      'Обов’язкові комісії, сервісні чи пакувальні збори додаються лише на етапі підсумку чекауту, суттєво збільшуючи заявлену базову ціну.',
    cognitiveBiasName: 'Anchoring Effect & Sunk Cost (Ефект якоріння)',
    system1TriggerUk:
      'Початкова нижча ціна стає психологічним якорем; на фінальному кроці Система 1 не хоче втрачати вже витрачений час на вибір.',
    system2PromptUk:
      'Чи є остаточна сума зі зборами все ще вигідною порівняно з альтернативами?',
    mathurFactUk:
      'У дослідженні ~11K торгових сайтів (~53K сторінок товарів) категорія Sneaking охоплює пізнє розкриття несподіваних зборів і комісій перед оплатою серед 1 818 виявлених випадків на 1 254 сайтах (~11,1%).',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  confirmshaming: {
    brignullName: 'Confirmshaming',
    brignullCategory: 'Misdirection',
    titleUk: 'Емоційний тиск при відмові',
    shortDescriptionUk:
      'Формулювання кнопки відмови сформульоване так, щоб викликати почуття провини, сорому або жалю («ні, я люблю переплачувати»).',
    cognitiveBiasName: 'Framing Effect (Емоційне фреймування)',
    system1TriggerUk:
      'Система 1 уникає емоційного дискомфорту й відчуття, що користувач ухвалює нерозумне рішення, тому легше погоджується.',
    system2PromptUk:
      'Якби на кнопці було написано просто «Ні, дякую», чи натиснув би я її?',
    mathurFactUk:
      'У датасеті краулінгу ~11K торгових сайтів зафіксовано 169 випадків confirmshaming (категорія Misdirection) серед 1 818 виявлених темних патернів.',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
  obstruction: {
    brignullName: 'Obstruction / Hard to Cancel',
    brignullCategory: 'Obstruction',
    titleUk: 'Перешкода скасуванню',
    shortDescriptionUk:
      'Оформити чи залишити підписку можна в один помітний клік, тоді як дія скасування або видалення акаунта захована дрібним, тьмяним чи неконтрастним шрифтом.',
    cognitiveBiasName: 'Decision Fatigue & Friction Asymmetry (Втома від рішень)',
    system1TriggerUk:
      'Система 1 припиняє пошук і залишає поточний стан, коли вихід вимагає помітно більших зусиль і уваги, ніж згода.',
    system2PromptUk:
      'Чому оформити підписку можна в один клік, а вихід заховано дрібним шрифтом?',
    mathurFactUk:
      'Категорія Obstruction (зокрема ускладнене скасування) класифікована серед 7 ширших категорій та 15 типів у краулінгу ~11K торгових сайтів (1 818 випадків на 1 254 сайтах, ~11,1%).',
    mathurCitation: MATHUR_SHORT_CITATION,
  },
};
