import React, { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate,
} from "react-router-dom";

// --- Components ---
import AdminPanel from "./components/AdminPage";
import AddDoctor from "./components/AddDoctorPage";
import EditDoctor from "./components/EditDoctorPage";
import ViewDoctors from "./components/ViewDoctors";
import DeleteDoctor from "./components/DeleteDoctor";
import UsageDashboard from "./components/UsageDashboard";
import SelectiveDashboard from "./components/SelectiveDashboard";
import OCDashboard from "./components/OCDashboard";
import WritingReview from "./components/WritingReview";

import Foundational_dashboard from "./components/Foundational_dashboard";
import NaplanDashboard from "./components/NaplanDashboard";
import ExamSubmitNotice from "./components/ExamSubmitNotice";
import { saveAccessToken } from "./authToken";
import OpeningScreen from "./OpeningScreen";
import { usePortalLogin, staffSession } from "./portalLogin";


// --- Login Page ---
function LoginPage({ setIsLoggedIn, setDoctorData, setSessionToken }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const server = process.env.REACT_APP_API_URL;

  if (!server) {
    throw new Error("❌ REACT_APP_API_URL is not defined");
  }

  /*
const handleLogin = async (e) => {
  e.preventDefault(); 

  try {
    setError(null);

    if (!username || !password) {
      setError("Please enter username and password");
      return;
    }

    const response = await fetch(`${server}/login-exam-module`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        student_id: username,
        password: password,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setError(data?.detail || "Invalid credentials");
      return;
    }

    // ✅ Successful login
    setIsLoggedIn(true);
    setDoctorData(data);
    setSessionToken(data.session_token || null);

    sessionStorage.setItem("student_id", data.student_id);
    sessionStorage.setItem("student_class", data.class_name);
    sessionStorage.setItem("student_name", data.name);

    if (data?.name === "Admin") {
      navigate("/AdminPanel");
    } else if (data?.class_name === "NAPLAN") {
      navigate("/NAPLAN");
    } else if (data?.class_name === "Selective") {
      navigate("/SelectiveDashboard");
    } else if (data?.class_name === "OC") {
      navigate("/OCDashboard");
    } else {
      navigate("/selectiveFoundational");
    }

  } catch (err) {
    console.error("Login error:", err);
    setError("Login failed. Please try again.");
  }
};
*/
// Remembers who logged in and opens their page. Returns whether there is one.
const finishLogin = (data) => {

  // =========================
  // Successful Login
  // =========================

  setIsLoggedIn(true);

  setDoctorData(data);

  setSessionToken(
    data.session_token || null
  );

  // Save common session info
  sessionStorage.setItem(
    "user_type",
    data.user_type
  );
  sessionStorage.setItem(
    "center_code",
    data.center_code || ""
  );

  sessionStorage.setItem(
    "name",
    data.name || ""
  );

  // =========================
  // SUPER ADMIN
  // =========================

  if (
    data.user_type === "SUPER_ADMIN"
  ) {

    navigate("/AdminPanel");

    return true;

  }

  // =========================
  // CENTER ADMIN
  // =========================

  if (
    data.user_type === "CENTER_ADMIN" ||
    data.user_type === "CENTER_TEACHER"
  ) {

    sessionStorage.setItem(
      "center_code",
      data.center_code
    );


    navigate("/AdminPanel");

    return true;

  }

  // =========================
  // STUDENT
  // =========================

  if (
    data.user_type === "STUDENT"
  ) {

    sessionStorage.setItem(
      "student_id",
      data.student_id
    );

    sessionStorage.setItem(
      "student_class",
      data.class_name
    );

    sessionStorage.setItem(
      "student_name",
      data.name
    );

    if (
      data.class_name === "NAPLAN"
    ) {

      navigate("/NAPLAN");

    }
    else if (
      data.class_name === "Selective"
    ) {

      navigate(
        "/SelectiveDashboard"
      );

    }
    else if (
      data.class_name === "OC"
    ) {

      navigate("/OCDashboard");

    }
    else {

      navigate(
        "/selectiveFoundational"
      );

    }

    return true;

  }

  // =========================
  // Unknown Role
  // =========================

  setError(
    "Unknown user type"
  );

  return false;

};

// Staff who open this site from the Gem AI portal are logged in without a form.
const isOpening = usePortalLogin(async (token) => {
  try {
    const data = await staffSession(server, token);
    if (!data) return false;
    saveAccessToken(data.access_token);
    return finishLogin(data);
  } catch (err) {
    console.error("Portal login failed:", err);
    return false;
  }
});

const handleLogin = async (e) => {

  e.preventDefault();

  try {

    setError(null);

    if (!username || !password) {

      setError(
        "Please enter username and password"
      );

      return;

    }

    const response = await fetch(
      `${server}/login-exam-module`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        credentials: "include",

        body: JSON.stringify({

          student_id: username,

          password: password,

        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {

      console.log("Login response:", data);

      let errorMessage = "Invalid credentials";

      if (typeof data?.detail === "string") {

        errorMessage = data.detail;

      }
      else if (Array.isArray(data?.detail)) {

        errorMessage =
          data.detail[0]?.msg || "Validation error";

      }

      setError(errorMessage);

      return;

    }

    finishLogin(data);

  } catch (err) {

    console.error(
      "Login error:",
      err
    );

    setError(
      "Login failed. Please try again."
    );

  }

};


  if (isOpening) return <OpeningScreen>Opening the exam site…</OpeningScreen>;

  return (
    <div style={styles.container}>

      {/* ⭐ LOGO ADDED ABOVE LOGIN BOX ⭐ */}
      <img
        src="https://gemkidsacademy.com.au/wp-content/uploads/2024/10/cropped-logo-4-1.png"
        alt="Gem Kids Academy"
        style={{ width: "180px", marginBottom: "20px" }}
      />

      <form style={styles.loginBox} onSubmit={handleLogin}>
        <h2>Login</h2>
      
        <input
          type="text"
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          style={styles.input}
        />
      
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={styles.input}
        />
      
        <button type="submit" style={styles.button}>
          Login
        </button>
      
        {error && <p style={styles.error}>{error}</p>}
      </form>
    </div>

  );
}

// --- Private Route Wrapper ---
const PrivateRoute = ({ isLoggedIn, children }) => {
  return isLoggedIn ? children : <Navigate to="/" />;
};
const FullWidthLayout = ({ children }) => {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,              // 🔥 top:0 right:0 bottom:0 left:0
        width: "100vw",
        height: "100vh",
        margin: 0,
        padding: 0,
        overflow: "hidden",
        background: "#eef1f4",
      }}
    >
      {children}
    </div>
  );
};

