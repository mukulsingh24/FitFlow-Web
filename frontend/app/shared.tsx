import { useRef, useEffect } from "react";
import { LoaderCircle, X } from "lucide-react";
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
}: {
  children: React.ReactNode;
  close: () => void;
  busy?: boolean;
  error?: string;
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
      aria-label="FitFlow"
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
