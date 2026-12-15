'use strict';

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';
import UPower from 'gi://UPowerGlib';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';
import * as QuickSettings from 'resource:///org/gnome/shell/ui/quickSettings.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const LED_DIR = '/sys/class/leds/platform::kbd_backlight';
const BRIGHTNESS_PATH = `${LED_DIR}/brightness`;
const MAX_BRIGHTNESS_PATH = `${LED_DIR}/max_brightness`;
const HW_CHANGED_PATH = `${LED_DIR}/brightness_hw_changed`;
const AUTO_MODE_PATH = `${LED_DIR}/auto_mode`;
const STOP_TIMEOUT_PATH = `${LED_DIR}/stop_timeout`;
const CHARGE_THRESH_PATH = '/sys/devices/platform/huawei-wmi/charge_control_thresholds';
const FN_LOCK_PATH = '/sys/devices/platform/huawei-wmi/fn_lock_state';
const OSD_TRIGGER_PATH = '/run/honor-dra-osd';

const IS_RU = GLib.get_language_names().some(l => l.startsWith('ru'));
const lowerFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);
const STR = IS_RU ? {
    title: 'Клавиатура',
    auto: 'Авто',
    autoShort: 'Авто',
    low: 'Слабая',
    high: 'Сильная',
    off: 'Выкл',
    offLong: 'Выключена',
    timerHeader: 'Автовыключение',
    never: 'Никогда',
    sec: s => `${s} с`,
    secLong: s => `${s} секунд`,
    min: m => `${m} мин`,
    minLong: m => m === 1 ? '1 минута' : `${m} минут`,
    osdBacklight: mode => `Подсветка: ${lowerFirst(mode)}`,
    osdTimer: label => `Автовыключение: ${lowerFirst(label)}`,
    fnLock: 'Fn-Lock',
    osdFnLockOn: 'Fn-Lock: включён',
    osdFnLockOff: 'Fn-Lock: выключен',
    magicbookTitle: 'Ноутбук',
    rateHeader: 'Частота экрана',
    hz: r => `${r} Гц`,
    osdRate: r => `Экран: ${r} Гц`,
    batteryHeader: 'Защита батареи',
    batHome: 'Дом (40–70%)',
    batHomeShort: '40–70%',
    batOffice: 'Офис (70–90%)',
    batOfficeShort: '70–90%',
    batTravel: 'Поездка (95–100%)',
    batTravelShort: '95–100%',
    batFull: 'Без ограничений (100%)',
    batFullShort: '100%',
    topOff: 'Зарядить до 100% один раз',
    topOffShort: '100% (разово)',
    osdBattery: label => `Батарея: ${lowerFirst(label)}`,
    osdTopOffOn: 'Батарея: 100% один раз',
    osdTopOffDone: 'Лимит батареи восстановлен',
    osdPerf: 'Режим: производительный',
    osdBal: 'Режим: сбалансированный',
    osdSaver: 'Режим: энергосбережение',
    fans: (f1, f2) => (f1 === 0 && f2 === 0)
        ? 'Вентиляторы: выключены'
        : `Вентиляторы: ${f1} и ${f2} об/мин`,
    permTitle: 'Нет прав на запись sysfs',
    permBody: 'Обновите udev-правило: sudo bash honor-dra-0.6/install.sh',
} : {
    title: 'Keyboard',
    auto: 'Auto',
    autoShort: 'Auto',
    low: 'Low',
    high: 'High',
    off: 'Off',
    offLong: 'Off',
    timerHeader: 'Auto-off timer',
    never: 'Never',
    sec: s => `${s} s`,
    secLong: s => `${s} seconds`,
    min: m => `${m} min`,
    minLong: m => m === 1 ? '1 minute' : `${m} minutes`,
    osdBacklight: mode => `Backlight: ${mode}`,
    osdTimer: label => `Auto-off: ${label}`,
    fnLock: 'Fn-Lock',
    osdFnLockOn: 'Fn-Lock: On',
    osdFnLockOff: 'Fn-Lock: Off',
    magicbookTitle: 'Laptop',
    rateHeader: 'Refresh rate',
    hz: r => `${r} Hz`,
    osdRate: r => `Display: ${r} Hz`,
    batteryHeader: 'Battery protection',
    batHome: 'Home (40–70%)',
    batHomeShort: '40–70%',
    batOffice: 'Office (70–90%)',
    batOfficeShort: '70–90%',
    batTravel: 'Travel (95–100%)',
    batTravelShort: '95–100%',
    batFull: 'Full charge (100%)',
    batFullShort: '100%',
    topOff: 'Top off to 100% once',
    topOffShort: '100% (once)',
    osdBattery: label => `Battery: ${label}`,
    osdTopOffOn: 'Battery: 100% once',
    osdTopOffDone: 'Battery limit restored',
    osdPerf: 'Mode: Performance',
    osdBal: 'Mode: Balanced',
    osdSaver: 'Mode: Power Saver',
    fans: (f1, f2) => (f1 === 0 && f2 === 0)
        ? 'Fans: Off'
        : `Fans: ${f1} & ${f2} RPM`,
    permTitle: 'Permission denied for MagicBook sysfs',
    permBody: 'Update the udev rule: sudo bash honor-dra-0.6/install.sh',
};

const TIMEOUT_OPTIONS = [
    {seconds: 15, short: STR.sec(15), label: STR.secLong(15)},
    {seconds: 30, short: STR.sec(30), label: STR.secLong(30)},
    {seconds: 60, short: STR.min(1), label: STR.minLong(1)},
    {seconds: 300, short: STR.min(5), label: STR.minLong(5)},
    {seconds: 0, short: STR.never, label: STR.never},
];

