import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse


ROOT = Path(__file__).resolve().parent
DATABASE = Path(os.environ.get("DATABASE_PATH", str(ROOT / "data" / "hotel-mind.db")))
DATABASE.parent.mkdir(parents=True, exist_ok=True)
LOCK = threading.Lock()
UTC = timezone.utc


def now():
    return datetime.now(UTC).isoformat()


def connect():
    connection = sqlite3.connect(DATABASE, timeout=15)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 120000).hex()
    return f"{salt}${digest}"


def password_matches(password, encoded):
    salt = encoded.split("$")[0]
    return hmac.compare_digest(password_hash(password, salt), encoded)


def seed():
    with connect() as database:
        database.executescript("""
            CREATE TABLE IF NOT EXISTS hotels (
                id TEXT PRIMARY KEY, config TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS products (
                hotel_id TEXT NOT NULL REFERENCES hotels(id), id TEXT NOT NULL,
                service TEXT NOT NULL, name_fa TEXT NOT NULL, name_en TEXT NOT NULL,
                description_fa TEXT NOT NULL, description_en TEXT NOT NULL,
                price INTEGER NOT NULL CHECK(price >= 0), duration INTEGER,
                available INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(hotel_id, id)
            );
            CREATE TABLE IF NOT EXISTS guests (
                token TEXT PRIMARY KEY, hotel_id TEXT NOT NULL REFERENCES hotels(id),
                name TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
                room TEXT, checkout TEXT, created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS stays (
                hotel_id TEXT NOT NULL REFERENCES hotels(id), room TEXT NOT NULL,
                code TEXT NOT NULL, name TEXT NOT NULL, checkout TEXT NOT NULL,
                PRIMARY KEY(hotel_id, room)
            );
            CREATE TABLE IF NOT EXISTS staff (
                id TEXT PRIMARY KEY, hotel_id TEXT NOT NULL REFERENCES hotels(id),
                username TEXT NOT NULL, name TEXT NOT NULL, department TEXT NOT NULL,
                role TEXT NOT NULL, password TEXT NOT NULL,
                UNIQUE(hotel_id, username)
            );
            CREATE TABLE IF NOT EXISTS staff_sessions (
                token TEXT PRIMARY KEY, staff_id TEXT NOT NULL REFERENCES staff(id),
                hotel_id TEXT NOT NULL REFERENCES hotels(id), expires TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY, hotel_id TEXT NOT NULL REFERENCES hotels(id),
                guest_token TEXT NOT NULL REFERENCES guests(token), number TEXT NOT NULL,
                service TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL,
                name TEXT NOT NULL, phone TEXT NOT NULL, room TEXT, delivery TEXT NOT NULL,
                note TEXT NOT NULL, scheduled TEXT, status TEXT NOT NULL,
                created_at TEXT NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS login_attempts (
                attempt_key TEXT PRIMARY KEY, count INTEGER NOT NULL, started TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS orders_hotel ON orders(hotel_id, created_at);
            CREATE INDEX IF NOT EXISTS orders_guest ON orders(hotel_id, guest_token);
        """)
        if database.execute("SELECT count(*) FROM hotels").fetchone()[0]:
            return
        hotels = [
            {"id": "royal", "name_fa": "هتل رویال پارسیان", "name_en": "Royal Parsian Hotel", "city_fa": "تهران، ایران", "city_en": "Tehran, Iran", "address_fa": "تهران، خیابان فرشته، خیابان نیلوفر، پلاک ۲۴", "address_en": "24 Niloufar St., Fereshteh, Tehran", "phone": "+982122667700", "email": "concierge@royalparsian.ir", "wifi": "Royal-Guest", "wifi_password": "RoyalWelcome", "checkout": "12:00", "checkin": "14:00", "stars": 5, "restaurant_fa": "رستوران اُرکیده", "restaurant_en": "Orchid Restaurant", "cafe_fa": "کافه لانژ", "cafe_en": "The Lounge Café", "spa_fa": "اسپا آرام", "spa_en": "Aram Wellness", "staff_password": "Royal1405", "room": "302", "code": "642810", "guest": "سارا محمدی", "price_factor": 1},
            {"id": "atrium", "name_fa": "هتل آتریوم", "name_en": "Atrium Boutique Hotel", "city_fa": "اصفهان، ایران", "city_en": "Isfahan, Iran", "address_fa": "اصفهان، خیابان چهارباغ عباسی، کوچه آینه، پلاک ۱۸", "address_en": "18 Ayeneh Alley, Chaharbagh Abbasi, Isfahan", "phone": "+983132224800", "email": "hello@atriumhotel.ir", "wifi": "Atrium-Guest", "wifi_password": "AtriumWelcome", "checkout": "11:00", "checkin": "15:00", "stars": 4, "restaurant_fa": "رستوران آینه", "restaurant_en": "Ayeneh Restaurant", "cafe_fa": "کافه حیاط", "cafe_en": "Courtyard Café", "spa_fa": "اسپا نیلوفر", "spa_en": "Lotus Spa", "staff_password": "Atrium1405", "room": "205", "code": "375920", "guest": "علی رضایی", "price_factor": 0.8},
        ]
        products = [
            ("salmon", "restaurant", "سالمون گریل", "Grilled salmon", "سالمون تازه، پوره سیب‌زمینی و سبزیجات فصل", "Fresh salmon, silky potato purée and seasonal vegetables", 780000, None),
            ("pasta", "restaurant", "پاستا آلفردو", "Fettuccine Alfredo", "فتوچینی، سینه مرغ گریل و سس خامه و پارمزان", "Fettuccine, grilled chicken, cream and Parmesan", 420000, None),
            ("steak", "restaurant", "استیک فیله", "Beef tenderloin", "فیله گوساله، سس قارچ و سیب‌زمینی تنوری", "Beef tenderloin, mushroom jus and roasted potatoes", 980000, None),
            ("salad", "restaurant", "سالاد سزار", "Caesar salad", "کاهو رومی، مرغ گریل، پارمزان و کروتان", "Romaine, grilled chicken, Parmesan and croutons", 280000, None),
            ("cappuccino", "cafe", "کاپوچینو", "Cappuccino", "اسپرسو دبل، شیر بخار داده و فوم مخملی", "Double espresso, steamed milk and velvety foam", 145000, None),
            ("espresso", "cafe", "اسپرسو دبل", "Double espresso", "ترکیب اختصاصی عربیکا با رایحه شکلات و کارامل", "Our signature Arabica blend with chocolate and caramel notes", 110000, None),
            ("croissant", "cafe", "کروسان کره‌ای", "Butter croissant", "کروسان تازه با کره فرانسوی، پخت روز", "Freshly baked, flaky French butter croissant", 165000, None),
            ("cheesecake", "cafe", "چیزکیک سن‌سباستین", "Basque cheesecake", "بافت لطیف و خامه‌ای همراه سس توت‌های جنگلی", "Creamy Basque cheesecake with forest berry compote", 220000, None),
            ("relax", "spa", "ماساژ آرامش", "Relaxation massage", "رهایی از خستگی با روغن‌های معطر طبیعی", "Unwind with a gentle full-body massage and natural oils", 1200000, 60),
            ("stone", "spa", "ماساژ سنگ داغ", "Hot stone massage", "آرامش عمیق عضلات با سنگ‌های گرم آتشفشانی", "Deep muscle relaxation with warm volcanic stones", 1650000, 90),
            ("facial", "spa", "فیشیال پوست", "Signature facial", "پاکسازی، آبرسانی و طراوت پوست", "A cleansing, hydrating and refreshing facial ritual", 950000, 45),
            ("clean", "housekeeping", "نظافت اتاق", "Room cleaning", "مرتب‌سازی و نظافت کامل اتاق شما", "A complete refresh and tidy-up of your room", 0, None),
            ("towels", "housekeeping", "حوله تمیز", "Fresh towels", "یک ست حوله نرم و تمیز", "A fresh set of soft, fluffy towels", 0, None),
            ("linen", "housekeeping", "ملحفه اضافه", "Extra bed linen", "ملحفه و روبالشی تازه برای آسایش شما", "Fresh sheets and pillowcases for your comfort", 0, None),
            ("water", "housekeeping", "آب آشامیدنی", "Drinking water", "دو بطری آب معدنی برای اتاق", "Two bottles of mineral water delivered to your room", 0, None),
            ("concierge", "reception", "ارتباط با پذیرش", "Contact reception", "پرسش‌ها و خواسته‌های خود را با ما در میان بگذارید", "Let our concierge help with anything you need", 0, None),
            ("taxi", "reception", "درخواست خودرو", "Arrange a car", "هماهنگی خودرو برای رفت‌وآمد شما", "Let us arrange comfortable transport for you", 0, None),
            ("luggage", "reception", "حمل چمدان", "Luggage assistance", "همراهی در جابه‌جایی و نگهداری چمدان‌ها", "Assistance with your luggage and storage", 0, None),
        ]
        for hotel in hotels:
            hotel_id = hotel["id"]
            config = {key: value for key, value in hotel.items() if key not in ("staff_password", "room", "code", "guest", "price_factor")}
            database.execute("INSERT INTO hotels VALUES (?, ?)", (hotel_id, json.dumps(config, ensure_ascii=False)))
            for product in products:
                product_id, service, fa, en, desc_fa, desc_en, price, duration = product
                database.execute("INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)", (hotel_id, product_id, service, fa, en, desc_fa, desc_en, int(price * hotel["price_factor"]), duration))
            database.execute("INSERT INTO stays VALUES (?, ?, ?, ?, ?)", (hotel_id, hotel["room"], hotel["code"], hotel["guest"], (datetime.now(UTC) + timedelta(days=3)).date().isoformat()))
            for username, name, department, role in [("manager", "مریم احمدی", "all", "manager"), ("reception", "رضا کریمی", "reception", "staff"), ("housekeeping", "نگار عباسی", "housekeeping", "staff")]:
                database.execute("INSERT INTO staff VALUES (?, ?, ?, ?, ?, ?, ?)", (secrets.token_hex(8), hotel_id, username, name, department, role, password_hash(hotel["staff_password"])))
            for index, (service, product_id, status, room, guest_name) in enumerate([("restaurant", "pasta", "pending", "۴۰۱", "آرش نادری"), ("housekeeping", "towels", "in_progress", "۲۰۸", "نازنین موسوی"), ("spa", "relax", "pending", None, "پریسا امیری")]):
                guest_token = secrets.token_urlsafe(32)
                created = (datetime.now(UTC) - timedelta(minutes=7 + index * 12)).isoformat()
                database.execute("INSERT INTO guests(token, hotel_id, name, room, created_at) VALUES (?, ?, ?, ?, ?)", (guest_token, hotel_id, guest_name, room, created))
                product = database.execute("SELECT * FROM products WHERE hotel_id=? AND id=?", (hotel_id, product_id)).fetchone()
                items = [{"id": product_id, "name_fa": product["name_fa"], "name_en": product["name_en"], "quantity": 1, "price": product["price"]}]
                database.execute("INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (secrets.token_hex(10), hotel_id, guest_token, str(1041 + index), service, json.dumps(items, ensure_ascii=False), product["price"], guest_name, "", room, "room" if room else "venue", "", None, status, created, created))


class APIError(Exception):
    def __init__(self, status, code):
        self.status = status
        self.code = code


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / "public"), **kwargs)

    def end_headers(self):
        if not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache, max-age=0")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        super().end_headers()

    def do_GET(self):
        if self.path.startswith("/api/"):
            self.api("GET")
        else:
            parsed = urlparse(self.path)
            if parsed.path in ("/", "/staff") or re.fullmatch(r"/h/[a-z-]+(?:/staff)?", parsed.path):
                self.path = "/index.html"
            super().do_GET()

    def do_POST(self):
        self.api("POST")

    def do_PATCH(self):
        self.api("PATCH")

    def do_DELETE(self):
        self.api("DELETE")

    def json_response(self, status, payload):
        encoded = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(encoded)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(encoded)

    def body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 32768:
                raise APIError(413, "invalid_input")
            payload = json.loads(self.rfile.read(length) or b"{}")
            if not isinstance(payload, dict):
                raise ValueError()
            return payload
        except (ValueError, UnicodeDecodeError):
            raise APIError(400, "invalid_input")

    def guest(self, database, hotel_id):
        token = self.headers.get("X-Guest-Token", "")
        guest = database.execute("SELECT * FROM guests WHERE hotel_id=? AND token=?", (hotel_id, token)).fetchone()
        if not guest:
            raise APIError(401, "guest_required")
        guest = dict(guest)
        if guest["checkout"] and guest["checkout"] < datetime.now(UTC).date().isoformat():
            database.execute("UPDATE guests SET room=NULL, checkout=NULL WHERE token=? AND hotel_id=?", (token, hotel_id))
            guest["room"] = None
            guest["checkout"] = None
        return guest

    def staff(self, database, hotel_id, required=False):
        authorization = self.headers.get("Authorization", "")
        if not authorization.startswith("Bearer "):
            if required:
                raise APIError(401, "staff_required")
            return None
        staff = database.execute("SELECT s.* FROM staff s JOIN staff_sessions ss ON ss.staff_id=s.id AND ss.hotel_id=s.hotel_id WHERE ss.hotel_id=? AND ss.token=? AND ss.expires>?", (hotel_id, authorization[7:], now())).fetchone()
        if not staff:
            raise APIError(401, "staff_required")
        return dict(staff)

    def manager(self, database, hotel_id):
        staff = self.staff(database, hotel_id, True)
        if staff["role"] != "manager":
            raise APIError(403, "forbidden")
        return staff

    def public_guest(self, guest):
        return {key: guest[key] for key in ("name", "phone", "room", "checkout")}

    def public_staff(self, staff):
        return {key: staff[key] for key in ("id", "username", "name", "department", "role")}

    def order_json(self, row):
        order = dict(row)
        order.pop("guest_token", None)
        order["items"] = json.loads(order["items"])
        return order

    def throttle(self, database, key, maximum=8):
        row = database.execute("SELECT * FROM login_attempts WHERE attempt_key=?", (key,)).fetchone()
        if row and datetime.fromisoformat(row["started"]) > datetime.now(UTC) - timedelta(minutes=10):
            if row["count"] >= maximum:
                raise APIError(429, "too_many_attempts")
            database.execute("UPDATE login_attempts SET count=count+1 WHERE attempt_key=?", (key,))
        else:
            database.execute("INSERT OR REPLACE INTO login_attempts VALUES (?, 1, ?)", (key, now()))
        database.commit()

    def api(self, method):
        try:
            origin = self.headers.get("Origin")
            if method != "GET" and origin and urlparse(origin).netloc != self.headers.get("Host"):
                raise APIError(403, "forbidden")
            with LOCK, connect() as database:
                result, status = self.dispatch(database, method)
            self.json_response(status, result)
        except APIError as error:
            self.json_response(error.status, {"error": error.code})
        except (sqlite3.IntegrityError, TypeError, ValueError):
            self.json_response(400, {"error": "invalid_input"})
        except Exception as error:
            print(f"API error: {type(error).__name__}: {error}", flush=True)
            self.json_response(500, {"error": "server_error"})

    def dispatch(self, database, method):
        path = unquote(urlparse(self.path).path).strip("/").split("/")
        if method == "GET" and path == ["api", "hotels"]:
            hotels = [json.loads(row["config"]) for row in database.execute("SELECT config FROM hotels ORDER BY rowid")]
            for config in hotels:
                config.pop("wifi_password", None)
            return {"hotels": hotels}, 200
        if len(path) < 3 or path[:2] != ["api", "hotels"]:
            raise APIError(404, "not_found")
        hotel_id = path[2]
        hotel = database.execute("SELECT config FROM hotels WHERE id=?", (hotel_id,)).fetchone()
        if not hotel:
            raise APIError(404, "hotel_not_found")
        route = path[3:]
        if method == "GET" and not route:
            config = json.loads(hotel["config"])
            resident = database.execute("SELECT 1 FROM guests WHERE hotel_id=? AND token=? AND room IS NOT NULL AND checkout>=?", (hotel_id, self.headers.get("X-Guest-Token", ""), datetime.now(UTC).date().isoformat())).fetchone()
            if not resident:
                config.pop("wifi_password", None)
            return {"hotel": config, "products": [dict(row) for row in database.execute("SELECT * FROM products WHERE hotel_id=? ORDER BY rowid", (hotel_id,))]}, 200
        if method == "POST" and route == ["guest"]:
            guest = database.execute("SELECT * FROM guests WHERE hotel_id=? AND token=?", (hotel_id, self.headers.get("X-Guest-Token", ""))).fetchone()
            if guest:
                guest = self.guest(database, hotel_id)
                return {"token": guest["token"], "guest": self.public_guest(guest)}, 200
            token = secrets.token_urlsafe(32)
            database.execute("INSERT INTO guests(token, hotel_id, created_at) VALUES (?, ?, ?)", (token, hotel_id, now()))
            return {"token": token, "guest": {"name": "", "phone": "", "room": None, "checkout": None}}, 201
        if method == "POST" and route == ["stay"]:
            guest = self.guest(database, hotel_id)
            payload = self.body()
            self.throttle(database, f"stay:{hotel_id}:{guest['token']}")
            room = str(payload.get("room", "")).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789"))
            code = str(payload.get("code", "")).strip().translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789"))
            stay = database.execute("SELECT * FROM stays WHERE hotel_id=? AND room=? AND code=? AND checkout>=?", (hotel_id, room, code, datetime.now(UTC).date().isoformat())).fetchone()
            if not stay:
                raise APIError(400, "stay_not_found")
            database.execute("UPDATE guests SET name=?, room=?, checkout=? WHERE token=? AND hotel_id=?", (stay["name"], room, stay["checkout"], guest["token"], hotel_id))
            database.execute("DELETE FROM login_attempts WHERE attempt_key=?", (f"stay:{hotel_id}:{guest['token']}",))
            return {"guest": {"name": stay["name"], "phone": guest["phone"], "room": room, "checkout": stay["checkout"]}}, 200
        if method == "GET" and route == ["orders"]:
            staff = self.staff(database, hotel_id)
            if staff:
                query = "SELECT * FROM orders WHERE hotel_id=?"
                parameters = [hotel_id]
                if staff["department"] != "all":
                    query += " AND service=?"
                    parameters.append(staff["department"])
                rows = database.execute(query + " ORDER BY created_at DESC", parameters)
            else:
                guest = self.guest(database, hotel_id)
                rows = database.execute("SELECT * FROM orders WHERE hotel_id=? AND guest_token=? ORDER BY created_at DESC", (hotel_id, guest["token"]))
            return {"orders": [self.order_json(row) for row in rows]}, 200
        if method == "POST" and route == ["orders"]:
            guest = self.guest(database, hotel_id)
            payload = self.body()
            service = payload.get("service")
            if service not in ("restaurant", "cafe", "spa", "housekeeping", "reception"):
                raise APIError(400, "invalid_input")
            if service in ("housekeeping", "reception") and not guest["room"]:
                raise APIError(403, "resident_required")
            name = str(payload.get("name", guest["name"])).strip()[:100]
            phone = str(payload.get("phone", "")).strip()[:30]
            if not name:
                raise APIError(400, "name_required")
            requested = payload.get("items", [])
            if not isinstance(requested, list) or not 1 <= len(requested) <= 20:
                raise APIError(400, "invalid_input")
            items = []
            seen = set()
            for item in requested:
                if not isinstance(item, dict):
                    raise APIError(400, "invalid_input")
                quantity = item.get("quantity", 1)
                if type(quantity) is not int or not 1 <= quantity <= 10 or item.get("id") in seen:
                    raise APIError(400, "invalid_input")
                product = database.execute("SELECT * FROM products WHERE hotel_id=? AND id=? AND service=? AND available=1", (hotel_id, item.get("id"), service)).fetchone()
                if not product:
                    raise APIError(400, "unavailable")
                seen.add(item["id"])
                items.append({"id": product["id"], "name_fa": product["name_fa"], "name_en": product["name_en"], "quantity": quantity, "price": product["price"], "duration": product["duration"]})
            scheduled = payload.get("scheduled")
            if service == "spa":
                if len(items) != 1 or items[0]["quantity"] != 1:
                    raise APIError(400, "invalid_input")
                try:
                    appointment = datetime.fromisoformat(scheduled)
                    appointment_end = appointment + timedelta(minutes=items[0]["duration"])
                    local_now = datetime.now(timezone(timedelta(hours=3, minutes=30))).replace(tzinfo=None)
                    if appointment <= local_now or appointment > local_now + timedelta(days=30) or not 9 <= appointment.hour <= 20 or appointment.minute != 0 or appointment.second != 0 or appointment_end.hour > 21 or (appointment_end.hour == 21 and appointment_end.minute > 0):
                        raise ValueError()
                except (ValueError, TypeError):
                    raise APIError(400, "invalid_schedule")
                for existing in database.execute("SELECT scheduled, items FROM orders WHERE hotel_id=? AND service='spa' AND scheduled IS NOT NULL AND status NOT IN ('cancelled', 'completed')", (hotel_id,)):
                    existing_start = datetime.fromisoformat(existing["scheduled"])
                    existing_items = json.loads(existing["items"])
                    existing_duration = existing_items[0].get("duration") or 60
                    existing_end = existing_start + timedelta(minutes=existing_duration)
                    if appointment < existing_end and existing_start < appointment_end:
                        raise APIError(409, "slot_unavailable")
            else:
                scheduled = None
            delivery = payload.get("delivery", "venue")
            if delivery not in ("room", "venue"):
                raise APIError(400, "invalid_input")
            if delivery == "room" and not guest["room"]:
                raise APIError(403, "resident_required")
            total = sum(item["price"] * item["quantity"] for item in items)
            order_id = secrets.token_hex(12)
            number = str(1041 + database.execute("SELECT count(*) FROM orders WHERE hotel_id=?", (hotel_id,)).fetchone()[0])
            timestamp = now()
            database.execute("INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", (order_id, hotel_id, guest["token"], number, service, json.dumps(items, ensure_ascii=False), total, name, phone, guest["room"], delivery, str(payload.get("note", ""))[:1000], scheduled, "pending", timestamp, timestamp))
            database.execute("UPDATE guests SET name=?, phone=? WHERE token=? AND hotel_id=?", (name, phone, guest["token"], hotel_id))
            return {"order": self.order_json(database.execute("SELECT * FROM orders WHERE hotel_id=? AND id=?", (hotel_id, order_id)).fetchone())}, 201
        if method == "PATCH" and len(route) == 2 and route[0] == "orders":
            payload = self.body()
            order = database.execute("SELECT * FROM orders WHERE hotel_id=? AND id=?", (hotel_id, route[1])).fetchone()
            if not order:
                raise APIError(404, "not_found")
            staff = self.staff(database, hotel_id)
            target = payload.get("status")
            if staff:
                if staff["department"] not in ("all", order["service"]):
                    raise APIError(403, "forbidden")
                transitions = {"pending": ("accepted", "cancelled"), "accepted": ("in_progress", "cancelled"), "in_progress": ("completed",), "completed": (), "cancelled": ()}
                if target not in transitions.get(order["status"], ()):
                    raise APIError(409, "invalid_transition")
            else:
                guest = self.guest(database, hotel_id)
                if order["guest_token"] != guest["token"]:
                    raise APIError(404, "not_found")
                if target != "cancelled" or order["status"] != "pending":
                    raise APIError(409, "cannot_cancel")
            database.execute("UPDATE orders SET status=?, updated_at=? WHERE hotel_id=? AND id=?", (target, now(), hotel_id, route[1]))
            return {"order": self.order_json(database.execute("SELECT * FROM orders WHERE hotel_id=? AND id=?", (hotel_id, route[1])).fetchone())}, 200
        if method == "POST" and route == ["staff", "login"]:
            payload = self.body()
            username = str(payload.get("username", "")).strip()[:80]
            self.throttle(database, f"login:{hotel_id}:{self.client_address[0]}:{username}")
            staff = database.execute("SELECT * FROM staff WHERE hotel_id=? AND username=?", (hotel_id, username)).fetchone()
            if not staff or not password_matches(str(payload.get("password", "")), staff["password"]):
                raise APIError(401, "invalid_credentials")
            token = secrets.token_urlsafe(32)
            database.execute("INSERT INTO staff_sessions VALUES (?, ?, ?, ?)", (token, staff["id"], hotel_id, (datetime.now(UTC) + timedelta(hours=12)).isoformat()))
            database.execute("DELETE FROM login_attempts WHERE attempt_key=?", (f"login:{hotel_id}:{self.client_address[0]}:{username}",))
            return {"token": token, "staff": self.public_staff(staff)}, 200
        if method == "GET" and route == ["staff", "me"]:
            return {"staff": self.public_staff(self.staff(database, hotel_id, True))}, 200
        if method == "POST" and route == ["staff", "logout"]:
            self.staff(database, hotel_id, True)
            database.execute("DELETE FROM staff_sessions WHERE hotel_id=? AND token=?", (hotel_id, self.headers.get("Authorization", "")[7:]))
            return {"ok": True}, 200
        if route == ["staff"]:
            self.manager(database, hotel_id)
            if method == "GET":
                return {"staff": [self.public_staff(row) for row in database.execute("SELECT * FROM staff WHERE hotel_id=? ORDER BY rowid", (hotel_id,))]}, 200
            if method == "POST":
                payload = self.body()
                username = str(payload.get("username", "")).strip()
                name = str(payload.get("name", "")).strip()
                password = str(payload.get("password", ""))
                department = payload.get("department", "reception")
                if not re.fullmatch(r"[a-zA-Z0-9_.-]{3,40}", username) or not name or len(password) < 8 or department not in ("restaurant", "cafe", "spa", "reception", "housekeeping"):
                    raise APIError(400, "invalid_input")
                if database.execute("SELECT 1 FROM staff WHERE hotel_id=? AND username=?", (hotel_id, username)).fetchone():
                    raise APIError(409, "username_exists")
                database.execute("INSERT INTO staff VALUES (?, ?, ?, ?, ?, 'staff', ?)", (secrets.token_hex(8), hotel_id, username, name[:100], department, password_hash(password)))
                return {"ok": True}, 201
        if method == "PATCH" and len(route) == 2 and route[0] == "products":
            self.manager(database, hotel_id)
            payload = self.body()
            price = payload.get("price")
            available = payload.get("available")
            if type(price) is not int or not 0 <= price <= 100000000 or type(available) is not bool:
                raise APIError(400, "invalid_input")
            changed = database.execute("UPDATE products SET price=?, available=? WHERE hotel_id=? AND id=?", (price, int(available), hotel_id, route[1])).rowcount
            if not changed:
                raise APIError(404, "not_found")
            return {"ok": True}, 200
        raise APIError(404, "not_found")


if __name__ == "__main__":
    seed()
    port = int(os.environ.get("PORT", "4173"))
    host = os.environ.get("HOST", "127.0.0.1")
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"HOTEL MIND is running at http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
