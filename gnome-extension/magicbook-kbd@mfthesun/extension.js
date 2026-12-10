'use strict';

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';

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
const FN_LOCK_PATH = '/sys/devices/platform/huawei-wmi/fn_lock_state';

const IS_RU = GLib.get_language_names().some(l => l.startsWith('ru'));
const STR = IS_RU ? {
    title: 'Клавиатура',
    modeHeader: 'Подсветка',
    auto: 'Авто (датчик света)',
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
    fnLock: 'Блокировка Fn',
    osdAuto: 'Подсветка: Авто',
    osdFnLockOn: 'Fn-Lock: Вкл',
    osdFnLockOff: 'Fn-Lock: Выкл',
    permTitle: 'Нет прав на запись подсветки',
    permBody: 'Установите udev-правило: sudo bash honor-dra-0.6/install.sh',
} : {
    title: 'Keyboard',
    modeHeader: 'Backlight',
    auto: 'Auto (light sensor)',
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
    fnLock: 'Fn-Lock',
    osdAuto: 'Backlight: Auto',
    osdFnLockOn: 'Fn-Lock: On',
    osdFnLockOff: 'Fn-Lock: Off',
    permTitle: 'Permission denied for keyboard sysfs',
    permBody: 'Install the udev rule: sudo bash honor-dra-0.6/install.sh',
};

const TIMEOUT_OPTIONS = [
    {seconds: 15, short: STR.sec(15), label: STR.secLong(15)},
    {seconds: 30, short: STR.sec(30), label: STR.secLong(30)},
    {seconds: 60, short: STR.min(1), label: STR.minLong(1)},
    {seconds: 300, short: STR.min(5), label: STR.minLong(5)},
    {seconds: 0, short: STR.never, label: STR.never},
];

function fileExists(path) {
    return GLib.file_test(path, GLib.FileTest.EXISTS);
}

function readInt(path, fallback = null) {
    try {
        const [, bytes] = GLib.file_get_contents(path);
        const val = parseInt(new TextDecoder().decode(bytes).trim(), 10);
        return Number.isNaN(val) ? fallback : val;
    } catch {
        return fallback;
    }
}

function writeValue(path, value) {
    const file = Gio.File.new_for_path(path);
    const data = new TextEncoder().encode(`${value}\n`);
    file.replace_contents(data, null, false, Gio.FileCreateFlags.NONE, null);
}

const MagicBookKbdToggle = GObject.registerClass(
class MagicBookKbdToggle extends QuickSettings.QuickMenuToggle {
    _init() {
        super._init({
            title: STR.title,
            iconName: 'input-keyboard-symbolic',
            toggleMode: true,
        });

        this._lastActiveMode = 'auto';
        this._wasAutoOn = false;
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
        this._fnSeparator = new PopupMenu.PopupSeparatorMenuItem();
        this._fnLockItem = new PopupMenu.PopupSwitchMenuItem(STR.fnLock, false);
        this._fnLockItem.connect('toggled', (_item, state) => {
            if (!this._syncing) {
                if (this._writeSafe(FN_LOCK_PATH, state ? 1 : 0))
                    this._showOsd('input-keyboard-symbolic', state ? STR.osdFnLockOn : STR.osdFnLockOff);
            }
        });
        this.menu.addMenuItem(this._fnSeparator);
        this.menu.addMenuItem(this._fnLockItem);

        // Quick toggle on left click: ON <-> OFF
        this.connect('clicked', () => {
            if (this._syncing)
                return;
            if (this.checked) {
                this._setMode('off');
            } else {
                const target = (this._lastActiveMode === 'auto' && !fileExists(AUTO_MODE_PATH))
                    ? 'low' : this._lastActiveMode;
                this._setMode(target);
            }
        });

        this.menu.connect('open-state-changed', (_menu, isOpen) => {
            if (isOpen)
                this._sync();
        });

        this._watchHwChanged();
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

    _showOsd(iconName, label) {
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

    _writeSafe(path, value) {
        try {
            writeValue(path, value);
            this._sync();
            return true;
        } catch (e) {
            if (!this._permNotified) {
                this._permNotified = true;
                Main.notify(STR.permTitle, STR.permBody);
            }
            this._sync();
            return false;
        }
    }

    _setMode(mode) {
        const maxB = readInt(MAX_BRIGHTNESS_PATH, 2);
        const lowB = maxB >= 10 ? 4 : 1;
        if (mode === 'auto') {
            this._lastActiveMode = 'auto';
            this._writeSafe(AUTO_MODE_PATH, 1);
        } else if (mode === 'low') {
            this._lastActiveMode = 'low';
            this._writeSafe(BRIGHTNESS_PATH, lowB);
        } else if (mode === 'high') {
            this._lastActiveMode = 'high';
            this._writeSafe(BRIGHTNESS_PATH, maxB);
        } else {
            this._writeSafe(BRIGHTNESS_PATH, 0);
        }
    }

    _setTimeout(seconds) {
        this._writeSafe(STOP_TIMEOUT_PATH, seconds);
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
            const hasAuto = fileExists(AUTO_MODE_PATH);
            const hasTimeout = fileExists(STOP_TIMEOUT_PATH);
            const hasFnLock = fileExists(FN_LOCK_PATH);

            this._autoItem.visible = hasAuto;
            this._timerSeparator.visible = hasTimeout;
            this._timerSection.actor.visible = hasTimeout;
            this._fnSeparator.visible = hasFnLock;
            this._fnLockItem.visible = hasFnLock;

            const autoOn = hasAuto && readInt(AUTO_MODE_PATH, 0) === 1;
            if (fromHwEvent && autoOn && !this._wasAutoOn)
                this._showOsd('keyboard-brightness-symbolic', STR.osdAuto);
            this._wasAutoOn = autoOn;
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

            this.checked = modeKey !== 'off';

            this._autoItem.setOrnament(modeKey === 'auto' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._lowItem.setOrnament(modeKey === 'low' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._highItem.setOrnament(modeKey === 'high' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
            this._offItem.setOrnament(modeKey === 'off' ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);

            let subtitle = modeText;
            if (hasTimeout) {
                const sec = readInt(STOP_TIMEOUT_PATH, -1);
                if (sec !== null && sec >= 0) {
                    for (const {opt, item} of this._timeoutItems)
                        item.setOrnament(opt.seconds === sec ? PopupMenu.Ornament.DOT : PopupMenu.Ornament.NONE);
                    if (modeKey !== 'off')
                        subtitle = `${modeText} · ${this._formatTimeoutShort(sec)}`;
                }
            }

            if (hasFnLock)
                this._fnLockItem.setToggleState(readInt(FN_LOCK_PATH, 0) === 1);

            this.subtitle = subtitle;
            this.menu.setHeader('input-keyboard-symbolic', STR.title, subtitle);
        } finally {
            this._syncing = false;
        }
    }

    destroy() {
        if (this._hwMonitor) {
            this._hwMonitor.cancel();
            this._hwMonitor = null;
        }
        super.destroy();
    }
});

const MagicBookIndicator = GObject.registerClass(
class MagicBookIndicator extends QuickSettings.SystemIndicator {
    _init() {
        super._init();
        this._toggle = new MagicBookKbdToggle();
        this.quickSettingsItems.push(this._toggle);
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

        this._indicator = new MagicBookIndicator();
        Main.panel.statusArea.quickSettings.addExternalIndicator(this._indicator);
    }

    disable() {
        if (this._indicator) {
            this._indicator.destroy();
            this._indicator = null;
        }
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
