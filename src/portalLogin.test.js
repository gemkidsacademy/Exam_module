import { act, render, screen } from "@testing-library/react";
import { listenForPortalLogin, staffSession, usePortalLogin } from "./portalLogin";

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

describe("the login form", () => {
  const Page = ({ signIn }) => (usePortalLogin(signIn) ? "opening" : "login form");
  const answer = () => act(async () => { send(PORTAL, LOGIN); });

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("never shows when the portal's login works", async () => {
    render(<Page signIn={async () => true} />);
    expect(screen.getByText("opening")).toBeInTheDocument();
    await answer();
    act(() => jest.advanceTimersByTime(60000));
    expect(screen.getByText("opening")).toBeInTheDocument();
  });

  test("shows when the login is refused", async () => {
    render(<Page signIn={async () => false} />);
    await answer();
    expect(screen.getByText("login form")).toBeInTheDocument();
  });

  test("shows when the portal doesn't answer", () => {
    render(<Page signIn={async () => true} />);
    act(() => jest.advanceTimersByTime(1500));
    expect(screen.getByText("login form")).toBeInTheDocument();
  });

  test("shows when checking the login takes too long", async () => {
    render(<Page signIn={() => new Promise(() => {})} />);
    await answer();
    act(() => jest.advanceTimersByTime(9000));
    expect(screen.getByText("opening")).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText("login form")).toBeInTheDocument();
  });

  test("shows at once when the site was opened normally", () => {
    window.opener = null;
    render(<Page signIn={async () => true} />);
    expect(screen.getByText("login form")).toBeInTheDocument();
  });
});