// --- Main App ---
function App() {
  // A student who refreshes the page during an exam stays logged in.
  const [isLoggedIn, setIsLoggedIn] = useState(
    () =>
      sessionStorage.getItem("user_type") === "STUDENT" &&
      Boolean(sessionStorage.getItem("student_id"))
  );
  const [doctorData, setDoctorData] = useState(null);
  const [sessionToken, setSessionToken] = useState(null);

  useEffect(() => {
    document.title = "Gem AI - Exam";
  }, []);

  return (
    <Router>
      <ExamSubmitNotice />
      {/* 🔥 REAL APP LAYOUT WRAPPER */}
      
        <Routes>
          <Route
            path="/"
            element={
              <LoginPage
                setIsLoggedIn={setIsLoggedIn}
                setDoctorData={setDoctorData}
                setSessionToken={setSessionToken}
              />
            }
          />
          
          <Route
            path="/selectiveFoundational"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <Foundational_dashboard />
              </PrivateRoute>
            }
          />
          <Route
            path="/writing-review/:attemptId"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <WritingReview />
              </PrivateRoute>
            }
          />
          

  
          <Route
            path="/SelectiveDashboard"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <FullWidthLayout>
                  <SelectiveDashboard />
                </FullWidthLayout>
              </PrivateRoute>
            }
          />
          <Route
            path="/OCDashboard"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <FullWidthLayout>
                  <OCDashboard />
                </FullWidthLayout>
              </PrivateRoute>
            }
          />

          <Route
            path="/NAPLAN"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <NaplanDashboard />
              </PrivateRoute>
            }
          />

          <Route
            path="/adminpanel"
            element={
              <PrivateRoute isLoggedIn={isLoggedIn}>
                <AdminPanel
                  userType={
                    sessionStorage.getItem("user_type")
                  }
                  centerCode={
                    sessionStorage.getItem("center_code")
                  }
                />
              </PrivateRoute>
            }
          />

  
          {/* other routes unchanged */}
        </Routes>
      
    </Router>
  );

}

// --- Styles ---
const styles = {
  container: {
    display: "flex",
    flexDirection: "column", // ⭐ ensure logo appears above
    justifyContent: "center",
    alignItems: "center",
    height: "100vh",
    background: "#f0f2f5",
  },
  loginBox: {
    padding: "30px",
    borderRadius: "8px",
    background: "#fff",
    boxShadow: "0 2px 10px rgba(0,0,0,0.1)",
    textAlign: "center",
    minWidth: "300px",
  },
  input: {
    width: "100%",
    padding: "10px",
    margin: "10px 0",
    borderRadius: "4px",
    border: "1px solid #ccc",
    fontSize: "16px",
  },
  button: {
    width: "100%",
    padding: "10px",
    marginTop: "10px",
    borderRadius: "4px",
    border: "none",
    backgroundColor: "rgb(0, 140, 200)", // ⭐ Brand Login color (E-color)
    color: "#fff",
    cursor: "pointer",
    fontSize: "16px",
  },
  error: {
    color: "red",
    marginTop: "10px",
  },
};

export default App;
