# Upstream-патчсет для HONOR MagicBook Pro 16 (2024, DRA-XX)

v1 отправлена: 2026-12-10. v2 отправлена: 2026-12-11. v3 отправлена: 2026-12-12. v4 отправлена: 2026-12-12. v5 отправлена: 2026-12-12.

## 1. Linux kernel (`pdx86/platform-drivers-x86`, ветка `for-next`)

Каталог: `linux-pdx86/`

1. **`v5-0001-platform-x86-huawei-wmi-add-touchpad-toggle-keys.patch`**
   - Маппит WMI-коды клавиши тачпада (`F3`) `0x283` → `KEY_TOUCHPAD_ON` и `0x2a3` → `KEY_TOUCHPAD_OFF`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

2. **`v5-0002-platform-x86-huawei-wmi-add-keyboard-backlight-LE.patch`**
   - Регистрирует LED `platform::kbd_backlight` (`max_brightness = 2`: `0=off`, `1=low`, `2=high`) с `LED_BRIGHT_HW_CHANGED` через `\GKBM (0x1306)` / `\SKBM (0x1406)` и событиями `0x2b1–0x2b4` (`Fn+Space`).
   - Сохраняет сырой режим EC, включая `AUTO`, через driver PM callbacks при `suspend`/`resume`; обновления hardware brightness защищены `led_access`.
   - Использует driver-owned `kbd_lock` и `kbd_suspended`, не затрагивая внутренние поля LED core. Отложенные обновления применяются после resume и согласуются с восстановленным режимом EC.
   - Добавляет совместимый с Dell `stop_timeout` (`\GKBT 0x1206` / `\SKBT 0x1106`): ввод `0..65535` секунд с суффиксами `s`/`m`/`h`/`d`, вывод с суффиксом `s`; документация `Documentation/ABI/testing/sysfs-class-led-driver-huawei-wmi`.
   - Инициализирует подсистемы до установки WMI notify handlers и откатывает handlers и подсистемы при ошибке probing.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 checks** (1 ожидаемое предупреждение про добавление нового файла ABI и `MAINTAINERS`).
   - Сборка конечной серии `huawei-wmi.o` на `pdx86/for-next` (`651456dcd`): без ошибок.

3. **`v5-0003-platform-x86-huawei-wmi-add-refresh-rate-toggle-k.patch`**
   - Маппит `0x2a7` (`Fn+R`) → `KEY_REFRESH_RATE_TOGGLE`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

4. **`v5-0004-hwmon-honor-fmi-add-DRA-XX-fan-support.patch`**
   - Добавляет DRA-XX в существующий `drivers/hwmon/honor-fmi.c` с прямым ACPI `\GFNS`, общим с FMI-XX.
   - Обновляет `Documentation/hwmon/honor-fmi.rst`: DRA-XX добавлен в список поддерживаемых систем, описание охватывает FMI-XX и DRA-XX.
   - Сохраняет имя `honor_fmi`, не добавляет отдельный transport и не создаёт конкурирующий `huawei_wmi` hwmon ABI.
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

### Ядро (`pdx86/for-next`, v5: `v5-0000-cover-letter.patch` + `v5-0001–0004`)

v1 отправлена через `smtp.vivaldi.net` (`Message-ID: <20261210184549.20798-1-mfthesun@vivaldi.net>`). v2 отправлена в исходный тред 11.12.2026 (`Message-ID: <20261211201436.79072-1-mfthesun@vivaldi.net>`); все шесть писем получили SMTP `250`. v3 отправлена 12.12.2026 (`Message-ID: <20261211223404.113450-1-mfthesun@vivaldi.net>`); все пять писем получили SMTP `250`. Cover letter v4 отправлен 12.12.2026 (`Message-ID: <20261212080021.182584-1-mfthesun@vivaldi.net>`); он и patch 1/4 получили SMTP `250`, а patches 2/4–4/4 подтверждены в Webmail «Отправленные» после SMTP rate limit.

v5 является полной заменой v4. В cover letter отдельные Webmail-письма patches 2/4–4/4 помечены как ошибка доставки: они непригодны для `b4`/`git am` и должны быть проигнорированы. Серия отправлена через `git send-email` и `smtp.yandex.ru` в тред cover letter v4; в Cc добавлен Nikita Dubrovskih, maintainer `honor-fmi`. Все пять писем получили SMTP `250` и опубликованы в `lore.kernel.org`. Cover: `Message-ID: <20261212152542.309865-1-denis@mfthesun.ru>`. Ответ Eren отправлен в тред patch 4/4 с `Message-ID: <179709014840.312641.1929789301930789029@mfthesun.ru>`.

```bash
git -c credential.helper= \
  -c credential.helper='!f() { test "$1" = get && python3 /tmp/gnome-yandex-credential.py get; }; f' \
  send-email --dry-run --confirm=never \
  --from="Denis Yakovlev <denis@mfthesun.ru>" \
  --envelope-sender="denis@mfthesun.ru" \
  --smtp-server="smtp.yandex.ru" --smtp-server-port=465 --smtp-encryption=ssl \
  --smtp-user="denis.komrad-yakovlev@yandex.ru" \
  --in-reply-to="<20261212080021.182584-1-mfthesun@vivaldi.net>" \
  --no-chain-reply-to --batch-size=1 --relogin-delay=180 \
  --to="Hans de Goede <hansg@kernel.org>" \
  --to="Ilpo Järvinen <ilpo.jarvinen@linux.intel.com>" \
  --cc="Ayman Bagabas <ayman.bagabas@gmail.com>" \
  --cc="Guenter Roeck <linux@roeck-us.net>" \
  --cc="Eren Özen <erenozen@protonmail.com>" \
  --cc="Fuwei Xie <12313607@mail.sustech.edu.cn>" \
  --cc="Nikita Dubrovskih <testname142@gmail.com>" \
  --cc="platform-driver-x86@vger.kernel.org" \
  --cc="linux-hwmon@vger.kernel.org" \
  --cc="linux-kernel@vger.kernel.org" \
  upstream/linux-pdx86/v5-*.patch
```

### `systemd` (`hwdb.d/60-keyboard.hwdb`)

PR [#45365](https://github.com/systemd/systemd/pull/45365) принят в `systemd main` коммитом `b052ce3d933b` (10.12.2026): `hwdb: silence dummy scancode on HONOR MagicBook Pro 16 (2024)`. Исходный патч в `upstream/systemd/` сохранён без изменений.
