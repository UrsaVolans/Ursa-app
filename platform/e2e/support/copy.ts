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