const BATTERY_PRESETS = [
    {start: 40, end: 70, label: STR.batHome, short: STR.batHomeShort},
    {start: 70, end: 90, label: STR.batOffice, short: STR.batOfficeShort},
    {start: 95, end: 100, label: STR.batTravel, short: STR.batTravelShort},
    {start: 0, end: 100, label: STR.batFull, short: STR.batFullShort},
];

// Matches Windows osdservice.exe 3-ladder hysteresis table: [minLux, maxLux, levelIdx] (2=high, 1=low, 0=off)
const ALS_LADDERS = [
    [0.0, 110.0, 2],
    [90.0, 260.0, 1],
    [240.0, Infinity, 0],
];

function fileExists(path) {
    return GLib.file_test(path, GLib.FileTest.EXISTS);
}

function readText(path, fallback = null) {
    try {
        const [, bytes] = GLib.file_get_contents(path);
        return new TextDecoder().decode(bytes).trim();
    } catch {
        return fallback;
    }
}

function readInt(path, fallback = null) {
    const text = readText(path, null);
    if (text === null)
        return fallback;
    const val = parseInt(text, 10);
    return Number.isNaN(val) ? fallback : val;
}

function parseTimeoutSeconds(text) {
    const match = /^(\d+)([smhd]?)$/.exec(text.trim());
    if (!match)
        return null;
    const multiplier = {s: 1, m: 60, h: 3600, d: 86400}[match[2] || 's'];
    const seconds = Number(match[1]) * multiplier;
    return Number.isSafeInteger(seconds) ? seconds : null;
}

function readFloat(path, fallback = null) {
    const text = readText(path, null);
    if (text === null)
        return fallback;
    const val = parseFloat(text);
    return Number.isNaN(val) ? fallback : val;
}

function writeValue(path, value) {
    const file = Gio.File.new_for_path(path);
    const data = new TextEncoder().encode(`${value}\n`);
    file.replace_contents(data, null, false, Gio.FileCreateFlags.NONE, null);
}

function showOsd(iconName, label) {
    try {
        const icon = Gio.ThemedIcon.new(iconName);
        if (typeof Main.osdWindowManager.showAll === 'function')
            Main.osdWindowManager.showAll(icon, label);
        else
            Main.osdWindowManager.show(-1, icon, label);
    } catch {
        // Ignore OSD errors on unsupported shell versions
    }
}

function enableAllMouseButtons(toggle) {
    const mainButton = toggle._box?.get_first_child();
    if (mainButton)
        mainButton.button_mask = St.ButtonMask.ONE | St.ButtonMask.TWO | St.ButtonMask.THREE;
}

function listSubdirs(dirPath) {
    const dirs = [];
    try {
        const dir = Gio.File.new_for_path(dirPath);
        const iter = dir.enumerate_children('standard::name', Gio.FileQueryInfoFlags.NONE, null);
        let info;
        while ((info = iter.next_file(null)) !== null)
            dirs.push(`${dirPath}/${info.get_name()}`);
    } catch {
        // Directory not present
    }
    return dirs;
}

function findAlsSensor() {
    for (const devDir of listSubdirs('/sys/bus/iio/devices')) {
        const name = readText(`${devDir}/name`, '');
        if (name && name.toLowerCase().includes('als')) {
            const rawPath = `${devDir}/in_illuminance_raw`;
            if (fileExists(rawPath)) {
                return {
                    rawPath,
                    scale: readFloat(`${devDir}/in_illuminance_scale`, 1.0),
                    offset: readFloat(`${devDir}/in_illuminance_offset`, 0.0),
                };
            }
        }
    }
    return null;
}

function findHwmonFans() {
    for (const hwDir of listSubdirs('/sys/class/hwmon')) {
        if (readText(`${hwDir}/name`, '') === 'huawei_wmi') {
            const fan1Path = `${hwDir}/fan1_input`;
            const fan2Path = `${hwDir}/fan2_input`;
            if (fileExists(fan1Path) && fileExists(fan2Path))
                return {fan1Path, fan2Path};
        }
    }
    return null;
}

