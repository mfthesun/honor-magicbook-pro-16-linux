# Хронология проекта (HONOR MagicBook Pro 16 `DRA-XX` on Linux)

Краткая история доведения ноутбука до полного паритета с Windows и отправки патчей в upstream.

## 1. Базовая диагностика, звук и раскладки
- Изучены таблицы ACPI (`DSDT`/`SSDT`) модели `DRA-XX`: найдены WMI-методы подсветки клавиатуры (`\GKBM`/`\SKBM`, `\GKBT`/`\SKBT`), профилей питания (`0x0E04`/`0x0F04` `\STUB`), вентиляторов (`\GFNS` `0x0802`), `Fn-Lock` (`\GFRS`/`\SFRS`) и коды горячих клавиш (`Fn+Space`, `Fn+P`, `Fn+R`, `F8`, тачпад).
- **Звук ([`magicbook-linux-audio`](https://github.com/mfthesun/magicbook-linux-audio)):** вычислена 6-динамиковая конфигурация Realtek ALC256 (`1ee7:204e`), собран DKMS-патч ядра, реконструированы пресеты EasyEffects 8.x (Histen/Awinic), добавлено автопереключение гарнитурного микрофона `Mic2` с подавлением дребезга и уведомлениями. Все 3 upstream-коммита (`DRA-XX` динамики, фикс DAC override `5cc1749b5f154`, гарнитурный микрофон `af53cdc10cdea`) приняты в upstream и поставлены Sasha Levin в очередь `AUTOSEL Linux 7.3.y` (23.12.2026).
- **Клавиатура ([`magicbook-keyboard-layouts`](https://github.com/mfthesun/magicbook-keyboard-layouts)):** воспроизведены точные `RU`/`EN` раскладки под физическую гравировку ноутбука (XKB для Linux и DLL/KLC для Windows).

## 2. Сканер отпечатков `10a5:a921`
- **Проприетарный fallback → открытый драйвер ([`fpc-a921`](https://github.com/mfthesun/fpc-a921)):** сначала восстановлена работа через `fpcmoh` + `libfpcbep.so` + TLS-shim, затем реализован полностью открытый драйвер `fpca921` на чистом OpenSSL 3 и pure-C матчер `SIGFM` без проприетарных блобов.
- **Upstream (`libfprint`):** открыт [`MR !717`](https://gitlab.freedesktop.org/libfprint/libfprint/-/merge_requests/717). При живом тестировании выявлена и исправлена особенность прошивки `024.26.0.39` (защёлкивание 4-байтового `capture_id` между сессиями — переход на эталонный `A921_CAPTURE_ID = 0x0701100f` при сохранении эфемерного 32-байтного TLS-PSK), пройдены все 14/14 unit-тестов и 5 холодных пробуждений из USB `autosuspend`.
- **Новый 360° дескриптор RSD-256:** разработан и внедрён pure-C дескриптор **RSD-256** (`Ridge-Steered Centrosymmetric Descriptor`: 2nd-order structure tensor `θ ∈ [-π/2, π/2]`, центросимметричные 256-битные пары с билинейной выборкой, Mutual Top-2 + ориентационно-согласованный RANSAC на 360°, сериализация `SFM2 v1` с валидацией). Залит в `fpc-a921` (`98b9c7f`) и `libfprint` `MR !717` (`ce50c02`, pipeline `1828059` — все обязательные job'ы `success`).

## 3. WMI-драйвер и upstream-патчи
- **Out-of-tree DKMS ([`magicbook-wmi-dkms`](https://github.com/mfthesun/magicbook-wmi-dkms)):** собраны `huawei-wmi-dra 0.5` → `0.6` и демон `honor-dra-helper.py` с точной таблицей автоподсветки из Windows `osdservice.exe`, переключением герцовки `Fn+R`, камеры `F8` и фиксом `Fn-Lock` через WMI `0x0604`/`0x0704`.
- **`systemd`:** PR [`#45365`](https://github.com/systemd/systemd/pull/45365) (подавление фиктивного скан-кода `0xf7`) **принят в `systemd main`** (`b052ce3d933b`).
- **`aymanbagabas/Huawei-WMI`:** единый PR `#120` по просьбе мейнтейнера разделён на 3 stacked PR (`#121` kbd LED, `#122` `platform_profile`, `#123` `hwmon`).
- **Linux kernel (`pdx86/for-next` + `hwmon`):** пройдена итерация ревью `v1` → `v10` (Sashiko, Ilpo Järvinen, Guenter Roeck — получено `Acked-by` на `honor-fmi`, `platform_profile` уступлен серии Fuwei). Серия `v10 0/5` (rebase поверх `9568b9489`, `LED_RETAIN_AT_SHUTDOWN`, кэширование `has_method_guid`) отправлена 16.12.2026 (Patchwork `#1245474`). На живом `DRA-XX` проверена и подтверждена `Tested-by` серия Fuwei `v6` (`#1246403`, `platform_profile` + `HUNTER` `mode 3`), а также выполнен тест 4-байтного буфера `\GFNS` для патча Christoph Müllner (`CREF-XX`).

## 4. GNOME-расширение и реорганизация (декабрь 2026)
- **Универсальное расширение ([`magicbook-gnome-extension`](https://github.com/mfthesun/magicbook-gnome-extension)):** от простого переключателя подсветки выросло до полноценного Quick Settings-центра для любых MagicBook/MateBook:
  - быстрые действия по ЛКМ / ПКМ / СКМ на обеих плитках;
  - сохранение порогов зарядки в GSettings с отключением конфликтующего лимита UPower;
  - плавная перцептивная автояркость экрана по заводской кривой `PROP_RESPONSE_CURVE` через нативный GNOME `brightnessManager.autoBrightnessTarget` с учётом ручной поправки (`12fbc2c`);
  - OSD-уведомления о подключении/отключении питания от сети и предупреждение о слабой зарядке с настройками `osd-ac-power` / `osd-weak-charger` (`6223e04`);
  - строка здоровья и циклов батареи, нативное окно настроек `prefs.js` (GTK4/libadwaita).
- **Реорганизация репозиториев:** код WMI-драйвера и GNOME-расширения вынесены из хаба в самостоятельные репозитории с собственными README, лицензиями, CI и защитой веток `main`; удалён устаревший сторонний релиз `v1.0.0` в `fpc-a921`.

## 5. Батарейная телеметрия и стабилизация экосистемы (31.12.2026)
- **BTEM и напряжения ячеек:** по живому RO-WMI дампу подтверждены температура батареи `GTMP(0x0E)` и четыре напряжения групп `GBAI 0x07..0x0A`. Они экспортируются через `huawei_wmi` `hwmon`, `magicbook-ctl` и GNOME Quick Settings (`a8ea907` / `aa2a840`, PR #1); сумма ячеек сверена с `BAT0/voltage_now`, отрицательная BTEM покрыта C-векторами.
- **Динамический WMI:** повторные 124/124 RO-вызова на батарее и под CPU-нагрузкой (`ok=122`, `nonzero_status=2`, `error=0`) подтвердили изменения `GADI`, `GCVA`, `GPCI(2)` и mailbox `GTMP`; независимый verdict `pass`.
- **P0–P2 и CI:** DKMS installer/CI (`dbd981f`) и GNOME prefs/OSD lifecycle (`694363a`) приняты через PR #2. Добавлены динамическое удаление DKMS-версий, `udevadm trigger`, `qmllint`/packaging, динамические частоты Mutter и надёжный OSD retry. Python 16/16, Node 26/26, GJS regression, DKMS build и headless UI зелёные.
- **fpca921:** живой A/B частично подтверждён (`raw` и fail-closed `dead+quality`); настоящий FPN не получен, `GET_DEAD_PIXELS=0x0a` завершился timeout. Поэтому полноценные TAR/FAR, `TLS chunk 64` и `POWER=0x13` оставлены как отдельные эксперименты, а не как подтверждённая функциональность.
