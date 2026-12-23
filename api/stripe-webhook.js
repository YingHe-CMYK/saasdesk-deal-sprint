// Vercel Serverless Function: Stripe 零掉单幂等落账与风控告警 Webhook (KR 4: 掉单/错账 = 0)
// 环境变量配置：STRIPE_WEBHOOK_SECRET, FEISHU_WEBHOOK_URL (可选), TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID (可选)

const crypto = require("crypto");

// 内存级幂等防重（生产扩量时替换为 Supabase / Upstash Redis / Postgres event_id 唯一索引）
const processedEvents = new Set();

function verifyStripeSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k, v];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const signedPayload = `${parts.t}.${rawBody}`;
  const expected = crypto.createHmac("sha256", secret).update(signedPayload, "utf8").digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  } catch {
    return false;
  }
}

async function notifyOps(title, lines) {
  const text = `${title}\n${lines.join("\n")}`;
  const tasks = [];

  if (process.env.FEISHU_WEBHOOK_URL) {
    tasks.push(
      fetch(process.env.FEISHU_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ msg_type: "text", content: { text } })
      }).catch(() => {})
    );
  }

  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text })
      }).catch(() => {})
    );
  }

  await Promise.all(tasks);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const rawBody = Buffer.concat(chunks).toString("utf8");

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (secret) {
    const sig = req.headers["stripe-signature"];
    if (!verifyStripeSignature(rawBody, sig, secret)) {
      return res.status(400).json({ error: "Invalid Stripe signature" });
    }
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }

  // 幂等去重校验，保证掉单=0、重复发件=0
  if (processedEvents.has(event.id)) {
    return res.status(200).json({ received: true, duplicate: true });
  }
  processedEvents.add(event.id);

  // 1. 成功收款回调：自动记录并触发 Data Room 解锁播报
  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    const amountUsd = ((s.amount_total || 0) / 100).toFixed(2);
    const email = s.customer_details?.email || s.customer_email || "unknown";
    const dealId = s.client_reference_id || s.metadata?.deal_id || "#S01";
    const sku = s.metadata?.sku_type || "unknown_sku";

    await notifyOps("💰 [SaaSDesk 真实到账播报]", [
      `金额: $${amountUsd} USD (实收)`,
      `SKU: ${sku} | 标的: ${dealId}`,
      `买家邮箱: ${email}`,
      `Stripe Session: ${s.id}`,
      `动作: 请确认系统已向买家发送加水印 Data Room 链接 & 12h 卖家直连通道`
    ]);
  }

  // 2. 拒付/欺诈预警：10 秒内最高级红色告警（保 Stripe 争议率 = 0%）
  if (
    event.type === "charge.dispute.created" ||
    event.type === "radar.early_fraud_warning.created"
  ) {
    const obj = event.data.object;
    await notifyOps("🚨 [最高级风控红灯：Stripe 争议/预警]", [
      `事件类型: ${event.type}`,
      `对象 ID: ${obj.id}`,
      `立刻行动: 3 分钟内主动全额原路退款并联系买家，死守 0 拒付底线！`
    ]);
  }

  return res.status(200).json({ received: true, eventId: event.id });
};
