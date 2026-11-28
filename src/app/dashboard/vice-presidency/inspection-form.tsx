"use client";

import { useEffect, useState, type FormEvent } from "react";

type Props = {
  editionId: string;
  transactionId: string;
  findingId?: string;
  findingType?: "anomaly" | "explanation";
  action?: "request_explanation" | "respond" | "close" | "reopen";
  label?: string;
};

export function InspectionForm({
  editionId,
  transactionId,
  findingId,
  findingType,
  action,
  label,
}: Props) {
  const storageKey = `epr-inspection-draft:${findingId ?? transactionId}:${action ?? findingType}`;
  const [message, setMessage] = useState("");
  const [online, setOnline] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [requestKey, setRequestKey] = useState("");

  useEffect(() => {
    setOnline(navigator.onLine);
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    setMessage(window.localStorage.getItem(storageKey) ?? "");
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [storageKey]);

  useEffect(() => {
    if (message) window.localStorage.setItem(storageKey, message);
    else window.localStorage.removeItem(storageKey);
  }, [message, storageKey]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!online || submitting) {
      setFeedback(online ? "Envoi déjà en cours." : "Hors ligne : le brouillon est conservé, rien n’a été envoyé.");
      return;
    }

    const key = requestKey || window.crypto.randomUUID();
    setRequestKey(key);
    setSubmitting(true);
    setFeedback("");
    try {
      const response = await fetch("/dashboard/vice-presidency/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          editionId,
          transactionId,
          findingId,
          findingType,
          action,
          message,
          idempotencyKey: key,
        }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) {
        setFeedback(result.error ?? "L’action n’a pas été enregistrée. Votre brouillon est conservé.");
        return;
      }
      setMessage("");
      setRequestKey("");
      setFeedback("Action enregistrée.");
      window.location.reload();
    } catch {
      setFeedback("Connexion interrompue : le brouillon est conservé. Réessayez sans le ressaisir.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      <label className="grid gap-1 text-sm font-semibold text-slate-700">
        {label ?? "Constat ou message"}
        <textarea
          required
          minLength={findingType ? 10 : 3}
          maxLength={2000}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="min-h-24 rounded-lg border border-slate-300 px-3 py-2"
        />
      </label>
      {!online && <p role="status" className="text-sm text-amber-800">Hors ligne — brouillon conservé localement, en attente d’envoi.</p>}
      {feedback && <p role="status" className="text-sm text-slate-700">{feedback}</p>}
      <button
        type="submit"
        disabled={submitting || !online}
        className="justify-self-start rounded-lg bg-green-800 px-4 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? "Envoi…" : label?.startsWith("Répondre") ? "Envoyer la réponse" : "Enregistrer"}
      </button>
    </form>
  );
}
