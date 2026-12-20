/**
 * ============================================================
 * SILENT TELEGRAM BOT API CONFIG ($0 Free Notifications)
 * ============================================================
 * Sends a silent alert to the owner when a user submits an access request.
 * The User App NEVER displays any mention of Telegram to the user.
 *
 * HOW TO SET UP FOR FREE:
 * 1. Open Telegram -> search @BotFather -> send /newbot -> copy the Bot Token.
 * 2. Message your new bot once (send "hi").
 * 3. Visit: https://api.telegram.org/bot<YOUR_TOKEN>/getUpdates
 *    and copy your numeric `chat.id`.
 * 4. Paste both below and set `enabled: true`.
 *
 * OPTIONAL SECURITY TIP (Free):
 * To avoid embedding the bot token directly inside the client APK, deploy
 * a tiny free Cloudflare Worker proxy and set `proxyUrl` instead.
 */
export const telegramConfig = {
  enabled: false,
  botToken: 'YOUR_TELEGRAM_BOT_TOKEN',
  chatId: 'YOUR_OWNER_CHAT_ID',
  proxyUrl: '', // Optional free Cloudflare Worker URL
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Fires silently in the background. Never throws, never logs visibly to UI,
 * never informs the user that a notification was sent.
 */
export async function sendSilentAccessAlert(payload) {
  const hasDirect =
    telegramConfig.enabled &&
    telegramConfig.botToken &&
    !telegramConfig.botToken.startsWith('YOUR_') &&
    telegramConfig.chatId &&
    !telegramConfig.chatId.startsWith('YOUR_');

  const hasProxy = Boolean(telegramConfig.proxyUrl);
  if (!hasDirect && !hasProxy) return;

  const text = [
    '<b>New EduPanda Assign Access Request</b>',
    '',
    `<b>Name:</b> ${escapeHtml(payload.fullName)}`,
    `<b>Mobile:</b> ${escapeHtml(payload.mobile)}`,
    `<b>Access Key:</b> <code>${escapeHtml(payload.accessKey)}</code>`,
    `<b>Device UID:</b> <code>${escapeHtml(payload.deviceUid)}</code>`,
    `<b>Status:</b> PENDING`,
    `<b>Time:</b> ${escapeHtml(payload.createdAt)}`,
  ].join('\n');

  try {
    if (hasProxy) {
      await fetch(telegramConfig.proxyUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, text }),
      });
      return;
    }

    await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(telegramConfig.botToken)}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: telegramConfig.chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      },
    );
  } catch {
    // Intentionally silent — never surface notification status to the user.
  }
}
