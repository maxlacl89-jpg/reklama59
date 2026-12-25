/* Исходное наполнение сайта и формат экспорта прежнего локального редактора. */

import { guides, type DirectionGuide } from './direction-guide'
import { studioProjects, studioServices } from './studio'

export interface StatItem { value: string; label: string }
export interface HistoryItem { year: string; text: string }
export interface DocItem { name: string }
export interface ReqItem { label: string; value: string }
export interface Vacancy { title: string; text: string; applyUrl?: string }
export interface Article { tag: string; date: string; title: string; text: string }

export interface Direction {
  slug: string
  menu: string
  title: string
  short: string
  text: string
  points: string[]
  guide?: DirectionGuide
  image: string
  projectSlugs: string[]
}

export interface Project {
  concept?: boolean
  motion?: 'orbit' | 'pulse'
  slug: string
  title: string
  client: string
  category: string
  tags: string[]
  cover: string
  images: string[]
  text: string
}

export interface SiteContent {
  brand: { title: string; tagline: string }
  home: {
    heroImage: string
    heroImg1: string
    heroImg2: string
    heroImg3: string
    kicker: string
    title: string
    subtitle: string
    cta: string
    missionStats: StatItem[]
    marquee: string[]
    /* слаги проектов на главной, партнёры бегущей строки, графика */
    featured: string[]
    partners: string[]
    bigword: string
    badge: string
  }
  company: {
    heading: string
    about: string
    historyHeading: string
    history: HistoryItem[]
    partnersHeading: string
    partners: string[]
    docsHeading: string
    docs: DocItem[]
    reqHeading: string
    requisites: ReqItem[]
    vacHeading: string
    vacancies: Vacancy[]
  }
  production: {
    heading: string
    intro: string
    riTitle: string
    riText: string
    riImage: string
    metalTitle: string
    metalText: string
    metalImage: string
    metalProducts: string[]
  }
  career: { heading: string; intro: string; items: Vacancy[] }
  articles: { heading: string; intro: string; items: Article[] }
  excursions: {
    heading: string
    intro: string
    points: string[]
    image: string
    note: string
  }
  contacts: {
    phone: string
    email: string
    address: string
    hours: string
    note: string
  }
  form: { heading: string; note: string; button: string; success: string }
  /* редактируемые поля проектов (соответствуют PROJECTS по индексу) */
  projects: { items: { title: string; category: string; client: string; text: string; cover: string }[] }
  /* настройки блоков из режима правки: размер, стиль анимации */
  ui: Record<string, { size?: string; anim?: string; order?: string[] }>
}

export const DIRECTIONS: Direction[] = [
  {
    slug: 'prom',
    menu: 'Промышленным предприятиям',
    title: 'Промышленным предприятиям',
    ...guides.prom,
    image: '/projects/sibur/1.jpg',
    projectSlugs: ['sibur', 'uralhim'],
  },
  {
    slug: 'gos',
    menu: 'Государственным и муниципальным учреждениям',
    title: 'Государственным и муниципальным учреждениям',
    ...guides.gos,
    image: '/projects/uralhim/2.jpg',
    projectSlugs: ['aviateh', 'may9'],
  },
  {
    slug: 'retail',
    menu: 'Торговым сетям',
    title: 'Торговым сетям',
    ...guides.retail,
    image: '/projects/monetka/1.jpg',
    projectSlugs: ['ohara', 'monetka', 'maxidom', 'orteka'],
  },
  {
    slug: 'zastroy',
    menu: 'Застройщикам',
    title: 'Застройщикам',
    ...guides.zastroy,
    image: '/projects/domschastya/2.jpg',
    projectSlugs: ['domschastya', 'goodlife', 'bereg'],
  },
  {
    slug: 'design',
    menu: 'Студия дизайна',
    title: 'Студия дизайна',
    short: 'Графический дизайн, фирменный стиль, архитектурная среда, моушн и видео.',
    text: 'Подбираем цвет, шрифт и графику так, чтобы ваш бренд узнавали на полке, на улице и на экране.',
    points: studioServices.map(service => service.name),
    image: '/projects/goodlife/1.jpg',
    projectSlugs: studioProjects.map(project => project.slug),
  },
  {
    slug: 'print',
    menu: 'Печатное производство',
    title: 'Печатное производство',
    ...guides.print,
    image: '/projects/maxidom/2.jpg',
    projectSlugs: ['maxidom', 'sdvig', 'monetka'],
  },
  {
    slug: 'transport',
    menu: 'Брендирование транспорта и ТО',
    title: 'Брендирование транспорта и ТО',
    ...guides.transport,
    image: '/projects/permperiod/1.jpg',
    projectSlugs: ['permperiod', 'ohara'],
  },
  {
    slug: 'razmesh',
    menu: 'Размещение рекламы',
    title: 'Размещение рекламы',
    ...guides.razmesh,
    image: '/projects/permperiod/3.jpg',
    projectSlugs: ['permperiod', 'sdvig', 'orbita'],
  },
  {
    slug: 'suveniry',
    menu: 'Сувенирное и наградное производство',
    title: 'Сувенирное и наградное производство',
    ...guides.suveniry,
    image: '/projects/harats/2.jpg',
    projectSlugs: ['listtea', 'takt'],
  },
  {
    slug: 'smb',
    menu: 'Малому и среднему бизнесу',
    title: 'Малому и среднему бизнесу',
    ...guides.smb,
    image: '/projects/orteka/2.jpg',
    projectSlugs: ['orteka', 'harats'],
  },
]

