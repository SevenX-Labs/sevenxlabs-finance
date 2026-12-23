"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Right-hand panel on desktop, full-width slide-up sheet on mobile. */
export function Drawer({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  // A modal <dialog> brings focus trapping, Escape and focus restore with it
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="drawer fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-inherit"
    >
      <div className="drawer-panel ml-auto flex h-full w-full flex-col bg-white shadow-2xl sm:w-[420px] sm:border-l sm:border-zinc-200">
        {children}
      </div>
    </dialog>
  );
}
