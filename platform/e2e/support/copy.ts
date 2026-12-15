// Central table of visible UI copy and seeded entity titles used by screen tests.
// Values stay in Russian until #435 translates the interface; updating this table updates all migrated tests.
export const copy = {
  login: {
    passwordPlaceholder: "Пароль",
    submit: "Войти",
    wrongPassword: "Пароль не подошёл.",
    tooManyAttempts: "Слишком много попыток. Подожди 15 минут.",
  },
  nav: {
    label: "Разделы",
    today: "Сегодня",
    projects: "Проекты",
    spheres: "Сферы",
    menu: "Меню",
    feedbackButton: "Идея или баг",
  },
  common: {
    back: "Назад",
    close: "Закрыть",
    save: "Сохранить",
    done: "Готово",
    cancel: "Отмена",
    delete: "Удалить",
    restore: "Вернуть",
    more: "Ещё",
  },
  parts: {
    evening: "Вечер",
  },
  spheres: {
    addButton: "Добавить сферу",
  },
  menu: {
    title: "Меню",
    habits: "Привычки",
    inbox: "Входящие",
  },
  habits: {
    allTitle: "Все привычки",
  },
  inbox: {
    title: "Входящие",
  },
  diary: {
    title: "Дневник",
  },
  settings: {
    openButton: "Настройки",
    title: "Настройки",
    themeA: "Тема A",
    themeD: "Тема D",
    disabledThemePattern: /^Тема [BC]$/,
    recordsPattern: /Записей: \d+/,
    noBackupYet: "Последний бэкап: ещё не было",
    downloadAll: "Скачать всё",
    agents: {
      disconnectButton: (name: string) => `Отключить: ${name}`,
      disconnectConfirm: "Отключить",
      disconnectedToast: "Агент отключён",
    },
  },
  variants: {
    taskNotes: {
      group: "Заметки в делах",
      tab: "Как сейчас",
      show: "А · сразу",
      icon: "Б · значок",
      noteButton: "Заметка",
    },
  },
  feedback: {
    title: "Идея или баг",
    bug: "Баг",
    idea: "Идея",
    shortLabel: "Коротко",
    detailsLabel: "Подробнее",
    send: "Отправить",
  },
  oauth: {
    connect: "Подключить",
    connectHeading: (client: string) => `${client} хочет подключиться к Урсе`,
    readOnlyPattern: /Только читать/,
    readWritePattern: /Читать и менять/,
  },
  seed: {
    spheres: {
      family: "Семья и друзья",
      partner: "Партнёр",
      career: "Карьера",
      finance: "Финансы",
      health: "Здоровье",
      home: "Дом",
      leisure: "Досуг и творчество",
      growth: "Личностный рост",
    },
    projects: {
      garden: "Огород на балконе",
      course: "Курс акварели",
    },
    tasks: {
      waterSeedlings: "Полить рассаду",
      waterSeedlingsNote: "Сверить полив с https://example.com/garden",
      waterSeedlingsNoteSnippet: "Сверить полив",
      callFriend: "Позвонить другу",
      payBill: "Оплатить счёт за свет",
      tidyShelf: "Разобрать полку",
      ideaLamp: "Идея: купить лампу для рассады",
    },
    habits: {
      water: "Вода",
      walk: "Прогулка",
      noSugar: "Без сладкого",
    },
  },
} as const;
