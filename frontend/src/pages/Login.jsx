
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Mail, Lock, Eye, EyeOff, ShieldCheck,
  Zap, MessageCircle, ArrowRight
} from "lucide-react";
import authService from "../services/authService";

function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.email.trim() || !form.password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);
      await authService.login({
        email: form.email.trim(),
        password: form.password,
      });

      navigate("/chat", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (typeof err.response?.data === "string"
          ? err.response.data
          : "Unable to sign in. Please check your credentials.")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="auth-page"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <div className="auth-brand">
        <div className="brand-icon">
          <MessageCircle size={22} />
        </div>
        <span>syncore</span>
      </div>

      <section className="auth-showcase">
        <motion.div
          className="showcase-content"
          initial={{ opacity: 0, x: -35 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="showcase-badge">
            <Zap size={14} />
            THE FUTURE OF CONNECTION
          </div>

          <h1 className="showcase-title">
            Conversations
            <br />
            that feel <span className="gradient-text">closer.</span>
          </h1>

          <p className="showcase-description">
            A smarter space to connect, collaborate, and communicate.
            Experience conversations without boundaries with Syncore.
          </p>

          <div className="showcase-features">
            <div className="showcase-feature">
              <ShieldCheck size={17} />
              Secure messaging
            </div>
            <div className="showcase-feature">
              <Zap size={17} />
              Real-time connection
            </div>
          </div>
        </motion.div>
      </section>

      <section className="auth-card-area">
        <motion.div
          className="auth-card"
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, delay: 0.1 }}
        >
          <h2 className="auth-heading">Welcome back</h2>
          <p className="auth-subheading">
            Sign in to continue your conversations.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="email">
                Email address
              </label>

              <div className="input-wrap">
                <Mail className="input-icon" size={17} />
                <input
                  id="email"
                  className="form-input input-with-icon"
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="password">
                Password
              </label>

              <div className="input-wrap">
                <Lock className="input-icon" size={17} />
                <input
                  id="password"
                  className="form-input input-with-icon"
                  type={showPassword ? "text" : "password"}
                  name="password"
                  placeholder="Enter your password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <motion.div
                className="auth-error"
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {error}
              </motion.div>
            )}

            <motion.button
              type="submit"
              className="auth-submit"
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.98 }}
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign in to Syncore"}
              {!loading && <ArrowRight size={17} style={{ marginLeft: 8, verticalAlign: "middle" }} />}
            </motion.button>
          </form>

          <p className="auth-footer">
            New to Syncore? <Link to="/register">Create an account</Link>
          </p>
        </motion.div>
      </section>
    </motion.div>
  );
}

export default Login;
