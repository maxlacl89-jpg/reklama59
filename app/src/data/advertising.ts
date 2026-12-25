export const constructionTypes = [
  {
    slug: 'sign', group: 'facade', title: 'Вывески', photo: '/brand/signage/sign.jpg',
    text: 'Объёмные буквы над входом или двусторонняя вывеска поперёк фасада. Учтём, откуда к вам идут посетители.',
  },
  {
    slug: 'pylon', group: 'city', title: 'Пилоны', photo: '/brand/signage/pylon.jpg',
    text: 'Вертикальный указатель у въезда или на развилке. Разместим на нём номера корпусов, схему территории и стрелки.',
  },
  {
    slug: 'art', group: 'event', title: 'Арт-объекты', photo: '/brand/signage/art.jpg',
    text: 'Объёмные инсталляции для фестивалей, выставок и городских площадей. Продумаем, как объект выглядит с разных точек.',
  },
  {
    slug: 'light', group: 'facade', title: 'Световые панели и короба', photo: '/brand/signage/light.jpg',
    text: 'Тонкая панель для витрины или световой короб на фасаде. Для сезонных акций предусмотрим смену изображения.',
  },
  {
    slug: 'stele', group: 'city', title: 'Стелы', photo: '/brand/signage/stele.jpg',
    text: 'Высокая конструкция с названием и знаком компании. Помогает увидеть въезд издалека, в том числе в тёмное время суток.',
  },
  {
    slug: 'photozone', group: 'event', title: 'Фотозоны', photo: '/brand/signage/photozone.jpg',
    text: 'Фон, свет и объёмные элементы для фотографий гостей. Заранее проверим, как в кадр попадут люди и логотипы партнёров.',
  },
  {
    slug: 'banner', group: 'facade', title: 'Баннеры', photo: '/brand/signage/banner.jpg',
    text: 'Печатаем полотна для фасадов и ограждений. Подбираем материал и крепления под размер конструкции и место установки.',
  },
  {
    slug: 'forms', group: 'city', title: 'Малые архитектурные формы', photo: '/brand/signage/forms.jpg',
    text: 'Скамейки, кашпо и другие элементы благоустройства. Согласуем габариты, материалы и отделку с проектом территории.',
  },
  {
    slug: 'column', group: 'event', title: 'Афишные тумбы', photo: '/brand/signage/column.jpg',
    text: 'Отдельно стоящие конструкции для афиш и анонсов. На круглой поверхности можно разместить несколько плакатов по ходу движения людей.',
  },
] as const

export const constructionKey = (item: { slug: string }, part: 'photo' | 'title' | 'text') =>
  item.slug === 'stele' && part === 'photo' ? 'site.content.production.riImage' : 'site.advertising.' + item.slug + '.' + part
