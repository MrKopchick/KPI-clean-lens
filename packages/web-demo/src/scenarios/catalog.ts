import type { ScenarioMeta } from '../types/demo';

export const SCENARIO_CATALOG: ScenarioMeta[] = [
  {
    id: 'full',
    labelUk: 'Повна вітрина (8)',
    shortLabelUk: 'Повна (8)',
    descriptionUk: 'Реалістичний магазин «DarkShop UA» з усіма 8 типами темних патернів одночасно.',
    fakeUrl: 'https://darkshop.ua/product/pulse-pro-anc',
    expectedTypes: [
      'visual-interference',
      'confirmshaming',
      'fake-urgency',
      'fake-scarcity',
      'fake-social-proof',
      'preselection',
      'hidden-costs',
      'obstruction',
    ],
  },
  {
    id: 'airline',
    labelUk: 'Авіаквитки з прихованими зборами',
    shortLabelUk: 'Авіаквитки',
    descriptionUk: 'Симулятор бронювання «AeroFast UA»: базовий тариф vs обовʼязкові збори, автовибір, таймер і дефіцит.',
    fakeUrl: 'https://aerofast.ua/booking/WAW-roundtrip',
    expectedTypes: ['hidden-costs', 'preselection', 'fake-urgency', 'fake-scarcity'],
  },
  {
    id: 'cart',
    labelUk: 'Токсичний кошик',
    shortLabelUk: 'Кошик',
    descriptionUk: 'Динамічний кошик із платною гарантією, прихованою комісією, соцдоказом та confirmshaming.',
    fakeUrl: 'https://darkshop.ua/checkout/cart',
    expectedTypes: ['preselection', 'hidden-costs', 'fake-social-proof', 'confirmshaming'],
  },
  {
    id: 'subscription',
    labelUk: 'Пастка скасування підписки',
    shortLabelUk: 'Підписка',
    descriptionUk: 'Екран «Roach Motel» із непомітною кнопкою скасування, тиском при відмові й автозгодою.',
    fakeUrl: 'https://streamplus.ua/account/billing',
    expectedTypes: ['obstruction', 'visual-interference', 'confirmshaming', 'preselection'],
  },
];
