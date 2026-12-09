#!/usr/bin/python3
"""honor-dra-helper: userspace part of the HONOR MagicBook Pro 16 (DRA-XX) fixes.

1. Auto keyboard backlight: while the driver's auto_mode is 1 (Fn+Space into
   "auto", or `echo 1 > .../auto_mode`), read the ambient light sensor and
   write a backlight level to auto_level, like the Windows HONOR software.
2. Camera key (F8, KEY_CAMERA_ACCESS_TOGGLE): enable/disable the webcam
   by toggling its USB "authorized" flag, with a desktop notification.

Stdlib only. Settings: /etc/honor-dra-helper.conf. Run with --debug to print lux.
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


def notify(text, icon):
    for bus in glob.glob("/run/user/*/bus"):
        uid = int(bus.split("/")[3])
        if uid < 1000:
            continue
        try:
            user = subprocess.run(["id", "-nu", str(uid)], capture_output=True,
                                  text=True).stdout.strip()
            subprocess.run(["runuser", "-u", user, "--", "env",
                            f"DBUS_SESSION_BUS_ADDRESS=unix:path={bus}",
                            "notify-send", "-i", icon, "-h",
                            "string:x-canonical-private-synchronous:honor-camera",
                            text], timeout=5)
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
                    if typ == EV_KEY and code == KEY_CAMERA_ACCESS_TOGGLE and val == 1:
                        toggle_camera()
        except OSError as e:
            log("input:", e)
        time.sleep(2)   # device went away (module reload): look again


if __name__ == "__main__":
    load_conf()
    threading.Thread(target=backlight_loop, daemon=True).start()
    key_loop()