const MagicBookKbdToggle = GObject.registerClass(
class MagicBookKbdToggle extends QuickSettings.QuickMenuToggle {
    _init(settings) {
        super._init({
            title: STR.title,
            iconName: 'input-keyboard-symbolic',
            toggleMode: false,
        });
        enableAllMouseButtons(this);

        this._settings = settings ?? null;

        this._lastActiveMode = 'auto';
        this._currentModeKey = 'off';
        this._lastHwMode = null;
        this._userspaceAuto = false;
        this._alsSensor = findAlsSensor();
        this._alsLadder = 0;
        this._alsTimerId = 0;
        this._permNotified = false;
        this._syncing = false;
        this._hwMonitor = null;

        this.menu.setHeader('input-keyboard-symbolic', STR.title, '');

        // Section 1: Backlight mode
        this._modeSection = new PopupMenu.PopupMenuSection();
        this._autoItem = new PopupMenu.PopupMenuItem(STR.auto);
        this._lowItem = new PopupMenu.PopupMenuItem(STR.low);
        this._highItem = new PopupMenu.PopupMenuItem(STR.high);
        this._offItem = new PopupMenu.PopupMenuItem(STR.offLong);

        this._autoItem.connect('activate', () => this._setMode('auto'));
        this._lowItem.connect('activate', () => this._setMode('low'));
        this._highItem.connect('activate', () => this._setMode('high'));
        this._offItem.connect('activate', () => this._setMode('off'));

        this._modeSection.addMenuItem(this._autoItem);
        this._modeSection.addMenuItem(this._lowItem);
        this._modeSection.addMenuItem(this._highItem);
        this._modeSection.addMenuItem(this._offItem);
        this.menu.addMenuItem(this._modeSection);

        // Section 2: Auto-off timer (stop_timeout)
        this._timerSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.timerHeader);
        this._timerSection = new PopupMenu.PopupMenuSection();
        this._timeoutItems = TIMEOUT_OPTIONS.map(opt => {
            const item = new PopupMenu.PopupMenuItem(opt.label);
            item.connect('activate', () => this._setTimeout(opt.seconds));
            this._timerSection.addMenuItem(item);
            return {opt, item};
        });
        this.menu.addMenuItem(this._timerSeparator);
        this.menu.addMenuItem(this._timerSection);

        // Section 3: Fn-Lock
        this._fnLockSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._fnLockItem = new PopupMenu.PopupSwitchMenuItem(STR.fnLock, false);
        this._fnLockItem.connect('toggled', (_item, state) => {
            if (!this._syncing)
                this._setFnLock(state);
        });
        this.menu.addMenuItem(this._fnLockSeparator);
        this.menu.addMenuItem(this._fnLockItem);

        // Click actions: LMB cycles backlight mode, RMB cycles auto-off timer, MMB toggles Fn-Lock
        this.connect('clicked', (_actor, button) => {
            if (this._syncing)
                return;
            if (button === 3) {
                this._cycleTimeout();
            } else if (button === 2) {
                if (fileExists(FN_LOCK_PATH))
                    this._setFnLock(readInt(FN_LOCK_PATH, 0) !== 1);
            } else {
                this._cycleMode();
            }
        });

        this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (isOpen)
                this._sync();
        });

        this._watchHwChanged();
        if (this._settings?.get_boolean('kbd-auto-mode')) {
            if (fileExists(AUTO_MODE_PATH)) {
                if (readInt(AUTO_MODE_PATH, 0) !== 1)
                    this._writeSafe(AUTO_MODE_PATH, 1);
            } else if (this._alsSensor) {
                this._startUserspaceAuto();
            }
        }
        this._sync();
    }

    _watchHwChanged() {
        const path = fileExists(HW_CHANGED_PATH) ? HW_CHANGED_PATH : BRIGHTNESS_PATH;
        if (!fileExists(path))
            return;
        try {
            const file = Gio.File.new_for_path(path);
            this._hwMonitor = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
            this._hwMonitor.connect('changed', () => this._sync(true));
        } catch {
            this._hwMonitor = null;
        }
    }

    _writeSafe(path, value) {
        try {
            writeValue(path, value);
            this._sync();
            return true;
        } catch {
            if (!this._permNotified) {
                this._permNotified = true;
                Main.notify(STR.permTitle, STR.permBody);
            }
            this._sync();
            return false;
        }
    }

    _stopUserspaceAuto() {
        this._userspaceAuto = false;
        if (this._alsTimerId) {
            GLib.source_remove(this._alsTimerId);
            this._alsTimerId = 0;
        }
    }

    _tickUserspaceAuto() {
        if (!this._userspaceAuto || !this._alsSensor || fileExists(AUTO_MODE_PATH)) {
            this._alsTimerId = 0;
            return GLib.SOURCE_REMOVE;
        }
        const raw = readFloat(this._alsSensor.rawPath, null);
        if (raw === null)
            return GLib.SOURCE_CONTINUE;

        const lux = (raw + this._alsSensor.offset) * this._alsSensor.scale;
        const [lo, hi] = ALS_LADDERS[this._alsLadder];
        if (lux < lo || lux > hi) {
            for (let i = 0; i < ALS_LADDERS.length; i++) {
                if (lux >= ALS_LADDERS[i][0] && lux <= ALS_LADDERS[i][1]) {
                    this._alsLadder = i;
                    break;
                }
            }
        }
        const levelIdx = ALS_LADDERS[this._alsLadder][2];
        const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
        const lowB = maxB >= 10 ? 4 : 1;
        const targetB = levelIdx === 2 ? maxB : (levelIdx === 1 ? lowB : 0);
        if (readInt(BRIGHTNESS_PATH, -1) !== targetB)
            this._writeSafe(BRIGHTNESS_PATH, targetB);
        return GLib.SOURCE_CONTINUE;
    }

    _startUserspaceAuto() {
        this._stopUserspaceAuto();
        if (!this._alsSensor)
            return;
        this._userspaceAuto = true;
        this._alsLadder = 0;
        this._tickUserspaceAuto();
        this._alsTimerId = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT, 5, () => this._tickUserspaceAuto());
    }

    _setMode(mode) {
        const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
        const lowB = maxB >= 10 ? 4 : 1;
        let ok = false;
        let osdLabel = STR.offLong;
        if (mode === 'auto') {
            this._lastActiveMode = 'auto';
            osdLabel = STR.autoShort;
            if (fileExists(AUTO_MODE_PATH)) {
                this._stopUserspaceAuto();
                ok = this._writeSafe(AUTO_MODE_PATH, 1);
            } else {
                this._startUserspaceAuto();
                this._sync();
                ok = true;
            }
        } else if (mode === 'low') {
            this._stopUserspaceAuto();
            this._lastActiveMode = 'low';
            osdLabel = STR.low;
            ok = this._writeSafe(BRIGHTNESS_PATH, lowB);
        } else if (mode === 'high') {
            this._stopUserspaceAuto();
            this._lastActiveMode = 'high';
            osdLabel = STR.high;
            ok = this._writeSafe(BRIGHTNESS_PATH, maxB);
        } else {
            this._stopUserspaceAuto();
            ok = this._writeSafe(BRIGHTNESS_PATH, 0);
        }
        if (ok)
            showOsd('keyboard-brightness-symbolic', STR.osdBacklight(osdLabel));
    }

    _setTimeout(seconds) {
        if (this._writeSafe(STOP_TIMEOUT_PATH, seconds)) {
            const match = TIMEOUT_OPTIONS.find(o => o.seconds === seconds);
            const label = match ? match.label : (seconds === 0 ? STR.never : STR.sec(seconds));
            showOsd('preferences-system-time-symbolic', STR.osdTimer(label));
        }
    }

    _setFnLock(enable) {
        if (this._writeSafe(FN_LOCK_PATH, enable ? 1 : 0))
            showOsd('input-keyboard-symbolic', enable ? STR.osdFnLockOn : STR.osdFnLockOff);
    }

    _cycleMode() {
        const canAuto = fileExists(AUTO_MODE_PATH) || this._alsSensor !== null;
        const order = canAuto ? ['auto', 'low', 'high', 'off'] : ['low', 'high', 'off'];
        const idx = order.indexOf(this._currentModeKey);
        const next = order[(idx + 1) % order.length];
        this._setMode(next);
    }

    _cycleTimeout() {
        if (!fileExists(STOP_TIMEOUT_PATH))
            return;
        const cur = parseTimeoutSeconds(readText(STOP_TIMEOUT_PATH, ''));
        const idx = TIMEOUT_OPTIONS.findIndex(o => o.seconds === cur);
        const next = TIMEOUT_OPTIONS[(idx + 1) % TIMEOUT_OPTIONS.length];
        this._setTimeout(next.seconds);
    }

    _formatTimeoutShort(seconds) {
        const match = TIMEOUT_OPTIONS.find(o => o.seconds === seconds);
        if (match)
            return match.short;
        return seconds === 0 ? STR.never : STR.sec(seconds);
    }

    _sync(fromHwEvent = false) {
        this._syncing = true;
        try {
            const hasHwAuto = fileExists(AUTO_MODE_PATH);
            const hasAuto = hasHwAuto || this._alsSensor !== null;
            const hasTimeout = fileExists(STOP_TIMEOUT_PATH);
            const hasFnLock = fileExists(FN_LOCK_PATH);

            this._autoItem.visible = hasAuto;
            this._timerSeparator.visible = hasTimeout;
            this._timerSection.actor.visible = hasTimeout;
            this._fnLockSeparator.visible = hasFnLock;
            this._fnLockItem.visible = hasFnLock;
            if (hasFnLock)
                this._fnLockItem.setToggleState(readInt(FN_LOCK_PATH, 0) === 1);

            const autoOn = hasHwAuto
                ? readInt(AUTO_MODE_PATH, 0) === 1
                : this._userspaceAuto;
            if (this._settings && this._settings.get_boolean('kbd-auto-mode') !== autoOn)
                this._settings.set_boolean('kbd-auto-mode', autoOn);
            const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
            const curB = readInt(BRIGHTNESS_PATH, 0);

            let modeKey = 'off';
            let modeText = STR.off;
            if (autoOn) {
                modeKey = 'auto';
                modeText = STR.autoShort;
                this._lastActiveMode = 'auto';
            } else if (curB >= maxB) {
                modeKey = 'high';
                modeText = STR.high;
                this._lastActiveMode = 'high';
            } else if (curB > 0) {
                modeKey = 'low';
                modeText = STR.low;
                this._lastActiveMode = 'low';
            }

            if (fromHwEvent && modeKey !== this._lastHwMode)
                showOsd('keyboard-brightness-symbolic',
                    STR.osdBacklight(modeKey === 'off' ? STR.offLong : modeText));
            this._lastHwMode = modeKey;
            this._currentModeKey = modeKey;

            this.checked = modeKey !== 'off';

            this._autoItem.setOrnament(modeKey === 'auto' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._lowItem.setOrnament(modeKey === 'low' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._highItem.setOrnament(modeKey === 'high' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._offItem.setOrnament(modeKey === 'off' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);

            let subtitle = modeText;
            if (hasTimeout) {
                const sec = parseTimeoutSeconds(readText(STOP_TIMEOUT_PATH, ''));
                if (sec !== null && sec >= 0) {
                    for (const {opt, item} of this._timeoutItems)
                        item.setOrnament(opt.seconds === sec ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                    if (modeKey !== 'off')
                        subtitle = `${modeText} · ${this._formatTimeoutShort(sec)}`;
                }
            }

            this.subtitle = subtitle;
            this.menu.setHeader('input-keyboard-symbolic', STR.title, subtitle);
        } finally {
            this._syncing = false;
        }
    }

    destroy() {
        this._stopUserspaceAuto();
        if (this._hwMonitor) {
            this._hwMonitor.cancel();
            this._hwMonitor = null;
        }
        super.destroy();
    }
});

const MagicBookControlToggle = GObject.registerClass(
class MagicBookControlToggle extends QuickSettings.QuickMenuToggle {
    _init(settings) {
        super._init({
            title: STR.magicbookTitle,
            iconName: 'computer-symbolic',
            toggleMode: false,
        });
        enableAllMouseButtons(this);

        this._settings = settings ?? null;
        this._rateRestored = false;
        this._displayState = null;

        this._permNotified = false;
        this._rateText = '';
        this._batText = '';
        this._fanTimerId = 0;
        this._hwmonFans = findHwmonFans();
        this._toppingOff = false;
        this._savedThresholds = null;
        this._syncingBat = false;
        this._upowerClient = null;
        this._upowerDev = null;
        this._upowerSignals = [];

        this.menu.setHeader('computer-symbolic', STR.magicbookTitle, '');

        // Section 1: Display refresh rate
        this._rateSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.rateHeader);
        this._rateSection = new PopupMenu.PopupMenuSection();
        this.menu.addMenuItem(this._rateSeparator);
        this.menu.addMenuItem(this._rateSection);

        // Section 2: Battery protection presets (HONOR PC Manager)
        this._batSeparator = new PopupMenu.PopupSeparatorMenuItem(STR.batteryHeader);
        this._batSection = new PopupMenu.PopupMenuSection();
        this._batItems = BATTERY_PRESETS.map(preset => {
            const item = new PopupMenu.PopupMenuItem(preset.label);
            item.connect('activate', () => this._setBatteryPreset(preset));
            this._batSection.addMenuItem(item);
            return {preset, item};
        });
        this._topOffItem = new PopupMenu.PopupSwitchMenuItem(STR.topOff, false);
        this._topOffItem.connect('toggled', (_item, state) => {
            if (!this._syncingBat)
                this._setTopOff(state);
        });
        this._batSection.addMenuItem(this._topOffItem);
        this.menu.addMenuItem(this._batSeparator);
        this.menu.addMenuItem(this._batSection);

        // Section 3: Fan speeds (read-only, refreshed only while menu is open)
        this._fanSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._fanItem = new PopupMenu.PopupMenuItem('', {reactive: false});
        this.menu.addMenuItem(this._fanSeparator);
        this.menu.addMenuItem(this._fanItem);

        // Click actions: LMB cycles battery preset, RMB cycles refresh rate, MMB toggles one-time 100%
        this.connect('clicked', (_actor, button) => {
            if (button === 3) {
                this._cycleRefreshRate();
            } else if (button === 2) {
                if (fileExists(CHARGE_THRESH_PATH))
                    this._setTopOff(!this._toppingOff);
            } else {
                this._cycleBatteryPreset();
            }
        });

        this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (isOpen) {
                this._syncBattery();
                this._syncDisplay();
                this._syncFans();
                this._startFanTimer();
            } else {
                this._stopFanTimer();
            }
        });

        this._restoreTopOffState();
        this._restoreBatteryPreset();
        this._syncBattery();
        this._syncDisplay();
        this._syncFans();

        this._monitorsChangedId = Gio.DBus.session.signal_subscribe(
            'org.gnome.Mutter.DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'MonitorsChanged',
            '/org/gnome/Mutter/DisplayConfig',
            null,
            Gio.DBusSignalFlags.NONE,
            () => this._syncDisplay()
        );
    }

    _updateSubtitle() {
        const parts = [];
        if (this._rateText)
            parts.push(this._rateText);
        if (this._batText)
            parts.push(this._batText);
        const subtitle = parts.join(' · ');
        this.subtitle = subtitle;
        this.menu.setHeader('computer-symbolic', STR.magicbookTitle, subtitle);
    }

    _syncBattery() {
        this._syncingBat = true;
        try {
            const hasBat = fileExists(CHARGE_THRESH_PATH);
            this._batSeparator.visible = hasBat;
            this._batSection.actor.visible = hasBat;
            this._topOffItem.visible = hasBat;
            if (!hasBat) {
                this._batText = '';
                this._updateSubtitle();
                return;
            }
            const raw = readText(CHARGE_THRESH_PATH, '');
            const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
            const start = parts[0];
            const end = parts[1];
            if (this._toppingOff && !(start === 0 && end >= 100)) {
                this._stopTopOffWatch();
                this._toppingOff = false;
                this._savedThresholds = null;
                this._saveTopOffState(false);
            }
            let matched = null;
            for (const {preset, item} of this._batItems) {
                const isMatch = start === preset.start && end === preset.end;
                item.setOrnament(isMatch ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                if (isMatch)
                    matched = preset;
            }
            this._topOffItem.setToggleState(this._toppingOff);
            if (this._toppingOff)
                this._batText = STR.topOffShort;
            else if (matched)
                this._batText = matched.short;
            else if (!Number.isNaN(start) && !Number.isNaN(end))
                this._batText = end >= 100 && start === 0 ? '100%' : `${start}–${end}%`;
            else
                this._batText = '';
            this._updateSubtitle();
        } finally {
            this._syncingBat = false;
        }
    }

    _writeThresholds(start, end) {
        try {
            writeValue(CHARGE_THRESH_PATH, `${start} ${end}`);
            return true;
        } catch {
            if (!this._permNotified) {
                this._permNotified = true;
                Main.notify(STR.permTitle, STR.permBody);
            }
            return false;
        }
    }

    _disableUpowerChargeThreshold(onDone = null) {
        Gio.DBus.system.call(
            'org.freedesktop.UPower',
            '/org/freedesktop/UPower/devices/battery_BAT0',
            'org.freedesktop.UPower.Device',
            'EnableChargeThreshold',
            new GLib.Variant('(b)', [false]),
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (_conn, res) => {
                try {
                    Gio.DBus.system.call_finish(res);
                } catch {
                    // Ignore if UPower threshold control is unavailable
                }
                if (onDone)
                    onDone();
            }
        );
    }

    _saveBatteryPreset(start, end) {
        if (!this._settings)
            return;
        this._settings.set_int('charge-start-threshold', start);
        this._settings.set_int('charge-end-threshold', end);
    }

    _restoreBatteryPreset() {
        if (this._toppingOff || !this._settings)
            return;
        const savedStart = this._settings.get_int('charge-start-threshold');
        const savedEnd = this._settings.get_int('charge-end-threshold');
        if (savedStart < 0 || savedEnd <= 0 || savedEnd > 100)
            return;
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const curStart = parts[0];
        const curEnd = parts[1];
        if (curStart !== savedStart || curEnd !== savedEnd) {
            this._disableUpowerChargeThreshold(() => {
                this._writeThresholds(savedStart, savedEnd);
                this._syncBattery();
            });
        }
    }

    _setBatteryPreset(preset) {
        this._stopTopOffWatch();
        this._toppingOff = false;
        this._savedThresholds = null;
        this._saveTopOffState(false);
        this._saveBatteryPreset(preset.start, preset.end);
        this._disableUpowerChargeThreshold(() => {
            if (this._writeThresholds(preset.start, preset.end))
                showOsd('battery-good-symbolic', STR.osdBattery(preset.label));
            this._syncBattery();
        });
    }

    _cycleBatteryPreset() {
        if (!fileExists(CHARGE_THRESH_PATH))
            return;
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const idx = BATTERY_PRESETS.findIndex(p => p.start === parts[0] && p.end === parts[1]);
        const next = BATTERY_PRESETS[(idx + 1) % BATTERY_PRESETS.length];
        this._setBatteryPreset(next);
    }

    _cycleRefreshRate() {
        if (!this._displayState || this._displayState.candidates.length < 2)
            return;
        const {serial, logicalMonitors, currentModes, targetConn, candidates, curId} = this._displayState;
        const idx = candidates.findIndex(c => c.id === curId);
        const next = candidates[(idx + 1) % candidates.length];
        this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, next);
    }

    _saveTopOffState(active, start = -1, end = -1) {
        if (!this._settings)
            return;
        this._settings.set_boolean('top-off-active', active);
        this._settings.set_int('top-off-saved-start', active ? start : -1);
        this._settings.set_int('top-off-saved-end', active ? end : -1);
    }

    _startTopOffWatch() {
        this._stopTopOffWatch();
        this._upowerClient = UPower.Client.new();
        this._upowerDev = this._upowerClient.get_display_device();
        this._upowerSignals = [
            this._upowerDev.connect('notify::percentage', () => this._checkTopOffComplete()),
            this._upowerDev.connect('notify::state', () => this._checkTopOffComplete()),
        ];
    }

    _restoreTopOffState() {
        if (!this._settings?.get_boolean('top-off-active'))
            return;
        const savedStart = this._settings.get_int('top-off-saved-start');
        const savedEnd = this._settings.get_int('top-off-saved-end');
        const raw = readText(CHARGE_THRESH_PATH, '');
        const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
        const curStart = parts[0];
        const curEnd = parts[1];
        if (savedStart >= 0 && savedEnd > 0 && savedEnd <= 100 &&
            curStart === 0 && curEnd >= 100) {
            this._savedThresholds = [savedStart, savedEnd];
            this._toppingOff = true;
            this._startTopOffWatch();
            this._checkTopOffComplete();
        } else {
            this._saveTopOffState(false);
        }
    }

    _stopTopOffWatch() {
        if (this._upowerDev) {
            for (const id of this._upowerSignals)
                this._upowerDev.disconnect(id);
        }
        this._upowerSignals = [];
        this._upowerDev = null;
        this._upowerClient = null;
    }

    _checkTopOffComplete() {
        if (!this._toppingOff || !this._upowerDev)
            return;
        const pct = this._upowerDev.percentage;
        const state = this._upowerDev.state;
        const done = state === UPower.DeviceState.FULLY_CHARGED ||
            pct >= 99.5 ||
            state === UPower.DeviceState.DISCHARGING;
        if (!done)
            return;

        this._stopTopOffWatch();
        this._toppingOff = false;
        this._saveTopOffState(false);
        if (this._savedThresholds) {
            const [s, e] = this._savedThresholds;
            this._savedThresholds = null;
            if (this._writeThresholds(s, e))
                showOsd('battery-full-charged-symbolic', STR.osdTopOffDone);
        }
        this._syncBattery();
    }

    _setTopOff(enable) {
        if (enable) {
            const raw = readText(CHARGE_THRESH_PATH, '');
            const parts = raw.split(/\s+/).map(n => parseInt(n, 10));
            const start = parts[0];
            const end = parts[1];
            if (Number.isNaN(start) || Number.isNaN(end) || (start === 0 && end >= 100)) {
                this._toppingOff = false;
                this._syncBattery();
                return;
            }
            this._savedThresholds = [start, end];
            if (!this._writeThresholds(0, 100)) {
                this._savedThresholds = null;
                this._toppingOff = false;
                this._syncBattery();
                return;
            }
            this._toppingOff = true;
            this._saveTopOffState(true, start, end);
            this._startTopOffWatch();
            showOsd('battery-full-charging-symbolic', STR.osdTopOffOn);
            this._syncBattery();
        } else {
            this._stopTopOffWatch();
            this._toppingOff = false;
            this._saveTopOffState(false);
            if (this._savedThresholds) {
                const [s, e] = this._savedThresholds;
                this._savedThresholds = null;
                if (this._writeThresholds(s, e))
                    showOsd('battery-good-symbolic', STR.osdTopOffDone);
            }
            this._syncBattery();
        }
    }

    _syncDisplay() {
        Gio.DBus.session.call(
            'org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'GetCurrentState',
            null,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (_conn, res) => {
                try {
                    const reply = Gio.DBus.session.call_finish(res);
                    const [serial, monitors, logicalMonitors] = reply.deepUnpack();
                    this._populateDisplayMenu(serial, monitors, logicalMonitors);
                } catch {
                    this._displayState = null;
                    this._rateSeparator.visible = false;
                    this._rateSection.actor.visible = false;
                }
            }
        );
    }

    _populateDisplayMenu(serial, monitors, logicalMonitors) {
        if (!monitors || monitors.length === 0) {
            this._displayState = null;
            this._rateSeparator.visible = false;
            this._rateSection.actor.visible = false;
            return;
        }

        const currentModes = new Map();
        let targetMon = null;
        for (const mon of monitors) {
            const conn = mon[0][0];
            for (const m of mon[1]) {
                if (m[6]?.['is-current']?.deepUnpack?.() === true || m[6]?.['is-current'] === true) {
                    currentModes.set(conn, m[0]);
                    break;
                }
            }
            if (!targetMon || (conn.startsWith('eDP') && !targetMon[0][0].startsWith('eDP')))
                targetMon = mon;
        }

        const targetConn = targetMon[0][0];
        const isCurrent = m => m[6]?.['is-current']?.deepUnpack?.() === true || m[6]?.['is-current'] === true;
        const getVrr = m => (m[6]?.['refresh-rate-mode']?.deepUnpack?.() ?? m[6]?.['refresh-rate-mode']) === 'variable';

        const curMode = targetMon[1].find(isCurrent);
        if (!curMode) {
            this._displayState = null;
            this._rateSeparator.visible = false;
            this._rateSection.actor.visible = false;
            return;
        }

        const [curId, curW, curH, curRate] = curMode;
        const wantVrr = getVrr(curMode);

        const collect = matchVrr => {
            const byHz = new Map();
            for (const m of targetMon[1]) {
                const [mId, w, h, rate] = m;
                if (w !== curW || h !== curH)
                    continue;
                if (matchVrr !== null && getVrr(m) !== matchVrr)
                    continue;
                const hz = Math.round(rate);
                if (!byHz.has(hz) || mId === curId)
                    byHz.set(hz, {id: mId, hz, rate});
            }
            return [...byHz.values()].sort((a, b) => a.rate - b.rate);
        };

        let candidates = collect(wantVrr);
        if (candidates.length < 2)
            candidates = collect(null);

        this._rateSection.removeAll();
        const showRates = candidates.length >= 2;
        this._rateSeparator.visible = showRates;
        this._rateSection.actor.visible = showRates;

        const curHz = Math.round(curRate);
        this._rateText = STR.hz(curHz);
        this._updateSubtitle();

        if (!showRates) {
            this._displayState = null;
            return;
        }

        this._displayState = {serial, logicalMonitors, currentModes, targetConn, candidates, curId};

        if (!this._rateRestored) {
            this._rateRestored = true;
            const savedHz = this._settings?.get_int('preferred-refresh-rate') ?? 0;
            if (savedHz > 0 && savedHz !== curHz) {
                const match = candidates.find(c => c.hz === savedHz);
                if (match) {
                    this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, match, true);
                    return;
                }
            }
        } else if (this._settings && this._settings.get_int('preferred-refresh-rate') !== curHz) {
            this._settings.set_int('preferred-refresh-rate', curHz);
        }

        for (const cand of candidates) {
            const item = new PopupMenu.PopupMenuItem(STR.hz(cand.hz));
            item.setOrnament(cand.id === curId ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            item.connect('activate', () => {
                this._applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, cand);
            });
            this._rateSection.addMenuItem(item);
        }
    }

    _applyRefreshRate(serial, logicalMonitors, currentModes, targetConn, cand, silent = false) {
        const newLm = [];
        for (const [x, y, scale, transform, primary, monList] of logicalMonitors) {
            const entries = [];
            for (const [conn] of monList) {
                const mid = conn === targetConn ? cand.id : currentModes.get(conn);
                if (mid)
                    entries.push([conn, mid, {}]);
            }
            newLm.push([x, y, scale, transform, primary, entries]);
        }

        const params = new GLib.Variant(
            '(uua(iiduba(ssa{sv}))a{sv})',
            [serial, 1, newLm, {}]
        );

        Gio.DBus.session.call(
            'org.gnome.Mutter.DisplayConfig',
            '/org/gnome/Mutter/DisplayConfig',
            'org.gnome.Mutter.DisplayConfig',
            'ApplyMonitorsConfig',
            params,
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (_conn, res) => {
                try {
                    Gio.DBus.session.call_finish(res);
                    if (!silent)
                        showOsd('video-display-symbolic', STR.osdRate(cand.hz));
                    this._syncDisplay();
                } catch {
                    this._syncDisplay();
                }
            }
        );
    }

    _syncFans() {
        if (!this._hwmonFans)
            this._hwmonFans = findHwmonFans();
        const hasFans = this._hwmonFans !== null;
        this._fanSeparator.visible = hasFans;
        this._fanItem.visible = hasFans;
        if (!hasFans)
            return;
        const f1 = readInt(this._hwmonFans.fan1Path, null);
        const f2 = readInt(this._hwmonFans.fan2Path, null);
        if (f1 === null || f2 === null) {
            if (!this._fanItem.label.text) {
                this._fanSeparator.visible = false;
                this._fanItem.visible = false;
            }
            return;
        }
        this._fanItem.label.text = STR.fans(f1, f2);
    }

    _startFanTimer() {
        this._stopFanTimer();
        if (!this._hwmonFans)
            return;
        this._fanTimerId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 2, () => {
            this._syncFans();
            return GLib.SOURCE_CONTINUE;
        });
    }

    _stopFanTimer() {
        if (this._fanTimerId) {
            GLib.source_remove(this._fanTimerId);
            this._fanTimerId = 0;
        }
    }

    destroy() {
        if (this._monitorsChangedId) {
            Gio.DBus.session.signal_unsubscribe(this._monitorsChangedId);
            this._monitorsChangedId = 0;
        }
        this._stopFanTimer();
        this._stopTopOffWatch();
        super.destroy();
    }
});

