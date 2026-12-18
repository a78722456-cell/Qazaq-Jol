# Как подключить Qazaq Jol

Скопируйте **весь каталог `dist/embed/`** рядом со страницей сайта. Подключите обычный скрипт `./embed/qazaq-jol.js` один раз. Карта, SVG, CSS, задания и рекордер уже в нём. Внешние зависимости на странице, ключи и второй сервер не нужны. Оставьте файлы уведомлений и данных в каталоге. Типы для TypeScript находятся в `embed/index.d.ts`.

```html
<div id="journey" style="height:85dvh; min-height:480px"></div>
<script src="./embed/qazaq-jol.js"></script>
<script>
  const trip = window.QazaqJol.mount(document.getElementById('journey'), {
    locale: 'ru',
    panelSide: 'right',
    recordingMode: 'internal',
    showAppNavigation: false,
    maxScore: 2,
    onProgressChange(routes) { console.log(routes) },
    onLessonOpen(ctx) { console.log(ctx.taskId, ctx.expectedContent) }
  })
</script>
```

| Задача | Действие |
| --- | --- |
| Проверить автономно | Откройте готовый [пример](examples/plain.html) из распакованного проекта через локальный сервер в корне проекта. Для демо целиком запустите сервер из dist по [README](README.md). |
| Выбрать город | `trip.selectCity('astana')` открывает старт. Для начального города при создании передайте `initialCityId: 'atyrau'`. Без него видна страна. |
| Повторить клик по месту | `trip.selectStop('astana-03')` из обзора ведёт на `astana-01`. Переход к шагу 3 возможен после двух подготовок. |
| Запись виджета | Задайте `onAttempt`, который отправит Blob и вернёт Promise с результатом. Пример ниже. Без обработчика доступно самостоятельное прослушивание. |
| Собственный микрофон | Задайте `recordingMode: 'external'`. На речевой остановке вызовите `trip.beginExternalAttempt()`, затем `trip.showResult(result)` или `trip.cancelAttempt()`. |
| Получить прогресс | Подпишитесь на `onProgressChange`. Текущее состояние доступно через `trip.getContext()`. |
| Сменить страницу | Вызовите `trip.destroy()`. Для готовой обёртки внешнего режима вызовите `session.destroy()`. Повторное удаление допустимо. |

## Встроенная запись

Файл [examples/internal.js](examples/internal.js) использует [examples/adapter.js](examples/adapter.js). При переносе примеров сохраните их рядом. Для этого варианта оставьте контейнер и скрипт выше, а блок с вызовом mount замените следующим модулем. Значение `window.teamSpeechUrl` передаёт ваш сайт. Без него запись работает локально.

```html
<script type="module">
  import { installInternal } from './examples/internal.js'
  const trip = installInternal(document.getElementById('journey'), window.teamSpeechUrl, {
    showAppNavigation: false, panelSide: 'left',
    onRouteComplete(event) { console.log(event.routeId, event.status) }
  })
</script>
```

При собственной интеграции тот же обработчик можно передать в `mount` напрямую. Так устроена отправка без библиотек.

```js
function makeHandler(url) {
  return async function onAttempt({ audioBlob, ...metadata }, signal) {
    const body = new FormData()
    const extension = {'audio/webm':'webm','audio/ogg':'ogg','audio/mp4':'m4a','audio/wav':'wav'}
    const ext = extension[audioBlob.type.split(';')[0]] || 'bin'
    body.append('audio', audioBlob, 'attempt.' + ext)
    body.append('metadata', JSON.stringify(metadata))
    const response = await fetch(url, { method:'POST', body, signal })
    if (!response.ok) throw new Error('Ошибка проверки ' + response.status)
    return await response.json()
  }
}
// В параметрах mount можно указать onAttempt: makeHandler(window.teamSpeechUrl)
```

