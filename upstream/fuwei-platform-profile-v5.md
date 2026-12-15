# Серия Fuwei Xie `platform_profile` для `huawei-wmi`: статус и вклад по DRA-XX

Дата: 2026-12-14. Контекст: наша независимая серия `huawei-wmi` v9
(`upstream/linux-pdx86/v9-*`) исключает `platform_profile` в пользу серии
Fuwei Xie. Цель заметки — зафиксировать проверенный по первоисточникам статус
серии Fuwei, отделить его от наших локальных фактов и определить, что владелец
DRA-XX может реально полезного сделать, не дублируя реализацию.
Источники — только переписка в `lore.kernel.org` и код `pdx86/for-next`.

## Главный вывод

Последняя версия серии Fuwei — **v5 от 01.12.2026** (3 патча). Версии v6 на
01.12–14.12.2026 нет, в `pdx86/for-next` (`08682ae9f796`) серия ещё не слита,
замечаний от мейнтейнеров (Ilpo Järvinen, Hans de Goede, Armin Wolf) к v5 на
lore нет. Наш тест v5 на DRA-XX и проблема принудительного EC mode `3`
**подтверждены опубликованным письмом** Denis от 12.12.2026 к патчу 3/3, но
ответа Fuwei на него и исправления в новой версии пока нет.

## 1. Проверенный статус серии Fuwei

