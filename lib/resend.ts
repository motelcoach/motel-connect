import { Resend } from "resend";

type VouchEmailInput = {
  to: string;
  managerFirstName: string;
  motelName: string;
  url: string;
};

const SANDBOX_FROM = "Motel Connect <onboarding@resend.dev>";

export function resendConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

function fromAddress() {
  return (
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Motel Connect <references@motelconnect.com.au>"
  );
}

async function postEmail(
  key: string,
  from: string,
  message: { to: string; subject: string; text: string; html?: string },
) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      ...(message.html ? { html: message.html } : {}),
    }),
  });
  const body = await response.text();
  return { ok: response.ok, status: response.status, body };
}

async function deliverEmail(message: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}) {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    return { ok: false as const, error: "Email delivery is not configured." };
  }

  let result = await postEmail(key, fromAddress(), message);
  if (
    !result.ok &&
    process.env.NODE_ENV === "development" &&
    /domain is not verified/i.test(result.body)
  ) {
    console.warn(
      "motelconnect.com.au is not verified in Resend yet. Sending local mail from the Resend sandbox address.",
    );
    result = await postEmail(key, SANDBOX_FROM, message);
  }

  if (!result.ok) {
    console.error(
      "Resend email failed:",
      result.status,
      result.body.slice(0, 300),
    );
    return { ok: false as const, error: "The email could not be sent." };
  }

  return { ok: true as const };
}

export async function sendVouchEmail(input: VouchEmailInput) {
  const text = [
    `${input.managerFirstName} listed you as a former owner at ${input.motelName}.`,
    "Confirm or decline the reference on this private link. No login is required.",
    input.url,
  ].join("\n\n");

  if (!resendConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.info(`Vouch link for ${input.to}: ${input.url}`);
      return { ok: true as const, devMode: true };
    }
    return { ok: false as const, error: "Email delivery is not configured." };
  }

  const mailed = await deliverEmail({
    to: input.to,
    subject: `${input.managerFirstName} asked you to confirm a motel reference`,
    text,
  });
  if (!mailed.ok) {
    return { ok: false as const, error: "This reference could not be sent." };
  }

  return { ok: true as const, devMode: false };
}

export async function sendRoleApprovalEmail(input: {
  to: string;
  firstName: string;
  motelName: string;
  url: string;
}) {
  const text = [
    `Hi ${input.firstName},`,
    "Review and approve your free motel role listing on Motel Connect.",
    `${input.motelName} is ready for you to check the town, pay, and residence details. Your first job listing and your first manager hire are free.`,
    input.url,
  ].join("\n\n");

  if (!resendConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.info(`Role approval link for ${input.to}: ${input.url}`);
      return { ok: true as const, devMode: true };
    }
    return { ok: false as const, error: "Email delivery is not configured." };
  }

  const mailed = await deliverEmail({
    to: input.to,
    subject: "Review and approve your free motel role listing on Motel Connect.",
    text,
  });
  if (!mailed.ok) {
    return { ok: false as const, error: "The approval email could not be sent." };
  }
  return { ok: true as const, devMode: false };
}

export async function sendLoginEmail(input: { to: string; url: string }) {
  const href = input.url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const mailed = await deliverEmail({
    to: input.to,
    subject: "Your Motel Connect login link",
    text: [
      "Open this link, then press Continue.",
      input.url,
    ].join("\n\n"),
    html: `<p>Open this on the device where you want to stay signed in.</p><p><a href="${href}">Continue to Motel Connect</a></p>`,
  });
  if (!mailed.ok) {
    return {
      ok: false as const,
      error:
        mailed.error === "Email delivery is not configured."
          ? mailed.error
          : "The login email could not be sent.",
    };
  }

  return { ok: true as const };
}

const BATCH_SIZE = 100;

type OpeningEmailInput = {
  to: string;
  motelName: string;
  roleLabel: string;
  location: string;
  bookingSystem: string | null;
  summary: string;
  details?: string[];
  url: string;
};

function openingLetter(input: OpeningEmailInput) {
  const software = input.bookingSystem?.trim() || "Any booking software";
  return {
    to: input.to,
    subject: `${input.motelName} posted a ${input.roleLabel.toLowerCase()} role that fits you`,
    text: [
      `${input.motelName} posted a ${input.roleLabel.toLowerCase()} motel role in ${input.location}.`,
      ...(input.details && input.details.length > 0
        ? [input.details.join("\n")]
        : [`Booking software: ${software}.`]),
      input.summary,
      "Sign in to read the role. Your contact details stay hidden until you share your profile.",
      input.url,
    ].join("\n\n"),
  };
}

