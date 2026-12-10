"""Remove the uniform dark studio background from coach portraits into transparent PNGs."""

from collections import deque
from pathlib import Path
from PIL import Image, ImageFilter


def is_bg_pixel(r: int, g: int, b: int, bg_rgb: tuple[int, int, int], tol: int = 14) -> bool:
    # Dark studio backdrop: close to corner background color and very dark
    dr = abs(r - bg_rgb[0])
    dg = abs(g - bg_rgb[1])
    db = abs(b - bg_rgb[2])
    max_c = max(r, g, b)
    return max(dr, dg, db) <= tol and max_c <= 28


def remove_outer_bg(src_path: Path, dst_path: Path) -> None:
    img = Image.open(src_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    # Sample top-left corner as reference background color
    bg_rgb = px[2, 2][:3]

    visited = bytearray(w * h)
    mask = bytearray(w * h)  # 1 = background, 0 = foreground
    q: deque[tuple[int, int]] = deque()

    def try_push(x: int, y: int) -> None:
        idx = y * w + x
        if visited[idx]:
            return
        visited[idx] = 1
        r, g, b, _ = px[x, y]
        if is_bg_pixel(r, g, b, bg_rgb):
            mask[idx] = 1
            q.append((x, y))

    for x in range(w):
        try_push(x, 0)
    for y in range(h):
        try_push(0, y)
        try_push(w - 1, y)

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                try_push(nx, ny)

    # Clear tiny bottom-right watermark if isolated near corner
    for y in range(max(0, h - 70), h):
        for x in range(max(0, w - 70), w):
            mask[y * w + x] = 1

    alpha = Image.new("L", (w, h), 255)
    apx = alpha.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            if mask[row + x]:
                apx[x, y] = 0

    # Soft 1px feather on alpha edges
    alpha = alpha.filter(ImageFilter.GaussianBlur(radius=0.8))
    img.putalpha(alpha)

    # Crop transparent outer margin slightly while keeping centered bust framing
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    img.save(dst_path, "PNG", optimize=True)
    print(f"Saved {dst_path} ({img.size[0]}x{img.size[1]}, {dst_path.stat().st_size} bytes)")


def main() -> None:
    coaches_dir = Path("public/images/coaches")
    uploads = {
        "klara": Path(r"C:\Users\Sukant\.gemini\antigravity\brain\3d3ed4e0-0375-487d-9bf8-fc4bf34b30a1\.user_uploaded\media_1796897640444_a49e5baa.jpg"),
        "rei": Path(r"C:\Users\Sukant\.gemini\antigravity\brain\3d3ed4e0-0375-487d-9bf8-fc4bf34b30a1\.user_uploaded\media_1796898378901_46e5389e.jpg"),
    }
    for name, src in uploads.items():
        dst = coaches_dir / f"{name}.png"
        if src.exists():
            remove_outer_bg(src, dst)


if __name__ == "__main__":
    main()
