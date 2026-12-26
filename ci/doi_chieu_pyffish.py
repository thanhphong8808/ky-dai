"""So tập nước hợp lệ của packages/rules với pyffish. Chỉ dùng để test, không đóng gói vào app."""
import subprocess, sys
import pyffish as sf

n = sys.argv[1] if len(sys.argv) > 1 else "10000"
out = subprocess.run(
    ["node", "--experimental-strip-types", "packages/rules/tools/dump-positions.ts", n],
    capture_output=True, text=True, check=True,
).stdout.strip().splitlines()
bad = 0
for line in out:
    fen, moves = line.split("|")
    want = " ".join(sorted(sf.legal_moves("xiangqi", fen, [])))
    if want != moves:
        bad += 1
        if bad <= 5:
            print("LỆCH:", fen, "\n  app:", moves, "\n  pyffish:", want)
print(f"Đã so {len(out)} thế cờ, lệch {bad}")
sys.exit(1 if bad or len(out) < int(n) else 0)
