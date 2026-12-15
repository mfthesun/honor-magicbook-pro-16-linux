# HONOR MagicBook Pro 16 2024 (`DRA-XX`) — Linux Support Hub

Сводный хаб проекта по полной поддержке ноутбука **HONOR MagicBook Pro 16 (2024, `DRA-XX`)** на Linux (Ubuntu 24.04 / 26.04, ядро `7.0+`). Здесь собраны ссылки на все отдельные репозитории, актуальный статус upstream-патчей, архив `upstream/` и [хронология развития проекта](TIMELINE.md).

## Репозитории и статус компонентов

| Компонент | Описание | Репозиторий / статус |
|---|---|---|
| **WMI DKMS-драйвер и helper** | `huawei-wmi-dra 0.6` (подсветка клавиатуры + `stop_timeout`, `platform_profile`, `hwmon`, `Fn-Lock`, `Fn+R`, `F8`, ALS-таблица, udev) | [`mfthesun/magicbook-wmi-dkms`](https://github.com/mfthesun/magicbook-wmi-dkms) |
| **Расширение GNOME Quick Settings** | Универсальный виджет для MagicBook/MateBook (GNOME 45–51): подсветка, `Fn-Lock`, герцовка, автояркость экрана по кривой HONOR, защита батареи, вентиляторы, `prefs.js` | [`mfthesun/magicbook-gnome-extension`](https://github.com/mfthesun/magicbook-gnome-extension) |
| **Звук (6 динамиков + гарнитура + DSP)** | Realtek ALC256 (`1ee7:204e`) DKMS + EasyEffects 8.x (реконструкция Histen/Awinic) + автопереключение Mic2 | [`mfthesun/magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio) |
| **Сканер отпечатков `10a5:a921`** | Открытый драйвер `fpca921` + pure-C `SIGFM` (без проприетарных блобов) | [`mfthesun/fpc-a921`](https://github.com/mfthesun/fpc-a921) · [`libfprint` MR !717](https://gitlab.freedesktop.org/libfprint/libfprint/-/merge_requests/717) |
| **Раскладки клавиатуры (`RU` / `EN`)** | Точное соответствие гравировке (Linux XKB + Windows DLL/KLC) | [`mfthesun/magicbook-keyboard-layouts`](https://github.com/mfthesun/magicbook-keyboard-layouts) |
| **Upstream: `systemd hwdb`** | Подавление фиктивного скан-кода `0xf7` (`atkbd`) | [`systemd` PR #45365](https://github.com/systemd/systemd/pull/45365) — **принят в `systemd main`** (`b052ce3d933b`) |
| **Upstream: Linux kernel (`pdx86` + `hwmon`)** | `v9 0/5`: prep `probe/remove`, тачпад `0x283`/`0x2a3`, LED + `stop_timeout`, `Fn+R`, вентиляторы в `honor-fmi` | [`upstream/linux-pdx86/`](upstream/linux-pdx86/) (`v9` подготовлена и проверена локально; `v8` в `lore.kernel.org`) |
| **Downstream: `Huawei-WMI`** | Порт функций `DRA-XX` в out-of-tree драйвер (разбит на 3 stacked PR) | [`#121`](https://github.com/aymanbagabas/Huawei-WMI/pull/121) · [`#122`](https://github.com/aymanbagabas/Huawei-WMI/pull/122) · [`#123`](https://github.com/aymanbagabas/Huawei-WMI/pull/123) |
| **Дисплей / GPU / Media / NPU** | Tianma `TL160MDMP01` (ICC через `colord`), Intel Arc `i915` (`GuC`/`HuC`), `intel_vpu`, VA-API | Штатно в ядре (`intel-media-va-driver-non-free` для VA-API) |

## Быстрая установка на чистый ноутбук

```bash
# 1. WMI-драйвер, ALS/hotkey helper и udev-права
git clone https://github.com/mfthesun/magicbook-wmi-dkms.git
sudo bash magicbook-wmi-dkms/install.sh

# 2. Расширение GNOME Quick Settings (универсальное для MagicBook/MateBook)
git clone https://github.com/mfthesun/magicbook-gnome-extension.git
bash magicbook-gnome-extension/install.sh

# 3. Аппаратное декодирование видео Intel Arc (AV1 / HEVC / VP9 / H.264)
sudo apt install intel-media-va-driver-non-free vainfo
```

Аудио-фикс, сканер отпечатков и раскладки клавиатуры устанавливаются по инструкциям в соответствующих репозиториях из таблицы выше.

## Структура этого репозитория

- [`TIMELINE.md`](TIMELINE.md) — хронология ключевых этапов проекта.
- [`upstream/linux-pdx86/`](upstream/linux-pdx86/) — серии патчей ядра Linux (`v1`–`v9`), инструкции по проверке и отправке ([`upstream/README.md`](upstream/README.md)), статус серии Fuwei ([`upstream/fuwei-platform-profile-v5.md`](upstream/fuwei-platform-profile-v5.md)).
- [`upstream/systemd/`](upstream/systemd/) — принятый патч `60-keyboard.hwdb`.

## Лицензия

`GPL-2.0-only` — см. [LICENSE](LICENSE).
