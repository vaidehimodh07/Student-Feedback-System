/**
 * Email sending via real SMTP (Gmail), using worker-mailer.
 *
 * Cloudflare Workers can't run nodemailer (needs raw TCP the old-fashioned
 * way nodemailer expects), but Workers DOES expose a real outbound TCP
 * socket API (`cloudflare:sockets`, ports 587/465 only — port 25 is
 * blocked). worker-mailer is a small SMTP client built directly on that
 * API, so this is genuine SMTP, authenticated as your real Gmail account —
 * not a third-party relay.
 *
 * Env vars needed (set in .dev.vars locally, and as Worker secrets in prod):
 *   GMAIL_USER          - e.g. thisisteamrc@gmail.com
 *   GMAIL_APP_PASSWORD  - 16-character App Password from
 *                         https://myaccount.google.com/apppasswords
 *                         (requires 2-Step Verification enabled on the account)
 *
 * IMPORTANT — error handling contract:
 *   sendViaGmail THROWS on failure. It does NOT return { error } and swallow
 *   the exception. Callers must either await and let it propagate, or wrap
 *   it in their own try/catch if they want to handle email failures
 *   independently of other logic (e.g. bulk upload keeps the DB row but
 *   records the email failure separately).
 */

import { WorkerMailer } from 'worker-mailer';

/**
 * Send one email via Gmail SMTP.
 * Throws an Error if the send fails for any reason (auth, network, etc.)
 * so callers are always aware of failures.
 *
 * @param {{ to: string, subject: string, html?: string, text?: string }} opts
 * @returns {Promise<void>}
 */
export const sendViaGmail = async ({ to, subject, html, text }) => {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      'GMAIL_USER / GMAIL_APP_PASSWORD not set — cannot send email. ' +
      'Add them to .dev.vars locally or as Worker secrets in production.'
    );
  }

  console.log(`[mailService] Connecting to Gmail SMTP to send to: ${to}`);

  const mailer = await WorkerMailer.connect({
    credentials: { username: user, password: pass },
    authType: 'plain',
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
  });

  await mailer.send({
    from: user,
    to,
    subject,
    html,
    text,
  });

  console.log(`[mailService] Email sent successfully to: ${to} | subject: "${subject}"`);
};

/**
 * Send a student their auto-generated credentials after bulk registration.
 * Only called when the system generated the password on the student's behalf
 * (i.e. bulk upload). NOT called for self-registration — the student already
 * knows their own password in that flow.
 *
 * Throws if the email could not be sent, so bulkRegister can record the
 * failure separately from the successful DB insert.
 *
 * @param {string} email       Student's registered email address
 * @param {string} enrollment  Enrollment number (their login username)
 * @param {string} password    The raw (unhashed) generated password
 * @returns {Promise<void>}
 */
export const sendCredentials = async (email, enrollment, password) => {
  console.log(`[mailService] Sending credentials to enrollment: ${enrollment} → ${email}`);

  await sendViaGmail({
    to: email,
    subject: 'Your Student Portal Credentials',
    html: `
      <h3>Welcome to the Student Portal</h3>
      <p>Your account has been created by the faculty.</p>
      <p><b>Enrollment Number:</b> ${enrollment}</p>
      <p><b>Password:</b> ${password}</p>
      <p>Please log in and change your password immediately.</p>
      <p><a href="http://localhost:5173/student-login">Click here to login</a></p>
    `,
    text: [
      'Welcome to the Student Portal',
      '',
      'Your account has been created by the faculty.',
      `Enrollment Number: ${enrollment}`,
      `Password: ${password}`,
      'Please log in and change your password immediately.',
    ].join('\n'),
  });

  // sendViaGmail throws on failure, so reaching this line means success.
  console.log(`[mailService] Credentials email confirmed sent to: ${email}`);
};
