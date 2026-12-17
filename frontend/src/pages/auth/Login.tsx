
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const API_URL = "http://127.0.0.1:8000/login";

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [success, setSuccess] = useState(false);

  const navigate = useNavigate();

  // Validate email
  const validateEmail = (value: string) => {
    if (!value.trim()) {
      return "Email is required.";
    }

    if (!EMAIL_REGEX.test(value.trim())) {
      return "Please enter a valid email address.";
    }

    return "";
  };

  // Validate password for login
  const validatePassword = (value: string) => {
    if (!value) {
      return "Password is required.";
    }

    return "";
  };

  // Handle login request
  const handleLogin = async () => {
    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);

    setEmailError(emailErr);
    setPasswordError(passwordErr);
    setMessage("");

    // Stop if validation fails
    if (emailErr || passwordErr) {
      setSuccess(false);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setMessage(data.message || "Login successful!");
        navigate("/home");
      } else {
        setSuccess(false);
        setMessage(data.detail || "Login failed!");
      }

      console.log(data);

    } catch (error) {
      setSuccess(false);
      setMessage("Unable to connect to server. Please try again.");
      console.error("Login failed:", error);

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-8">

      {/* Login Card */}
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">

        {/* Branding */}
        <div className="mb-8 flex flex-col items-center text-center">

          <img
            src="/prism-logo.png"
            alt="PRISM Logo"
            className="mb-4 h-16 w-16 object-contain"
          />

          <h1 className="text-4xl font-bold tracking-widest text-slate-900">
            PRISM<span className="text-blue-600">.</span>
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Welcome back! Sign in to continue.
          </p>
        </div>

        {/* Login Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLogin();
          }}
          className="space-y-5"
        >

          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Email Address
            </label>

            <input
              id="email"
              type="email"
              placeholder="Enter your email address"
              value={email}
              onChange={(e) => {
                const value = e.target.value;
                setEmail(value);
                setEmailError(validateEmail(value));
                setMessage("");
              }}
              onBlur={() => setEmailError(validateEmail(email))}
              required
              autoComplete="email"
              className={`w-full rounded-lg border bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:ring-2 ${
                emailError
                  ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                  : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"
              }`}
            />

            {emailError && (
              <p className="mt-2 text-sm text-red-600">
                {emailError}
              </p>
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => {
                  const value = e.target.value;
                  setPassword(value);
                  setPasswordError(validatePassword(value));
                  setMessage("");
                }}
                onBlur={() => setPasswordError(validatePassword(password))}
                required
                autoComplete="current-password"
                className={`w-full rounded-lg border bg-white px-4 py-3 pr-16 text-slate-900 placeholder:text-slate-400 outline-none transition-all focus:ring-2 ${
                  passwordError
                    ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                    : "border-slate-300 focus:border-blue-500 focus:ring-blue-100"
                }`}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {passwordError && (
              <p className="mt-2 text-sm text-red-600">
                {passwordError}
              </p>
            )}
          </div>

          {/* Login Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Logging in..." : "Login"}
          </button>

          {/* Response Message */}
          {message && (
            <div
              role="status"
              className={`rounded-lg border p-3 text-center text-sm font-medium ${
                success
                  ? "border-green-200 bg-green-50 text-green-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {message}
            </div>
          )}

        </form>

        {/* Footer */}
        <div className="mt-8 border-t border-slate-200 pt-5 text-center">
          <p className="text-xs text-slate-500">
            PRISM Data Visualization Platform
          </p>
        </div>

      </div>
    </div>
  );
}