`metadata` включает `attemptId`, `attemptNumber`, `taskId`, `context`, `mimeType` и `durationMs`. Граница multipart формируется браузером. При другом ответе вашего сервера поменяйте единственную функцию `adaptResult` в адаптере. Секреты и доступ к сервису распознавания держите на сервере команды. Отправка происходит только после явного нажатия. При ошибке можно повторить отправку того же аудио с тем же ID. Учитывайте это при учёте попыток. Перезапись создаёт новый ID.

## Внешняя запись

Готовая обёртка [examples/external.js](examples/external.js) принимает вашу асинхронную функцию `recordAndCheck(attempt, signal)`. Она отвечает за разрешение, визуальную индикацию записи, остановку потока, запрос к серверу и возврат результата. При отмене закрывайте треки, таймеры и сетевой запрос по `signal`. Кнопка виджета вызовет эту функцию. Собственная кнопка сайта может вызвать `session.start()` после открытия урока. При отмене вызовите `session.cancel()`.

```js
import { installExternal } from './examples/external.js'
const session = installExternal(document.getElementById('journey'),
  (attempt, signal) => window.teamRecorder.recordAndCheck(attempt, signal),
  { showAppNavigation: false, onProgressChange: routes => console.log(routes) })
```

`window.teamRecorder` здесь обозначает интерфейс вашего существующего приложения. Вместо обёртки можно управлять попыткой вручную. Создайте **один** экземпляр на контейнер.

```js
const trip = QazaqJol.mount(document.getElementById('journey'), {
  recordingMode: 'external',
  onCancelRecording() { window.teamRecorder.stop() },
  async onRequestRecording(widget) {
    const attempt = widget.beginExternalAttempt()
    try {
      const result = await window.teamRecorder.recordAndCheck(attempt)
      if (widget.getContext().currentAttemptId !== attempt.attemptId) return
      if (!widget.showResult(result)) widget.cancelAttempt()
    } catch (error) {
      if (widget.getContext().currentAttemptId === attempt.attemptId) {
        widget.cancelAttempt()
        throw error
      }
    }
  }
})
```

Без `onRequestRecording` собственную кнопку показывает родитель. `beginExternalAttempt` доступен только при открытом речевом задании и отсутствии активной попытки, иначе выдаёт `NOT_READY`. Возвращаются `attemptId`, `attemptNumber`, `taskId` и зафиксированный `context`. Виджет во внешнем режиме не запрашивает микрофон. Если переход требует подтверждения, дождитесь решения пользователя. При принудительном размонтировании остановите также свою аппаратуру.

## Формат результата

Ниже тестовый пример. Верните реальные ID из полученной попытки и её контекста. Результат поступает через Promise обработчика во внутреннем режиме или через `showResult` во внешнем.

```json
{
  "cityId": "astana", "routeId": "astana-walk", "stopId": "astana-03",
  "taskId": "route-library", "attemptId": "example-001",
  "transcript": "Мектептен шық. Тура жүр. Қиылыста оңға бұрыл. Кітапханаға дейін бар.",
  "scores": {"completion": 1, "coherence": 2, "vocabulary": 2},
  "feedback": {
    "kind": "missing_landmark",
    "quote": "Тура жүр. Қиылыста оңға бұрыл.",
    "tip": "Перед поворотом упомяни, что проходишь до парка.",
    "highlightIds": ["park"]
  }
}
```

Поля scores — выполнение задачи, связность и уместность слов. Все три ключа обязательны. Допустимы целые от 0 до `maxScore` включительно (по умолчанию 2) и `null` для недоступного критерия. Нужны непустые расшифровка, категория и совет. Подсветка требует единственного точного фрагмента по границам слов. При сомнении передавайте `quote: null`. Для перепутанного порядка используйте `wrong_order`, дословный фрагмент и `["park","crossroad"]`. Допустимые ID относятся к рисунку урока.

| Город и маршрут | Урок версии 1 | ID подсветки |
| --- | --- | --- |
| Атырау, `atyrau-walk` | `lost-backpack` | star, book, notebook |
| Астана, `astana-walk` | `route-library` | school, park, crossroad, library |
| Алматы, `almaty-walk` | `morning-story` | wake, wash, eat, go |

