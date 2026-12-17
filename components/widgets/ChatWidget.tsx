"use client";

import { useEffect, useState } from "react";
import { AgentChat } from "../AgentChat";
import { useContent } from "../ContentProvider";

export function ChatWidget() {
  const { content, locale } = useContent();
  const [open, setOpen] = useState(false);
  const [nudge, setNudge] = useState(false);

  // After 10 seconds on the site the chat pops up once a visit and offers help.
  useEffect(() => {
    if (sessionStorage.getItem("sw-chat-nudged")) return;
    const t = setTimeout(() => {
      sessionStorage.setItem("sw-chat-nudged", "1");
      setNudge(true);
    }, 10_000);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (open) setNudge(false);
  }, [open]);

  const he = locale === "he";

  return (
    <>
      <style>{`
        @keyframes swNudgeIn{0%{opacity:0;transform:translateY(10px) scale(.9)}60%{opacity:1;transform:translateY(-3px) scale(1.02)}100%{opacity:1;transform:none}}
        @keyframes swJump{0%,100%{transform:none}30%{transform:translateY(-10px)}50%{transform:none}70%{transform:translateY(-5px)}}
        @media(prefers-reduced-motion:reduce){.sw-nudge,.sw-chat-btn{animation:none!important}}
      `}</style>

      {nudge && !open && (
        <div
          className="sw-nudge"
          role="status"
          dir={he ? "rtl" : "ltr"}
          style={{
            position: "fixed",
            insetInlineEnd: 22,
            bottom: 88,
            zIndex: 80,
            maxWidth: "min(280px, calc(100vw - 44px))",
            paddingBlock: 14,
            paddingInlineStart: 16,
            paddingInlineEnd: 36,
            borderRadius: 16,
            border: "1px solid var(--line2)",
            background: "rgba(31,31,31,.95)",
            color: "var(--tx)",
            fontSize: 15,
            lineHeight: 1.5,
            boxShadow: "0 14px 34px -14px rgba(0,0,0,.7)",
            backdropFilter: "blur(8px)",
            animation: "swNudgeIn .5s cubic-bezier(.2,.8,.2,1) both",
          }}
        >
          <button
            onClick={() => setOpen(true)}
            style={{ all: "unset", cursor: "pointer", display: "block" }}
          >
            <b style={{ display: "block", marginBottom: 2 }}>{he ? "היי 👋" : "Hi there 👋"}</b>
            {he ? "צריכים עזרה? אני כאן לכל שאלה." : "Need a hand? I'm here for any question."}
          </button>
          <button
            aria-label={he ? "סגירה" : "Close"}
            onClick={() => setNudge(false)}
            style={{
              all: "unset",
              cursor: "pointer",
              position: "absolute",
              top: 8,
              insetInlineEnd: 10,
              fontSize: 13,
              opacity: 0.6,
              lineHeight: 1,
              padding: 4,
            }}
          >
            ✕
          </button>
        </div>
      )}

      <button
        className="sw-chat-btn"
        aria-label={content.agent.chatTitle}
        onClick={() => setOpen((o) => !o)}
        style={{
          position: "fixed",
          insetInlineEnd: 22,
          bottom: 22,
          zIndex: 80,
          height: 54,
          width: 54,
          padding: 0,
          borderRadius: 999,
          border: "1px solid var(--line2)",
          background: "rgba(31,31,31,.85)",
          color: "var(--tx)",
          fontFamily: "var(--disp)",
          fontWeight: 700,
          fontSize: 15,
          cursor: "pointer",
          boxShadow: "0 14px 34px -18px rgba(0,0,0,.7)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backdropFilter: "blur(8px)",
          overflow: "hidden",
          animation: nudge && !open ? "swJump 1s ease 2" : undefined,
        }}
      >
        {open ? "✕" : <img src="/brand/swenlly-chat-icon.webp" alt="סוונלי" loading="lazy" decoding="async" style={{ height: "100%", width: "100%", objectFit: "cover", opacity: 0.9 }} />}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={content.agent.chatTitle}
          style={{
            position: "fixed",
            insetInlineEnd: 22,
            bottom: 88,
            zIndex: 80,
            width: "min(400px, calc(100vw - 44px))",
          }}
        >
          <AgentChat />
        </div>
      )}
    </>
  );
}