export const PROJECTS: Project[] = [
  {
    slug: 'may9',
    title: 'Арт-объект ко Дню Победы',
    client: 'Администрация г. Пермь',
    category: 'Арт-объекты',
    tags: ['Арт-объект', 'Оформление праздника', 'Монтаж'],
    cover: '/projects/may9/1.jpg',
    images: ['/projects/may9/1.jpg', '/projects/may9/2.jpg'],
    text: 'Спроектировали, изготовили и установили крупный арт-объект к 9 Мая: 12-метровая стена с георгиевской лентой стала центральной точкой праздничного оформления площади. Конструкция собрана на собственном производстве и смонтирована за 48 часов.',
  },
  {
    slug: 'sibur',
    title: 'Стела «СИБУР»',
    client: 'СИБУР',
    category: 'Промышленным предприятиям',
    tags: ['Стелла', 'Световые решения', 'Монтаж'],
    cover: '/projects/sibur/1.jpg',
    images: ['/projects/sibur/1.jpg', '/projects/sibur/2.jpg', '/projects/sibur/3.jpg'],
    text: 'Изготовили и установили световую стеллу для производственной площадки СИБУР. Конструкция с внутренней подсветкой и фирменной графикой заказчика стала навигационной доминантой территории.',
  },
  {
    slug: 'ohara',
    title: 'Оформление сети «Охара»',
    client: 'Охара',
    category: 'Торговым сетям',
    tags: ['Ритейл', 'Фасады', 'Интерьер'],
    cover: '/projects/ohara/1.jpg',
    images: ['/projects/ohara/1.jpg', '/projects/ohara/2.jpg', '/projects/ohara/3.jpg'],
    text: 'Комплексное оформление магазинов японской косметики в торговых центрах: фирменные красные фасады, объёмные логотипы, витринная графика и навигация. Единый стандарт качества для всей сети.',
  },
  {
    slug: 'permperiod',
    title: 'Брендирование транспорта «Пермский период»',
    client: 'Пермский период',
    category: 'Брендирование транспорта',
    tags: ['Транспорт', 'Оклейка автопарка'],
    cover: '/projects/permperiod/1.jpg',
    images: ['/projects/permperiod/1.jpg', '/projects/permperiod/2.jpg', '/projects/permperiod/3.jpg'],
    text: 'Оклейка городских автобусов и служебного транспорта к городскому марафону. Полный цикл: печать баннеров, оклейка, контроль качества на линии.',
  },
  {
    slug: 'krasnaya',
    title: 'Крышная установка «Красная машина»',
    client: 'Ледовая арена «Красная машина»',
    category: 'Вывески и крышные установки',
    tags: ['Крышная установка', 'Объёмные буквы', 'Высотный монтаж'],
    cover: '/projects/krasnaya/1.jpg',
    images: ['/projects/krasnaya/1.jpg', '/projects/krasnaya/2.jpg'],
    text: 'Изготовление и монтаж крупной крышной установки над ледовой ареной: объёмные буквы с контражурной подсветкой, усиленный каркас, высотные работы. Видна с расстояния в несколько километров.',
  },
  {
    slug: 'monetka',
    title: 'Оформление гипермаркета «Монетка»',
    client: 'Монетка',
    category: 'Торговым сетям',
    tags: ['Ритейл', 'Лайтбоксы', 'Навигация'],
    cover: '/projects/monetka/1.jpg',
    images: ['/projects/monetka/1.jpg', '/projects/monetka/2.jpg', '/projects/monetka/3.jpg'],
    text: 'Комплексное оформление торгового зала: световые короба отделов «Хлеб», «Колбасы», «Торты», информационные стенды для покупателей и персонала.',
  },
  {
    slug: 'blogers',
    title: 'Фестиваль «Блогеры России»',
    client: 'Федерация рекламы',
    category: 'Event и фотозоны',
    tags: ['Event', 'Фотозоны', 'Аренда конструкций'],
    cover: '/projects/blogers/1.jpg',
    images: ['/projects/blogers/1.jpg', '/projects/blogers/2.jpg'],
    text: 'Оформление городского фестиваля: сцены, шатры-брендированные конструкции, фотозоны и навигация площадки на 20 000 гостей. Проект собран и смонтирован за 5 дней.',
  },
  {
    slug: 'maxidom',
    title: 'Навигация гипермаркета «Максидом»',
    client: 'Максидом',
    category: 'Торговым сетям',
    tags: ['Ритейл', 'Навигация', 'Интерьерная печать'],
    cover: '/projects/maxidom/1.jpg',
    images: ['/projects/maxidom/1.jpg', '/projects/maxidom/2.jpg', '/projects/maxidom/3.jpg'],
    text: 'Произвели и смонтировали систему навигации гипермаркета: потолочные указатели, номера отделов, оформление кассовой зоны и сервисных зон.',
  },
  {
    slug: 'orteka',
    title: 'Фасад и вывески «Ортека»',
    client: 'Ортека',
    category: 'Торговым сетям',
    tags: ['Фасад', 'Вывески', 'Объёмные буквы'],
    cover: '/projects/orteka/1.jpg',
    images: ['/projects/orteka/1.jpg', '/projects/orteka/2.jpg', '/projects/orteka/3.jpg'],
    text: 'Оформление фасада сети салонов ортопедических изделий: объёмные буквы с подсветкой, фирменные элементы бренда, витринная графика.',
  },
  {
    slug: 'aviateh',
    title: 'Оформление Пермского авиатехникума',
    client: 'ПАТ им. А.Д. Швецова',
    category: 'Навигация и стенды',
    tags: ['Образование', 'Стелла', 'Интерьерная навигация'],
    cover: '/projects/aviateh/1.jpg',
    images: ['/projects/aviateh/1.jpg', '/projects/aviateh/2.jpg'],
    text: 'Комплексное информационное оформление учебного кампуса: входная стела с объёмными буквами, интерьерная навигация по корпусам, стенды и указатели кабинетов.',
  },
  {
    slug: 'goodlife',
    title: 'Навигация ЖК «Good Life»',
    client: 'ЖК Good Life',
    category: 'Застройщикам',
    tags: ['Жилые комплексы', 'Навигация', 'Неон'],
    cover: '/projects/goodlife/1.jpg',
    images: ['/projects/goodlife/1.jpg', '/projects/goodlife/2.jpg', '/projects/goodlife/3.jpg'],
    text: 'Дизайн и производство навигации для жилого комплекса: интерьерные указатели, неоновые акценты в холлах, кабинетные таблички.',
  },
  {
    slug: 'harats',
    title: 'Интерьерные решения «Харатс»',
    client: 'Харатс',
    category: 'Малому и среднему бизнесу',
    tags: ['HoReCa', 'Световые короба', 'Интерьер'],
    cover: '/projects/harats/1.jpg',
    images: ['/projects/harats/1.jpg', '/projects/harats/2.jpg', '/projects/harats/3.jpg'],
    text: 'Комплексное оформление интерьера паба: световые короба, меню-экраны, навигация и декоративные элементы.',
  },
  {
    slug: 'domschastya',
    title: 'Крышная установка «Дом счастья»',
    client: 'Дом счастья',
    category: 'Застройщикам',
    tags: ['Крышная установка', 'Объёмные буквы', 'Высотный монтаж'],
    cover: '/projects/domschastya/1.jpg',
    images: ['/projects/domschastya/1.jpg', '/projects/domschastya/2.jpg', '/projects/domschastya/3.jpg'],
    text: 'Изготовление и монтаж объёмных букв на крыше торгового центра. Высотные работы, усиление конструкции, подсветка.',
  },
  {
    slug: 'uralhim',
    title: 'Информационные стенды «Уралхим»',
    client: 'Уралхим',
    category: 'Промышленным предприятиям',
    tags: ['Стенды', 'Промышленность'],
    cover: '/projects/uralhim/1.jpg',
    images: ['/projects/uralhim/1.jpg', '/projects/uralhim/2.jpg'],
    text: 'Производство информационных стендов для производственных подразделений: стенды безопасности, стенды-книги, информационные доски.',
  },
  ...studioProjects,
  // These concepts reuse the original full-size artwork without changing the studio's curated sliders.
  {
    slug: 'forma',
    title: 'Каталог «Форма»',
    concept: true,
    client: 'Синяя Кружка Бренд',
    category: 'Концепт · Графический дизайн',
    tags: ['Обложка каталога', 'Типографика', 'Уличные афиши'],
    cover: '/brand/studio/poster.jpg',
    images: ['/brand/studio/prints.jpg'],
    text: 'На красной обложке «Формы» чёрная линия складывается в объёмный узел. Мы оставили название у верхнего края, чтобы его было видно, даже когда каталоги лежат стопкой внахлёст.\n\nДля улицы придумали пару афиш. На одной взгляд уходит вглубь синей спирали, на другой встречается с глазом на крупной фотографии. Серию объединяет одна строка крупного шрифта внизу.',
  },
  {
    slug: 'coffee',
    title: 'Линейка упаковки для кофейни',
    concept: true,
    client: 'Синяя Кружка Бренд',
    category: 'Концепт · Фирменный стиль',
    tags: ['Упаковка кофе', 'Бумажные стаканы', 'Керамика'],
    cover: '/brand/studio/identity.jpg',
    images: ['/brand/studio/mug.jpg'],
    text: 'Один знак встречает гостя на полке с кофе и снова появляется на стакане навынос. Для серебристой пачки мы сделали синюю этикетку с белой звёздочкой. На белом стакане поменяли цвета местами.\n\nНа керамической кружке фоном стал сам материал. Мы уменьшили белый знак и оставили вокруг него больше синего, чтобы рисунок целиком помещался на видимой стороне кружки.',
  },
  {
    slug: 'architecture',
    title: 'Архитектурная среда',
    concept: true,
    client: 'Синяя Кружка Бренд',
    category: 'Концепт · Навигация и вывески',
    tags: ['Поэтажная навигация', 'Графика на стенах', 'Панель-кронштейн'],
    cover: '/brand/studio/wayfinding.jpg',
    images: ['/brand/studio/sign.jpg'],
    text: 'На лестнице галереи номер этажа виден уже с нижней площадки. Чёрные цифры нанесли прямо на бетон. Стрелка повторяет наклон марша и ведёт взгляд к следующему пролёту.\n\nДля «Точки» вынесли название на двустороннюю вывеску поперёк фасада. Так её видно с обеих сторон улицы. Белые буквы на чёрном фоне хорошо читаются даже в тени деревьев.',
  },
]

