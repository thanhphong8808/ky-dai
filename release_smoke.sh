#!/usr/bin/env bash
# Thử đúng file APK sẽ giao cho người dùng (bản release đã ký): cài, mở, đánh một nước, máy đáp lại, không crash.
set -u
APK="$1"; OUT=out; PKG=com.VexoLabs.KyDai
mkdir -p "$OUT"
adb wait-for-device
adb install -r "$APK" || { echo "CÀI APK THẤT BẠI"; exit 1; }
adb shell "svc wifi disable; svc data disable"
adb logcat -c
adb shell am start -W -n $PKG/com.VexoLabs.KyDai.MainActivity
sleep 10

# Tìm vị trí theo chữ hoặc mô tả trong cây trợ năng (cũng là thứ TalkBack đọc)
find_node() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "(text|content-desc)=\"$1" | grep -o 'bounds="[^"]*"' | head -1 | grep -o '[0-9]\+' | tr '\n' ' '
}
tap() {
  for _ in $(seq 1 12); do
    set -- "$1" $(find_node "$1")
    if [ $# -eq 5 ]; then adb shell input tap $(( ($2 + $4) / 2 )) $(( ($3 + $5) / 2 )); echo "chạm: $1"; sleep 1.2; return 0; fi
    sleep 1.5
  done
  echo "KHÔNG THẤY: $1"; adb exec-out screencap -p > "$OUT/release_loi.png"; exit 1
}
adb exec-out screencap -p > "$OUT/release_1.png"
tap "Đấu với máy"
tap "Vào ván"
tap "Pháo đỏ, cột 2 hàng 3"
tap "Trống, cột 5 hàng 3, đi được tới đây"
sleep 4
adb exec-out screencap -p > "$OUT/release_2.png"
if [ -z "$(find_node 'Đen đi')" ]; then echo "MÁY KHÔNG ĐÁP LẠI"; exit 1; fi
adb shell dumpsys package $PKG | grep -E "versionName|versionCode|targetSdk" | head -3
adb logcat -d > "$OUT/release_logcat.txt"
if grep -E "FATAL EXCEPTION|ANR in $PKG" "$OUT/release_logcat.txt"; then echo "CÓ CRASH"; exit 1; fi
echo "Bản release đạt"
