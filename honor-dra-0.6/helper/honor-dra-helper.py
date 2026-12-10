#!/usr/bin/python3
"""honor-dra-helper: userspace part of the HONOR MagicBook Pro 16 (DRA-XX) fixes.

1. Auto keyboard backlight: while the driver's auto_mode is 1 (Fn+Space into
   "auto", or `echo 1 > .../auto_mode`), read the ambient light sensor and
   write a backlight level to auto_level, like the Windows HONOR software.
2. Camera key (F8, KEY_CAMERA_ACCESS_TOGGLE): enable/disable the webcam
   by toggling its USB "authorized" flag, with a desktop notification.
3. Refresh rate key (Fn+R, KEY_REFRESH_RATE_TOGGLE): cycle built-in display
   refresh rate (e.g. 60 <-> 120 <-> 165 Hz) via Mutter DisplayConfig + OSD.

Stdlib + PyGObject (for DisplayConfig). Settings: /etc/honor-dra-helper.conf. Run with --debug to print lux.
"""
import glob, os, struct, subprocess, sys, threading, time

DEBUG = "--debug" in sys.argv
CONF = {
    "INTERVAL": 5.0,      # seconds between sensor reads (matches Windows osdservice.exe)
    "STOP_TIMEOUT": -1,   # seconds before auto-off (>=0 applies on start, -1 leaves EC as-is)
    "CAMERA_ID": "3277:009f",
}
# Exact Windows osdservice.exe (11.0.4.49) 3-ladder hysteresis table: (min_lux, max_lux, kblf)
LADDERS = [
    (0.0, 110.0, 60),
    (90.0, 260.0, 30),
    (240.0, float("inf"), 0),
]
LED = "/sys/class/leds/platform::kbd_backlight"
KEY_REFRESH_RATE_TOGGLE = 0x232
KEY_CAMERA_ACCESS_TOGGLE = 0x24D
EV_KEY = 1


def log(*a):
    print(*a, flush=True)


def load_conf(path="/etc/honor-dra-helper.conf"):
    try:
        for line in open(path):
            line = line.split("#", 1)[0].strip()
            if "=" in line:
                k, v = (x.strip() for x in line.split("=", 1))
                if k in CONF:
                    CONF[k] = type(CONF[k])(v)
    except FileNotFoundError:
        pass


def rd(path, default=None):
    try:
        with open(path) as f:
            return f.read().strip()
    except OSError:
        return default


def wr(path, value):
    with open(path, "w") as f:
        f.write(str(value))


# ---------- 1. auto keyboard backlight ----------

def find_als():
    for name in glob.glob("/sys/bus/iio/devices/iio:device*/name"):
        if "als" in rd(name, "").lower():
            d = os.path.dirname(name)
            raw = d + "/in_illuminance_raw"
            if os.path.exists(raw):
                scale = float(rd(d + "/in_illuminance_scale", "1") or 1)
                offset = float(rd(d + "/in_illuminance_offset", "0") or 0)
                return raw, scale, offset
    return None


def apply_stop_timeout():
    sec = CONF["STOP_TIMEOUT"]
    if sec < 0 or not os.path.exists(LED + "/stop_timeout"):
        return
    try:
        wr(LED + "/stop_timeout", sec)
        log("stop_timeout set to", sec)
    except OSError as e:
        log("stop_timeout write failed:", e)


def backlight_loop():
    apply_stop_timeout()
    if not os.path.exists(LED + "/auto_level"):
        log("auto backlight: driver without auto_level, disabled")
        return
    als = None
    warned = False
    while not als:
        als = find_als()
        if not als:
            if not warned:
                log("auto backlight: waiting for ALS sensor")
                warned = True
            time.sleep(5)
    raw, scale, offset = als
    log(f"auto backlight: sensor {raw} scale {scale} offset {offset}")
    ladder, cur = 0, None
    while True:
        if rd(LED + "/auto_mode") != "1":
            ladder, cur = 0, None
            time.sleep(CONF["INTERVAL"])
            continue
        try:
            lux = (float(rd(raw)) + offset) * scale
        except (TypeError, ValueError):
            time.sleep(CONF["INTERVAL"])
            continue
        lo, hi, _ = LADDERS[ladder]
        if lux < lo or lux > hi:
            for idx, (l_lo, l_hi, _) in enumerate(LADDERS):
                if l_lo <= lux <= l_hi:
                    ladder = idx
                    break
        new = LADDERS[ladder][2]
        if DEBUG:
            log(f"lux {lux:8.2f} ladder {ladder} level {cur} -> {new}")
        if cur is None or new != cur:
            try:
                wr(LED + "/auto_level", new)
                cur = new
            except OSError as e:
                log("auto_level write failed:", e)
        time.sleep(CONF["INTERVAL"])


