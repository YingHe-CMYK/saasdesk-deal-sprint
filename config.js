// SaaSDesk 交易盘口全局配置（拿到真实链接后替换此处 4 条 Stripe Payment Link 与微信号即可直接上线收钱）
window.SAASDESK_CONFIG = {
  brandName: "SaaSDesk",
  brandTaglineZH: "48h 限时实盘撮合 · 已核验出海盈利微 SaaS 与 AI 数字资产",
  brandTaglineEN: "48h Private Deal Sprint · Screen-Verified Profitable Micro-SaaS & AI Assets",
  mode: "CONCIERGE_EMAIL_ACTIVE", // 正式 Stripe 上线后改为 "LIVE"
  waveName: "Wave 1",
  // 默认 48 小时倒计时截止时间（上线时改为真实 Wave 1 截盘 UTC+8 时间）
  sprintEndIso: "2026-12-26T18:00:00+08:00",
  contactWechat: "请邮件联系 connect@loka.cash",
  contactEmail: "connect@loka.cash",
  // 4 条合规命名 Stripe Payment Link（纯交易验证与直连出价服务）
  stripeLinks: {
    single_pass_49: "",      // $49 Single-Deal Verified Access & Direct Offer Pass
    exclusivity_99: "",      // $99 48h Deal Exclusivity & Coordination Fee
    quarter_seat_200: "",    // $200 Quarterly Verified Buyer Seat (90-Day Access)
    upgrade_151: ""          // $151 Quarterly Seat 72h Upgrade Balance
  },
  // 境内合规对公人民币收款信息（无外币卡买方快捷通道）
  domesticPayment: {
    enabled: true,
    qrImageUrl: "",          // 填入境内对公微信/支付宝收款码图片路径
    cnyPrices: {
      single_pass_49: "¥350",
      exclusivity_99: "¥710",
      quarter_seat_200: "¥1,450",
      upgrade_151: "¥1,090"
    }
  },
  // 可选：飞书 / Telegram / Webhook 表单接收地址（买方入场、卖方上架、$100K+大客静态备案）
  leadWebhookUrl: ""
};
