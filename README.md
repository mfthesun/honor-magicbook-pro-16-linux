# HONOR MagicBook Pro 16 2024 (DRA-XX) — Linux Support Hub

Поддержка ноутбука **HONOR MagicBook Pro 16 (2024, `DRA-XX`)** на Ubuntu / Linux.

## Содержимое этого репозитория

- **`honor-dra-0.5/`** — DKMS-драйвер `huawei-wmi-dra/0.5` и сервис `honor-dra-helper`:
  - 3-уровневая подсветка клавиатуры (`platform::kbd_backlight`, `max_brightness = 2`) через `\GKBM`/`\SKBM`;
  - сохранение режима (ручной `0/1/2` и `auto`) при сне/пробуждении (`LED_CORE_SUSPENDRESUME`);
  - управление таймаутом автовыключения (`stop_timeout` через `\GKBT`/`\SKBT`);
  - точная таблица авто-подсветки по датчику освещённости (ALS) из Windows `osdservice.exe` (`0–110 лк → 60`, `90–260 лк → 30`, `240+ лк → 0`, шаг 5 с);
  - переключение USB-камеры `3277:009f` по клавише `F8`.
- **`upstream/`** — чистые патчи для отправки в апстрим:
  - `linux-pdx86/` (`platform/x86: huawei-wmi`: клавиши тачпада `0x283`/`0x2a3`, LED подсветки `0/1/2` + `stop_timeout` + ABI-документация);
  - `systemd/` (`hwdb.d/60-keyboard.hwdb`: подавление фиктивного скан-кода `0xf7`).

## Связанные проекты

- **Сканер отпечатков `10a5:a921`**: открытый драйвер `fpca921` + pure-C `SIGFM` ([`libfprint` MR !717](https://gitlab.freedesktop.org/libfprint/libfprint/-/merge_requests/717)) и сборочный репозиторий [`mfthesun/fpc-a921`](https://github.com/mfthesun/fpc-a921).
- **Звук (6 динамиков + DSP)**: [`mfthesun/magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio).
- **Раскладки клавиатуры**: локальный репозиторий `magicbook-keyboard-layouts`.

## Быстрая установка `honor-dra-0.5`

```bash
sudo bash honor-dra-0.5/install.sh
```

Для аппаратного декодирования видео на Intel Arc (Meteor Lake) убедитесь, что установлен VA-API драйвер:

```bash
sudo apt install intel-media-va-driver-non-free vainfo
```