# ---------- 2. camera key ----------

def find_input(name):
    block = {}
    for line in open("/proc/bus/input/devices"):
        if line.startswith("N: Name="):
            block = {"name": line.split("=", 1)[1].strip().strip('"')}
        elif line.startswith("H: Handlers=") and block.get("name") == name:
            for h in line.split("=", 1)[1].split():
                if h.startswith("event"):
                    return "/dev/input/" + h
    return None


def find_camera():
    vid, pid = CONF["CAMERA_ID"].split(":")
    for d in glob.glob("/sys/bus/usb/devices/*"):
        if rd(d + "/idVendor") == vid and rd(d + "/idProduct") == pid:
            return d
    return None


def _iter_user_sessions():
    for bus in glob.glob("/run/user/*/bus"):
        uid = int(bus.split("/")[3])
        if uid < 1000:
            continue
        user = subprocess.run(["id", "-nu", str(uid)], capture_output=True,
                              text=True).stdout.strip()
        if user:
            yield user, bus


def _run_in_session(user, bus, argv):
    return subprocess.run(
        ["runuser", "-u", user, "--", "env",
         f"DBUS_SESSION_BUS_ADDRESS=unix:path={bus}", *argv],
        capture_output=True, text=True, timeout=5,
    )


def notify(text, icon):
    esc_text = text.replace("'", "\\'")
    esc_icon = icon.replace("'", "\\'")
    osd_arg = f"{{'icon': <'{esc_icon}'>, 'label': <'{esc_text}'>}}"
    for user, bus in _iter_user_sessions():
        try:
            r = _run_in_session(user, bus, [
                "gdbus", "call", "--session", "-d", "org.gnome.Shell",
                "-o", "/org/gnome/Shell", "-m", "org.gnome.Shell.ShowOSD", osd_arg,
            ])
            if r.returncode != 0:
                _run_in_session(user, bus, [
                    "notify-send", "-i", icon, "-h",
                    "string:x-canonical-private-synchronous:honor-dra", text,
                ])
        except Exception as e:
            log("notify failed:", e)


def toggle_camera():
    cam = find_camera()
    if not cam:
        log("camera not found")
        return
    on = rd(cam + "/authorized") == "1"
    wr(cam + "/authorized", 0 if on else 1)
    log("camera", "disabled" if on else "enabled")
    notify("Камера выключена" if on else "Камера включена",
           "camera-disabled-symbolic" if on else "camera-web-symbolic")


