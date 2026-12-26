# Upstream-патчсет для HONOR MagicBook Pro 16 (2024, DRA-XX)

v1 отправлена: 2026-12-10. v2 отправлена: 2026-12-11. v3 отправлена: 2026-12-12. v4 отправлена: 2026-12-12. v5 отправлена: 2026-12-12. v6 отправлена: 2026-12-12. v7 отправлена: 2026-12-12. v8 отправлена: 2026-12-12. v9 отправлена: 2026-12-16. v10 отправлена: 2026-12-16.

## 1. Linux kernel (`pdx86/platform-drivers-x86`, ветка `for-next`)

Каталог: `linux-pdx86/`

1. **`v10-0001-platform-x86-huawei-wmi-reorder-probe-and-error-.patch`**
   - Отдельный prep-патч: инициализирует существующие функции до установки WMI notify handlers, делает probe/remove cleanup симметричным и кэширует `has_method_guid` в `huawei_wmi_probe()`.

2. **`v10-0002-platform-x86-huawei-wmi-add-touchpad-toggle-keys.patch`**
   - Маппит WMI-коды клавиши тачпада (`F3`) `0x283` → `KEY_TOUCHPAD_ON` и `0x2a3` → `KEY_TOUCHPAD_OFF`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

3. **`v10-0003-platform-x86-huawei-wmi-add-keyboard-backlight-L.patch`**
   - Регистрирует LED `platform::kbd_backlight` (`max_brightness = 2`: `0=off`, `1=low`, `2=high`) с `LED_BRIGHT_HW_CHANGED | LED_RETAIN_AT_SHUTDOWN` через `\GKBM (0x1306)` / `\SKBM (0x1406)` и событиями `0x2b1–0x2b4` (`Fn+Space`).
   - Перебазирована поверх `9568b9489`: переиспользует `HWMI_BUF_SIZE`, `kbd_cdev` и `huawei_wmi_kbd_backlight_setup()`.
   - Не использует PM callbacks или `LED_CORE_SUSPENDRESUME`: состояние keyboard EC не изменяется при suspend/resume. Прошивка сама сохраняет `HIGH`, `OFF` и raw `AUTO`.
   - WMI-обработчик только отправляет `brightness_hw_changed` и не меняет `led_access` или кэш `kbd_cdev.brightness`. Raw `AUTO`/ALS остаются вне upstream-серии.
   - Добавляет совместимый с Dell `stop_timeout` (`\GKBT 0x1206` / `\SKBT 0x1106`): ввод `0..65535` секунд с суффиксами `s`/`m`/`h`, вывод с суффиксом `s`; документация `Documentation/ABI/testing/sysfs-class-led-driver-huawei-wmi`.
   - Использует именованные offsets/event codes, endianness helpers и `sscanf` со строгой проверкой trailing input. Parser прошёл 20 valid/invalid тестов.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 checks** (1 ожидаемое предупреждение про добавление нового файла ABI и `MAINTAINERS`).
   - Сборка конечной серии `huawei-wmi.o` на `pdx86/for-next` (`e3a6a03b2eae`): без ошибок.
   - Неизменное PM-поведение ранее проверено на DRA-XX: режимы `0/1/2`, `stop_timeout`, быстрые записи brightness перед suspend, сохранение `HIGH`, `OFF` и raw `AUTO` (`0x10`) после resume.

4. **`v10-0004-platform-x86-huawei-wmi-add-refresh-rate-toggle-.patch`**
   - Маппит `0x2a7` (`Fn+R`) → `KEY_REFRESH_RATE_TOGGLE`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

