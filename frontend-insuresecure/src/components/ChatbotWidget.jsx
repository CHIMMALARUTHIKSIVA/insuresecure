"use client";

import { useEffect, useState } from "react";
import { getAiPrompts, sendAiChatMessage } from "@/lib/api";

export default function ChatbotWidget({ user }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [promptVersion, setPromptVersion] = useState("v1.1.0");
  const [promptOptions, setPromptOptions] = useState([]);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I'm your InsureSave AI Assistant. Ask me about your wallet, ₹100→₹20 coupons, Paytm Scan & Pay, or gadget insurance plans.",
    },
  ]);
  const [suggestions, setSuggestions] = useState([
    "How many ₹20 coupons do I have?",
    "How much more to pay for my next coupon?",
    "How does Paytm Scan & Pay work?",
  ]);

  useEffect(() => {
    if (!user || !open || promptOptions.length > 0) return;
    getAiPrompts()
      .then((catalog) => {
        if (catalog?.chatbot_prompts) {
          setPromptOptions(catalog.chatbot_prompts);
          if (catalog.active_chatbot_version) {
            setPromptVersion(catalog.active_chatbot_version);
          }
        }
      })
      .catch(() => {});
  }, [user, open, promptOptions.length]);

  if (!user) {
    return null;
  }

  async function handleSend(textOverride) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    const nextHistory = [...messages, { role: "user", content: text }];
    setMessages(nextHistory);
    if (!textOverride) {
      setInput("");
    }
    setSending(true);

    try {
      const res = await sendAiChatMessage({
        message: text,
        history: nextHistory.slice(-8),
        prompt_version: promptVersion,
      });
      setMessages((prev) => [...prev, { role: "assistant", content: res.reply }]);
      if (Array.isArray(res.suggested_questions) && res.suggested_questions.length > 0) {
        setSuggestions(res.suggested_questions);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err.message || "Sorry, I couldn't reach the AI assistant right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="chatbot-root">
      {open && (
        <div className="chatbot-panel" role="dialog" aria-label="InsureSave AI Assistant">
          <div className="chatbot-header">
            <div>
              <div style={{ fontWeight: 700, fontSize: "14px" }}>InsureSave AI Assistant</div>
              <div style={{ fontSize: "11px", opacity: 0.9 }}>
                System Prompt: {promptVersion}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              {promptOptions.length > 0 && (
                <select
                  aria-label="Chatbot prompt version"
                  value={promptVersion}
                  onChange={(e) => setPromptVersion(e.target.value)}
                  style={{
                    fontSize: "11px",
                    padding: "3px 6px",
                    borderRadius: "6px",
                    border: "1px solid rgba(255,255,255,0.4)",
                    background: "rgba(255,255,255,0.15)",
                    color: "#ffffff",
                  }}
                >
                  {promptOptions.map((opt) => (
                    <option key={opt.version} value={opt.version} style={{ color: "#0f172a" }}>
                      {opt.version}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI chat"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#ffffff",
                  fontSize: "18px",
                  cursor: "pointer",
                  padding: "0 4px",
                }}
              >
                ×
              </button>
            </div>
          </div>

          <div className="chatbot-messages">
            {messages.map((msg, idx) => (
              <div key={idx} className={`chat-bubble chat-${msg.role}`}>
                {msg.content}
              </div>
            ))}
            {sending && <div className="chat-bubble chat-assistant">Thinking...</div>}
          </div>

          <div className="chatbot-suggestions">
            {suggestions.slice(0, 2).map((q) => (
              <button
                key={q}
                type="button"
                className="chip-btn"
                style={{ fontSize: "11px", padding: "4px 9px" }}
                onClick={() => handleSend(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <form
            className="chatbot-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              type="text"
              placeholder="Ask about coupons, Paytm, or plans..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !input.trim()}>
              Send
            </button>
          </form>
        </div>
      )}

      <button
        type="button"
        className="chatbot-fab"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Toggle InsureSave AI Assistant"
      >
        {open ? "Close AI" : "AI Chat"}
      </button>
    </div>
  );
}
