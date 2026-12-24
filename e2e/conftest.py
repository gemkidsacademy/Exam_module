"""Starts the exam site and the real backend on this machine, with an empty
test database and made-up students. See README.md in this folder."""
import functools
import http.server
import json
import os
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path
from unittest import mock
from urllib.request import urlopen

import pytest
from playwright.sync_api import sync_playwright

SITE_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = Path(
    os.getenv("BACKEND_DIR", SITE_DIR.parent / "gamified_quiz_backend")
).resolve()
BACKEND_URL = "http://127.0.0.1:8000"
SITE_URL = "http://localhost:3000"  # an address the backend allows


def fake_service_account():
    from cryptography.hazmat.primitives import serialization
    from cryptography.hazmat.primitives.asymmetric import rsa

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return json.dumps({
        "type": "service_account", "project_id": "test", "private_key_id": "test",
        "private_key": key.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        ).decode(),
        "client_email": "test@test.iam.gserviceaccount.com", "client_id": "1",
        "token_uri": "https://oauth2.googleapis.com/token",
    })


def wait_for(url, seconds=30):
    deadline = time.time() + seconds
    while True:
        try:
            urlopen(url).close()
            return
        except OSError:
            if time.time() > deadline:
                raise
            time.sleep(0.2)


def require_free_port(port):
    with socket.socket() as probe:
        assert probe.connect_ex(("127.0.0.1", port)), f"port {port} is already in use"


def loosen_tables(main):
    """The tables made from the models are stricter than the server's."""
    with main.engine.begin() as connection:
        run = lambda sql: connection.execute(main.text(sql))  # noqa: E731
        for table in ("student_exam_results_thinking_skills",
                      "student_exam_results_mathematical_reasoning"):
            for name in run("SELECT conname FROM pg_constraint WHERE contype = 'f' "
                            f"AND conrelid = '{table}'::regclass").scalars().all():
                run(f'ALTER TABLE {table} DROP CONSTRAINT "{name}"')
        run("ALTER TABLE homework_exam_oc_mr ALTER COLUMN class_year TYPE integer "
            "USING class_year::integer")
        run("ALTER TABLE student_exam_response_naplan_reading ALTER COLUMN year DROP NOT NULL")
        index = "ix_student_exam_report_reading_session_id"
        run(f"DROP INDEX IF EXISTS {index}")
        run(f"CREATE INDEX {index} ON student_exam_report_reading (session_id)")


@pytest.fixture(scope="session")
def main():
    """The backend's main.py, running on BACKEND_URL. Its AI never answers."""
    database = os.getenv("TEST_DATABASE_URL")
    if not database:
        pytest.skip("TEST_DATABASE_URL is not set")
    require_free_port(8000)
    account = fake_service_account()
    os.environ.update({
        "DATABASE_URL": database,
        "AUTH_TOKEN_SECRET": "test-secret-please-change-0123456789abcdef",
        "AUTH_MODE": "enforce",
        "OPENAI_API_KEY": "test",
        "TWILIO_ACCOUNT_SID": "ACtest",
        "TWILIO_AUTH_TOKEN": "test",
        "GOOGLE_APPLICATION_CREDENTIALS_JSON": account,
        "NOTIFICATION_GOOGLE_APPLICATION_CREDENTIALS_JSON": account,
        "NOTIFICATION_BUCKET_NAME": "test",
        "GCP_SERVICE_ACCOUNT_JSON": account,
    })
    sys.path.insert(0, str(BACKEND_DIR))
    with mock.patch("apscheduler.schedulers.background.BackgroundScheduler.start"):
        import main as app_module
    app_module.Base.metadata.create_all(bind=app_module.engine)
    loosen_tables(app_module)

    import uvicorn

    server = uvicorn.Server(uvicorn.Config(
        app_module.app, host="127.0.0.1", port=8000, log_level="warning"))
    with mock.patch.object(app_module, "client") as ai:
        ai.chat.completions.create.side_effect = TimeoutError
        thread = threading.Thread(target=server.run, daemon=True)
        thread.start()
        wait_for(f"{BACKEND_URL}/auth/audit")
        yield app_module
        server.should_exit = True
        thread.join(10)


@pytest.fixture(scope="session")
def site(tmp_path_factory):
    """The exam site, built the way it is for students."""
    require_free_port(3000)
    built = os.getenv("SITE_BUILD_DIR")
    if not built:
        built = str(tmp_path_factory.mktemp("site"))
        subprocess.run(
            [str(SITE_DIR / "node_modules" / ".bin" / "react-scripts"), "build"],
            cwd=SITE_DIR, check=True,
            env={**os.environ, "CI": "false", "BUILD_PATH": built,
                 "GENERATE_SOURCEMAP": "false", "REACT_APP_API_URL": BACKEND_URL})

    class Pages(http.server.SimpleHTTPRequestHandler):
        def do_GET(self):
            if not Path(self.translate_path(self.path)).is_file():
                self.path = "/index.html"  # the site has one page
            super().do_GET()

        def log_message(self, *args):
            pass

    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 3000), functools.partial(Pages, directory=built))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield SITE_URL
    server.shutdown()


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as playwright:
        running = playwright.chromium.launch(
            executable_path=os.getenv("BROWSER_PATH") or None)
        yield running
        running.close()


@pytest.fixture
def db(main):
    session = main.SessionLocal()
    tables = ", ".join(f'"{t.name}"' for t in main.Base.metadata.sorted_tables)
    session.execute(main.text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
    session.add(main.Center(center_code="SYD", center_name="SYD", time_zone="Australia/Sydney"))
    for number, name in enumerate(("Selective", "OC", "NAPLAN"), 10):
        session.add(main.Student(
            id=str(number), student_id=name.lower(), password="x", name=f"{name} Student",
            parent_email=f"{name}@example.com".lower(), class_name=name, class_day="Saturday",
            student_year="Year 5", center_code="SYD", center_name="SYD"))
    session.commit()
    yield session
    session.close()


@pytest.fixture
def page(browser, site, db):
    """A new visitor. Any error on the page fails the test."""
    context = browser.new_context(viewport={"width": 1300, "height": 1000})
    context.set_default_timeout(10_000)
    # Logos and fonts come from other sites, which the tests don't contact.
    context.route(
        lambda url: not url.startswith((SITE_URL, BACKEND_URL)), lambda route: route.abort())
    opened = context.new_page()
    errors = []
    opened.on("pageerror", lambda error: errors.append(str(error)))
    opened.on("dialog", lambda dialog: dialog.accept())
    yield opened
    context.close()
    assert not errors