Просроченный или чужой ответ отклоняется. При неправильной структуре данных возможна ошибка `INVALID_RESULT`. Обрабатывайте исключение и освобождайте только текущую попытку. Неизвестные объекты подсветки отбрасываются, неизвестная категория выводится обычным советом. Интерфейс экранирует пользовательский текст. Канонические критерии, порядок и содержание задания берите на сервере по `taskId` и `taskVersion`. Клики по объектам не доказывают, что ученик назвал их в речи.

## Состояние и события

- `showCountry()` открывает страну. `startRoute()` и `resumeRoute()` вызываются из стартовой карточки. Первый метод начинает заново с сохранением достижений, второй возвращает на сохранённый шаг. Если переход запрещён, сверяйтесь с контекстом. Возврат `true` от выбора означает обработанный запрос, который также может показать подсказку.
- `getContext()` возвращает копию идентификаторов, задания, `promptKk`, `promptRu`, `criteria`, `expectedContent`, `sceneState`, `practiceMode`, вида карты, состояния перехода и прогресса. Для утра сравните `sceneState.order` с `expectedContent.order`. Без выбранного города идентификаторы пусты. Контекст попытки фиксирует состояние сцены на момент начала записи.
- `onCityChange({cityId,previousCityId,reason})` отражает выбор, `onRouteRedirect({fromStopId,toStopId,reason})` — возврат к началу, `onLessonOpen(context)` — открытие упражнения. `onProgressChange(routes)` отдаёт копию по ID маршрута. `position` и `visited` нумеруются с нуля, в `steps` возможны null, done и skipped. `onRouteComplete({cityId,routeId,status})` приходит при явном завершении. Статусы `checked` и `self` различают проверку и самостоятельную практику.
- Для независимых сохранений задайте разные обезличенные `profileKey`. По умолчанию все экземпляры одного адреса используют профиль local при последующем запуске. В хранилище остаются шаги, настройки, дни по времени Алматы, счётчик и порядок картинок. Аудио, расшифровки и ключи туда не пишутся.
- `panelSide` принимает left или right. `showAppNavigation: false` скрывает общий логотип и нижние вкладки. `brandName` меняет название при включённой навигации. Поддерживается интерфейс ru с заданиями на казахском. Контейнеру задайте явную высоту. Shadow DOM отделяет стили от страницы.

## React, Next.js и предыдущая версия

Смотрите [ReactExample.tsx](examples/ReactExample.tsx). Используйте компонент в клиентском дереве, передайте `src` с реальным URL скрипта и стабильный `options` через useMemo. При копировании компонента измените его import type на путь к `embed/index.d.ts` без расширения. Карта монтируется в ref после загрузки и удаляется при очистке useEffect. Пример StrictMode находится в `tests/strict.tsx`.

Глобальный объект `window.QazaqTasks` создаётся лишь при его отсутствии. Для старых страниц остаются `listTasks()` и `mount(element, options)` с `initialTaskId` и `openTask(taskId)`. Чтобы перейти на карту, замените точку входа на `window.QazaqJol.mount` и выбирайте город по таблице выше через `initialCityId` или `selectCity`. Используйте ID города без окончания -walk. Существующий рекордер подключайте через внешний режим. Подготовленные разборы находятся на отдельной странице.

## Проверка и расширение

Локальные тесты `npm run test:media` и `npm run test:browser` после подготовки Chromium по [инструкции](TESTS.md) проверяют обе интеграции на тестовых данных. Они не выполняют распознавание. Для добавления города создайте запись `city(...)` в `src/data/routes.ts` с уникальным ID, источниками, координатами и тремя точками. Задайте две подготовки и speech, свяжите их с уроком в `src/speech/tasks.js`. Укажите иллюстрации в `src/scenes/art.ts` и оформление в `walk.ts`. При новом типе задания расширьте контроллер сцены, подсветку и серверные критерии. Обновите тесты каталога и атрибуцию, затем пересоберите.
