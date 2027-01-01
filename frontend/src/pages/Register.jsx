
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  User, Mail, Lock, Eye, EyeOff,
  MessageCircle, ArrowRight, ShieldCheck
} from "lucide-react";
import authService from "../services/authService";

function Register() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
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

    if (form.username.trim().length < 3) {
      setError("Username must contain at least 3 characters.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (form.password.length > 72) {
      setError("Password must not exceed 72 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      await authService.register({
        username: form.username.trim(),
        email: form.email.trim(),
        password: form.password,
      });

      navigate("/login", { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (typeof err.response?.data === "string"
          ? err.response.data
          : "Unable to create your account. Please try again.")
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
          initial={{ opacity: 0, x: -35 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="showcase-badge">
            <ShieldCheck size={14} />
            YOUR SPACE. YOUR PEOPLE.
          </div>

          <h1 className="showcase-title">
            Make every
            <br />
            connection <span className="gradient-text">matter.</span>
          </h1>

          <p className="showcase-description">
            Join Syncore and bring your conversations together.
            Create your account and start connecting in real time.
          </p>

          <div className="showcase-features">
            <div className="showcase-feature">
              <ShieldCheck size={17} />
              Secure authentication
            </div>
            <div className="showcase-feature">
              <MessageCircle size={17} />
              Meaningful conversations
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
          <h2 className="auth-heading">Create your account</h2>
          <p className="auth-subheading">
            Get started with your Syncore experience.
          </p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label className="form-label" htmlFor="username">
                Username
              </label>
              <div className="input-wrap">
                <User className="input-icon" size={17} />
                <input
                  id="username"
                  className="form-input input-with-icon"
                  name="username"
                  placeholder="Choose a username"
                  value={form.username}
                  onChange={handleChange}
                  autoComplete="username"
                  minLength={3}
                  maxLength={50}
                  required
                />
              </div>
            </div>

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
                  placeholder="Create a password"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  minLength={8}
                  maxLength={72}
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
              <span className="password-hint">
                Use at least 8 characters.
              </span>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="confirmPassword">
                Confirm password
              </label>
              <div className="input-wrap">
                <Lock className="input-icon" size={17} />
                <input
                  id="confirmPassword"
                  className="form-input input-with-icon"
                  type="password"
                  name="confirmPassword"
                  placeholder="Re-enter your password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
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
              {loading ? "Creating account..." : "Create account"}
              {!loading && <ArrowRight size={17} style={{ marginLeft: 8, verticalAlign: "middle" }} />}
            </motion.button>
          </form>

          <p className="auth-footer">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </motion.div>
      </section>
    </motion.div>
  );
}

export default Register;
