# HONOR MagicBook Pro 16 2024 (`DRA-XX`) — Linux Support Hub

Сводный хаб по полной поддержке ноутбука **HONOR MagicBook Pro 16 (2024, `DRA-XX`)** на Linux (Ubuntu 24.04 / 26.04, ядро `7.0+`).

## Статус компонентов

| Компонент | Решение | Репозиторий / статус |
|---|---|---|
| **WMI, подсветка клавиатуры, ALS, вентиляторы, профили, `Fn+R`, камера `F8`** | `honor-dra-0.6` (`huawei-wmi-dra` DKMS + `honor-dra-helper`) + расширение GNOME Quick Settings (`magicbook-kbd@mfthesun`) | В этом репозитории (`honor-dra-0.6/`, `gnome-extension/`) |
| **Upstream-патчи (`huawei-wmi` + `systemd hwdb`)** | `platform/x86: huawei-wmi` `[PATCH v9 0/5]` (prep + тачпад `0x283`/`0x2a3`, LED + `stop_timeout`, `Fn+R`; `platform_profile` в серии Fuwei v5, fan monitoring в `honor-fmi`) + `atkbd 0xf7` | Подготовлена v9 с исправлениями Ilpo; v8 отправлена через `git send-email` (`Message-ID: <20261212190600.370177-1-denis@mfthesun.ru>`) · [`systemd` PR #45365](https://github.com/systemd/systemd/pull/45365) принят в `systemd main` (`b052ce3d933b`) |
| **Сканер отпечатков `10a5:a921`** | Открытый драйвер `fpca921` + pure-C `SIGFM` (без проприетарных блобов) | [`libfprint` MR !717](https://gitlab.freedesktop.org/libfprint/libfprint/-/merge_requests/717) · [`mfthesun/fpc-a921`](https://github.com/mfthesun/fpc-a921) |
| **Звук (6 динамиков + гарнитура + DSP)** | Realtek ALC256 (1ee7:204e) DKMS + EasyEffects 8.3.3 (реконструкция Histen/Awinic) + автопереключение Mic2 | [`mfthesun/magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio) |
| **Раскладки клавиатуры (`RU` / `EN`)** | Точное соответствие гравировке (Linux XKB + Windows DLL/KLC) | [`mfthesun/magicbook-keyboard-layouts`](https://github.com/mfthesun/magicbook-keyboard-layouts) |
| **Дисплей (Tianma `TL160MDMP01`)** | Калибровочный ICC-профиль через `colord` | Подключается штатно |
| **GPU / Media / NPU (Meteor Lake)** | `i915` (`GuC` + `HuC`), `intel_vpu`, Vulkan + VA-API | Для VA-API: `intel-media-va-driver-non-free` |

## Что в этом репозитории

- **`honor-dra-0.6/`** (предыдущая `honor-dra-0.5/` сохранена для отката)
  - 3-уровневая подсветка клавиатуры (`platform::kbd_backlight`, `max_brightness = 2`) через `\GKBM`/`\SKBM`, монотонная шкала для GNOME OSD (`0% → 50% (Авто) → 50% (Слабая) → 100% (Сильная)`);
  - сохранение режима (`0/1/2` и `auto`) при сне и пробуждении (`LED_CORE_SUSPENDRESUME`);
  - управление таймаутом автовыключения (`stop_timeout` через `\GKBT`/`\SKBT`, `0` = не выключать; ввод в секундах или с суффиксами `s`/`m`/`h`/`d`, чтение в формате `30s`);
  - точная таблица авто-подсветки по датчику освещённости (ALS) из Windows `osdservice.exe` (`0–110 лк → 60`, `90–260 лк → 30`, `240+ лк → 0`, шаг 5 с);
  - `hwmon` (`huawei_wmi`: `fan1_input`, `fan2_input` через `\GFNS` `0x0802`);
  - `platform_profile` (`balanced` / `performance` через `0x0E04`/`0x0F04` `\STUB`, интеграция с `power-profiles-daemon` / GNOME);
  - клавиша `Fn+R` (`0x2a7` → `KEY_REFRESH_RATE_TOGGLE`, циклическое переключение `60 ↔ 120 ↔ 165 Гц` через Mutter `DisplayConfig` + нативный OSD GNOME);
  - управление `Fn-Lock` (`fn_lock_state` через WMI `0x0604`/`0x0704` с fallback на `\GFRS`/`\SFRS`);
  - переключение USB-камеры `3277:009f` по клавише `F8` с нативным OSD GNOME.
- **`gnome-extension/`** (`magicbook-kbd@mfthesun`, GNOME Shell 45–51)
  - плитка **«Клавиатура»** (скрывает дубль встроенной плитки GNOME): режимы `Авто` (аппаратный `auto_mode` или фоллбэк по датчику освещённости ALS), `Слабая`, `Сильная`, `Выключена`, 5 таймеров автовыключения (`15 с / 30 с / 1 мин / 5 мин / Никогда`) и переключатель `Fn-Lock`; нажатия на плитку: ЛКМ — цикл подсветки, ПКМ — цикл таймера, СКМ — `Fn-Lock`;
  - плитка **«Ноутбук»**: живое переключение герцовки (`60 / 120 / 165 Гц`, синхронизация по `MonitorsChanged`), пресеты защиты батареи (`Дом 40–70%`, `Офис 70–90%`, `Поездка 95–100%`, `100%`), режим «Зарядить до 100% один раз» с автовозвратом и обороты вентиляторов в футере; нажатия на плитку: ЛКМ — цикл защиты батареи, ПКМ — цикл герцовки, СКМ — «Зарядить до 100% один раз»;
  - единый нативный нижний OSD (с подавлением дублирующего прогресс-бара `gsd-power`) для `F8`, `Fn+R`, `Fn+P`, `Fn+Space` (авто/слабая/сильная/выключена), `Fn-Lock`, таймера автовыключения, пресетов батареи и переключения микрофона `Mic1 ↔ Mic2`;
  - сохранение в **GSettings** (`org.gnome.shell.extensions.magicbook-kbd`): режим «Авто» подсветки, пороги зарядки (`charge-start-threshold` / `charge-end-threshold` с отключением конфликтующего лимита UPower), состояние «Зарядить до 100% один раз» (с исходными порогами) и выбранная герцовка (восстанавливается тихо при входе в систему без модального окна).
- **`upstream/`**
  - `linux-pdx86/` — патчи для `pdx86/platform-drivers-x86` (`for-next`), проверены `checkpatch.pl --strict`;
  - `systemd/` — патч `hwdb.d/60-keyboard.hwdb` для подавления фиктивного скан-кода `0xf7`.

## Быстрая установка

```bash
# 1. WMI-драйвер подсветки, ALS, вентиляторов, профилей питания, Fn+R, F8 и udev-права для меню GNOME
sudo bash honor-dra-0.6/install.sh

# 2. Расширение GNOME Quick Settings («Клавиатура» + «Ноутбук»: подсветка/ALS, таймер, герцовка, защита батареи, вентиляторы)
bash gnome-extension/install.sh

# 3. Аппаратное декодирование видео Intel Arc (AV1 / HEVC / VP9 / H.264)
sudo apt install intel-media-va-driver-non-free vainfo
```

## Полезные команды после установки `honor-dra-0.6`

```bash
sensors                                                                  # обороты вентиляторов (huawei_wmi fan1/fan2)
powerprofilesctl list                                                    # профили питания (balanced / performance)
cat /sys/class/leds/platform::kbd_backlight/stop_timeout               # текущий таймаут (сек)
echo 30 | sudo tee /sys/class/leds/platform::kbd_backlight/stop_timeout  # автовыключение через 30 с
echo 0  | sudo tee /sys/class/leds/platform::kbd_backlight/stop_timeout  # не выключать
```

## Лицензия

`GPL-2.0-only` — см. [LICENSE](LICENSE).
