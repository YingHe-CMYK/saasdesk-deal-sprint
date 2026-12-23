# SaaSDesk 3 分钟上线与收款部署指南

## 1. 填入真实收款链接与微信号
编辑 `config.js`：
- 将 `mode` 改为 `"LIVE"`
- 在 `stripeLinks` 中填入 4 条 Stripe Payment Link：
  - `single_pass_49` (`$49 Single-Deal Verified Access & Direct Offer Pass`)
  - `exclusivity_99` (`$99 48h Deal Exclusivity & Coordination Fee`)
  - `quarter_seat_200` (`$200 Quarterly Verified Buyer Seat (90-Day Access)`)
  - `upgrade_151` (`$151 Quarterly Verified Buyer Seat — 72h Upgrade Balance`)
- 在 `contactWechat` 填入运营微信，在 `domesticPayment.qrImageUrl` 填入境内对公收款码路径（可选）。

## 2. 替换首批 2 家实屏核验真标
完成 3–10 分钟实时共享屏幕核验并拿到卖方书面授权后，编辑 `data/live_deals.json`：
- 将 `isSamplePlaceholder` 改为 `false`
- 填入脱敏后的真实 MRR、净利率、流量结构、参考估值带（绝不暴露真实域名）。

## 3. 一键部署至公网（Vercel）
```bash
cd /Users/apple/.gemini/antigravity/scratch/saasdesk-deal-sprint
npx vercel --prod
```
部署完成后，在 Stripe Dashboard → Webhooks 新增回调地址：
- Endpoint URL: `https://<你的独立域名>/api/stripe-webhook`
- 监听事件：`checkout.session.completed`、`charge.dispute.created`、`radar.early_fraud_warning.created`
- 在 Vercel 环境变量配置：`STRIPE_WEBHOOK_SECRET`、`FEISHU_WEBHOOK_URL`（或 `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`）。

## 4. 每日 12:30 / 21:30 数据对齐与迭代
更新 `ops/metrics_ledger.json` 中当日实测数据后运行：
```bash
python3 ops/daily_report.py --slot noon
python3 ops/daily_report.py --slot evening
```
