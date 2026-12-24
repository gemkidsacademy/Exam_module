# Browser tests

These open the exam site in a real browser, against the real backend, and sit
every NAPLAN, Selective and OC exam and its homework as made-up students.
They check that answers survive a refresh, a lost connection and running out
of time, and that logging out works.

They run on every pull request. To run them yourself you need PostgreSQL and a
copy of `gamified_quiz_backend` next to this folder (or set `BACKEND_DIR`):

    npm ci
    pip install -r ../gamified_quiz_backend/requirements.txt -r e2e/requirements.txt
    playwright install chromium
    TEST_DATABASE_URL=postgresql://postgres@localhost/test pytest e2e

`TEST_DATABASE_URL` must name a database that may be wiped, never a real one.
To test a site that is already built, set `SITE_BUILD_DIR`. It must have been
built with `REACT_APP_API_URL=http://127.0.0.1:8000`.
