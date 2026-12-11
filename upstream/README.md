# Upstream-патчсет для HONOR MagicBook Pro 16 (2024, DRA-XX)

v1 отправлена в апстрим: 2026-12-10. v2 отправлена: 2026-12-11. v3 отправлена: 2026-12-12.

## 1. Linux kernel (`pdx86/platform-drivers-x86`, ветка `for-next`)

Каталог: `linux-pdx86/`

1. **`v3-0001-platform-x86-huawei-wmi-add-touchpad-toggle-keys.patch`**
   - Маппит WMI-коды клавиши тачпада (`F3`) `0x283` → `KEY_TOUCHPAD_ON` и `0x2a3` → `KEY_TOUCHPAD_OFF`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

2. **`v3-0002-platform-x86-huawei-wmi-add-keyboard-backlight-LE.patch`**
   - Регистрирует LED `platform::kbd_backlight` (`max_brightness = 2`: `0=off`, `1=low`, `2=high`) с `LED_BRIGHT_HW_CHANGED` через `\GKBM (0x1306)` / `\SKBM (0x1406)` и событиями `0x2b1–0x2b4` (`Fn+Space`).
   - Сохраняет сырой режим EC, включая `AUTO`, через driver PM callbacks при `suspend`/`resume`; обновления hardware brightness защищены `led_access`.
   - Перед доступом к EC в suspend устанавливает `LED_SUSPENDED` и сбрасывает pending `set_brightness_work`, исключая позднее повторное включение подсветки worker-потоком.
   - Добавляет совместимый с Dell `stop_timeout` (`\GKBT 0x1206` / `\SKBT 0x1106`): ввод `0..65535` секунд с суффиксами `s`/`m`/`h`/`d`, вывод с суффиксом `s`; документация `Documentation/ABI/testing/sysfs-class-led-driver-huawei-wmi`.
   - Инициализирует подсистемы до установки WMI notify handlers и откатывает handlers и подсистемы при ошибке probing.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 checks** (1 ожидаемое предупреждение про добавление нового файла ABI и `MAINTAINERS`).
   - Сборка конечной серии `huawei-wmi.o` на `pdx86/for-next` (`651456dcd`): без ошибок.

3. **`v3-0003-platform-x86-huawei-wmi-add-refresh-rate-toggle-k.patch`**
   - Маппит `0x2a7` (`Fn+R`) → `KEY_REFRESH_RATE_TOGGLE`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

4. **`v3-0004-platform-x86-huawei-wmi-add-hwmon-fan-speed-senso.patch`**
   - Регистрирует read-only `hwmon` (`huawei_wmi`: `fan1_input`, `fan2_input` через `\GFNS` / `0x0802`) только на `HONOR`/`DRA-XX`, с защитой от torn-чтения (`> 8000` RPM), `IS_REACHABLE(CONFIG_HWMON)` и `depends on HWMON || HWMON = n` в `Kconfig`.
   - Опрашивает каналы при probing, сохраняет `fan_mask`, скрывает недоступные датчики и не регистрирует `hwmon`, если ни один канал не ответил.
   - Сохраняет канал при transient `-EAGAIN` во время probing, чтобы torn-чтение не скрывало рабочий вентилятор до перезагрузки драйвера.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

**Что намеренно не включено:**
- `platform_profile` — собственный patch 5 удалён из v3 в пользу [Fuwei v5](https://lore.kernel.org/all/C155DF63B372E25F+20261201144116.357623-1-12313607@mail.sustech.edu.cn/), протестированной на DRA-XX (get/set, `Fn+P`, suspend/resume); результат принудительного режима EC `3` передан Fuwei.
- `0x288` (`KEY_CAMERA_ACCESS_TOGGLE`) — уже принято в upstream `pdx86/for-next`.
- `auto_mode` / `auto_level` (ALS) — чтение датчика освещённости и таблица люкс живут в userspace (`honor-dra-0.6` + `honor-dra-helper.py`).

## 2. `systemd` (`hwdb.d/60-keyboard.hwdb`, ветка `main`)

Каталог: `systemd/`

- **`0001-hwdb-silence-dummy-scancode-on-HONOR-MagicBook-Pro-1.patch`**
  - Глушит фиктивный скан-код `0xf7` на `atkbd` для `svnHONOR:pnDRA-XX:*` (`KEYBOARD_KEY_f7=unknown`); секция `# HONOR` размещена в алфавитном порядке перед `# Huawei`.

## 3. Отправка

### Ядро (`pdx86/for-next`, v3: `v3-0000-cover-letter.patch` + `v3-0001–0004`)

v1 отправлена через `smtp.vivaldi.net` (`Message-ID: <20261210184549.20798-1-mfthesun@vivaldi.net>`). v2 отправлена в исходный тред 11.12.2026 (`Message-ID: <20261211201436.79072-1-mfthesun@vivaldi.net>`); все шесть писем получили SMTP `250`. v3 отправлена 12.12.2026 (`Message-ID: <20261211223404.113450-1-mfthesun@vivaldi.net>`); все пять писем получили SMTP `250`. Для повторной проверки команды используйте `--dry-run`:

```bash
git send-email --dry-run \
  --in-reply-to="<20261211201436.79072-1-mfthesun@vivaldi.net>" \
  --no-chain-reply-to --batch-size=1 --relogin-delay=180 \
  --to="Hans de Goede <hansg@kernel.org>" \
  --to="Ilpo Järvinen <ilpo.jarvinen@linux.intel.com>" \
  --cc="Ayman Bagabas <ayman.bagabas@gmail.com>" \
  --cc="Guenter Roeck <linux@roeck-us.net>" \
  --cc="Eren Özen <erenozen@protonmail.com>" \
  --cc="Fuwei Xie <12313607@mail.sustech.edu.cn>" \
  --cc="platform-driver-x86@vger.kernel.org" \
  --cc="linux-hwmon@vger.kernel.org" \
  --cc="linux-kernel@vger.kernel.org" \
  upstream/linux-pdx86/v3-*.patch
```

### `systemd` (`hwdb.d/60-keyboard.hwdb`)

PR [#45365](https://github.com/systemd/systemd/pull/45365) принят в `systemd main` коммитом `b052ce3d933b` (10.12.2026): `hwdb: silence dummy scancode on HONOR MagicBook Pro 16 (2024)`. Исходный патч в `upstream/systemd/` сохранён без изменений.
