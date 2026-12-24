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

// Who the token belongs to, in the same shape as a normal login, or null when
// the portal's login is no longer valid.
export async function staffSession(server, token) {
  const response = await fetch(`${server}/exam-module/staff-session`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;
  return { ...(await response.json()), access_token: token };
}
