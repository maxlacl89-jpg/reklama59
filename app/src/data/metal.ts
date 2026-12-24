// Прайс и типоразмеры из /product/metalloprokat/.
// Артикулы поставщика повторяются. Для связей в CMS и заявках используем slug и код исполнения.
export const availability = { ready: 'В наличии', wait: 'Ожидается', order: 'Под заказ' }
export type Stock = keyof typeof availability
export type Option = {
  code: string
  size: string
  price: number
  stock: Stock
  hidden?: boolean
  steel?: string
  standard?: string
  finish?: string
}
export type Metal = {
  slug: string
  title: string
  group: number | string
  article?: string
  description: string
  dimension: string
  unit: 'т' | 'м²' | 'кг' | 'м' | 'шт.' | 'уп.' | ''
  from?: boolean
  options: Option[]
}

function bar(size: string, price: number, stock: Stock, grade: number, standard: string, finish?: string): Option {
  return { code: size.replace(/×/g, 'x').replace(',', '_'), size, price, stock, steel: 'AISI ' + grade, standard, finish }
}
function single(size: string, price: number, stock: Stock, steel?: string): Option {
  return { code: 'base', size, price, stock, steel }
}

export const metals: Metal[] = [
  {
    slug: 'round', group: 0, article: '234567', title: 'Круг нержавеющий',
    description: 'Калиброванный пруток круглого сечения. Из него вытачивают оси, втулки и крепёж для оборудования.',
    dimension: 'Диаметр × длина, мм', unit: 'т',
    options: [
      bar('4×150', 94500, 'wait', 304, '103-76'),
      bar('5×150', 94500, 'order', 304, '4405-75'),
      bar('5,5×150', 94900, 'ready', 321, '4405-75'),
      bar('5,5×200', 96900, 'ready', 321, '103-76'),
    ],
  },
  {
    slug: 'strip', group: 0, article: '2345678', title: 'Полоса нержавеющая',
    description: 'Плоский прокат толщиной 4 мм для соединительных пластин, скоб и декоративной отделки.',
    dimension: 'Длина × ширина, мм', unit: 'т',
    options: [
      bar('150×2', 81500, 'ready', 321, '4405-75'),
      bar('150×3', 81500, 'ready', 321, '4405-75'),
      bar('200×2', 84500, 'ready', 304, '4405-75'),
      bar('200×3', 84500, 'ready', 304, '4405-75'),
      bar('250×3', 82500, 'ready', 304, '103-76'),
    ],
  },
  {
    slug: 'square', group: 0, article: '2345678', title: 'Квадрат нержавеющий',
    description: 'Пруток квадратного сечения для изготовления деталей, опор и элементов ограждений.',
    dimension: 'Длина, мм', unit: 'т',
    options: [
      bar('150', 85400, 'ready', 304, '1133-71', 'Кованый'),
      bar('200', 86400, 'ready', 304, '2591-88', 'Горячекатаный'),
      bar('250', 88700, 'ready', 321, '2591-88', 'Горячекатаный'),
    ],
  },
  {
    slug: 'profile', group: 1, article: '234567', title: 'Труба профильная электросварная',
    description: 'Полый профиль из нержавеющей стали. Плоские грани удобны для сборки рам и каркасов торгового оборудования.',
    dimension: 'Типоразмер по каталогу, мм', unit: 'т',
    options: [
      bar('4×1', 190000, 'ready', 304, '103-76'),
      bar('4×1,5', 190100, 'wait', 304, '103-76'),
      bar('4×8', 193100, 'order', 304, '103-76'),
      bar('5×1', 192000, 'ready', 304, '103-76'),
      bar('5×1,5', 192800, 'ready', 304, '103-76'),
    ],
  },
  {
    slug: 'seamless', group: 1, title: 'Труба круглая бесшовная',
    description: 'Круглая труба без продольного сварного шва для изготовления узлов машин и промышленного оборудования.',
    dimension: 'Диаметр × стенка, мм', unit: 'т',
    options: [
      bar('4×1', 120000, 'ready', 321, '103-76'),
      bar('4×1,5', 120500, 'ready', 321, '4405-75'),
      bar('5×1', 122500, 'ready', 304, '4405-75'),
      bar('5×1,5', 122800, 'wait', 321, '4405-75'),
      bar('5,5×1', 124500, 'wait', 321, '103-76'),
      bar('5,5×1,5', 125800, 'wait', 321, '4405-75'),
    ],
  },
  {
    slug: 'welded', group: 1, article: '123456', title: 'Труба круглая электросварная',
    description: 'Круглая нержавеющая труба с продольным швом для стоек, поручней и каркасов. Толщину стенки уточним при подборе.',
    dimension: 'Типоразмер по каталогу, мм', unit: 'т',
    options: [
      bar('4×1', 170500, 'wait', 304, '103-76'),
      bar('4×1,5', 170500, 'ready', 321, '103-76'),
      bar('4×8', 179500, 'ready', 321, '4405-75'),
      bar('5×1', 180500, 'wait', 304, '103-76'),
      bar('5×1,5', 180500, 'order', 321, '103-76'),
      bar('5×8', 189500, 'ready', 321, '4405-75'),
    ],
  },
  {
    slug: 'wire', group: 2, title: 'Проволока сварочная нержавеющая',
    description: 'Самозащитная порошковая проволока для однопроходной полуавтоматической сварки. Производство — Россия.',
    dimension: 'Диаметр, мм', unit: '', from: true, options: [single('1,2', 10500, 'wait')],
  },
  {
    slug: 'patro', group: 2, title: 'Паста травильная Patro',
    description: 'Паста для обработки поверхности нержавеющей стали в зоне сварного шва. Производство — Китай.',
    dimension: '', unit: '', options: [single('', 5090, 'ready')],
  },
  {
    slug: 'electrodes', group: 2, title: 'Электроды нержавеющие',
    description: 'Электроды для сварки сталей 03Х18Н11 и 06Х18Н11, в том числе для вертикальных швов. Производство — Россия.',
    dimension: '', unit: '', from: true, options: [single('', 3400, 'ready')],
  },
  {
    slug: 'pvl515', group: 3, article: '4325123', title: 'Лист ПВЛ 515',
    description: 'Просечно-вытяжной лист из оцинкованной горячекатаной стали. Толщина 2 мм, масса листа 49 кг.',
    dimension: 'Длина × ширина, мм', unit: 'м²', from: true, options: [single('2000×1000', 870, 'order', 'Ст7')],
  },
  {
    slug: 'pvl408', group: 3, article: '920', title: 'Лист ПВЛ 408',
    description: 'Горячекатаный просечно-вытяжной лист с чечевичным рифлением. Толщина 3 мм, масса листа 61 кг.',
    dimension: 'Длина × ширина, мм', unit: 'м²', from: true, options: [single('2500×1250', 920, 'ready', 'Ст10')],
  },
  {
    slug: 'pvl407', group: 3, article: '3245678', title: 'Лист ПВЛ 407',
    description: 'Холоднокатаный просечно-вытяжной лист с ромбическим рифлением. Толщина 5 мм, масса листа 33 кг.',
    dimension: 'Длина × ширина, мм', unit: 'м²', from: true, options: [single('2500×1250', 770, 'ready', 'Ст13')],
  },
]
export const metalKey = (slug: string) => 'site.production.metal.' + slug + '.'