async function sendBatchChunk(
  from: string,
  chunk: { to: string; subject: string; text: string }[],
) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const payload = chunk.map((message) => ({
    from,
    to: [message.to],
    subject: message.subject,
    text: message.text,
  }));
  return resend.batch.send(payload, { batchValidation: "permissive" });
}

export async function sendOpeningEmailBatch(inputs: OpeningEmailInput[]) {
  const messages = inputs.map(openingLetter);
  if (messages.length === 0) {
    return { ok: true as const, sentTo: [] as string[], devMode: false };
  }

  if (!resendConfigured()) {
    if (process.env.NODE_ENV === "development") {
      for (const message of messages) {
        console.info(`Role email for ${message.to}:\n${message.text}`);
      }
      return {
        ok: true as const,
        sentTo: messages.map((message) => message.to),
        devMode: true,
      };
    }
    return {
      ok: false as const,
      sentTo: [] as string[],
      error: "Email delivery is not configured.",
    };
  }

  const sentTo: string[] = [];
  for (let index = 0; index < messages.length; index += BATCH_SIZE) {
    const chunk = messages.slice(index, index + BATCH_SIZE);
    let result = await sendBatchChunk(fromAddress(), chunk);
    if (
      result.error &&
      process.env.NODE_ENV === "development" &&
      /domain is not verified/i.test(result.error.message)
    ) {
      console.warn(
        "motelconnect.com.au is not verified in Resend yet. Sending local mail from the Resend sandbox address.",
      );
      result = await sendBatchChunk(SANDBOX_FROM, chunk);
    }

    if (result.error || !result.data) {
      console.error(
        "Resend batch failed:",
        result.error?.message ?? "No batch response.",
      );
      continue;
    }

    const failed = new Set(
      "errors" in result && Array.isArray(result.errors)
        ? result.errors.map((item) => item.index)
        : [],
    );
    chunk.forEach((message, itemIndex) => {
      if (!failed.has(itemIndex)) sentTo.push(message.to);
    });
  }

  return { ok: true as const, sentTo, devMode: false };
}

export async function sendInterestEmail(input: {
  to: string;
  managerName: string;
  roleLabel: string;
  town: string;
  url: string;
}) {
  const subject = `${input.managerName} is interested in your ${input.roleLabel} role in ${input.town}`;
  const text = [
    `${input.managerName} is interested in your ${input.roleLabel} role in ${input.town}.`,
    "Sign in to see their phone, email, and intro video, and confirm the hire.",
    input.url,
  ].join("\n\n");

  if (!resendConfigured()) {
    if (process.env.NODE_ENV === "development") {
      console.info(`Interest email for ${input.to}:\n${text}`);
      return { ok: true as const, devMode: true };
    }
    return { ok: false as const, error: "Email delivery is not configured." };
  }

  const mailed = await deliverEmail({ to: input.to, subject, text });
  if (!mailed.ok) {
    return { ok: false as const, error: "The owner email could not be sent." };
  }
  return { ok: true as const, devMode: false };
}

export async function sendUnmaskEmail(input: {
  to: string;
  motelName: string;
  roleOffered: string;
  url: string;
}) {
  const key = process.env.RESEND_API_KEY?.trim();
  const text = [
    `${input.motelName} requested to unlock your Motel Connect profile.`,
    `Role offered: ${input.roleOffered}.`,
    "Approve or decline the request after you sign in.",
    input.url,
  ].join("\n\n");

  if (!key) {
    if (process.env.NODE_ENV === "development") {
      console.info(`Unlock request for ${input.to}:\n${text}`);
      return { ok: true as const, devMode: true };
    }
    return { ok: false as const, error: "Email delivery is not configured." };
  }

  const mailed = await deliverEmail({
    to: input.to,
    subject: "An owner requested to unlock your Motel Connect profile",
    text,
  });
  if (!mailed.ok) {
    return { ok: false as const, error: "The unlock email could not be sent." };
  }

  return { ok: true as const, devMode: false };
}
