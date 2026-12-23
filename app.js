(function () {
  const cfg = window.SAASDESK_CONFIG || {};
  let currentLang = "ZH";
  let marketComps = [];
  let liveDeals = [];
  let activeCategory = "ALL";

  const $ = (id) => document.getElementById(id);

  // 1. 48h 倒计时引擎
  function startCountdown() {
    const endTime = new Date(cfg.sprintEndIso || Date.now() + 48 * 3600 * 1000).getTime();
    function tick() {
      const diff = Math.max(0, endTime - Date.now());
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      if ($("cdDays")) $("cdDays").textContent = String(d).padStart(2, "0");
      if ($("cdHours")) $("cdHours").textContent = String(h).padStart(2, "0");
      if ($("cdMins")) $("cdMins").textContent = String(m).padStart(2, "0");
      if ($("cdSecs")) $("cdSecs").textContent = String(s).padStart(2, "0");
    }
    tick();
    setInterval(tick, 1000);
  }

  // 2. 内联 SVG MRR 趋势迷你图
  function buildSparkline(values) {
    if (!values || values.length < 2) return "";
    const w = 130, h = 34, pad = 4;
    const min = Math.min(...values) * 0.92;
    const max = Math.max(...values) * 1.04;
    const pts = values.map((v, i) => {
      const x = pad + (i * (w - pad * 2)) / (values.length - 1);
      const y = h - pad - ((v - min) / (max - min || 1)) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <polyline fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
    </svg>`;
  }

  // 3. 渲染 Wave 1 实盘标的卡片
  function renderLiveDeals() {
    const grid = $("liveDealsGrid");
    if (!grid) return;
    grid.innerHTML = liveDeals.map((d) => {
      const title = currentLang === "EN" ? d.titleEN : d.titleZH;
      const traffic = currentLang === "EN" ? d.trafficMixEN : d.trafficMixZH;
      const reason = currentLang === "EN" ? d.reasonForSaleEN : d.reasonForSaleZH;
      const sampleBadge = d.isSamplePlaceholder
        ? `<span class="deal-sample-tag">样板占位 · 替换为实屏真标后开启收款</span>`
        : `<span class="deal-code">🟢 48h 撮合中</span>`;
      return `
        <article class="deal-card">
          <div class="deal-top">
            <div>
              <span class="deal-code">${d.dealCode} · ${currentLang === "EN" ? d.assetTypeEN : d.assetTypeZH}</span>
              <h3 class="deal-title">${title}</h3>
            </div>
            ${sampleBadge}
          </div>

          <div class="deal-badge-row">
            <span>✅ ${d.verificationBadge}</span>
            <span>· 运营 ${d.ageMonths} 个月</span>
            <span>· 退款 ${d.refundRatePct}% / 拒付 ${d.disputeRatePct}%</span>
          </div>

          <div class="kpi-strip">
            <div class="kpi-box">
              <span class="kpi-label">近 6 月均 MRR</span>
              <span class="kpi-val mono">$${d.verifiedMrrUsd.toLocaleString()}</span>
              <span class="kpi-sub">实盘后台核验</span>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">核验月净利</span>
              <span class="kpi-val mono">$${d.netProfitUsd.toLocaleString()}</span>
              <span class="kpi-sub">净利率 ${d.netMarginPct}%</span>
            </div>
            <div class="kpi-box">
              <span class="kpi-label">参考估值带</span>
              <span class="kpi-val mono" style="font-size:14px;">${d.askingRange}</span>
              <span class="kpi-sub">${d.impliedMultiple}</span>
            </div>
          </div>

          <div class="sparkline-wrap">
            <div class="sparkline-caption">
              <strong>近 6 个月脱敏净收入走势</strong><br />
              <span>卖方设保密底价 · 100% Escrow.com 14天验收交割</span>
            </div>
            ${buildSparkline(d.mrrHistory)}
          </div>

          <ul class="deal-meta-list">
            <li><strong>流量结构：</strong>${traffic}</li>
            <li><strong>技术栈与运维：</strong>${d.techStack} · ${d.weeklyOpsHours}</li>
            <li><strong>卖方动机：</strong>${reason}</li>
          </ul>

          <div class="deal-actions">
            <button class="btn btn-primary open-deal-checkout" data-deal="${d.dealCode}" data-sku="single_pass_49" type="button">
              $49 解锁实盘与直连出价
            </button>
            <button class="btn btn-outline open-deal-checkout" data-deal="${d.dealCode}" data-sku="exclusivity_99" type="button">
              $99 锁盘 48h
            </button>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll(".open-deal-checkout").forEach((btn) => {
      btn.addEventListener("click", () => {
        openCheckoutModal(btn.dataset.sku, btn.dataset.deal);
      });
    });
  }

  // 4. 渲染 15 家免费估值对标板（0 支付按钮）
  function renderMarketComps() {
    const tbody = $("compsTableBody");
    if (!tbody) return;
    const sortVal = $("compSort")?.value || "multiple_asc";
    let rows = marketComps.filter((c) => activeCategory === "ALL" || c.category === activeCategory);
    rows = [...rows].sort((a, b) => {
      if (sortVal === "multiple_asc") return a.impliedArrMultiple - b.impliedArrMultiple;
      if (sortVal === "mrr_desc") return b.mrrUsd - a.mrrUsd;
      if (sortVal === "asking_asc") return a.askingUsd - b.askingUsd;
      return 0;
    });

    tbody.innerHTML = rows.map((c) => {
      const mClass = c.impliedArrMultiple <= 1.8 ? "mult-low" : c.impliedArrMultiple <= 3.0 ? "mult-mid" : "mult-high";
      return `
        <tr>
          <td>
            <a class="comp-link" href="${c.sourceUrl}" target="_blank" rel="noopener noreferrer">${c.name}</a>
            <div style="font-size:11.5px;color:#9aa5b8;">${c.sourcePlatform}</div>
          </td>
          <td>${c.categoryZH}</td>
          <td class="mono">$${c.mrrUsd.toLocaleString()}/mo</td>
          <td class="mono">$${c.askingUsd.toLocaleString()}</td>
          <td><span class="mult-pill ${mClass}">${c.impliedArrMultiple.toFixed(2)}x ARR</span></td>
          <td>
            <div>${c.trafficSource}</div>
            <div style="font-size:11.5px;color:#9aa5b8;">${c.notes}</div>
          </td>
          <td><span class="bench-tag">Public Benchmark · 免费对标</span></td>
        </tr>
      `;
    }).join("");
  }

  // 5. 弹窗控制与合规结账拦截
  function openModal(id) { $(id)?.classList.remove("hidden"); }
  function closeModal(id) { $(id)?.classList.add("hidden"); }

  function openCheckoutModal(sku = "single_pass_49", dealCode = "#S01") {
    $("skuSelect").value = sku;
    $("buyerDealCode").value = dealCode;
    $("consentCheckbox").checked = false;
    $("checkoutFeedback").classList.add("hidden");
    updateCheckoutState();
    openModal("checkoutModal");
  }

  function updateCheckoutState() {
    const budget = $("buyerBudget").value;
    const isEnterprise = budget === "100k_plus";
    const isUnder8k = budget === "under_8k";
    $("enterpriseRedirectBox").classList.toggle("hidden", !isEnterprise);
    $("paymentComplianceBlock").classList.toggle("hidden", isEnterprise || isUnder8k);

    const submitBtn = $("submitCheckoutBtn");
    if (isEnterprise) {
      submitBtn.disabled = false;
      submitBtn.textContent = "免费登记 $100K+ 机构私密通道（0 前置费）→";
    } else if (isUnder8k) {
      submitBtn.disabled = false;
      submitBtn.textContent = "先免费查看 15 家估值对标表 →";
    } else {
      submitBtn.disabled = !$("consentCheckbox").checked;
      submitBtn.textContent = "确认合规条款并前往安全支付 →";
    }
  }

  function saveLocalLead(bucket, payload) {
    try {
      const key = `saasdesk_${bucket}`;
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      list.push({ ...payload, ts: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {}
    if (cfg.leadWebhookUrl) {
      fetch(cfg.leadWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bucket, ...payload, ts: new Date().toISOString() })
      }).catch(() => {});
    }
  }

  function bindEvents() {
    document.querySelectorAll("[data-close]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.close));
    });
    document.querySelectorAll(".modal-backdrop").forEach((el) => {
      el.addEventListener("click", (e) => { if (e.target === el) el.classList.add("hidden"); });
    });

    $("openSellerModalBtn")?.addEventListener("click", () => openModal("sellerModal"));
    $("footerSellerBtn")?.addEventListener("click", () => openModal("sellerModal"));
    $("openBuyerSeatBtn")?.addEventListener("click", () => openCheckoutModal("quarter_seat_200", "ALL"));
    $("hudQuickEnterBtn")?.addEventListener("click", () => openCheckoutModal("single_pass_49", "#S01"));
    $("openEnterpriseBtn")?.addEventListener("click", () => openModal("enterpriseModal"));
    $("footerEnterpriseBtn")?.addEventListener("click", () => openModal("enterpriseModal"));

    document.querySelectorAll(".tier-action-btn").forEach((btn) => {
      btn.addEventListener("click", () => openCheckoutModal(btn.dataset.sku, btn.dataset.sku === "quarter_seat_200" ? "ALL" : "#S01"));
    });

    $("buyerBudget")?.addEventListener("change", updateCheckoutState);
    $("consentCheckbox")?.addEventListener("change", updateCheckoutState);

    // 结账表单提交
    $("checkoutForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const budget = $("buyerBudget").value;
      const sku = $("skuSelect").value;
      const name = $("buyerName").value.trim();
      const email = $("buyerEmail").value.trim();
      const contact = $("buyerContact").value.trim();
      const dealCode = $("buyerDealCode").value.trim() || "#S01";
      const payMethod = document.querySelector('input[name="payMethod"]:checked')?.value || "stripe";
      const fb = $("checkoutFeedback");
      fb.classList.remove("hidden", "feedback-warn");

      if (budget === "100k_plus") {
        saveLocalLead("enterprise_static_waitlist", { name, email, contact, budget });
        fb.innerHTML = "✅ 已为您完成 <strong>$100K+ 成熟企业整体并购私密通道</strong> 静态备案（0 前置费），开启后第一时间定向推送案源！";
        return;
      }
      if (budget === "under_8k") {
        closeModal("checkoutModal");
        location.hash = "#market-comps";
        return;
      }

      saveLocalLead("buyer_checkouts", { sku, dealCode, name, email, contact, budget, payMethod });

      const skuLabels = {
        single_pass_49: "$49 Single-Deal Verified Access & Direct Offer Pass",
        exclusivity_99: "$99 48h Deal Exclusivity & Coordination Fee",
        quarter_seat_200: "$200 Quarterly Verified Buyer Seat (90-Day Access)",
        upgrade_151: "$151 Quarterly Seat 72h Upgrade Balance"
      };
      const skuTitle = skuLabels[sku] || sku;
      const contactEmail = cfg.contactEmail || "connect@loka.cash";

      if (payMethod === "cny") {
        const cny = cfg.domesticPayment?.cnyPrices?.[sku] || "¥350";
        const mailSubject = encodeURIComponent(`[SaaSDesk 交易解锁申请] ${dealCode} | ${skuTitle}`);
        const mailBody = encodeURIComponent(`您好，我希望办理 ${dealCode} 的 ${skuTitle}（等值 ${cny}）。\n称呼：${name}\n接收邮箱：${email}\n微信/TG：${contact}\n预算区间：${budget}`);
        fb.innerHTML = `✅ 已登记您的交易申请（<strong>${dealCode} · ${cny}</strong>）！<br/>请直接发邮件至 <strong class="mono">${contactEmail}</strong>（或点击下方一键发信），交易协调官将在 2 小时内为您提供专属收款方式并开放加水印核验数据室。<div style="margin-top:10px;"><a class="btn btn-primary btn-sm" href="mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}">一键发送确认邮件至 ${contactEmail} →</a></div>`;
        return;
      }

      const stripeUrl = cfg.stripeLinks?.[sku];
      if (stripeUrl) {
        const sep = stripeUrl.includes("?") ? "&" : "?";
        window.location.href = `${stripeUrl}${sep}prefilled_email=${encodeURIComponent(email)}&client_reference_id=${encodeURIComponent(dealCode)}`;
      } else {
        const mailSubject = encodeURIComponent(`[SaaSDesk Deal Access] ${dealCode} | ${skuTitle}`);
        const mailBody = encodeURIComponent(`Hi SaaSDesk Team,\n\nI would like to proceed with ${skuTitle} for ${dealCode}.\nName: ${name}\nEmail: ${email}\nWeChat/TG: ${contact}\nBudget: ${budget}\n\nPlease send the payment link and verified data room access.`);
        fb.innerHTML = `✅ <strong>您的交易申请与保密条款已确认登记！</strong>（<code>${dealCode} · ${skuTitle}</code>）<br/>请直接联系交易协调专席 <strong class="mono">${contactEmail}</strong> 获取专属结算通道与 10 分钟实盘核验数据室：<div style="margin-top:10px;"><a class="btn btn-primary btn-sm" href="mailto:${contactEmail}?subject=${mailSubject}&body=${mailBody}">一键发信至 ${contactEmail} 完成开通 →</a></div>`;
      }
    });

    // 卖方申请表单（带自动防毒丸初筛）
    $("sellerForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const product = $("sellerProduct").value.trim();
      const category = $("sellerCategory").value;
      const mrr = Number($("sellerMrr").value);
      const reserve = Number($("sellerReserve").value);
      const age = Number($("sellerAge").value);
      const contact = $("sellerContact").value.trim();
      const fb = $("sellerScreenMsg");
      fb.classList.remove("hidden", "feedback-warn");

      saveLocalLead("seller_submissions", { product, category, mrr, reserve, age, contact });

      if (age < 6 || mrr < 500) {
        fb.classList.add("feedback-warn");
        fb.innerHTML = "⚠️ 已收到您的提交。当前 Wave 1/2 优先排期<strong>稳定运营 ≥ 6 个月且 MRR ≥ $500</strong> 的项目，您的资料已进入备选池。";
      } else {
        const impliedMult = (reserve / (mrr * 12)).toFixed(2);
        fb.innerHTML = `✅ 初步筛选通过（参考挂牌约 <strong>${impliedMult}x ARR</strong>）！我们将在 4 小时内通过 <strong>${contact}</strong> 联系您预约 3 分钟实时屏幕核验（卖方 0% 佣金、自设保密底价）。`;
      }
    });

    // $100K+ 独立弹窗
    $("enterpriseForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      saveLocalLead("enterprise_static_waitlist", {
        name: $("entName").value.trim(),
        contact: $("entContact").value.trim(),
        budget: $("entBudget").value,
        industry: $("entIndustry").value.trim()
      });
      const fb = $("entFeedback");
      fb.classList.remove("hidden");
      fb.innerHTML = "✅ 已完成 30 秒免费备案（仅存 4 字段、0 前置费），下阶段私密机构通道开启后第一时间私发精选案源！";
    });

    // 对标表筛选与排序
    $("compFilters")?.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("compFilters").querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeCategory = btn.dataset.cat;
        renderMarketComps();
      });
    });
    $("compSort")?.addEventListener("change", renderMarketComps);

    // 简单双语切换
    $("langToggle")?.addEventListener("click", () => {
      currentLang = currentLang === "ZH" ? "EN" : "ZH";
      renderLiveDeals();
      $("langToggle").textContent = currentLang === "ZH" ? "EN / 中文" : "中文 / EN";
    });
  }

  async function init() {
    startCountdown();
    bindEvents();
    try {
      const [dealsRes, compsRes] = await Promise.all([
        fetch("./data/live_deals.json"),
        fetch("./data/market_comps.json")
      ]);
      liveDeals = await dealsRes.json();
      marketComps = await compsRes.json();
    } catch (err) {
      console.error("Failed to load data JSON:", err);
    }
    renderLiveDeals();
    renderMarketComps();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
