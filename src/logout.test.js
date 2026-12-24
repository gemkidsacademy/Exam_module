import { getAccessToken, saveAccessToken } from "./authToken";
import { listenForPortalLogin } from "./portalLogin";
import { logout } from "./logout";


// Shipped in a form that jest here can't read; the logout makes no requests.
jest.mock("axios", () => ({}));
test("forgets the login and the portal, but keeps unsent answers", () => {
  // jsdom can't change pages; it only reports that it was asked to.
  jest.spyOn(console, "error").mockImplementation(() => {});
  const portal = { postMessage: jest.fn() };
  window.opener = portal;
  sessionStorage.setItem("user_type", "SUPER_ADMIN");
  localStorage.setItem("some-exam-draft", "answers");
  saveAccessToken("a.b.c");

  logout();

  expect(sessionStorage.length).toBe(0);
  expect(getAccessToken()).toBeNull();
  expect(localStorage.getItem("some-exam-draft")).toBe("answers");
  listenForPortalLogin(() => {});
  expect(portal.postMessage).not.toHaveBeenCalled();
});
