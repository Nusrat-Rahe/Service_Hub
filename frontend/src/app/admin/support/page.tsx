"use client";

import { useEffect, useState, type FormEvent } from "react";
import { MessageSquareText, Send } from "lucide-react";
import {
  getAdminSupportConversation,
  getAdminSupportConversations,
  replyToAdminSupportConversation,
  updateAdminSupportConversationStatus,
  type SupportConversation,
  type SupportConversationStatus,
  type SupportConversationSummary,
} from "@/lib/api";
import AdminRoute from "../AdminRoute";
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

function AdminSupportContent() {
  const [conversations, setConversations] = useState<SupportConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [conversation, setConversation] = useState<SupportConversation | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All statuses" | SupportConversationStatus>("All statuses");
  const [reply, setReply] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getAdminSupportConversations()
      .then(({ conversations: loaded }) => {
        if (!active) return;
        setConversations(loaded);
        if (loaded.length > 0) setSelectedId(loaded[0].id);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load support messages.");
      })
      .finally(() => {
        if (active) setIsLoadingList(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!selectedId) return;

    let active = true;
    getAdminSupportConversation(selectedId)
      .then(({ conversation: loaded }) => {
        if (active) setConversation(loaded);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load this conversation.");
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

  async function handleReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!conversation) return;
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await replyToAdminSupportConversation(conversation.id, reply);
      setReply("");
      setConversation(result.conversation);
      updateSummary(result.conversation);
      setNotice(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send your reply.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusChange(status: SupportConversationStatus) {
    if (!conversation) return;
    setIsSubmitting(true);
    setError("");
    setNotice("");
    try {
      const result = await updateAdminSupportConversationStatus(conversation.id, status);
      setConversation(result.conversation);
      updateSummary(result.conversation);
      setNotice(result.message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the status.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const filteredConversations = conversations.filter((item) => {
    const matchesQuery = `${item.fullName} ${item.email} ${item.subject} ${item.latestMessage}`
      .toLowerCase()
      .includes(query.trim().toLowerCase());
    return matchesQuery && (statusFilter === "All statuses" || item.status === statusFilter);
  });

  return (
    <section className="admin-page admin-support-page">
      <header className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">CUSTOMER CARE</span>
          <h1>Support Messages</h1>
          <p>Review customer conversations and respond from the ServiceHub dashboard.</p>
        </div>
      </header>

      {error && <p className="admin-error" role="alert">{error}</p>}
      {notice && <p className="admin-notice" role="status">{notice}</p>}

      <div className="admin-support-layout">
        <aside aria-label="All support messages" className="admin-card admin-support-inbox">
          <div className="admin-support-inbox-heading">
            <div>
              <h2>Inbox</h2>
              <span>{conversations.length} conversation{conversations.length === 1 ? "" : "s"}</span>
            </div>
            <MessageSquareText aria-hidden="true" size={19} />
          </div>
          <div className="admin-support-filters">
            <label>
              <span className="sr-only">Search support messages</span>
              <input onChange={(event) => setQuery(event.target.value)} placeholder="Search messages…" value={query} />
            </label>
            <select
              aria-label="Filter support messages by status"
              onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              value={statusFilter}
            >
              <option>All statuses</option>
              <option>New</option>
              <option>In Progress</option>
              <option>Resolved</option>
            </select>
          </div>
          {isLoadingList ? (
            <p className="admin-support-empty">Loading support messages…</p>
          ) : filteredConversations.length === 0 ? (
            <p className="admin-support-empty">No support conversations match this view.</p>
          ) : (
            <div className="admin-support-list">
              {filteredConversations.map((item) => (
                <button
                  aria-current={selectedId === item.id ? "true" : undefined}
                  className={`admin-support-list-item${selectedId === item.id ? " is-selected" : ""}`}
                  key={item.id}
                  onClick={() => {
                    setSelectedId(item.id);
                    setError("");
                    setNotice("");
                  }}
                  type="button"
                >
                  <span className="admin-support-list-top">
                    <strong>{item.fullName}</strong>
                    <span className={`admin-support-status status-${statusClass(item.status)}`}>{item.status}</span>
                  </span>
                  <span className="admin-support-list-subject">{item.subject}</span>
                  <span className="admin-support-list-preview">{item.latestMessage}</span>
                  <span className="admin-support-list-meta">
                    <span>{item.messageCount} message{item.messageCount === 1 ? "" : "s"}</span>
                    <time dateTime={item.updatedAt}>{formatDate(item.updatedAt)}</time>
                  </span>
                </button>
              ))}
            </div>
          )}
        </aside>

        <section aria-label="Selected support conversation" className="admin-card admin-support-detail">
          {selectedId && conversation?.id !== selectedId ? (
            <p className="admin-support-empty">{error ? "This conversation could not be loaded." : "Loading conversation…"}</p>
          ) : !conversation ? (
            <div className="admin-support-empty-state">
              <MessageSquareText aria-hidden="true" size={25} />
              <h2>Select a conversation</h2>
              <p>Choose a message from the inbox to view its history and reply.</p>
            </div>
          ) : (
            <>
              <header className="admin-support-detail-heading">
                <div>
                  <span className="admin-eyebrow">SUPPORT CONVERSATION</span>
                  <h2>{conversation.subject}</h2>
                  <p>{conversation.fullName} · {conversation.email}</p>
                  <small>Submitted {formatDate(conversation.createdAt)}</small>
                </div>
                <label className="admin-support-status-control">
                  <span>Status</span>
                  <select
                    disabled={isSubmitting}
                    onChange={(event) => void handleStatusChange(event.target.value as SupportConversationStatus)}
                    value={conversation.status}
                  >
                    <option>New</option>
                    <option>In Progress</option>
                    <option>Resolved</option>
                  </select>
                </label>
              </header>

              {!conversation.userId && (
                <p className="admin-support-legacy-note">
                  This message was received before account-linked support was enabled. It is retained for reference but cannot receive in-app replies.
                </p>
              )}
              <div aria-live="polite" className="admin-support-messages">
                {conversation.messages.map((entry) => (
                  <article className={`admin-support-message is-${entry.senderRole}`} key={entry.id}>
                    <div className="admin-support-message-meta">
                      <strong>{entry.senderRole === "admin" ? entry.senderName : conversation.fullName}</strong>
                      <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
                    </div>
                    <p>{entry.message}</p>
                  </article>
                ))}
              </div>
              {conversation.userId ? (
                <form className="admin-support-reply-form" onSubmit={handleReply}>
                  <label htmlFor="admin-support-reply">Reply to {conversation.fullName}</label>
                  <textarea
                    id="admin-support-reply"
                    maxLength={3000}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Write a reply…"
                    required
                    rows={3}
                    value={reply}
                  />
                  <div>
                    <span>{reply.length}/3000</span>
                    <button className="admin-button" disabled={isSubmitting} type="submit">
                      <Send aria-hidden="true" size={14} /> {isSubmitting ? "Sending…" : "Send reply"}
                    </button>
                  </div>
                </form>
              ) : null}
            </>
          )}
        </section>
      </div>
    </section>
  );
}

export default function AdminSupportPage() {
  return <AdminRoute><AdminSupportContent /></AdminRoute>;
}
