import "server-only";

/**
 * OPTIONAL email hook. Does nothing unless EMAIL_WEBHOOK_URL is set.
 * It only sends a small JSON message. The service behind the URL writes and sends the email.
 */
export async function notifyStatusChange(message: { tracking_number: string; status: string; customer_email: string | null }) {
  const url = process.env.EMAIL_WEBHOOK_URL;
  if (!url) return;
  const secret = process.env.EMAIL_WEBHOOK_SECRET;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(secret && { Authorization: `Bearer ${secret}` }) },
      body: JSON.stringify({ event: "shipment.status_changed", ...message }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("Email hook answered", res.status);
  } catch (error) {
    // A broken email service must never stop the office from working.
    console.error("Email hook failed", error);
  }
}
