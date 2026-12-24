import { clearAccessToken } from "./authToken";

// Ends the login on this browser and returns to the login page. Answers that
// haven't reached the server yet (examDrafts.js) are kept.
export function logout() {
  sessionStorage.clear();
  clearAccessToken();
  // Forget the Gem AI portal, or the login page would ask it for the login
  // again and sign the person straight back in (portalLogin.js).
  window.opener = null;
  window.location.assign("/");
}
