async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    credentials: "same-origin",
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    const err = new Error(data.error || data.result?.msg || `请求失败 (${res.status})`);
    err.data = data;
    throw err;
  }
  return data;
}

function $(sel, root = document) {
  return root.querySelector(sel);
}

function toast(message, isError = false) {
  let el = $(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.style.borderColor = isError ? "rgba(239,125,106,.5)" : "rgba(127,214,165,.4)";
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2800);
}

async function ensureLogin() {
  try {
    return await api("/api/me");
  } catch {
    location.href = "/login.html";
    return null;
  }
}

async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  location.href = "/login.html";
}

function setActiveNav() {
  const page = location.pathname.split("/").pop();
  document.querySelectorAll(".nav a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("href") === `/${page}`);
  });
}

window.JM = { api, $, toast, ensureLogin, logout, setActiveNav };
