# Upstream-патчсет для HONOR MagicBook Pro 16 (2024, DRA-XX)

v1 отправлена в апстрим: 2026-12-10. v2 отправлена: 2026-12-11.

## 1. Linux kernel (`pdx86/platform-drivers-x86`, ветка `for-next`)

Каталог: `linux-pdx86/`

1. **`v2-0001-platform-x86-huawei-wmi-add-touchpad-toggle-keys.patch`**
   - Маппит WMI-коды клавиши тачпада (`F3`) `0x283` → `KEY_TOUCHPAD_ON` и `0x2a3` → `KEY_TOUCHPAD_OFF`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

2. **`v2-0002-platform-x86-huawei-wmi-add-keyboard-backlight-LE.patch`**
   - Регистрирует LED `platform::kbd_backlight` (`max_brightness = 2`: `0=off`, `1=low`, `2=high`) с `LED_BRIGHT_HW_CHANGED` через `\GKBM (0x1306)` / `\SKBM (0x1406)` и событиями `0x2b1–0x2b4` (`Fn+Space`).
   - Сохраняет сырой режим EC, включая `AUTO`, через driver PM callbacks при `suspend`/`resume`; обновления hardware brightness защищены `led_access`.
   - Добавляет совместимый с Dell `stop_timeout` (`\GKBT 0x1206` / `\SKBT 0x1106`): ввод `0..65535` секунд с суффиксами `s`/`m`/`h`/`d`, вывод с суффиксом `s`; документация `Documentation/ABI/testing/sysfs-class-led-driver-huawei-wmi`.
   - Инициализирует подсистемы до установки WMI notify handlers и откатывает handlers и подсистемы при ошибке probing.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 checks** (1 ожидаемое предупреждение про добавление нового файла ABI и `MAINTAINERS`).
   - Сборка конечной серии `huawei-wmi.o` на `pdx86/for-next` (`651456dcd`): без ошибок.

3. **`v2-0003-platform-x86-huawei-wmi-add-refresh-rate-toggle-k.patch`**
   - Маппит `0x2a7` (`Fn+R`) → `KEY_REFRESH_RATE_TOGGLE`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

4. **`v2-0004-platform-x86-huawei-wmi-add-hwmon-fan-speed-senso.patch`**
   - Регистрирует read-only `hwmon` (`huawei_wmi`: `fan1_input`, `fan2_input` через `\GFNS` / `0x0802`) только на `HONOR`/`DRA-XX`, с защитой от torn-чтения (`> 8000` RPM), `IS_REACHABLE(CONFIG_HWMON)` и `depends on HWMON || HWMON = n` в `Kconfig`.
   - Опрашивает каналы при probing, сохраняет `fan_mask`, скрывает недоступные датчики и не регистрирует `hwmon`, если ни один канал не ответил.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

5. **`v2-0005-platform-x86-huawei-wmi-add-platform_profile-supp.patch`**
   - Регистрирует `platform_profile` (`huawei-wmi`: `balanced` / `performance` через `\STUB`, `0x0E04` / `0x0F04`), обрабатывает `Fn+P` (`0x2a0`/`0x2a1` → `platform_profile_notify`) и добавляет `select ACPI_PLATFORM_PROFILE` в `Kconfig`.
   - Использует `huawei_wmi_pp_get()` для проверки поддержки без дублирования WMI-запроса и сбрасывает `pp_dev` при probing/remove.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

**Что намеренно не включено:**
- `0x288` (`KEY_CAMERA_ACCESS_TOGGLE`) — уже принято в upstream `pdx86/for-next`.
- `auto_mode` / `auto_level` (ALS) — чтение датчика освещённости и таблица люкс живут в userspace (`honor-dra-0.6` + `honor-dra-helper.py`).

## 2. `systemd` (`hwdb.d/60-keyboard.hwdb`, ветка `main`)

Каталог: `systemd/`

- **`0001-hwdb-silence-dummy-scancode-on-HONOR-MagicBook-Pro-1.patch`**
  - Глушит фиктивный скан-код `0xf7` на `atkbd` для `svnHONOR:pnDRA-XX:*` (`KEYBOARD_KEY_f7=unknown`); секция `# HONOR` размещена в алфавитном порядке перед `# Huawei`.

## 3. Отправка

### Ядро (`pdx86/for-next`, v2: `v2-0000-cover-letter.patch` + `v2-0001–0005`)

v1 отправлена через `smtp.vivaldi.net` (`Message-ID: <20261210184549.20798-1-mfthesun@vivaldi.net>`). v2 отправлена в исходный тред 11.12.2026 (`Message-ID: <20261211201436.79072-1-mfthesun@vivaldi.net>`); все шесть писем получили SMTP `250`. Для повторной проверки команды используйте `--dry-run`:

```bash
git send-email --dry-run \
  --in-reply-to="<20261210184549.20798-1-mfthesun@vivaldi.net>" \
  --no-chain-reply-to --batch-size=1 --relogin-delay=180 \
  --to="Hans de Goede <hansg@kernel.org>" \
  --to="Ilpo Järvinen <ilpo.jarvinen@linux.intel.com>" \
  --cc="Ayman Bagabas <ayman.bagabas@gmail.com>" \
  --cc="Guenter Roeck <linux@roeck-us.net>" \
  --cc="platform-driver-x86@vger.kernel.org" \
  --cc="linux-hwmon@vger.kernel.org" \
  --cc="linux-kernel@vger.kernel.org" \
  upstream/linux-pdx86/v2-*.patch
```

### `systemd` (`hwdb.d/60-keyboard.hwdb`)

PR [#45365](https://github.com/systemd/systemd/pull/45365) принят в `systemd main` коммитом `b052ce3d933b` (10.12.2026): `hwdb: silence dummy scancode on HONOR MagicBook Pro 16 (2024)`. Исходный патч в `upstream/systemd/` сохранён без изменений.
