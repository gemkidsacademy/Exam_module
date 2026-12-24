import React from "react";

// Shown in place of the login form while the portal's login is on its way
// (see usePortalLogin in portalLogin.js).
function OpeningScreen({ children }) {
  return (
    <div style={styles.container} role="status">
      <img
        src="https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png"
        alt="Gem Kids Academy"
        style={{ width: "180px", marginBottom: "20px" }}
      />
      <p style={styles.text}>{children}</p>
    </div>
  );
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    height: "100vh",
    background: "#f0f2f5",
  },
  text: {
    color: "#555",
    fontSize: "18px",
  },
};

export default OpeningScreen;
