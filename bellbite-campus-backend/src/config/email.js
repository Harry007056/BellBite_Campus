import nodemailer from "nodemailer";

let transporter;

export const getEmailTransporter = () => {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  const port = Number(SMTP_PORT);
  let clientUrl;

  if (!SMTP_HOST || !Number.isInteger(port) || port < 1 || port > 65535 ||
      !SMTP_USER || !SMTP_PASS || !SMTP_FROM ||
      (SMTP_SECURE !== undefined && !["true", "false"].includes(SMTP_SECURE))) {
    throw new Error("SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and SMTP_FROM must be configured.");
  }

  try {
    clientUrl = new URL(process.env.CLIENT_URL);
  } catch {
    throw new Error("CLIENT_URL must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(clientUrl.protocol)) {
    throw new Error("CLIENT_URL must be a valid HTTP or HTTPS URL.");
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: SMTP_SECURE === undefined ? port === 465 : SMTP_SECURE === "true",
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }

  return transporter;
};

export const sendPasswordResetEmail = async (email, token, mailer) => {
  const clientUrl = process.env.CLIENT_URL;
  const resetUrl = new URL(`/reset-password/${token}`, clientUrl).toString();

  await mailer.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject: "Reset your BellBite password",
    text: [
      "We received a request to reset your BellBite password.",
      `Use this link within 15 minutes: ${resetUrl}`,
      "If you did not request a reset, you can ignore this email.",
    ].join("\n\n"),
  });
};
