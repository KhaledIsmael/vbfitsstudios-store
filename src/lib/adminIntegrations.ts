/**
 * Admin Free Integrations & Automation Utility for VB FITS STUDIOS
 * Provides code support for:
 * 1. 100% Free Telegram Bot Instant Order Webhooks to send order notifications directly to the owner's phone.
 * 2. Discord Webhook support for team channels.
 */

import { AdminOrder } from './adminOrders';

/**
 * Send an automated instant Telegram notification to the store owner's phone
 * Free forever! Only requires VITE_TELEGRAM_BOT_TOKEN and VITE_TELEGRAM_CHAT_ID.
 */
export async function sendTelegramOrderNotification(
  order: AdminOrder,
  config?: { botToken?: string; chatId?: string }
): Promise<{ success: boolean; error?: string }> {
  const env = typeof import.meta !== 'undefined' ? (import.meta as any).env || {} : {};

  const token =
    config?.botToken ||
    env.VITE_TELEGRAM_BOT_TOKEN ||
    localStorage.getItem('vbfits_telegram_bot_token') ||
    '';

  const chatId =
    config?.chatId ||
    env.VITE_TELEGRAM_CHAT_ID ||
    localStorage.getItem('vbfits_telegram_chat_id') ||
    '';

  if (!token || !chatId) {
    return {
      success: false,
      error: 'Telegram Bot Token or Chat ID not configured.'
    };
  }

  const itemsSummary = (order.items || [])
    .map((item) => `- ${item.product_name} [${item.size || 'One Size'}] x${item.quantity}`)
    .join('\n');

  const gov = (order as any).governorate || (order.shipping_address as any)?.governorate || order.shipping_address?.state || 'القاهرة';

  const message = `🛍 *أوردر جديد على متجر VB FITS STUDIOS!*

📦 *رقم الطلب:* #${order.order_number || order.id.slice(0, 8)}
👤 *العميل:* ${order.customer_name || 'عميل المتجر'}
📞 *التليفون:* \`${order.customer_phone || 'غير مسجل'}\`
📍 *المحافظة:* ${gov}
💵 *المبلغ:* *${(order.total || 0).toLocaleString()} EGP*
💳 *طريقة الدفع:* ${order.payment_method === 'COD' || order.payment_method === 'cash_on_delivery' ? 'دفع عند الاستلام' : 'دفع إلكتروني'}

👕 *القطع:*
${itemsSummary}

🔗 افتح لوحة التحكم لتأكيد وشحن الأوردر!`;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: 'Markdown'
      })
    });

    const data = await res.json();
    if (data.ok) {
      return { success: true };
    }
    return { success: false, error: data.description || 'Failed to send Telegram message' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error sending notification' };
  }
}
