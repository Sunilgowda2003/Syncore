
import { useEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun } from "lucide-react";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Chat from "./pages/Chat";

function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");

  return token
    ? children
    : <Navigate to="/login" replace />;
}

function AppContent() {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("syncora-theme") || "dark"
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("syncora-theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) =>
      current === "dark" ? "light" : "dark"
    );
  };

  const token = localStorage.getItem("token");

  return (
    <div className="app-shell">
      <div className="background-glow glow-one" />
      <div className="background-glow glow-two" />

      <Routes>
        <Route
          path="/"
          element={
            <Navigate
              to={token ? "/chat" : "/login"}
              replace
            />
          }
        />

        <Route
          path="/login"
          element={
            token ? (
              <Navigate to="/chat" replace />
            ) : (
              <div className="auth-route">
                <button
                  className="theme-toggle auth-theme-toggle"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                >
                  {theme === "dark"
                    ? <Sun size={19} />
                    : <Moon size={19} />}
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key="login"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Login />
                  </motion.div>
                </AnimatePresence>
              </div>
            )
          }
        />

        <Route
          path="/register"
          element={
            token ? (
              <Navigate to="/chat" replace />
            ) : (
              <div className="auth-route">
                <button
                  className="theme-toggle auth-theme-toggle"
                  onClick={toggleTheme}
                  aria-label="Toggle theme"
                >
                  {theme === "dark"
                    ? <Sun size={19} />
                    : <Moon size={19} />}
                </button>

                <AnimatePresence mode="wait">
                  <motion.div
                    key="register"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Register />
                  </motion.div>
                </AnimatePresence>
              </div>
            )
          }
        />

        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

export default App;
