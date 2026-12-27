import Image from "next/image";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "@/lib/client";

export type AuthMode = "login" | "register" | "forgot";
export function AuthForm({
  initial,
  profile,
}: {
  initial: AuthMode;
  profile: boolean;
}) {
  const [mode, setMode] = useState(initial);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  if (!process.env.NEXT_PUBLIC_FITFLOW_KEY?.trim())
    return (
      <>
        <h2>Sign-in unavailable</h2>
        <p>This installation is missing its Firebase configuration.</p>
      </>
    );
  const register = mode === "register",
    forgot = mode === "forgot";
  function switchMode(m: AuthMode) {
    setMode(m);
    setError("");
    setSent(false);
    setShow(false);
  }
  async function submit(fields?: FormData) {
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const email = String(fields?.get("email")).trim(),
        pass = String(fields?.get("password"));
      if (!fields) await signInWithPopup(auth(), new GoogleAuthProvider());
      else if (forgot) {
        await sendPasswordResetEmail(auth(), email);
        setSent(true);
      } else if (register)
        await createUserWithEmailAndPassword(auth(), email, pass);
      else await signInWithEmailAndPassword(auth(), email, pass);
    } catch (e) {
      const code = (e as { code: string }).code;
      const messages: Record<string, string> = {
        "auth/email-already-in-use":
          "An account already exists for this email. Try signing in.",
        "auth/invalid-credential": "Check your FitFlow app email and password.",
        "auth/too-many-requests": "Too many attempts. Try again later.",
        "auth/weak-password": "Please choose a stronger password.",
        "auth/popup-blocked": "Allow pop-ups for Google sign-in.",
        "auth/popup-closed-by-user": "",
      };
      setError(
        messages[code] ?? "Could not connect to FitFlow. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="authPhoto">
        <Image className="photo" src="/train.png" fill sizes="410px" alt="" />
      </div>
      <h2>
        {forgot
          ? "Reset password"
          : register
            ? "Create an account"
            : "Welcome back"}
      </h2>
      <p>
        {forgot
          ? "Enter your account email for a reset link."
          : register
            ? "Create one FitFlow account for your phone and the web."
            : profile
              ? "Sign in to view your profile and edit your goals."
              : "Sign in with your FitFlow app account to open your journal."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(new FormData(e.currentTarget));
        }}
      >
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" required />
        </label>
        {!forgot && (
          <label>
            Password
            <span className="pass">
              <input
                type={show ? "text" : "password"}
                name="password"
                minLength={6}
                required
                autoComplete={register ? "new-password" : "current-password"}
              />
              <button
                type="button"
                aria-label={show ? "Hide password" : "Show password"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
        )}
        {mode === "login" && (
          <button
            type="button"
            className="text right"
            onClick={() => switchMode("forgot")}
          >
            Forgot password?
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        {sent && (
          <p role="status">
            Check your inbox for a reset link if this email is registered.
          </p>
        )}
        <button className="btn" disabled={busy}>
          {busy
            ? "Connecting…"
            : forgot
              ? "Send reset link"
              : register
                ? "Create account"
                : "Sign in"}{" "}
          <ArrowRight />
        </button>
        {!forgot && (
          <button
            className="btn outline"
            type="button"
            disabled={busy}
            onClick={() => submit()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285f4"
                d="M22.6 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6a5.2 5.2 0 0 1-2.2 3.3v2.8h3.6c2-1.9 3.2-4.7 3.2-8.1"
              />
              <path
                fill="#34a853"
                d="M12 23c3 0 5.5-1 7.4-2.6l-3.6-2.8A6.6 6.6 0 0 1 5.7 14H2v2.9A11 11 0 0 0 12 23"
              />
              <path
                fill="#fbbc05"
                d="M5.7 14a7 7 0 0 1 0-4V7H2a11 11 0 0 0 0 10z"
              />
              <path
                fill="#ea4335"
                d="M12 5.3c1.7 0 3.2.6 4.3 1.7l3.2-3.1A11 11 0 0 0 2 7l3.7 3A6.6 6.6 0 0 1 12 5.3"
              />
            </svg>
            Continue with Google
          </button>
        )}
        <button
          className="text center"
          type="button"
          onClick={() => switchMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "New to FitFlow? Sign up" : "Back to sign in"}
        </button>
      </form>
    </>
  );
}
