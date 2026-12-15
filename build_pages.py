import base64
import importlib.util
import json
import os
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
(ROOT / "tmp").mkdir(exist_ok=True)
os.environ["DATABASE_PATH"] = str(ROOT / "tmp" / "pages-seed.sqlite")
specification = importlib.util.spec_from_file_location("hotel_pages_source", ROOT / "server.py")
source = importlib.util.module_from_spec(specification)
specification.loader.exec_module(source)
source.seed()
seed = {"created_at": datetime.now(timezone.utc).isoformat(), "hotels": {}}
with source.connect() as database:
    for hotel in database.execute("SELECT id, config FROM hotels ORDER BY rowid"):
        hotel_id = hotel["id"]
        data = {"config": json.loads(hotel["config"])}
        for table in ("products", "staff", "stays", "guests", "orders"):
            data[table] = [dict(row) for row in database.execute(f"SELECT * FROM {table} WHERE hotel_id=? ORDER BY rowid", (hotel_id,))]
        for order in data["orders"]:
            order["items"] = json.loads(order["items"])
        seed["hotels"][hotel_id] = data


def data_url(data, media_type):
    return f"data:{media_type};base64," + base64.b64encode(data).decode("ascii")


images = {}
for name in ("lobby", "cafe", "dining", "spa"):
    with Image.open(PUBLIC / "assets" / f"{name}.png") as original:
        optimized = original.convert("RGB")
        maximum = 1280 if name == "lobby" else 900
        optimized.thumbnail((maximum, maximum), Image.Resampling.LANCZOS)
        encoded = BytesIO()
        optimized.save(encoded, "WEBP", quality=82, method=6)
        images[name] = data_url(encoded.getvalue(), "image/webp")

stylesheet = (PUBLIC / "styles.css").read_text(encoding="utf-8")
stylesheet = stylesheet.replace("/assets/Vazirmatn.woff2", data_url((PUBLIC / "assets" / "Vazirmatn.woff2").read_bytes(), "font/woff2"))
application = (PUBLIC / "app.js").read_text(encoding="utf-8")
application = application.replace("location.pathname.match(/^\\/h\\/([a-z-]+)/)?.[1] || 'royal'", "new URLSearchParams(location.search).get('hotel') || 'royal'")
application = application.replace("location.pathname.endsWith('/staff') ? 'staff' : 'guest'", "new URLSearchParams(location.search).get('view') === 'staff' ? 'staff' : 'guest'")
application = application.replace('src="/assets/lobby.png"', 'src="${HOTEL_PAGES_IMAGES.lobby}"')
application = application.replace('src="/assets/${service.image}.png"', 'src="${HOTEL_PAGES_IMAGES[service.image]}"')
application = application.replace('href="/h/royal"', 'href="?hotel=royal"')
application = application.replace('href="/h/${state.hotelId}"', 'href="?hotel=${state.hotelId}"')
application = application.replace('href="/h/${state.hotelId}${staffMode ? \'\' : \'/staff\'}"', 'href="?hotel=${state.hotelId}${staffMode ? \'\' : \'&view=staff\'}"')
application = application.replace('href="/h/${hotel.id}${state.mode===\'staff\'?\'/staff\':\'\'}"', 'href="?hotel=${hotel.id}${state.mode===\'staff\'?\'&view=staff\':\'\'}"')
application = application.replace('${location.origin}/h/${state.hotelId}', '${location.origin}${location.pathname}?hotel=${state.hotelId}')
assert 'href="/h/' not in application
assert 'src="/assets/' not in application
assert 'location.pathname.match' not in application
script = "\n".join([
    "const HOTEL_PAGES_SEED = " + json.dumps(seed, ensure_ascii=False, separators=(",", ":")) + ";",
    "const HOTEL_PAGES_IMAGES = " + json.dumps(images, separators=(",", ":")) + ";",
    (PUBLIC / "vendor" / "qrcode.js").read_text(encoding="utf-8"),
    (ROOT / "pages-adapter.js").read_text(encoding="utf-8"),
    application,
])
html = (PUBLIC / "index.html").read_text(encoding="utf-8")
html = html.replace('/assets/favicon.svg', data_url((PUBLIC / "assets" / "favicon.svg").read_bytes(), "image/svg+xml"))
html = html.replace('<link rel="stylesheet" href="/styles.css?v=2">', '<style>' + stylesheet + '</style>')
html = html.replace('    <script src="/vendor/qrcode.js" defer></script>\n', '')
html = html.replace('    <script src="/app.js?v=2" defer></script>\n', '')
html = html.replace('  </body>', '<script>' + script.replace('</script', '<\\/script') + '</script>\n  </body>')
(ROOT / "index.html").write_text(html, encoding="utf-8")
print(f"GitHub Pages bundle ready: {len(html.encode('utf-8'))} bytes")
