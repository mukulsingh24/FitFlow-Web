import { useRef, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  LoaderCircle,
  Smartphone,
  X,
} from "lucide-react";

const androidFolder =
  "https://drive.google.com/drive/folders/19Jai9PS5a2k2IpXUQW5QJllu_g9x4fK3";

export function AppDownload() {
  const label = "Download for Android";
  return (
    <a
      className="appDownload text"
      href={androidFolder}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label + " from Google Drive (opens in a new tab)"}
      title="Download fitflow.apk from Google Drive"
    >
      <Download aria-hidden="true" />
      {label}
    </a>
  );
}

export function InstallAndroid() {
  const [visible, setVisible] = useState(false);
  const [copyState, setCopyState] = useState<"ready" | "copied" | "manual">(
    "ready",
  );
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(androidFolder);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }
  return (
    <>
      <button
        className="installAndroid"
        aria-haspopup="dialog"
        onClick={() => {
          setCopyState("ready");
          setVisible(true);
        }}
      >
        <Download aria-hidden="true" />
        Install on Android
      </button>
      {visible && (
        <Dialog close={() => setVisible(false)} label="Install on Android">
          <div className="installGuide">
            <span className="circle lime">
              <Smartphone />
            </span>
            <h2>Install on Android</h2>
            <ol>
              <li>
                On your Android phone, open the Google Drive folder below.
              </li>
              <li>
                Select <strong>fitflow.apk</strong> and tap{" "}
                <strong>Download</strong>.
              </li>
              <li>
                Open the file from Downloads and tap <strong>Install</strong>.
              </li>
            </ol>
            <AppDownload />
            {copyState === "manual" ? (
              <label>
                Copy this link to your phone
                <input
                  type="text"
                  readOnly
                  value={androidFolder}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            ) : (
              <button
                className="text center"
                onClick={copyLink}
                aria-live="polite"
              >
                {copyState === "copied" ? (
                  <>
                    <Check /> Link copied
                  </>
                ) : (
                  <>
                    <Copy /> Copy download link
                  </>
                )}
              </button>
            )}
            <small>
              Google Drive opens in a new tab. Use the same FitFlow account on
              both devices to sync your journal.
            </small>
          </div>
        </Dialog>
      )}
    </>
  );
}

export function Brand() {
  return (
    <a className="brand" href="#home">
      <span />
      FitFlow
    </a>
  );
}
export function Dialog({
  children,
  close,
  busy = false,
  error = "",
  label = "FitFlow",
}: {
  children: React.ReactNode;
  close: () => void;
  busy?: boolean;
  error?: string;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="panel">
        <button
          className="circle close"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X />
        </button>
        <fieldset disabled={busy}>{children}</fieldset>
        {busy && <p role="status">Saving…</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    </dialog>
  );
}
export function Loading() {
  return (
    <div className="loading">
      <Brand />
      <LoaderCircle className="spin" />
    </div>
  );
}
