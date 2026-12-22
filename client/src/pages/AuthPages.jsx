import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import Logo from "../components/layout/Logo";
import Icon from "../components/ui/Icon";
import useDocumentTitle from "../hooks/useDocumentTitle";
import { getErrorMessage, getFieldErrors } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Field({ label, error, ...props }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input {...props} aria-invalid={Boolean(error)} />
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

// Password input with an eye button. The password is hidden by default;
// the button switches the input between type="password" and type="text".
function PasswordField({ label, error, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <span className="password-input">
        <input {...props} type={visible ? "text" : "password"} aria-invalid={Boolean(error)} />
        <button
          type="button"
          className="password-input__toggle"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={20} />
        </button>
      </span>
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="auth">
      <div className="auth__card">
        <Logo />
        <h1 className="auth__title">{title}</h1>
        <p className="auth__subtitle">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

export function LoginPage() {
  useDocumentTitle("Sign in");
  const { login, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || "/";

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from} replace />;

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!EMAIL_RE.test(form.email.trim())) found.email = "Enter a valid email address.";
    if (!form.password) found.password = "Enter your password.";
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      toast.success(`Welcome back, ${user.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Like, comment, subscribe and upload your own videos.">
      <form className="form" onSubmit={submit} noValidate>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} error={errors.email} />
        <PasswordField label="Password" name="password" autoComplete="current-password" value={form.password} onChange={update} error={errors.password} />
        <button className="btn btn--primary btn--block" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="auth__switch">
        New to SilentVox? <Link to="/register" state={location.state}>Create an account</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  useDocumentTitle("Create account");
  const { register, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || "/";

  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  if (isAuthenticated && !busy) return <Navigate to={from} replace />;

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    if (!form.name.trim()) found.name = "Enter your name.";
    if (!EMAIL_RE.test(form.email.trim())) found.email = "Enter a valid email address.";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) {
      found.password = "Use at least 8 characters, with a letter and a number.";
    }
    if (form.confirm !== form.password) found.confirm = "Passwords don't match.";
    setErrors(found);
    setFormError("");
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const user = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success(`Welcome to SilentVox, ${user.name}`);
      navigate(from, { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="It takes a minute. Then start sharing videos.">
      <form className="form" onSubmit={submit} noValidate>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <Field label="Name" name="name" autoComplete="name" maxLength={50} value={form.name} onChange={update} error={errors.name} />
        <Field label="Email" name="email" type="email" autoComplete="email" value={form.email} onChange={update} error={errors.email} />
        <PasswordField label="Password" name="password" autoComplete="new-password" value={form.password} onChange={update} error={errors.password} />
        <PasswordField label="Confirm password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={update} error={errors.confirm} />
        <button className="btn btn--primary btn--block" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="auth__switch">
        Already have an account? <Link to="/login" state={location.state}>Sign in</Link>
      </p>
    </AuthShell>
  );
}
