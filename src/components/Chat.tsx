"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { sendMessage } from "@/actions/messages";
import { EMPTY } from "@/lib/form";
import { Icon } from "./Icon";

export function ChatForm({ toId, orderId, draft }: { toId: string; orderId?: string; draft?: string }) {
  const [state, action, pending] = useActionState(sendMessage, EMPTY);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="chat-form">
      <input type="hidden" name="toId" value={toId} />
      {orderId && <input type="hidden" name="orderId" value={orderId} />}
      <label htmlFor="body" className="sr-only">Message</label>
      <textarea id="body" name="body" rows={1} maxLength={2000} placeholder={state.message || "Write a message"} defaultValue={draft} required autoFocus
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
      <button className="btn" disabled={pending} aria-label="Send"><Icon name="send" /></button>
    </form>
  );
}

/** Keeps the thread fresh while it is open, and scrolls to the newest message. */
export function ChatLive({ count }: { count: number }) {
  const router = useRouter();
  useEffect(() => {
    const el = document.getElementById("chat-body");
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 8000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
