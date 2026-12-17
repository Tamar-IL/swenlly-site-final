"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useContent } from "./ContentProvider";

type Choice = { label: string; value: string };
type Msg = { role: "user" | "assistant"; content: string; at: number; choices?: Choice[] };

const SendIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 2 11 13" />
    <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
  </svg>
);

function newSessionId() {
  return "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function clock(at: number): string {
  if (!at) return "";
  return new Intl.DateTimeFormat("he-IL", { hour: "2-digit", minute: "2-digit", hour12: false }).format(at);
}

const SURVEY_CHAT = {
  starter: "היי! יש שאלה על סקר העסקים או על הקונצים? אני כאן.",
  chatSub: "שאלות על הסקר · עונה בעברית",
  suggestions: ["מה זה קונץ?", "מה יוצא לי מזה?", "אפשר להזמין קונץ כבר עכשיו?"],
};

export function AgentChat() {
  const { content, locale } = useContent();
  // On the survey landing page the agent also knows the campaign, and opens
  // with it instead of the general greeting.
  const onSurvey = /\/survey\/?$/.test(usePathname() || "");
  const a = onSurvey ? { ...content.agent, ...SURVEY_CHAT } : content.agent;
  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: a.starter, at: 0 }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const sessionId = useRef<string>(newSessionId());
  const scroller = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);

  // Timestamps are the visitor's own clock, so they can only be filled in after
  // hydration — stamping them during render would not match the server's HTML.
  useEffect(() => {
    setMessages((m) => (m[0]?.at ? m : [{ ...m[0], at: Date.now() }, ...m.slice(1)]));
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const lastUserIndex = messages.reduce((found, m, i) => (m.role === "user" ? i : found), -1);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const next: Msg[] = [...messages, { role: "user", content: clean, at: Date.now() }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionId.current,
          messages: next.map(({ role, content }) => ({ role, content })),
          locale,
          page: onSurvey ? "survey" : "site",
        }),
      });
      const data = await res.json();
      const reply = data.offline ? a.offline : data.reply || data.error || a.offline;
      const choices: Choice[] = Array.isArray(data.choices) ? data.choices : [];
      setMessages((m) => [...m, { role: "assistant", content: reply, at: Date.now(), choices }]);
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: a.offline, at: Date.now() }]);
    } finally {
      setBusy(false);
      // Keep the cursor in the box, so the next message can be typed straight away.
      requestAnimationFrame(() => field.current?.focus({ preventScroll: true }));
    }
  }

  return (
    <div className="card chatcard">
      <div>
        <div className="ttl">{a.chatTitle}</div>
        <div className="sub">{a.chatSub}</div>
      </div>

      <div ref={scroller} className="chatwin">
        {messages.map((m, i) => {
          const mine = m.role === "user";
          const avatar = mine ? (
            <span className="avatar me" aria-hidden="true" />
          ) : (
            <img className="avatar" src="/brand/swenlly-chat-icon.webp" alt="" loading="lazy" decoding="async" />
          );
          return (
            <div key={i} className={`bubblerow ${mine ? "me" : "bot"}`}>
              {!mine && avatar}
              <div className="bubblecol">
                <div className="bubblemeta">
                  <span className="who">{mine ? a.youName : a.botName}</span>
                  <span className="when">{clock(m.at)}</span>
                </div>
                <div className="bubble">{m.content}</div>
                {!mine && i === messages.length - 1 && !busy && m.choices && m.choices.length > 0 && (
                  <div className="chatchoices">
                    {m.choices.map((c) => (
                      <button key={c.value} type="button" onClick={() => send(c.value)}>
                        {c.label}
                      </button>
                    ))}
                  </div>
                )}
                {mine && i === lastUserIndex && <div className="bubblestatus">{a.sent}</div>}
              </div>
              {mine && avatar}
            </div>
          );
        })}

        {busy && (
          <div className="bubblerow bot">
            <img className="avatar" src="/brand/swenlly-chat-icon.webp" alt="" loading="lazy" decoding="async" />
            <div className="bubblecol">
              <div className="bubble typing" aria-label={a.typing}>
                <i /><i /><i />
              </div>
            </div>
          </div>
        )}
      </div>

      <form
        className="chatbar"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          ref={field}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={a.placeholder}
          aria-label={a.placeholder}
        />
        <button className="chatsend" type="submit" aria-label={a.send} title={a.send} disabled={busy || !input.trim()}>
          <SendIcon />
        </button>
      </form>

      <div className="chatsuggest">
        {a.suggestions.map((s) => (
          <button key={s} type="button" className="newp" onClick={() => send(s)} disabled={busy}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
