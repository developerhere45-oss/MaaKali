const ADMIN_API_BASE = resolveAdminApiBase();
const ORDER_STATUSES = ["Order Confirmed", "Preparing", "Packed", "Shipped", "Delivered", "Cancelled"];

let allOrders = [];
let activeSearch = "";

initAdminDashboard();

function initAdminDashboard() {
  const searchInput = document.getElementById("adminSearch");
  const refreshButton = document.getElementById("adminRefreshBtn");
  const exportButton = document.getElementById("adminExportBtn");

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      activeSearch = searchInput.value.trim().toLowerCase();
      renderAdminOrders();
    });
  }

  if (refreshButton) {
    refreshButton.addEventListener("click", () => {
      loadAdminOrders(true);
    });
  }

  if (exportButton) {
    exportButton.setAttribute("href", `${ADMIN_API_BASE}/orders/export.xlsx`);
  }

  loadAdminOrders(false);
}

async function loadAdminOrders(showToastLikeMessage) {
  setAdminStatus("Loading order data...");

  try {
    const response = await fetch(`${ADMIN_API_BASE}/orders`);
    const payload = await response.json().catch(() => null);

    if (!response.ok || !payload || !payload.ok || !Array.isArray(payload.orders)) {
      throw new Error("Could not load order dashboard.");
    }

    allOrders = payload.orders;
    renderAdminMetrics();
    renderAdminOrders();
    setAdminStatus(showToastLikeMessage ? "Order list refreshed." : "Dashboard synced with backend.");
  } catch (error) {
    setAdminStatus("Backend not reachable. Start the server to see admin orders.");
    renderAdminMetrics();
    renderAdminOrders();
  }
}

function renderAdminMetrics() {
  const totalOrders = allOrders.length;
  const pendingOrders = allOrders.filter((order) => {
    const status = order.status || "Order Confirmed";
    return status !== "Delivered" && status !== "Cancelled";
  }).length;
  const deliveredOrders = allOrders.filter((order) => (order.status || "") === "Delivered").length;
  const revenue = allOrders.reduce((sum, order) => {
    return sum + Number(order && order.totals ? order.totals.total : 0);
  }, 0);

  setText("metricOrders", String(totalOrders));
  setText("metricPending", String(pendingOrders));
  setText("metricDelivered", String(deliveredOrders));
  setText("metricRevenue", formatCurrency(revenue));
}

function renderAdminOrders() {
  const body = document.getElementById("adminOrdersBody");
  if (!body) {
    return;
  }

  const visibleOrders = allOrders.filter(matchesSearch);

  if (visibleOrders.length === 0) {
    body.innerHTML = `<tr><td colspan="7" class="admin-empty">No matching orders found.</td></tr>`;
    return;
  }

  body.innerHTML = "";

  visibleOrders.forEach((order) => {
    const row = document.createElement("tr");
    const status = order.status || "Order Confirmed";
    const itemSummary = Array.isArray(order.items)
      ? order.items.map((item) => `${item.name} x ${item.qty}`).join(", ")
      : "-";

    row.innerHTML = `
      <td>
        <div class="admin-order-id">${escapeHtml(order.id)}</div>
        <div class="admin-subcopy">${escapeHtml(formatDateTime(order.createdAt))}</div>
      </td>
      <td>
        <div class="admin-cell-strong">${escapeHtml(order.name || "-")}</div>
        <div class="admin-subcopy">${escapeHtml(order.phone || "-")}</div>
        <div class="admin-subcopy">${escapeHtml(order.email || "-")}</div>
      </td>
      <td class="admin-items-cell">${escapeHtml(itemSummary)}</td>
      <td>
        <div class="admin-cell-strong">${formatCurrency(Number(order.totals && order.totals.total ? order.totals.total : 0))}</div>
        <div class="admin-subcopy">Shipping ${formatCurrency(Number(order.totals && order.totals.shipping ? order.totals.shipping : 0))}</div>
      </td>
      <td>${escapeHtml(order.payment || "-")}</td>
      <td></td>
      <td>
        <div class="admin-cell-strong">${escapeHtml(order.city || "-")}, ${escapeHtml(order.state || "-")}</div>
        <div class="admin-subcopy">${escapeHtml(order.address || "-")}</div>
        <div class="admin-subcopy">PIN ${escapeHtml(order.pincode || "-")}</div>
      </td>
    `;

    const statusCell = row.children[5];
    const statusWrap = document.createElement("div");
    statusWrap.className = "admin-status-wrap";
    statusWrap.innerHTML = `
      <span class="order-status-pill admin-status-pill">${escapeHtml(status)}</span>
      <select class="admin-status-select" aria-label="Update status for ${escapeHtml(order.id)}">
        ${ORDER_STATUSES.map((option) => {
          const selected = option === status ? " selected" : "";
          return `<option value="${escapeHtml(option)}"${selected}>${escapeHtml(option)}</option>`;
        }).join("")}
      </select>
      <button type="button" class="btn btn-light admin-save-btn">Save</button>
    `;

    const select = statusWrap.querySelector(".admin-status-select");
    const saveButton = statusWrap.querySelector(".admin-save-btn");

    saveButton.addEventListener("click", async () => {
      saveButton.disabled = true;
      saveButton.textContent = "Saving...";

      try {
        await updateOrderStatus(order.id, select.value);
        setAdminStatus(`Updated ${order.id} to ${select.value}.`);
        await loadAdminOrders(false);
      } catch (error) {
        setAdminStatus(error instanceof Error ? error.message : "Could not update order status.");
      } finally {
        saveButton.disabled = false;
        saveButton.textContent = "Save";
      }
    });

    statusCell.append(statusWrap);
    body.append(row);
  });
}

async function updateOrderStatus(orderId, status) {
  const response = await fetch(`${ADMIN_API_BASE}/orders/${encodeURIComponent(orderId)}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ status })
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || !payload.ok) {
    const message = payload && payload.message ? payload.message : "Could not update order status.";
    throw new Error(message);
  }

  return payload.order;
}

function matchesSearch(order) {
  if (!activeSearch) {
    return true;
  }

  const haystack = [
    order.id,
    order.name,
    order.phone,
    order.email,
    order.city,
    order.state,
    order.payment,
    order.status
  ].join(" ").toLowerCase();

  return haystack.includes(activeSearch);
}

function setAdminStatus(message) {
  const status = document.getElementById("adminStatusText");
  if (status) {
    status.textContent = message;
  }
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) {
    element.textContent = value;
  }
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(Number.isFinite(value) ? value : 0);
}

function formatDateTime(isoDate) {
  try {
    return new Date(isoDate).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch (error) {
    return isoDate || "-";
  }
}

function resolveAdminApiBase() {
  if (typeof window === "undefined" || !window.location) {
    return "http://localhost:3000/api";
  }

  if (window.location.protocol === "file:") {
    return "http://localhost:3000/api";
  }

  return `${window.location.origin}/api`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
