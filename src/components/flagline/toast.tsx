"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { undoAction } from "@/features/shared/actions";

/**
 * One Undo toast at a time, 6 seconds. `show(text, undoId?)`: with an undo id the toast offers Undo,
 * which calls the server's undo for that change (a real reverse operation, not a client rollback).
 */
type Show = (text: string, undoId?: string, onUndone?: () => void) => void;
const Ctx = createContext<Show>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ text: string; undoId?: string; onUndone?: () => void; open: boolean }>({ text: "", open: false });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useCallback<Show>((text, undoId, onUndone) => {
    clearTimeout(timer.current);
    setState({ text, undoId, onUndone, open: true });
    timer.current = setTimeout(() => setState((s) => ({ ...s, open: false })), 6000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const undo = async () => {
    const { undoId, onUndone } = state;
    clearTimeout(timer.current);
    setState((s) => ({ ...s, open: false }));
    if (!undoId) return;
    const res = await undoAction(undoId);
    if (res.ok) onUndone?.();
    else show(res.error.message);
  };
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toast" role="status" aria-live="polite" data-hidden={!state.open}>
        <span>{state.text}</span>
        {state.undoId && (
          <button type="button" className="btn" onClick={undo}>
            Undo
          </button>
        )}
      </div>
    </Ctx.Provider>
  );
}
