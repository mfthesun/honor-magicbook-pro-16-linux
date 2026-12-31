# HONOR MagicBook Pro 16 2024 (`DRA-XX`) — Linux Support Hub

Сводный хаб проекта по полной поддержке ноутбука **HONOR MagicBook Pro 16 (2024, `DRA-XX`)** на Linux (Ubuntu 24.04 / 26.04, ядро `7.0+`). Здесь собраны ссылки на все отдельные репозитории, актуальный статус upstream-патчей, архив `upstream/` и [хронология развития проекта](TIMELINE.md).

## Репозитории и статус компонентов

| Компонент | Описание | Репозиторий / статус |
|---|---|---|
| **WMI DKMS-драйвер и helper** | `huawei-wmi-dra 0.6` (подсветка клавиатуры + `stop_timeout`, `platform_profile`, `Fn-Lock`, `Fn+R`, `F8`, ALS-таблица, udev; `hwmon`: вентиляторы, температура батареи `BTEM` и 4 напряжения ячеек, `magicbook-ctl`) | [`mfthesun/magicbook-wmi-dkms`](https://github.com/mfthesun/magicbook-wmi-dkms) |
| **Расширение GNOME Quick Settings** | Универсальный виджет для MagicBook/MateBook (GNOME 45–51): подсветка, `Fn-Lock`, герцовка, перцептивная автояркость экрана по кривой HONOR, OSD-уведомления питания (сеть/батарея и слабая зарядка), защита батареи, вентиляторы, температура `BTEM` и 4 напряжения ячеек, `prefs.js` | [`mfthesun/magicbook-gnome-extension`](https://github.com/mfthesun/magicbook-gnome-extension) |
| **Звук (6 динамиков + гарнитура + DSP)** | Realtek ALC256 (`1ee7:204e`) DKMS + EasyEffects 8.x (реконструкция Histen/Awinic) + автопереключение Mic2; 3 upstream-коммита (басовые динамики, фикс DAC override, гарнитурный микрофон) приняты и поставлены в очередь `Linux 7.3.y` (`AUTOSEL`) | [`mfthesun/magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio) |
| **Сканер отпечатков `10a5:a921`** | Открытый драйвер `fpca921` + pure-C `RSD-256` (`SIGFM`, 360°, без проприетарных блобов) | [`mfthesun/fpc-a921`](https://github.com/mfthesun/fpc-a921) · [`libfprint` MR !717](https://gitlab.freedesktop.org/libfprint/libfprint/-/merge_requests/717) (CI зелёный) |
| **Раскладки клавиатуры (`RU` / `EN`)** | Точное соответствие гравировке (Linux XKB + Windows DLL/KLC) | [`mfthesun/magicbook-keyboard-layouts`](https://github.com/mfthesun/magicbook-keyboard-layouts) |
| **Upstream: `systemd hwdb`** | Подавление фиктивного скан-кода `0xf7` (`atkbd`) | [`systemd` PR #45365](https://github.com/systemd/systemd/pull/45365) — **принят в `systemd main`** (`b052ce3d933b`) |
| **Upstream: Linux kernel (`pdx86` + `hwmon`)** | `v10 0/5`: prep `probe/remove`, тачпад `0x283`/`0x2a3`, LED + `LED_RETAIN_AT_SHUTDOWN` + `stop_timeout`, `Fn+R`, вентиляторы в `honor-fmi` (`Acked-by: Guenter Roeck`) | [`upstream/linux-pdx86/`](upstream/linux-pdx86/) (`v10` отправлена 16.12.2026 на `pdx86/for-next`, Patchwork `#1245474`) |
| **Downstream: `Huawei-WMI`** | Порт функций `DRA-XX` в out-of-tree драйвер (разбит на 3 stacked PR) | [`#121`](https://github.com/aymanbagabas/Huawei-WMI/pull/121) · [`#122`](https://github.com/aymanbagabas/Huawei-WMI/pull/122) · [`#123`](https://github.com/aymanbagabas/Huawei-WMI/pull/123) |
| **Дисплей / GPU / Media / NPU** | Tianma `TL160MDMP01` (ICC через `colord`), Intel Arc `i915` (`GuC`/`HuC`), `intel_vpu`, VA-API | Штатно в ядре (`intel-media-va-driver-non-free` для VA-API) |

## Актуальный статус экосистемы (31.12.2026)

- Телеметрия батареи внедрена: `BTEM` (`GTMP(0x0E)`) и четыре напряжения групп ячеек (`GBAI 0x07..0x0A`) экспортируются через `huawei_wmi` `hwmon`, `magicbook-ctl` и GNOME Quick Settings. Коммиты `a8ea907` и `aa2a840` (PR #1), живые значения и сумма ячеек сверены с `BAT0/voltage_now`.
- Стабилизация P0–P2 завершена: DKMS/установщик/CI (`dbd981f`) и GNOME prefs/OSD lifecycle (`694363a`) приняты через PR #2; проверки Python, Node, GJS, DKMS build, `qmllint`, packaging и headless UI зелёные.
- Динамический RO-WMI проверен на батарее и под CPU-нагрузкой (124/124 вызова в каждом состоянии, `ok=122`, `error=0`, независимый verdict `pass`). Оставшиеся эксперименты fpca921 и stable-backports audio описаны в `HANDOFF.md` и `upstream-check-2026-12-31.md` в Workspace.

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
- [`upstream/linux-pdx86/`](upstream/linux-pdx86/) — серии патчей ядра Linux (`v1`–`v10`), инструкции по проверке и отправке ([`upstream/README.md`](upstream/README.md)), статус серии Fuwei ([`upstream/fuwei-platform-profile-v5.md`](upstream/fuwei-platform-profile-v5.md)).
- [`upstream/systemd/`](upstream/systemd/) — принятый патч `60-keyboard.hwdb`.

## Лицензия

`GPL-2.0-only` — см. [LICENSE](LICENSE).
