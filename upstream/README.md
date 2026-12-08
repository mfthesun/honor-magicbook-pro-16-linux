# Upstream-патчсет для HONOR MagicBook Pro 16 (2024, DRA-XX)

Подготовлено: 2026-12-08 (без отправки в апстрим).

## 1. Linux kernel (`pdx86/platform-drivers-x86`, ветка `for-next`)

Каталог: `linux-pdx86/`

1. **`0001-platform-x86-huawei-wmi-add-touchpad-toggle-keys.patch`**
   - Маппит WMI-коды клавиши тачпада (`F3`) `0x283` → `KEY_TOUCHPAD_ON` и `0x2a3` → `KEY_TOUCHPAD_OFF`.
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 warnings, 0 checks**.

2. **`0002-platform-x86-huawei-wmi-add-keyboard-backlight-LED-a.patch`**
   - Регистрирует LED `platform::kbd_backlight` (`max_brightness = 2`: `0=off`, `1=low`, `2=high`) с `LED_BRIGHT_HW_CHANGED | LED_CORE_SUSPENDRESUME` через `\GKBM (0x1306)` / `\SKBM (0x1406)` и событиями `0x2b1–0x2b4` (`Fn+Space`).
   - Добавляет `stop_timeout` (`\GKBT 0x1206` / `\SKBT 0x1106`) и документацию `Documentation/ABI/testing/sysfs-class-led-driver-huawei-wmi` (видимость атрибута через `is_visible`).
   - `checkpatch.pl --strict --no-tree`: **0 errors, 0 checks** (1 ожидаемое предупреждение про добавление нового файла ABI и `MAINTAINERS`).
   - Сборка модуля на заголовках `7.0.0-44-generic`: без ошибок и предупреждений.

**Что намеренно не включено:**
- `0x288` (`KEY_CAMERA_ACCESS_TOGGLE`) — уже принято в upstream `pdx86/for-next`.
- `auto_mode` / `auto_level` (ALS) — чтение датчика освещённости и таблица люкс живут в userspace (`honor-dra-0.5` + `honor-dra-helper.py`).

## 2. `systemd` (`hwdb.d/60-keyboard.hwdb`, ветка `main`)

Каталог: `systemd/`

- **`0001-hwdb-silence-dummy-scancode-on-HONOR-MagicBook-Pro-1.patch`**
  - Глушит фиктивный скан-код `0xf7` на `atkbd` для `svnHONOR:pnDRA-XX:*` (`KEYBOARD_KEY_f7=unknown`).

## 3. Отправка (после живой проверки `honor-dra-0.5` на железе)

- Ядро: `git send-email` на `platform-driver-x86@vger.kernel.org` и мейнтейнерам `huawei-wmi` (из клона `pdx86/for-next`).
- `systemd`: Pull Request в `systemd/systemd` с патчем `hwdb.d/60-keyboard.hwdb`.
