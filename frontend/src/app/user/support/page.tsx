"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, LifeBuoy, Plus, Send } from "lucide-react";
import { withUserAuth } from "@/components/auth/withUserAuth";
import {
  createSupportConversation,
  getMySupportConversation,
  getMySupportConversations,
  replyToMySupportConversation,
  type SupportConversation,
  type SupportConversationStatus,
  type SupportConversationSummary,
} from "@/lib/api";
import "./support.css";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function statusClass(status: SupportConversationStatus) {
  return status.toLowerCase().replace(/\s+/g, "-");
}

function UserSupportPage() {
  const [conversations, setConversations] = useState<SupportConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pageError, setPageError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formStatus, setFormStatus] = useState<"success" | "error" | "">("");
  const [subject, setSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [reply, setReply] = useState("");

  useEffect(() => {
    let active = true;
    getMySupportConversations()
      .then(({ conversations: loaded }) => {
        if (!active) return;
        setConversations(loaded);
        if (loaded.length > 0) setSelectedId(loaded[0].id);
      })
      .catch((error: unknown) => {
        if (active) setPageError(error instanceof Error ? error.message : "Could not load your conversations.");
      })
      .finally(() => {
        if (active) setIsLoadingList(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedId) return;

    let active = true;
    getMySupportConversation(selectedId)
      .then(({ conversation: loaded }) => {
        if (active) setConversation(loaded);
      })
      .catch((error: unknown) => {
        if (active) setPageError(error instanceof Error ? error.message : "Could not load this conversation.");
      });
    return () => { active = false; };
  }, [selectedId]);

  function updateSummary(updated: SupportConversation) {
    const latestMessage = updated.messages.at(-1);
    const summary: SupportConversationSummary = {
      id: updated.id,
      userId: updated.userId,
      fullName: updated.fullName,
      email: updated.email,
      subject: updated.subject,
      status: updated.status,
      latestMessage: latestMessage?.message ?? updated.messages[0]?.message ?? "",
      latestMessageRole: latestMessage?.senderRole ?? "user",
      messageCount: updated.messages.length,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
    setConversations((current) => [
      summary,
      ...current.filter((item) => item.id !== updated.id),
    ]);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setPageError("");
    setFormMessage("");
    try {
      const result = await createSupportConversation({ subject, message: newMessage });
      setSubject("");
      setNewMessage("");
      setConversation(result.conversation);
      setSelectedId(result.conversation.id);
      updateSummary(result.conversation);
      setFormStatus("success");
      setFormMessage(result.message);
    } catch (error) {
      setFormStatus("error");
      setFormMessage(error instanceof Error ? error.message : "Could not create your support conversation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!conversation) return;
    setIsSubmitting(true);
    setPageError("");
    setFormMessage("");
    try {
      const result = await replyToMySupportConversation(conversation.id, reply);
      setReply("");
      setConversation(result.conversation);
      updateSummary(result.conversation);
      setFormStatus("success");
      setFormMessage(result.message);
    } catch (error) {
      setFormStatus("error");
      setFormMessage(error instanceof Error ? error.message : "Could not send your reply.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function startNewConversation() {
    setSelectedId("");
    setConversation(null);
    setPageError("");
    setFormMessage("");
    setFormStatus("");
  }

  return (
    <main className="customer-support-page">
      <Link className="customer-support-back" href="/user/dashboard">
        <ArrowLeft aria-hidden="true" size={16} /> Back to dashboard
      </Link>
      <header className="customer-support-heading">
        <div>
          <span className="customer-support-eyebrow">YOUR ACCOUNT</span>
          <h1>Support Center</h1>
          <p>Message our team and keep all your support conversations in one place.</p>
        </div>
        <button className="customer-support-new-button" onClick={startNewConversation} type="button">
          <Plus aria-hidden="true" size={16} /> New conversation
        </button>
      </header>

      <div className="customer-support-layout">
        <aside aria-label="Your support conversations" className="customer-support-list">
          <div className="customer-support-list-heading">
            <h2>Conversations</h2>
            <span>{conversations.length}</span>
          </div>
          {isLoadingList ? (
            <p className="customer-support-empty">Loading conversations…</p>
          ) : conversations.length === 0 ? (
            <p className="customer-support-empty">Your conversations will appear here.</p>
          ) : (
            <div className="customer-support-list-items">
              {conversations.map((item) => (
                <button
                  aria-current={selectedId === item.id ? "true" : undefined}
                  className={`customer-support-list-item${selectedId === item.id ? " is-selected" : ""}`}
                  key={item.id}
                  onClick={() => {
                    setSelectedId(item.id);
                    setPageError("");
                    setFormMessage("");
                    setFormStatus("");
                  }}
                  type="button"
                >
                  <span className="customer-support-list-item-top">
                    <strong>{item.subject}</strong>
                    <span className={`customer-support-status status-${statusClass(item.status)}`}>{item.status}</span>
                  </span>
                  <span className="customer-support-preview">{item.latestMessage}</span>
                  <span className="customer-support-list-meta">
                    <span>{item.messageCount} message{item.messageCount === 1 ? "" : "s"}</span>
                    <time dateTime={item.updatedAt}>{formatDate(item.updatedAt)}</time>
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section aria-label={selectedId ? "Support conversation" : "Create a support conversation"} className="customer-support-thread">
          {pageError && <p className="customer-support-error" role="alert">{pageError}</p>}
          {!selectedId ? (
            <form className="customer-support-form" onSubmit={handleCreate}>
              <span className="customer-support-form-icon"><LifeBuoy aria-hidden="true" size={21} /></span>
              <h2>How can we help?</h2>
              <p>Start a conversation with the ServiceHub support team.</p>
              <label htmlFor="support-subject">Subject</label>
              <input
                autoComplete="off"
                id="support-subject"
                maxLength={160}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="What do you need help with?"
                required
                value={subject}
              />
              <label htmlFor="support-message">Message</label>
              <textarea
                id="support-message"
                maxLength={3000}
                onChange={(event) => setNewMessage(event.target.value)}
                placeholder="Share a few details so we can help."
                required
                rows={5}
                value={newMessage}
              />
              <span className="customer-support-character-count">{newMessage.length}/3000</span>
              {formMessage && <p className={`customer-support-form-message is-${formStatus}`} role={formStatus === "error" ? "alert" : "status"}>{formMessage}</p>}
              <button className="customer-support-submit" disabled={isSubmitting} type="submit">
                <Send aria-hidden="true" size={15} /> {isSubmitting ? "Sending…" : "Send message"}
              </button>
            </form>
          ) : conversation?.id !== selectedId ? (
            <p className="customer-support-empty">{pageError ? "This conversation could not be loaded." : "Loading conversation…"}</p>
          ) : (
            <>
              <header className="customer-support-thread-header">
                <div>
                  <span className="customer-support-eyebrow">SUPPORT CONVERSATION</span>
                  <h2>{conversation.subject}</h2>
                  <p>Started {formatDate(conversation.createdAt)}</p>
                </div>
                <span className={`customer-support-status status-${statusClass(conversation.status)}`}>{conversation.status}</span>
              </header>
              <div aria-live="polite" className="customer-support-messages">
                {conversation.messages.map((entry) => (
                  <article className={`customer-support-message is-${entry.senderRole}`} key={entry.id}>
                    <div className="customer-support-message-meta">
                      <strong>{entry.senderRole === "admin" ? "ServiceHub Support" : "You"}</strong>
                      <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                    </div>
                    <p>{entry.message}</p>
                  </article>
                ))}
              </div>
              {formMessage && <p className={`customer-support-form-message is-${formStatus}`} role={formStatus === "error" ? "alert" : "status"}>{formMessage}</p>}
              <form className="customer-support-reply-form" onSubmit={handleReply}>
                <label htmlFor="support-reply">Add a message</label>
                <textarea
                  id="support-reply"
                  maxLength={3000}
                  onChange={(event) => setReply(event.target.value)}
                  placeholder="Write a follow-up message…"
                  required
                  rows={3}
                  value={reply}
                />
                <div>
                  <span>{reply.length}/3000</span>
                  <button className="customer-support-submit" disabled={isSubmitting} type="submit">
                    <Send aria-hidden="true" size={15} /> {isSubmitting ? "Sending…" : "Send reply"}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

export default withUserAuth(UserSupportPage);