const MagicBookIndicator = GObject.registerClass(
class MagicBookIndicator extends QuickSettings.SystemIndicator {
    _init(settings) {
        super._init();
        this._kbdToggle = new MagicBookKbdToggle(settings);
        this._controlToggle = new MagicBookControlToggle(settings);
        this.quickSettingsItems.push(this._kbdToggle);
        this.quickSettingsItems.push(this._controlToggle);
    }

    destroy() {
        this.quickSettingsItems.forEach(item => item.destroy());
        super.destroy();
    }
});

export default class MagicBookKbdExtension extends Extension {
    enable() {
        this._hiddenBuiltins = [];
        const builtinItems = Main.panel.statusArea.quickSettings?._backlight?.quickSettingsItems ?? [];
        for (const item of builtinItems) {
            item.visible = false;
            const id = item.connect('notify::visible', () => {
                if (item.visible)
                    item.visible = false;
            });
            this._hiddenBuiltins.push({item, id});
        }

        this._settings = this.getSettings();
        this._indicator = new MagicBookIndicator(this._settings);
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);

        this._osdMonitors = [];
        this._watchOsdFile(OSD_TRIGGER_PATH);
        this._watchOsdFile(`${GLib.get_user_runtime_dir()}/honor-dra-osd`);

        this._lastProfile = null;
        this._ppMonitorId = 0;
        this._initPowerProfileOsd();