export const COMPANY_ADDRESS = '614530, Пермский муниципальный округ, с. Фролы, ул. Садовая, д. 20а'

export const DEFAULT_CONTENT: SiteContent = {
  brand: { title: 'Реклама59', tagline: 'Рекламно-производственная компания' },
  home: {
    heroImage: '/projects/may9/2.jpg',
    heroImg1: '/projects/may9/1.jpg',
    heroImg2: '/projects/ohara/1.jpg',
    heroImg3: '/projects/blogers/1.jpg',
    kicker: 'Рекламно-производственная компания · Пермь',
    title: 'Дизайн. Печать. Монтаж. Производство.',
    subtitle:
      'Полный цикл производства рекламы: собственные печатные машины, фрезеровочные и лазерные станки, дизайн-студия и монтажные бригады. 16 лет на рынке.',
    cta: 'Заказать звонок',
    missionStats: [
      { value: '10+', label: 'география регионов присутствия проектов' },
      { value: '16', label: 'лет на рынке производства рекламы и визуальной информации' },
      { value: '80 000+', label: 'реализованных проектов' },
    ],
    marquee: ['вывески', 'стеллы', 'баннеры', 'брендирование', 'арт-объекты', 'печать', 'фотозоны', 'навигация'],
    featured: ['may9', 'sibur', 'ohara', 'krasnaya'],
    partners: ['СИБУР', 'Уралхим', 'Монетка', 'Максидом', 'Ортека', 'Харатс', 'Good Life', 'Дом счастья', 'Пермский период', 'ПЗСП', 'Охара', 'Красная машина'],
    bigword: 'Производство',
    badge: 'РЕКЛАМА59 · ПРОИЗВОДСТВО ПОЛНОГО ЦИКЛА · 16 ЛЕТ НА РЫНКЕ ·',
  },
  company: {
    heading: 'О компании',
    about:
      'В 2010 году Юрий и Татьяна Чертковы открыли в Перми семейное дело. Первый договор был на размещение рекламы в городском транспорте. Сегодня мы сами проектируем, печатаем, собираем и устанавливаем конструкции.\n\nНа производстве во Фролах дизайнер может проверить цвет на пробном оттиске, а инженер — собрать и испытать узел крепления ещё до выезда на объект.',
    historyHeading: 'История',
    history: [
      { year: '2010', text: 'В июле зарегистрировали ИП и начали искать офис в Перми. В октябре заключили первый договор на размещение рекламы в общественном транспорте.' },
      { year: '2014', text: 'Размещали рекламу в 80% автобусного парка Перми.' },
      { year: '2016', text: 'Купили первые печатные машины. Через год расширили парк оборудования и начали работать с федеральными сетями, среди них «Лэтуаль» и «Ортека».' },
      { year: '2021', text: 'Обновили оборудование. Выделили четыре команды для печати и рекламного производства, брендирования, размещения рекламы и выпуска сувениров.' },
      { year: '2023', text: 'Открыли студию дизайна и выделили инженерный отдел. Теперь макеты, чертежи и опытные образцы готовим вместе.' },
      { year: '2025', text: 'Вели проекты для федеральных торговых сетей сразу в шести регионах России.' },
      { year: '2026', text: 'За 16 лет выполнили более 80 000 проектов — от рекламы на автобусах до оформления промышленных предприятий.' },
    ],
    partnersHeading: 'С кем работали',
    partners: ['СИБУР', 'Уралхим', 'Монетка', 'Максидом', 'Ортека', 'Харатс', 'ЖК Good Life', 'Дом счастья', 'Пермский период', 'ПЗСП'],
    docsHeading: 'Документы',
    docs: [
      { name: 'Политика конфиденциальности' },
      { name: 'Сводная ведомость СОУТ за 2025 год · PDF' },
      { name: 'Реквизиты компании' },
    ],
    reqHeading: 'Реквизиты',
    requisites: [
      { label: 'Полное название', value: 'ООО «Реклама59»' },
      { label: 'ИНН', value: '5903121781' },
      { label: 'ОГРН', value: '1115903005340' },
      { label: 'Юридический адрес', value: COMPANY_ADDRESS },
    ],
    vacHeading: 'Вакансии',
    vacancies: [
      { title: 'Монтажник рекламных конструкций', text: 'Опыт работы с наружной рекламой приветствуется. Оплата: от 90 000 ₽.' },
      { title: 'Дизайнер', text: 'Владение Figma/Illustrator, портфолио обязательно. Оплата: от 70 000 ₽.' },
      { title: 'Менеджер по продажам', text: 'Опыт в B2B-продажах, грамотная речь. Оплата: оклад + процент.' },
    ],
  },
  production: {
    heading: 'Продукция',
    intro: 'Поставляем металлопрокат и изготавливаем рекламные конструкции на заказ.',
    riTitle: 'Виды конструкций',
    riText:
      'От эскиза до монтажа. Оформляем фасады, помогаем с навигацией и создаём объекты для городских пространств.',
    riImage: '/brand/signage/stele.jpg',
    metalTitle: 'Металлопрокат',
    metalText:
      'Выберите размеры и количество. Менеджер подтвердит цену, наличие и срок поставки.',
    metalImage: '/brand/metal/cover-steel.jpg',
    metalProducts: [
      'Сортовой прокат',
      'Трубы',
      'Сварочные материалы',
      'Листы ПВЛ',
    ],
  },
  career: {
    heading: 'Карьера',
    intro: 'Мы растём и постоянно ищем людей: производство, монтажные бригады, дизайн-студия, коммерческий отдел. Напишите нам — расскажем об открытых вакансиях и пригласим на экскурсию по производству.',
    items: [
      { title: 'Монтажник рекламных конструкций', text: 'Опыт работы с наружной рекламой приветствуется. Оплата: от 90 000 ₽.', applyUrl: '' },
      { title: 'Дизайнер', text: 'Владение Figma/Illustrator, портфолио обязательно. Оплата: от 70 000 ₽.', applyUrl: '' },
      { title: 'Менеджер по продажам', text: 'Опыт в B2B-продажах, грамотная речь. Оплата: оклад + процент.', applyUrl: '' },
      { title: 'Оператор широкоформатной печати', text: 'Обучим работе на оборудовании. Оплата: от 60 000 ₽.', applyUrl: '' },
      {
        title: 'Инженер-технолог',
        text: 'Проектировать конструкции для наружной и интерьерной рекламы, готовить чертежи для производства. Работа во Фролах, график 5/2.',
        applyUrl: 'https://perm.hh.ru/vacancy/140345432',
      },
    ],
  },
  articles: {
    heading: 'Пресс-центр',
    intro: 'Новости «Реклама59» и советы наших специалистов по оформлению фасадов, вывесок и городских пространств.',
    items: [
      { tag: 'Новости', date: '11 февраля 2026', title: 'Круглый стол «Требования к внешнему виду зданий и размещению вывесок»', text: 'Обсудили с городскими экспертами, как бизнесу оформлять фасады и не нарушать правила благоустройства Перми.' },
      { tag: 'Полезное', date: '9 февраля 2026', title: 'Требования к вывескам на «Гостевом маршруте»', text: 'Разбираем, какие вывески допустимы на центральных улицах и что нужно учесть при разработке дизайна.' },
      { tag: 'Полезное', date: '20 января 2026', title: 'Вывески на русском языке: пошаговый план для бизнеса', text: 'Как подготовить надписи, выбрать шрифт и оформить фасад в соответствии с требованиями.' },
      { tag: 'Новости', date: '25 октября 2024', title: '«Реклама59» — 14 лет!', text: 'Отмечаем день рождения компании и благодарим партнёров за доверие.' },
    ],
  },
  excursions: {
    heading: 'Бизнес-экскурсии',
    intro: 'Приглашаем в цеха «Реклама59». Посмотрите, как мы печатаем баннеры, режем акрил и собираем световые вывески.',
    points: [
      'Как устроены печатные машины, фрезеровочные и лазерные станки',
      'Как собираются объёмные буквы и световые короба',
      'Как дизайн-студия превращает идею в макет',
      'Живая дегустация: свежеотпечатанный баннер и выжженная лазером табличка',
    ],
    image: '/projects/maxidom/1.jpg',
    note: 'Проводим экскурсии для групп от 5 человек. Прогулка по производству занимает около полутора часов. Оставьте заявку, и мы свяжемся с вами, чтобы согласовать дату.',
  },
  contacts: {
    phone: '+7 (342) 214-82-00',
    email: 'zakaz@rpkreklama59.ru',
    address: COMPANY_ADDRESS,
    hours: 'Пн–Пт с 9:00 до 18:00',
    note: 'Бизнес-экскурсии по производству — по предварительной записи.',
  },
  form: {
    heading: 'Заказать звонок',
    note: 'Оставьте номер. Мы перезвоним в удобное для вас время и обсудим проект.',
    button: 'Отправить',
    success: 'Заявка отправлена. Мы свяжемся с вами!',
  },
  projects: {
    items: PROJECTS.map((p) => ({ title: p.title, category: p.category, client: p.client, text: p.text, cover: p.cover })),
  },
  ui: {},
}
