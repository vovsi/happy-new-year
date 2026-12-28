(function () {
  'use strict';
  const NY = (window.NY = window.NY || {});

  const en = (one, many) => n => (n === 1 ? one : many);
  const ru = (...forms) => n => NY.plural(n, forms);

  // Strings are looked up by data-i18n (text) and data-i18n-title (tooltip) in index.html
  NY.LANGS = {
    en: {
      title: 'New Year Countdown',
      left: year => `Time left until New Year ${year}`,
      happy: year => `Happy New Year ${year}!`,
      greeting: 'Happy New Year!',
      days: en('day', 'days'),
      hours: en('hour', 'hours'),
      minutes: en('minute', 'minutes'),
      seconds: en('second', 'seconds'),
      hintSound: 'Click anywhere to turn on the sound',
      hintMusic: 'Click anywhere to turn on the music',
      sound: 'Sound',
      settings: 'Settings',
      language: 'Language',
      auto: 'Next New Year (automatic)',
      target: 'Start date and time',
      duration: 'Fireworks and music, minutes',
      volume: 'Volume',
      eco: 'Eco mode: no animation, music stays',
      apply: 'Apply',
      test: 'Test: in 10 sec',
      stop: 'Stop the celebration',
      viaUrl: 'Via the address bar:',
      or: 'or',
    },
    ru: {
      title: 'Обратный отсчёт до Нового года',
      left: year => `До Нового ${year} года осталось`,
      happy: year => `С Новым ${year} годом!`,
      greeting: 'С Новым Годом!',
      days: ru('день', 'дня', 'дней'),
      hours: ru('час', 'часа', 'часов'),
      minutes: ru('минута', 'минуты', 'минут'),
      seconds: ru('секунда', 'секунды', 'секунд'),
      hintSound: 'Нажмите в любом месте, чтобы включить звук',
      hintMusic: 'Нажмите в любом месте, чтобы включить музыку',
      sound: 'Звук',
      settings: 'Настройки',
      language: 'Язык',
      auto: 'Ближайший Новый год (автоматически)',
      target: 'Дата и время старта',
      duration: 'Салют и музыка, минут',
      volume: 'Громкость',
      eco: 'Экономный режим: без анимаций, музыка остаётся',
      apply: 'Применить',
      test: 'Тест: через 10 сек',
      stop: 'Остановить праздник',
      viaUrl: 'Через адресную строку:',
      or: 'или',
    },
  };
})();