        this._origShowAll = Main.osdWindowManager.showAll;
        Main.osdWindowManager.showAll = (icon, label, level, maxLevel) => {
            const iconStr = icon?.to_string?.() ?? '';
            if (iconStr.includes('keyboard-brightness') && !label && level !== undefined && level !== null)
                return;
            return this._origShowAll.call(Main.osdWindowManager, icon, label, level, maxLevel);
        };
    }

    _watchOsdFile(path) {
        let lastTs = readText(path, '').split('\t')[2] ?? '';
        try {
            const file = Gio.File.new_for_path(path);
            const mon = file.monitor_file(Gio.FileMonitorFlags.NONE, null);
            mon.connect('changed', () => {
                const [icon, label, ts] = readText(path, '').split('\t');
                if (icon && label && ts && ts !== lastTs) {
                    lastTs = ts;
                    showOsd(icon, label);
                }
            });
            this._osdMonitors.push(mon);
        } catch {
            // File may not exist if corresponding daemon is not running
        }
    }

    _initPowerProfileOsd() {
        Gio.DBus.system.call(
            'org.freedesktop.UPower.PowerProfiles',
            '/org/freedesktop/UPower/PowerProfiles',
            'org.freedesktop.DBus.Properties',
            'Get',
            new GLib.Variant('(ss)', ['org.freedesktop.UPower.PowerProfiles', 'ActiveProfile']),
            null,
            Gio.DBusCallFlags.NONE,
            -1,
            null,
            (_conn, res) => {
                try {
                    const reply = Gio.DBus.system.call_finish(res);
                    const [val] = reply.deepUnpack();
                    this._lastProfile = val?.deepUnpack?.() ?? val;
                } catch {
                    this._lastProfile = null;
                }
            }
        );

        this._ppMonitorId = Gio.DBus.system.signal_subscribe(
            'org.freedesktop.UPower.PowerProfiles',
            'org.freedesktop.DBus.Properties',
            'PropertiesChanged',
            '/org/freedesktop/UPower/PowerProfiles',
            null,
            Gio.DBusSignalFlags.NONE,
            (_conn, _sender, _path, _iface, _signal, params) => {
                const [iface, changed] = params.deepUnpack();
                if (iface !== 'org.freedesktop.UPower.PowerProfiles' || !('ActiveProfile' in changed))
                    return;
                const next = changed.ActiveProfile?.deepUnpack?.() ?? changed.ActiveProfile;
                if (!next || next === this._lastProfile)
                    return;
                this._lastProfile = next;
                const map = {
                    performance: ['power-profile-performance-symbolic', STR.osdPerf],
                    balanced: ['power-profile-balanced-symbolic', STR.osdBal],
                    'power-saver': ['power-profile-power-saver-symbolic', STR.osdSaver],
                };
                const osd = map[next];
                if (osd)
                    showOsd(osd[0], osd[1]);
            }
        );
    }

    disable() {
        if (this._origShowAll) {
            Main.osdWindowManager.showAll = this._origShowAll;
            this._origShowAll = null;
        }
        if (this._ppMonitorId) {
            Gio.DBus.system.signal_unsubscribe(this._ppMonitorId);
            this._ppMonitorId = 0;
        }
        for (const mon of this._osdMonitors ?? [])
            mon.cancel();
        this._osdMonitors = [];
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
        this._settings = null;
        for (const {item, id} of this._hiddenBuiltins ?? []) {
            item.disconnect(id);
            if (typeof item._sync === 'function')
                item._sync();
            else
                item.visible = true;
        }
        this._hiddenBuiltins = [];
    }
}