- [PATCH v5 0/3 (cover letter)](https://lore.kernel.org/all/C155DF63B372E25F+20261201144116.357623-1-12313607@mail.sustech.edu.cn/):
  база `c339f4010dea`, 3 патча (`huawei-wmi.c` +488/−317 строк):
  1. [bind hotkeys and key data on the WMI bus](https://lore.kernel.org/all/E4E0F351D1F1A8DC+20261201144116.357623-2-12313607@mail.sustech.edu.cn/)
     — отдельные WMI-драйверы для event GUID и key-data GUID (`0x80` читает
     scancode через notifier на том же WMI mapper), `.min_event_size = sizeof(__le32)`,
     input-устройства остаются под `huawei_pdev`. Есть
     `Tested-by: Eren Özen # MateBook 16 CREM-WXX9`.
  2. [use the bound HWMI device for laptop controls](https://lore.kernel.org/all/BA85C2E4CD4EBB8F+20261201144116.357623-3-12313607@mail.sustech.edu.cn/)
     — привязка HWMI method GUID к `wmi_driver`, переход на `wmidev_invoke_method()`,
     перенос battery / Fn Lock / LED на время жизни привязки. Тег `Tested-by`
     отложен автором до rebase после серии Eren по `\SBCM`.
  3. [expose native firmware power profiles](https://lore.kernel.org/all/2475762904251974+20261201144116.357623-4-12313607@mail.sustech.edu.cn/)
     — регистрация `platform_profile` (`balanced`, `performance`) при наличии
     ACPI-методов `\GTUB` (`0x0e04`) и `\STUB` (`0x0f04`). Чтение кэшируется;
     события `0x2a0`, `0x2a1`, `0x2a5`, `0x2a6` перечитывают `\GTUB` под мьютексом;
     `resume` на method-устройстве перечитывает `\GTUB` (на CREM-WXX9 прошивка
     сбрасывает Turbo во время s2idle без события).
- Блокер для rebase: патч Eren [«Set battery charge thresholds through \SBCM»](https://lore.kernel.org/all/20261112-huawei-wmi-charge-mode-v1-1-89974ab1e859@protonmail.com/)
  ([пинг от 02.12.2026](https://lore.kernel.org/all/rHLpQpoXra-MOXt8YTeO3MnrlzC_7i3yQsP2cpqcX9We-1ncgcBUqMZPB2rzqOtuvN9GF_qIyWdxlI27FKvwvPrXPGQ4AeTLd964KQTYmKA=@protonmail.com/))
  всё ещё не принят в `for-next`; Fuwei писал, что сделает rebase после его принятия.
- Уже протестированные машины:
  - HONOR MagicBook Pro 14 2025 (`FMB-P`): [Tested-by Zheng Shuyang для v3](https://lore.kernel.org/all/20261125015046.23870-1-yhshzh0@gmail.com/)
    и [Tested-by René Fritz для v5](https://lore.kernel.org/all/EXdzov-6TNKTInoS2KjQ8Q@colorcube.de/)
    (в т.ч. замечание, что debugfs `call` в 2/3 теперь печатает один плоский буфер).
  - HUAWEI MateBook 16 (`CREM-WXX9`): [отчёт Eren по v4](https://lore.kernel.org/all/Lctt9fo-NsAMla3nd_ry-cvQMz3Wpihli4EPJZgRd3mbK7TZIOmd7Nx6H-dC9C0kT5NU0QaNOdNi8LfG7ZGDQUDT4bnteKs5ooIT_piOFYU=@protonmail.com/)
    и правки событий/resume в 3/3.
  - HONOR MagicBook Pro 16 (`DRA-XX`): [наш отчёт по v5 от 12.12.2026](https://lore.kernel.org/all/e41a20c878ae9606acf35be9b9b4c7ed@vivaldi.net/)
    (без тега `Tested-by` в сообщении).

## 2. Что подтверждается переписью по DRA-XX, а что нет

Подтверждено [письмом Denis от 12.12.2026](https://lore.kernel.org/all/e41a20c878ae9606acf35be9b9b4c7ed@vivaldi.net/):

- v5 тестировалась на `DRA-XX` с адаптацией только под старый WMI API ядра
  Ubuntu 7.0 (`length` / `min_event_size`, с явными проверками длины); код
  профилей не менялся.
- Регистрация `\GTUB`/`\STUB` дала `balanced performance`; чтение и запись
  профиля работали; battery, Fn Lock и ввод `huawei-wmi` работали.
- `Fn+P` переключал `balanced → performance → balanced`.
- В отличие от `CREM-WXX9`, на `DRA-XX` режим `performance` **сохранялся** при
  s2idle suspend/resume.
- Принудительный EC mode `3` (через отдельный инструментированный модуль):
  EC принял режим `3`, следующее чтение вернуло `3`, а после перезагрузки
  модуля начальное чтение в v5 вернуло `-ENODATA` (`state > 1` в
  `huawei_wmi_read_profile()`), из-за чего `platform_profile` вообще не
  зарегистрировался. В письме явно оговорено, что на этой модели без NVIDIA
  обычный `Fn+P` режим `3` вряд ли включает, поэтому это проверка устойчивости,
  а не доказательство штатного сбоя.
- Мы отказались от конкурирующего патча `platform_profile` и пообещали
  перебазировать остальную работу на интерфейс шины/reply Fuwei, если v5
  войдёт первой (предложение прислал [Eren в треде нашей v1](https://lore.kernel.org/all/Gu_DmyqhmfnERRuJ2SwNCaHUwZW03BUB62Gn1RizLNuCQgYphLDCkvq82MSnOSpL1IZbPe3uRBqs7DxGE1IfRDO9INw6LbSw6h1vW94V9Fs=@protonmail.com/)).

НЕ подтверждено перепиской (остаётся только в наших локальных материалах):

- Точный смысл режима EC `3` на `DRA-XX` (в письме он не расшифровывается).
- Сборка v5 без compatibility-правок на чистом mainline 7.3+ именно на `DRA-XX`.
- Реакция Fuwei на отчёт о mode `3`: ответа или признания проблемы на lore нет.

## 3. Реальный полезный вклад владельца DRA-XX (без дублирования кода)

1. **`Tested-by` для DRA-XX на будущей v6 / rebased-версии.**
   Для `DRA-XX` тега `Tested-by` у серии ещё нет (в v5 он есть для `FMB-P` и
   `CREM-WXX9`). Повторно слать отчёт на уже отправленную v5 не нужно; имеет
   смысл дождаться v6 (или rebase поверх принятого `\SBCM`) и прогнать тот же
   набор: get/set, `Fn+P`, поведение при отключении/подключении AC, s2idle
   (на `DRA-XX` профиль сохраняется, поэтому стоит проверить, что новый
   `huawei_wmi_resume()` не создаёт лишних уведомлений или отката) и unload/reload.
2. **Повторная проверка EC mode `3`, если Fuwei изменит обработку.**
   Владелец `DRA-XX` — единственный участник треда, воспроизведший отказ
   регистрации `platform_profile` на реальном железе. Проверка исправления
   именно на этом сценарии (плюс контроль, что штатный `Fn+P` не сломался) —
   конкретный вклад, не требующий от нас писать собственный патч.
3. **Синхронизация с нашей серией v9 (главный технический риск).**
   Патчи 1/3–2/3 Fuwei полностью перестраивают probe/remove и переносят
   input, LED, Fn Lock и battery на WMI-шину. Наша v9 основана на старой
   структуре `for-next`: патч `0001` (перестановка probe/cleanup), `0002`
   (тачпад `0x283`/`0x2a3`), `0003` (LED + `stop_timeout`) и `0004` (`Fn+R`)
   при принятии v5 первой потребуют переноса на новую архитектуру
   (`huawei_wmi_method_probe`, `huawei_wmi_input_notify`, `huawei_wmi_keymap`),
   а сам prep-патч `0001` может потерять смысл. Пока Fuwei v5 не в `for-next`,
   дублировать её реализацию в нашей серии не нужно.
4. **Код-ревью будущей v6 в части DRA-XX:** соответствие поведения resume и
   обработки состояния EC реальным ответам `\GTUB`, отсутствие регрессий ABI.

## 4. DMI и что предлагать не стоит

- В `huawei-wmi.c` (`pdx86/for-next`) DRA-XX нет в таблице `huawei_quirks[]`
  (там только `MACH-WX9` для `battery_reset` и `MateBook X` для `ec_micmute` /
  `report_brightness`). В v5 Fuwei поддержка `platform_profile` определяется
  динамически по наличию методов `\GTUB` и `\STUB`, а не по DMI. В нашем тесте
  battery, Fn Lock и ввод на `DRA-XX` работали без quirks — оснований для
  добавления DMI-записи сейчас нет.
- Не нужно: писать свой `platform_profile`, повторно присылать `Tested-by`
  на неизменную v5 или предлагать спекулятивные изменения без новой версии
  патчей.

## Непроверенное на 2026-12-14

- Появится ли v6 и когда мейнтейнеры примут `\SBCM` от Eren и серию Fuwei.
- Как Fuwei решит обработку состояния `3` (принимать ли как `performance` или
  не ронять регистрацию при неизвестном состоянии).
- Проявится ли на `DRA-XX` запись `performance` от батареи (в v5 не блокируется
  драйвером, а зависит от прошивки; на `FMB-P` и `CREM-WXX9` прошивка сама
  возвращает режим в `balanced`).
