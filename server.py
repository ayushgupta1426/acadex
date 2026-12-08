import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import sqlite3
import time
from email.message import EmailMessage
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "acadex.db")
PORT = int(os.environ.get("PORT", 8765))


def load_env():
    env_path = os.path.join(BASE_DIR, ".env")
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip())


load_env()


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def hash_password(password: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, hex_hash = stored.split("$", 1)
        return hmac.compare_digest(hash_password(password, salt), stored)
    except Exception:
        return False


def hash_aadhaar(aadhaar: str) -> str:
    pepper = os.environ.get("AADHAAR_PEPPER", "acadex-local-pepper")
    return hashlib.sha256(f"{pepper}:{aadhaar}".encode("utf-8")).hexdigest()


def mask_aadhaar(aadhaar: str) -> str:
    digits = re.sub(r"\D", "", aadhaar)
    if len(digits) != 12:
        raise ValueError("Aadhaar must be exactly 12 digits.")
    return f"XXXX-XXXX-{digits[-4:]}"


def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'student',
            full_name TEXT DEFAULT '',
            dob TEXT DEFAULT '',
            mobile TEXT DEFAULT '',
            city TEXT DEFAULT '',
            class10_board TEXT DEFAULT '',
            class10_year TEXT DEFAULT '',
            class10_score TEXT DEFAULT '',
            class12_board TEXT DEFAULT '',
            class12_year TEXT DEFAULT '',
            class12_score TEXT DEFAULT '',
            exam_category TEXT DEFAULT '',
            aadhaar_masked TEXT DEFAULT '',
            aadhaar_hash TEXT DEFAULT '',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS otp_codes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT NOT NULL,
            code TEXT NOT NULL,
            expires_at INTEGER NOT NULL,
            used INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            expires_at INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS credentials (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            issuer TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            created_at INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            action TEXT NOT NULL,
            details TEXT DEFAULT '',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS support_tickets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            created_at INTEGER NOT NULL
        );
        """
    )

    # Seed default admin if not present
    admin = cur.execute("SELECT id FROM users WHERE email = ?", ("admin@acadex.edu",)).fetchone()
    if not admin:
        cur.execute(
            """
            INSERT INTO users (student_id, email, password_hash, role, full_name, created_at)
            VALUES (?, ?, ?, 'admin', 'Acadex Administrator', ?)
            """,
            ("ACX-ADMIN-001", "admin@acadex.edu", hash_password("Admin@123"), int(time.time())),
        )
    conn.commit()
    conn.close()


def send_otp_email(to_email: str, code: str) -> bool:
    host = os.environ.get("SMTP_HOST")
    port = int(os.environ.get("SMTP_PORT", "587"))
    user = os.environ.get("SMTP_USER")
    password = os.environ.get("SMTP_PASS")
    sender = os.environ.get("SMTP_FROM", user or "no-reply@acadex.edu")

    if not (host and user and password):
        print(f"[ACADEX 2FA] Email to {to_email} | Verification Code: {code}")
        return False

    msg = EmailMessage()
    msg["Subject"] = "Acadex — Your 2FA Verification Code"
    msg["From"] = sender
    msg["To"] = to_email
    msg.set_content(
        f"Your Acadex two-factor authentication code is: {code}\n\n"
        "This code expires in 10 minutes. Do not share it with anyone."
    )

    try:
        with smtplib.SMTP(host, port, timeout=8) as server:
            server.starttls()
            server.login(user, password)
            server.send_message(msg)
        return True
    except Exception as err:
        print(f"[ACADEX 2FA] SMTP failed ({err}); falling back to console/hint for {to_email}: {code}")
        return False


def log_audit(conn, user_id: int | None, action: str, details: str = ""):
    conn.execute(
        "INSERT INTO audit_logs (user_id, action, details, created_at) VALUES (?, ?, ?, ?)",
        (user_id, action, details, int(time.time())),
    )


def profile_completion(user_row) -> dict:
    fields = [
        "full_name",
        "dob",
        "mobile",
        "city",
        "class10_board",
        "class10_year",
        "class10_score",
        "class12_board",
        "exam_category",
        "aadhaar_masked",
    ]
    filled = sum(1 for f in fields if user_row[f] and str(user_row[f]).strip())
    pct = round((filled / len(fields)) * 100)
    return {"filled": filled, "total": len(fields), "pct": pct}


class AcadexHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def send_json(self, status: int, payload: dict):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8"))

    def get_current_user(self, conn):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ? AND s.expires_at > ?
            """,
            (token, int(time.time())),
        ).fetchone()
        return row

    def do_GET(self):
        parsed = urlparse(self.path)
        if not parsed.path.startswith("/api/"):
            return super().do_GET()

        conn = get_db()
        try:
            if parsed.path == "/api/me":
                user = self.get_current_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Unauthorized"})
                creds = conn.execute(
                    "SELECT id, title, issuer, status, created_at FROM credentials WHERE user_id = ? ORDER BY id DESC",
                    (user["id"],),
                ).fetchall()
                return self.send_json(
                    200,
                    {
                        "user": {
                            "studentId": user["student_id"],
                            "email": user["email"],
                            "role": user["role"],
                            "fullName": user["full_name"],
                            "dob": user["dob"],
                            "mobile": user["mobile"],
                            "city": user["city"],
                            "class10Board": user["class10_board"],
                            "class10Year": user["class10_year"],
                            "class10Score": user["class10_score"],
                            "class12Board": user["class12_board"],
                            "class12Year": user["class12_year"],
                            "class12Score": user["class12_score"],
                            "examCategory": user["exam_category"],
                            "aadhaarMasked": user["aadhaar_masked"],
                        },
                        "completion": profile_completion(user),
                        "credentials": [dict(c) for c in creds],
                    },
                )

            if parsed.path == "/api/autofill":
                qs = parse_qs(parsed.query)
                sid = (qs.get("studentId") or [""])[0].strip().upper()
                if not sid:
                    return self.send_json(400, {"error": "studentId is required"})
                user = conn.execute(
                    "SELECT * FROM users WHERE student_id = ? AND role = 'student'", (sid,)
                ).fetchone()
                if not user:
                    return self.send_json(404, {"error": "Student ID not found"})
                return self.send_json(
                    200,
                    {
                        "studentId": user["student_id"],
                        "fullName": user["full_name"],
                        "dob": user["dob"],
                        "email": user["email"],
                        "mobile": user["mobile"],
                        "class10": f"{user['class10_board']} ({user['class10_year']}) — {user['class10_score']}".strip(" —()"),
                        "examCategory": user["exam_category"],
                    },
                )

            if parsed.path == "/api/admin/overview":
                user = self.get_current_user(conn)
                if not user or user["role"] != "admin":
                    return self.send_json(403, {"error": "Admin access required"})

                students = conn.execute("SELECT * FROM users WHERE role = 'student' ORDER BY id DESC").fetchall()
                creds = conn.execute(
                    """
                    SELECT c.id, c.title, c.issuer, c.status, u.student_id, u.full_name
                    FROM credentials c JOIN users u ON u.id = c.user_id
                    ORDER BY c.id DESC LIMIT 30
                    """
                ).fetchall()
                logs = conn.execute(
                    "SELECT id, action, details, created_at FROM audit_logs ORDER BY id DESC LIMIT 25"
                ).fetchall()
                tickets = conn.execute(
                    "SELECT id, subject, message, status, created_at FROM support_tickets ORDER BY id DESC LIMIT 20"
                ).fetchall()

                # Strictly omit sensitive fields (no aadhaar_masked, aadhaar_hash, password_hash)
                safe_students = [
                    {
                        "studentId": s["student_id"],
                        "fullName": s["full_name"] or "Unset",
                        "email": s["email"],
                        "city": s["city"] or "—",
                        "class10Board": s["class10_board"] or "—",
                        "class12Board": s["class12_board"] or "—",
                        "examCategory": s["exam_category"] or "—",
                        "completion": profile_completion(s)["pct"],
                        "createdAt": s["created_at"],
                    }
                    for s in students
                ]

                return self.send_json(
                    200,
                    {
                        "stats": {
                            "totalStudents": len(safe_students),
                            "verifiedCredentials": sum(1 for c in creds if c["status"] == "verified"),
                            "pendingCredentials": sum(1 for c in creds if c["status"] == "pending"),
                            "openTickets": sum(1 for t in tickets if t["status"] == "open"),
                        },
                        "students": safe_students,
                        "credentials": [dict(c) for c in creds],
                        "auditLogs": [dict(l) for l in logs],
                        "tickets": [dict(t) for t in tickets],
                    },
                )

            return self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()

    def do_POST(self):
        parsed = urlparse(self.path)
        if not parsed.path.startswith("/api/"):
            return self.send_json(404, {"error": "Not found"})

        conn = get_db()
        try:
            data = self.read_json()

            if parsed.path == "/api/auth/register":
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                full_name = (data.get("fullName") or "").strip()
                if not email or len(password) < 6:
                    return self.send_json(400, {"error": "Valid email and password (6+ chars) required."})

                if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                    return self.send_json(409, {"error": "An account with this email already exists."})

                student_id = f"ACX-26-{secrets.token_hex(3).upper()}"
                cur = conn.execute(
                    """
                    INSERT INTO users (student_id, email, password_hash, role, full_name, created_at)
                    VALUES (?, ?, ?, 'student', ?, ?)
                    """,
                    (student_id, email, hash_password(password), full_name, int(time.time())),
                )
                uid = cur.lastrowid
                # Default credential slots
                for title, issuer in [("Class 10 Marksheet", "Board"), ("Class 12 Marksheet", "Board")]:
                    conn.execute(
                        "INSERT INTO credentials (user_id, title, issuer, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
                        (uid, title, issuer, int(time.time())),
                    )

                code = f"{secrets.randbelow(900000) + 100000}"
                conn.execute(
                    "INSERT INTO otp_codes (email, code, expires_at) VALUES (?, ?, ?)",
                    (email, code, int(time.time()) + 600),
                )
                log_audit(conn, uid, "USER_REGISTERED", f"Student {student_id} registered")
                conn.commit()
                sent = send_otp_email(email, code)
                resp = {"message": "2FA code sent to your email.", "email": email}
                if not sent:
                    resp["devOtpHint"] = code
                return self.send_json(201, resp)

            if parsed.path == "/api/auth/login":
                email = (data.get("email") or "").strip().lower()
                password = data.get("password") or ""
                user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not user or not verify_password(password, user["password_hash"]):
                    return self.send_json(401, {"error": "Invalid email or password."})

                code = f"{secrets.randbelow(900000) + 100000}"
                conn.execute(
                    "INSERT INTO otp_codes (email, code, expires_at) VALUES (?, ?, ?)",
                    (email, code, int(time.time()) + 600),
                )
                log_audit(conn, user["id"], "LOGIN_OTP_SENT", f"2FA initiated for {user['student_id']}")
                conn.commit()
                sent = send_otp_email(email, code)
                resp = {"message": "2FA verification code sent to your email.", "email": email}
                if not sent:
                    resp["devOtpHint"] = code
                return self.send_json(200, resp)

            if parsed.path == "/api/auth/verify-otp":
                email = (data.get("email") or "").strip().lower()
                code = (data.get("code") or "").strip()
                otp = conn.execute(
                    """
                    SELECT * FROM otp_codes
                    WHERE email = ? AND code = ? AND used = 0 AND expires_at > ?
                    ORDER BY id DESC LIMIT 1
                    """,
                    (email, code, int(time.time())),
                ).fetchone()
                if not otp:
                    return self.send_json(401, {"error": "Invalid or expired 2FA code."})

                conn.execute("UPDATE otp_codes SET used = 1 WHERE id = ?", (otp["id"],))
                user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                token = secrets.token_urlsafe(32)
                conn.execute(
                    "INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)",
                    (token, user["id"], int(time.time()) + 86400 * 7),
                )
                log_audit(conn, user["id"], "LOGIN_VERIFIED", f"{user['role']} signed in")
                conn.commit()
                return self.send_json(200, {"token": token, "role": user["role"], "studentId": user["student_id"]})

            if parsed.path == "/api/me/credentials":
                user = self.get_current_user(conn)
                if not user:
                    return self.send_json(401, {"error": "Unauthorized"})
                title = (data.get("title") or "").strip()
                issuer = (data.get("issuer") or "").strip()
                if not title or not issuer:
                    return self.send_json(400, {"error": "Title and issuer are required."})
                conn.execute(
                    "INSERT INTO credentials (user_id, title, issuer, status, created_at) VALUES (?, ?, ?, 'pending', ?)",
                    (user["id"], title, issuer, int(time.time())),
                )
                log_audit(conn, user["id"], "CREDENTIAL_ADDED", title)
                conn.commit()
                return self.send_json(201, {"message": "Credential added for verification."})

            if parsed.path == "/api/support":
                user = self.get_current_user(conn)
                subject = (data.get("subject") or "").strip()
                message = (data.get("message") or "").strip()
                if not subject or not message:
                    return self.send_json(400, {"error": "Subject and message are required."})
                conn.execute(
                    "INSERT INTO support_tickets (user_id, subject, message, created_at) VALUES (?, ?, ?, ?)",
                    (user["id"] if user else None, subject, message, int(time.time())),
                )
                conn.commit()
                return self.send_json(201, {"message": "Support ticket submitted."})

            if parsed.path == "/api/admin/credentials/verify":
                user = self.get_current_user(conn)
                if not user or user["role"] != "admin":
                    return self.send_json(403, {"error": "Admin access required"})
                cred_id = data.get("credentialId")
                conn.execute("UPDATE credentials SET status = 'verified' WHERE id = ?", (cred_id,))
                log_audit(conn, user["id"], "CREDENTIAL_VERIFIED", f"Credential #{cred_id} approved")
                conn.commit()
                return self.send_json(200, {"message": "Credential verified."})

            return self.send_json(404, {"error": "Not found"})
        finally:
            conn.close()

    def do_PUT(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/me/profile":
            return self.send_json(404, {"error": "Not found"})

        conn = get_db()
        try:
            user = self.get_current_user(conn)
            if not user:
                return self.send_json(401, {"error": "Unauthorized"})
            data = self.read_json()

            aadhaar_masked = user["aadhaar_masked"]
            aadhaar_hash = user["aadhaar_hash"]
            raw_aadhaar = (data.get("aadhaarNumber") or "").strip()
            if raw_aadhaar:
                try:
                    aadhaar_masked = mask_aadhaar(raw_aadhaar)
                    aadhaar_hash = hash_aadhaar(re.sub(r"\D", "", raw_aadhaar))
                except ValueError as err:
                    return self.send_json(400, {"error": str(err)})

            conn.execute(
                """
                UPDATE users SET
                    full_name = ?, dob = ?, mobile = ?, city = ?,
                    class10_board = ?, class10_year = ?, class10_score = ?,
                    class12_board = ?, class12_year = ?, class12_score = ?,
                    exam_category = ?, aadhaar_masked = ?, aadhaar_hash = ?
                WHERE id = ?
                """,
                (
                    data.get("fullName", user["full_name"]),
                    data.get("dob", user["dob"]),
                    data.get("mobile", user["mobile"]),
                    data.get("city", user["city"]),
                    data.get("class10Board", user["class10_board"]),
                    data.get("class10Year", user["class10_year"]),
                    data.get("class10Score", user["class10_score"]),
                    data.get("class12Board", user["class12_board"]),
                    data.get("class12Year", user["class12_year"]),
                    data.get("class12Score", user["class12_score"]),
                    data.get("examCategory", user["exam_category"]),
                    aadhaar_masked,
                    aadhaar_hash,
                    user["id"],
                ),
            )
            log_audit(conn, user["id"], "PROFILE_UPDATED", f"Updated by {user['student_id']}")
            conn.commit()
            return self.send_json(200, {"message": "Profile updated.", "aadhaarMasked": aadhaar_masked})
        finally:
            conn.close()


if __name__ == "__main__":
    init_db()
    print(f"Acadex server running at http://localhost:{PORT}")
    ThreadingHTTPServer(("0.0.0.0", PORT), AcadexHandler).serve_forever()