5. **`v10-0005-hwmon-honor-fmi-add-DRA-XX-fan-support.patch`**
   - Добавляет DRA-XX в существующий `drivers/hwmon/honor-fmi.c` с прямым ACPI `\GFNS`, общим с FMI-XX.
   - Обновляет `Documentation/hwmon/honor-fmi.rst`: DRA-XX добавлен в список поддерживаемых систем, описание охватывает FMI-XX и DRA-XX.
   - Сохраняет имя `honor_fmi`, не добавляет отдельный transport и не создаёт конкурирующий `huawei_wmi` hwmon ABI.
   - Содержит `Acked-by: Guenter Roeck <linux@roeck-us.net>`, полученный для неизменного патча.
   - Проверено на DRA-XX: `fan1_input=1560`, `fan2_input=1320` RPM.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

**Что намеренно не включено:**
- `platform_profile` — собственный patch удалён в пользу [Fuwei v5](https://lore.kernel.org/all/C155DF63B372E25F+20261201144116.357623-1-12313607@mail.sustech.edu.cn/), протестированной на DRA-XX (get/set, `Fn+P`, suspend/resume); результат принудительного режима EC `3` передан Fuwei.
- `0x288` (`KEY_CAMERA_ACCESS_TOGGLE`) — уже принято в upstream `pdx86/for-next`.
- `auto_mode` / `auto_level` (ALS) — чтение датчика освещённости и таблица люкс живут в userspace (`honor-dra-0.6` + `honor-dra-helper.py`).

## 2. `systemd` (`hwdb.d/60-keyboard.hwdb`, ветка `main`)

Каталог: `systemd/`

- **`0001-hwdb-silence-dummy-scancode-on-HONOR-MagicBook-Pro-1.patch`**
  - Глушит фиктивный скан-код `0xf7` на `atkbd` для `svnHONOR:pnDRA-XX:*` (`KEYBOARD_KEY_f7=unknown`); секция `# HONOR` размещена в алфавитном порядке перед `# Huawei`.

## 3. Отправка

### Ядро (`pdx86/for-next`, v10: `v10-0000-cover-letter.patch` + `v10-0001–0005`)

v1 отправлена через `smtp.vivaldi.net` (`Message-ID: <20261210184549.20798-1-mfthesun@vivaldi.net>`). v2 отправлена в исходный тред 11.12.2026 (`Message-ID: <20261211201436.79072-1-mfthesun@vivaldi.net>`); все шесть писем получили SMTP `250`. v3 отправлена 12.12.2026 (`Message-ID: <20261211223404.113450-1-mfthesun@vivaldi.net>`); все пять писем получили SMTP `250`. Cover letter v4 отправлен 12.12.2026 (`Message-ID: <20261212080021.182584-1-mfthesun@vivaldi.net>`); он и patch 1/4 получили SMTP `250`, а patches 2/4–4/4 подтверждены в Webmail «Отправленные» после SMTP rate limit.

v5 является полной заменой v4. В cover letter отдельные Webmail-письма patches 2/4–4/4 помечены как ошибка доставки: они непригодны для `b4`/`git am` и должны быть проигнорированы. Серия отправлена через `git send-email` и `smtp.yandex.ru` в тред cover letter v4; в Cc добавлен Nikita Dubrovskih, maintainer `honor-fmi`. Все пять писем получили SMTP `250` и опубликованы в `lore.kernel.org`. Cover: `Message-ID: <20261212152542.309865-1-denis@mfthesun.ru>`. Ответ Eren отправлен в тред patch 4/4 с `Message-ID: <179709014840.312641.1929789301930789029@mfthesun.ru>`.

v6 использует публичный LED suspend/resume API и устраняет замечания Sashiko к patch 2. В cover letter добавлена ссылка на v5; `--in-reply-to` для v6 не используется, чтобы не создавать вложенный лес версий в одном треде. Серия отправлена через `git send-email` и `smtp.yandex.ru`; все пять писем получили SMTP `250` и опубликованы в `lore.kernel.org`. Cover: `Message-ID: <20261212170447.339840-1-denis@mfthesun.ru>`.

v7 полностью передаёт suspend/resume в LED core через `LED_CORE_SUSPENDRESUME` и удаляет custom PM/raw EC replay. В cover letter добавлена ссылка на v6; `--in-reply-to` для v7 не используется. Серия отправлена через `git send-email` и `smtp.yandex.ru`; все пять писем получили SMTP `250` и опубликованы в `lore.kernel.org`. Cover: `Message-ID: <20261212180843.352993-1-denis@mfthesun.ru>`.

v8 не вмешивается в keyboard EC при suspend/resume; тесты подтвердили сохранение `HIGH`, `OFF` и raw `AUTO` прошивкой. В cover letter добавлена ссылка на v7; `--in-reply-to` для v8 не используется. Серия отправлена через `git send-email` и `smtp.yandex.ru`; все пять писем получили SMTP `250` и опубликованы в `lore.kernel.org`. Cover: `Message-ID: <20261212190600.370177-1-denis@mfthesun.ru>`.

v9 устраняет замечания Ilpo: перестановка probe/remove вынесена в prep-патч, parser и endianness helpers приведены к существующим kernel API, magic offsets/event codes названы, добавлен `LED_RETAIN_AT_SHUTDOWN`. Серия из шести писем отправлена 16.12.2026 через `git send-email` и `smtp.yandex.ru`; все шесть писем получили SMTP `250`. Cover: `Message-ID: <20261216053053.22756-1-denis@mfthesun.ru>`. При отправке через `smtp.yandex.ru` адрес `erenozen@protonmail.com` исключён из `--cc` (сервер `mailsec.protonmail.ch:25` даёт 72h timeout от Яндекса; мейнтейнеры и списки рассылки получают письма без проблем).

v10 перебазирована на свежий `pdx86/for-next` (`e3a6a03b2eae`, включая коммит Cian Ruane `9568b9489`), переиспользует `HWMI_BUF_SIZE`, `kbd_cdev` и `huawei_wmi_kbd_backlight_setup()` (закрывая комментарий Ilpo про `0x100`), а также кэширует `has_method_guid` в `huawei_wmi_probe()` по замечанию Sashiko к `v9 1/5`. Серия из шести писем отправлена 16.12.2026 через `git send-email` и `smtp.yandex.ru` (в `--cc` добавлен `cian.ruane1@gmail.com`); все шесть писем получили SMTP `250`. Cover: `Message-ID: <20261216134211.61142-1-denis@mfthesun.ru>`.

```bash
git -c credential.helper= \
  -c credential.helper='!f() { test "$1" = get && python3 /tmp/gnome-yandex-credential.py get; }; f' \
  send-email --dry-run --confirm=never \
  --from="Denis Yakovlev <denis@mfthesun.ru>" \
  --envelope-sender="denis@mfthesun.ru" \
  --smtp-server="smtp.yandex.ru" --smtp-server-port=465 --smtp-encryption=ssl \
  --smtp-user="denis.komrad-yakovlev@yandex.ru" \
  --no-chain-reply-to --batch-size=1 --relogin-delay=180 \
  --to="Hans de Goede <hansg@kernel.org>" \
  --to="Ilpo Järvinen <ilpo.jarvinen@linux.intel.com>" \
  --cc="Ayman Bagabas <ayman.bagabas@gmail.com>" \
  --cc="Guenter Roeck <linux@roeck-us.net>" \
  --cc="Fuwei Xie <12313607@mail.sustech.edu.cn>" \
  --cc="Nikita Dubrovskih <testname142@gmail.com>" \
  --cc="Cian Ruane <cian.ruane1@gmail.com>" \
  --cc="platform-driver-x86@vger.kernel.org" \
  --cc="linux-hwmon@vger.kernel.org" \
  --cc="linux-kernel@vger.kernel.org" \
  upstream/linux-pdx86/v10-*.patch
```

### `systemd` (`hwdb.d/60-keyboard.hwdb`)

PR [#45365](https://github.com/systemd/systemd/pull/45365) принят в `systemd main` коммитом `b052ce3d933b` (10.12.2026): `hwdb: silence dummy scancode on HONOR MagicBook Pro 16 (2024)`. Исходный патч в `upstream/systemd/` сохранён без изменений.
