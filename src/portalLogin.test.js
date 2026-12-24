import { listenForPortalLogin, staffSession } from "./portalLogin";

const PORTAL = "https://gemai.gemkidsacademy.com.au";
let portal;

const send = (origin, data, source = portal) =>
  window.dispatchEvent(new MessageEvent("message", { origin, source, data }));
const LOGIN = { type: "gemkids-staff-login", token: "a.b.c" };

beforeEach(() => {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  portal = frame.contentWindow;
  portal.postMessage = jest.fn();
  window.opener = portal;
});
afterEach(() => {
  window.opener = null;
});

test("asks the portal and takes its login once", () => {
  const onToken = jest.fn();
  listenForPortalLogin(onToken);
  expect(portal.postMessage).toHaveBeenCalledWith({ type: "gemkids-exam-ready" }, "*");
  send(PORTAL, LOGIN);
  send(PORTAL, LOGIN);
  expect(onToken).toHaveBeenCalledTimes(1);
  expect(onToken).toHaveBeenCalledWith("a.b.c");
});

test("ignores other sites, other tabs and empty logins", () => {
  const onToken = jest.fn();
  listenForPortalLogin(onToken);
  send("https://gemai.gemkidsacademy.com.au.example.com", LOGIN);
  send(PORTAL, LOGIN, window);
  send(PORTAL, { type: "gemkids-staff-login", token: null });
  send(PORTAL, { type: "something-else", token: "a.b.c" });
  expect(onToken).not.toHaveBeenCalled();
});

test("does nothing when the site was opened normally", () => {
  window.opener = null;
  const onToken = jest.fn();
  listenForPortalLogin(onToken)();
  send(PORTAL, LOGIN);
  expect(onToken).not.toHaveBeenCalled();
});

test("a refused login leaves the normal login page", async () => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: false, status: 401 }));
  expect(await staffSession("http://api", "a.b.c")).toBeNull();
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, json: () => Promise.resolve({ user_type: "SUPER_ADMIN" }) })
  );
  expect(await staffSession("http://api", "a.b.c")).toEqual({
    user_type: "SUPER_ADMIN", access_token: "a.b.c",
  });
  expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer a.b.c");
});
