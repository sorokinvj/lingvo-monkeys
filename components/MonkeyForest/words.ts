export type ForestWord = {
  en: string;
  ru: string;
  example: string;
};

export type MonkeyProfile = {
  name: string;
  fur: number;
  words: ForestWord[];
};

// Each monkey teaches its own little set of words, one per click.
export const MONKEYS: MonkeyProfile[] = [
  {
    name: 'Бубу',
    fur: 0x7a4a2a,
    words: [
      { en: 'banana', ru: 'банан', example: 'I would trade my tail for a banana.' },
      { en: 'tree', ru: 'дерево', example: 'This tree is my favourite bed.' },
      { en: 'jump', ru: 'прыгать', example: 'Watch me jump to the next vine!' },
    ],
  },
  {
    name: 'Коко',
    fur: 0x5b3a22,
    words: [
      { en: 'vine', ru: 'лиана', example: 'Hold the vine with both hands.' },
      { en: 'swing', ru: 'раскачиваться', example: 'We swing from morning till night.' },
      { en: 'wind', ru: 'ветер', example: 'The wind is singing in the leaves.' },
    ],
  },
  {
    name: 'Мими',
    fur: 0x8b5a33,
    words: [
      { en: 'leaf', ru: 'лист', example: 'A leaf fell right on my nose.' },
      { en: 'listen', ru: 'слушать', example: 'Listen to the forest before you speak.' },
      { en: 'brave', ru: 'смелый', example: 'Only brave monkeys climb that high.' },
    ],
  },
  {
    name: 'Чичи',
    fur: 0x6b4226,
    words: [
      { en: 'friend', ru: 'друг', example: 'A friend shares the last banana.' },
      { en: 'hungry', ru: 'голодный', example: 'I am always a little hungry.' },
      { en: 'laugh', ru: 'смеяться', example: 'Monkeys laugh louder than parrots.' },
    ],
  },
  {
    name: 'Лулу',
    fur: 0x9a6b3f,
    words: [
      { en: 'firefly', ru: 'светлячок', example: 'At night every firefly is a tiny lamp.' },
      { en: 'quiet', ru: 'тихий', example: 'Be quiet, the owl is sleeping.' },
      { en: 'dream', ru: 'мечта', example: 'My dream is a forest made of bananas.' },
    ],
  },
  {
    name: 'Зузу',
    fur: 0x4e3019,
    words: [
      { en: 'climb', ru: 'карабкаться', example: 'I climb faster than you can blink.' },
      { en: 'river', ru: 'река', example: 'The river sounds like soft applause.' },
      { en: 'curious', ru: 'любопытный', example: 'Curious monkeys learn the most words.' },
    ],
  },
];
