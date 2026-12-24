import { useEffect, useState } from "react";

// One-click login for staff coming from the Gem AI portal.
//
// The portal opens this site in a new tab. The login page tells the portal that
// it is ready, and the portal answers with the staff member's login token.
// Browser messages are used so that the token never appears in an address or
// browsing history. The other half is openSignedIn.js in unified-parent-url.

const PORTAL_ORIGINS = [
  "https://gemai.gemkidsacademy.com.au",
  "https://gemai.gemkidsacademy.com",
];

// Calls onToken once if the portal sends a login. Returns a function that stops
// listening.
export function listenForPortalLogin(onToken) {
  const portal = window.opener;
  if (!portal) return () => {};

  const handleMessage = (event) => {
    if (event.source !== portal || !PORTAL_ORIGINS.includes(event.origin)) return;
    if (event.data?.type !== "gemkids-staff-login" || !event.data.token) return;
    window.removeEventListener("message", handleMessage);
    onToken(event.data.token);
  };

  window.addEventListener("message", handleMessage);
  // Holds nothing private, so any opener may see it.
  portal.postMessage({ type: "gemkids-exam-ready" }, "*");
  return () => window.removeEventListener("message", handleMessage);
}

// How long the opening screen may wait for the portal's answer, which normally
// takes a few milliseconds, and then for the backend to check the login.
const PORTAL_WAIT_MS = 1500;
const CHECK_WAIT_MS = 10000;

// Logs in with the portal's login, using signIn(token), which returns whether it
// worked. The answer is true while that may still happen, so that the page can
// show an opening screen rather than flash its login form. It turns false when
// the form is needed. A login that arrives later than that still counts.
export function usePortalLogin(signIn) {
  const [isOpening, setIsOpening] = useState(() => Boolean(window.opener));

  useEffect(() => {
    if (!window.opener) return undefined;

    const showForm = () => setIsOpening(false);
    let timer = setTimeout(showForm, PORTAL_WAIT_MS);
    const stopListening = listenForPortalLogin(async (token) => {
      clearTimeout(timer);
      timer = setTimeout(showForm, CHECK_WAIT_MS);
      // After a login the next page takes over, so the form stays hidden.
      if (await signIn(token)) clearTimeout(timer);
      else showForm();
    });

    return () => {
      clearTimeout(timer);
      stopListening();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once, when the page opens

  return isOpening;
}

// Who the token belongs to, in the same shape as a normal login, or null when
// the portal's login is no longer valid.
export async function staffSession(server, token) {
  const response = await fetch(`${server}/exam-module/staff-session`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  return { ...(await response.json()), access_token: token };
}