def toggle_refresh_rate_session(dry_run=False):
    from gi.repository import Gio, GLib

    bus = Gio.bus_get_sync(Gio.BusType.SESSION, None)
    state = bus.call_sync(
        "org.gnome.Mutter.DisplayConfig",
        "/org/gnome/Mutter/DisplayConfig",
        "org.gnome.Mutter.DisplayConfig",
        "GetCurrentState",
        None,
        None,
        Gio.DBusCallFlags.NONE,
        -1,
        None,
    )
    serial, monitors, logical_monitors, _props = state.unpack()
    if not monitors:
        log("refresh-rate: no monitors")
        return

    current_modes = {}
    target_monitor = None
    for mon in monitors:
        conn = mon[0][0]
        for m in mon[1]:
            if m[6].get("is-current"):
                current_modes[conn] = m[0]
                break
        if target_monitor is None or (conn.startswith("eDP") and not target_monitor[0][0].startswith("eDP")):
            target_monitor = mon

    target_conn = target_monitor[0][0]
    cur_mode = next((m for m in target_monitor[1] if m[6].get("is-current")), None)
    if not cur_mode:
        log("refresh-rate: no current mode on", target_conn)
        return

    cur_id, cur_w, cur_h, cur_rate, _, _, cur_props = cur_mode
    want_vrr = cur_props.get("refresh-rate-mode") == "variable"

    def _collect(match_vrr):
        by_hz = {}
        for m in target_monitor[1]:
            m_id, w, h, rate, _, _, m_props = m
            if (w, h) != (cur_w, cur_h):
                continue
            is_vrr = m_props.get("refresh-rate-mode") == "variable"
            if match_vrr is not None and is_vrr != match_vrr:
                continue
            hz = round(rate)
            if hz not in by_hz or m_id == cur_id:
                by_hz[hz] = (m_id, rate)
        return sorted(by_hz.values(), key=lambda x: x[1])

    candidates = _collect(want_vrr)
    if len(candidates) < 2:
        candidates = _collect(None)
    if len(candidates) < 2:
        log("refresh-rate: single mode only on", target_conn)
        return

    idx = next((i for i, (mid, _) in enumerate(candidates) if mid == cur_id), 0)
    next_id, next_rate = candidates[(idx + 1) % len(candidates)]

    new_lm = []
    for x, y, scale, transform, primary, mon_list, _lm_props in logical_monitors:
        m_entries = []
        for conn, _vendor, _product, _mon_serial in mon_list:
            mid = next_id if conn == target_conn else current_modes.get(conn)
            if mid:
                m_entries.append((conn, mid, {}))
        new_lm.append((x, y, scale, transform, primary, m_entries))

    params = GLib.Variant(
        "(uua(iiduba(ssa{sv}))a{sv})",
        (serial, 1, new_lm, {}),
    )
    if dry_run:
        print(f"connector={target_conn} current={cur_id} ({cur_rate:.2f} Hz)")
        print("candidates:", [(mid, round(r, 2)) for mid, r in candidates])
        print(f"next={next_id} ({next_rate:.2f} Hz)")
        print("variant:", params.print_(True))
        return

    bus.call_sync(
        "org.gnome.Mutter.DisplayConfig",
        "/org/gnome/Mutter/DisplayConfig",
        "org.gnome.Mutter.DisplayConfig",
        "ApplyMonitorsConfig",
        params,
        None,
        Gio.DBusCallFlags.NONE,
        -1,
        None,
    )
    hz = round(next_rate)
    lang = os.environ.get("LC_ALL") or os.environ.get("LANG") or ""
    label = f"Экран: {hz} Гц" if lang.startswith("ru") else f"Display: {hz} Hz"
    try:
        bus.call_sync(
            "org.gnome.Shell",
            "/org/gnome/Shell",
            "org.gnome.Shell",
            "ShowOSD",
            GLib.Variant("(a{sv})", ({
                "icon": GLib.Variant("s", "video-display-symbolic"),
                "label": GLib.Variant("s", label),
            },)),
            None,
            Gio.DBusCallFlags.NONE,
            -1,
            None,
        )
    except Exception as e:
        log("refresh-rate OSD failed:", e)


def toggle_refresh_rate():
    script = os.path.abspath(__file__)
    for user, bus in _iter_user_sessions():
        try:
            r = _run_in_session(user, bus, ["/usr/bin/python3", script, "--toggle-refresh-rate"])
            if r.returncode != 0:
                log("refresh-rate failed:", r.stderr.strip())
        except Exception as e:
            log("refresh-rate error:", e)


def key_loop():
    while True:
        dev = find_input("Huawei WMI hotkeys")
        if not dev:
            time.sleep(5)
            continue
        log("keys:", dev)
        try:
            with open(dev, "rb") as f:
                while True:
                    data = f.read(24)
                    if len(data) < 24:
                        break
                    _, _, typ, code, val = struct.unpack("llHHi", data)
                    if typ == EV_KEY and val == 1:
                        if code == KEY_CAMERA_ACCESS_TOGGLE:
                            toggle_camera()
                        elif code == KEY_REFRESH_RATE_TOGGLE:
                            toggle_refresh_rate()
        except OSError as e:
            log("input:", e)
        time.sleep(2)   # device went away (module reload): look again


if __name__ == "__main__":
    if "--toggle-refresh-rate" in sys.argv:
        toggle_refresh_rate_session(dry_run="--dry-run" in sys.argv)
        sys.exit(0)
    load_conf()
    threading.Thread(target=backlight_loop, daemon=True).start()
    key_loop()
