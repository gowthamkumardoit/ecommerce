"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { create } from "zustand";
import { FiAlertCircle, FiAlertTriangle, FiInfo, FiCheckCircle } from "react-icons/fi";

type Tone = "default" | "danger" | "warning" | "success" | "info";

interface BaseDialog {
  id: number;
  title: string;
  description?: string;
  tone?: Tone;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (v: unknown) => void;
}

interface ConfirmDialog extends BaseDialog {
  kind: "confirm";
}
interface AlertDialog extends BaseDialog {
  kind: "alert";
}
interface PromptDialog extends BaseDialog {
  kind: "prompt";
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
}

type Dialog = ConfirmDialog | AlertDialog | PromptDialog;

interface Store {
  stack: Dialog[];
  push: (d: Dialog) => void;
  pop: (id: number) => void;
}

const useDialogStore = create<Store>((set) => ({
  stack: [],
  push: (d) => set((s) => ({ stack: [...s.stack, d] })),
  pop: (id) => set((s) => ({ stack: s.stack.filter((x) => x.id !== id) })),
}));

let _id = 0;
function nextId() {
  _id += 1;
  return _id;
}

export interface ConfirmOptions {
  title: string;
  description?: string;
  tone?: Tone;
  confirmLabel?: string;
  cancelLabel?: string;
}

export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    useDialogStore.getState().push({
      id: nextId(),
      kind: "confirm",
      ...opts,
      resolve: (v) => resolve(Boolean(v)),
    });
  });
}

export function alertDialog(opts: Omit<ConfirmOptions, "cancelLabel">): Promise<void> {
  return new Promise((resolve) => {
    useDialogStore.getState().push({
      id: nextId(),
      kind: "alert",
      ...opts,
      resolve: () => resolve(),
    });
  });
}

export interface PromptOptions extends ConfirmOptions {
  defaultValue?: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
}

export function promptDialog(opts: PromptOptions): Promise<string | null> {
  return new Promise((resolve) => {
    useDialogStore.getState().push({
      id: nextId(),
      kind: "prompt",
      ...opts,
      resolve: (v) => resolve(v === null || v === undefined ? null : String(v)),
    });
  });
}

// ============ Host — renders the top of the stack ============

export default function DialogHost() {
  const stack = useDialogStore((s) => s.stack);
  return (
    <>
      {stack.map((d) => (
        <DialogView key={d.id} dialog={d} />
      ))}
    </>
  );
}

function toneClasses(tone?: Tone) {
  switch (tone) {
    case "danger":
      return { icon: FiAlertTriangle, color: "var(--color-error)", ring: "ring-[color:var(--color-error)]/30", btn: "btn-danger" };
    case "warning":
      return { icon: FiAlertCircle, color: "var(--color-warning)", ring: "ring-[color:var(--color-warning)]/30", btn: "btn-primary" };
    case "success":
      return { icon: FiCheckCircle, color: "var(--color-success)", ring: "ring-[color:var(--color-success)]/30", btn: "btn-primary" };
    case "info":
      return { icon: FiInfo, color: "var(--color-primary)", ring: "ring-[color:var(--color-primary)]/30", btn: "btn-primary" };
    default:
      return { icon: FiAlertCircle, color: "var(--color-primary)", ring: "ring-[color:var(--color-primary)]/30", btn: "btn-primary" };
  }
}

function DialogView({ dialog }: { dialog: Dialog }) {
  const pop = useDialogStore((s) => s.pop);
  const { icon: Icon, color, btn } = toneClasses(dialog.tone);
  const isPrompt = dialog.kind === "prompt";
  const [value, setValue] = useState(isPrompt ? ((dialog as PromptDialog).defaultValue ?? "") : "");
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const close = (result: unknown) => {
    dialog.resolve(result);
    pop(dialog.id);
  };

  // Autofocus
  useEffect(() => {
    const t = setTimeout(() => inputRef.current?.focus(), 50);
    return () => clearTimeout(t);
  }, []);

  // Esc handler
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (dialog.kind === "confirm") close(false);
        else if (dialog.kind === "prompt") close(null);
        else close(undefined);
      }
      if (e.key === "Enter" && dialog.kind !== "prompt") {
        e.preventDefault();
        if (dialog.kind === "confirm") close(true);
        else close(undefined);
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog.kind]);

  const submitPrompt = () => {
    if (dialog.kind === "prompt") {
      if ((dialog as PromptDialog).required && !value.trim()) return;
      close(value);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 animate-in fade-in duration-150">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`dlg-title-${dialog.id}`}
        className="bg-white rounded-lg shadow-xl w-full max-w-md border border-[var(--color-border)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
              style={{ backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)` }}
            >
              <Icon size={20} style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 id={`dlg-title-${dialog.id}`} className="font-semibold text-[var(--color-text-primary)]">
                {dialog.title}
              </h3>
              {dialog.description && (
                <p className="text-sm text-[var(--color-text-secondary)] mt-1">
                  {dialog.description}
                </p>
              )}
              {isPrompt && (
                <div className="mt-4">
                  {(dialog as PromptDialog).multiline ? (
                    <textarea
                      ref={inputRef as React.RefObject<HTMLTextAreaElement>}
                      className="input-field"
                      rows={3}
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={(dialog as PromptDialog).placeholder}
                    />
                  ) : (
                    <input
                      ref={inputRef as React.RefObject<HTMLInputElement>}
                      className="input-field"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={(dialog as PromptDialog).placeholder}
                      onKeyDown={(e) => e.key === "Enter" && submitPrompt()}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--color-border)] bg-[var(--color-surface)]/50 rounded-b-lg">
          {dialog.kind !== "alert" && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => close(dialog.kind === "prompt" ? null : false)}
            >
              {dialog.cancelLabel || "Cancel"}
            </button>
          )}
          <button
            type="button"
            className={btn}
            onClick={() => {
              if (dialog.kind === "prompt") submitPrompt();
              else if (dialog.kind === "confirm") close(true);
              else close(undefined);
            }}
            disabled={isPrompt && (dialog as PromptDialog).required && !value.trim()}
          >
            {dialog.confirmLabel || (dialog.kind === "alert" ? "OK" : "Confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}

