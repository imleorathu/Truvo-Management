"use client";
import { useEffect, useId, useRef } from "react";

export function DepartmentDialog({
  title,
  busy,
  onClose,
  children,
}: {
  title: string;
  busy: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-[14px] border border-line bg-surface p-5 text-ink shadow-elevated backdrop:bg-black/55"
    >
      <h2 id={titleId} className="mb-4 break-words text-lg font-medium">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
