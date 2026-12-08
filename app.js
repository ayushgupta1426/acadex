const TOKEN_KEY = "acadex_auth_token";
const ROLE_KEY = "acadex_auth_role";

let authToken = localStorage.getItem(TOKEN_KEY) || "";
let authRole = localStorage.getItem(ROLE_KEY) || "";
let currentUser = null;
let currentCompletion = { filled: 0, total: 10, pct: 0 };
let currentCredentials = [];
let pendingOtpEmail = "";
let devOtpHint = "";

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

function navigate(route) {
  window.location.hash = `#${route}`;
}

function getCurrentRoute() {
  const hash = window.location.hash.replace("#", "").trim();
  const valid = ["home", "auth", "profile", "add", "credentials", "autofill", "settings", "help", "admin"];
  return valid.includes(hash) ? hash : "home";
}

function updateTopAuthButton() {
  const btn = document.getElementById("authTopBtn");
  if (!btn) return;
  if (authToken) {
    btn.textContent = "Sign Out";
    btn.onclick = () => {
      authToken = "";
      authRole = "";
      currentUser = null;
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(ROLE_KEY);
      showToast("Signed out");
      navigate("auth");
      render();
    };
  } else {
    btn.textContent = "Sign In";
    btn.onclick = () => navigate("auth");
  }
}

function renderDrawer(activeRoute) {
  const nav = document.getElementById("drawerNav");
  const items = [
    { id: "home", label: "Home" },
    { id: "profile", label: "Profile & Aadhaar" },
    { id: "add", label: "Add Credential" },
    { id: "credentials", label: "Verified Credentials" },
    { id: "autofill", label: "Application Autofill" },
    { id: "help", label: "Helpline & Support" },
    { id: "settings", label: "Settings" }
  ];
  if (authRole === "admin") items.push({ id: "admin", label: "Admin Portal" });
  if (!authToken) items.push({ id: "auth", label: "Sign In / Register" });

  nav.innerHTML = items
    .map(
      (item) => `<a href="#${item.id}" class="drawer-link ${activeRoute === item.id ? "active" : ""}" data-nav="${item.id}">
        <span>${item.label}</span>
      </a>`
    )
    .join("");
}

function subviewHeader(title, subtitle) {
  const sid = currentUser?.studentId || "Guest";
  return `
    <div class="subview-header">
      <a href="#home" class="back-link" data-nav="home">&larr; Back to home</a>
      <span class="pill-badge">ID: ${sid}</span>
    </div>
    <h1 class="page-title">${title}</h1>
    <p class="page-subtitle">${subtitle}</p>
  `;
}

function renderAuth() {
  if (pendingOtpEmail) {
    return `
      <div class="auth-card">
        <h2 class="page-title" style="font-size:1.5rem;">Email 2FA Verification</h2>
        <p class="page-subtitle" style="margin-bottom:1rem;">Enter the 6-digit code sent to <strong>${pendingOtpEmail}</strong>.</p>
        ${devOtpHint ? `<div class="otp-hint">Local SMTP not configured &mdash; your 2FA code is: <strong>${devOtpHint}</strong></div>` : ""}
        <form id="otpForm" class="item-list">
          <div class="form-group">
            <label for="otpCode">6-Digit Verification Code</label>
            <input id="otpCode" name="code" maxlength="6" placeholder="123456" required />
          </div>
          <button type="submit" class="btn btn-blue">Verify &amp; Continue</button>
          <button type="button" class="btn btn-outline" id="cancelOtpBtn">Use another email</button>
        </form>
      </div>
    `;
  }

  return `
    <div class="auth-card">
      <div class="auth-tabs">
        <button class="auth-tab active" id="tabLogin">Sign In</button>
        <button class="auth-tab" id="tabRegister">Create Account</button>
      </div>
      <form id="authForm" class="item-list">
        <div class="form-group" id="nameGroup" style="display:none;">
          <label for="authName">Full Name</label>
          <input id="authName" name="fullName" placeholder="Aarav Sharma" />
        </div>
        <div class="form-group">
          <label for="authEmail">Email Address</label>
          <input id="authEmail" name="email" type="email" placeholder="student@example.edu" required />
        </div>
        <div class="form-group">
          <label for="authPassword">Password</label>
          <input id="authPassword" name="password" type="password" placeholder="Minimum 6 characters" required />
        </div>
        <button type="submit" class="btn btn-navy" id="authSubmitBtn">Continue with Email 2FA</button>
      </form>
      <p class="muted-xs" style="margin-top:1rem;text-align:center;">
        Protected by Email Two-Factor Authentication.
      </p>
    </div>
  `;
}

function renderHome() {
  if (!authToken || !currentUser) {
    return `
      <section class="hero-section">
        <div class="id-pill-card">
          <div class="id-pill-left">
            <span class="id-label">Unified Academic Identity</span>
            <span class="id-value">Connect. Verify. Apply.</span>
          </div>
          <button class="btn btn-navy" data-nav="auth">Sign In</button>
        </div>
        <p class="hero-caption">
          Sign in with Email 2FA to manage your Student ID, Aadhaar verification, and academic credentials.
          <a href="#autofill" data-nav="autofill">Autofill Portal &rarr;</a>
        </p>
      </section>
      <section class="dashboard-grid">
        <button class="dash-card" data-nav="auth">
          <h3>Student Login</h3>
          <p>Sign in or register with Email 2FA verification</p>
        </button>
        <button class="dash-card" data-nav="autofill">
          <h3>Application Autofill</h3>
          <p>Retrieve verified student details using a Student ID</p>
        </button>
        <button class="dash-card" data-nav="help">
          <h3>Helpline &amp; Support</h3>
          <p>Submit a support request or view guides</p>
        </button>
      </section>
    `;
  }

  return `
    <section class="hero-section">
      <div class="id-pill-card">
        <div class="id-pill-left">
          <span class="id-label">Your Student ID</span>
          <span class="id-value">${currentUser.studentId}</span>
        </div>
        <button class="btn btn-navy" id="copyIdBtn">Copy ID</button>
      </div>
      <p class="hero-caption">
        Use this ID to retrieve your saved details in compatible application forms.
        <a href="#autofill" data-nav="autofill">Open Autofill Portal &rarr;</a>
      </p>
    </section>

    <section class="completion-strip">
      <div class="completion-info">
        <strong>${currentUser.fullName || currentUser.email}</strong>
        <span class="muted-xs">&bull; Profile ${currentCompletion.pct}% complete (${currentCompletion.filled}/${currentCompletion.total} fields)</span>
      </div>
      <div class="completion-bar-wrap">
        <div class="completion-bar-fill" style="width: ${currentCompletion.pct}%"></div>
      </div>
    </section>

    <section class="dashboard-grid">
      <button class="dash-card" data-nav="profile">
        <h3>Profile &amp; Aadhaar</h3>
        <p>Manage personal, academic, and Aadhaar identity details</p>
      </button>
      <button class="dash-card" data-nav="add">
        <h3>Add Credential</h3>
        <p>Submit board marksheets or exam scorecards</p>
      </button>
      <button class="dash-card" data-nav="credentials">
        <h3>Verified Credentials</h3>
        <p>${currentCredentials.length} documents tracked in your vault</p>
      </button>
      <button class="dash-card" data-nav="autofill">
        <h3>Application Autofill</h3>
        <p>Populate application forms with your Student ID</p>
      </button>
      <button class="dash-card" data-nav="help">
        <h3>Helpline</h3>
        <p>Submit a support ticket to the Acadex team</p>
      </button>
      ${
        authRole === "admin"
          ? `<button class="dash-card" data-nav="admin">
              <h3>Admin Portal</h3>
              <p>Monitor students, credentials, and audit logs</p>
            </button>`
          : `<button class="dash-card" data-nav="settings">
              <h3>Settings</h3>
              <p>Display preferences and account controls</p>
            </button>`
      }
    </section>
  `;
}

function renderProfile() {
  if (!currentUser) return renderAuth();
  const u = currentUser;
  return `
    ${subviewHeader("Profile & Aadhaar Identity", "Update your personal, academic, and Aadhaar card details.")}
    <form class="panel" id="profileForm">
      <div class="form-grid">
        <div class="form-group"><label>Full Name</label><input name="fullName" value="${u.fullName || ""}" required /></div>
        <div class="form-group"><label>Date of Birth</label><input name="dob" type="date" value="${u.dob || ""}" /></div>
        <div class="form-group"><label>Mobile Number</label><input name="mobile" value="${u.mobile || ""}" /></div>
        <div class="form-group"><label>City</label><input name="city" value="${u.city || ""}" /></div>
        <div class="form-group"><label>Class 10 Board</label><input name="class10Board" value="${u.class10Board || ""}" /></div>
        <div class="form-group"><label>Class 10 Year</label><input name="class10Year" value="${u.class10Year || ""}" /></div>
        <div class="form-group"><label>Class 10 Score</label><input name="class10Score" value="${u.class10Score || ""}" /></div>
        <div class="form-group"><label>Class 12 Board</label><input name="class12Board" value="${u.class12Board || ""}" /></div>
        <div class="form-group"><label>Examination Category</label><input name="examCategory" value="${u.examCategory || ""}" /></div>
        <div class="form-group">
          <label>Aadhaar Card Number ${u.aadhaarMasked ? `(Saved: ${u.aadhaarMasked})` : ""}</label>
          <input name="aadhaarNumber" maxlength="14" placeholder="Enter 12-digit Aadhaar to update" />
        </div>
      </div>
      <div style="margin-top:1.25rem;display:flex;gap:0.75rem;">
        <button type="submit" class="btn btn-blue">Save Profile</button>
      </div>
    </form>
  `;
}

function renderAddCredential() {
  if (!currentUser) return renderAuth();
  return `
    ${subviewHeader("Add Credential", "Submit a new academic document for verification.")}
    <form class="panel" id="addCredForm">
      <div class="form-grid">
        <div class="form-group"><label>Document Title</label><input name="title" placeholder="e.g., JEE Main Scorecard" required /></div>
        <div class="form-group"><label>Issuing Authority</label><input name="issuer" placeholder="e.g., NTA" required /></div>
      </div>
      <div style="margin-top:1.25rem;"><button type="submit" class="btn btn-blue">Submit Credential</button></div>
    </form>
  `;
}

function renderCredentials() {
  if (!currentUser) return renderAuth();
  return `
    ${subviewHeader("Verified Credentials", "Your submitted academic documents and verification status.")}
    <div class="panel item-list">
      ${
        currentCredentials.length
          ? currentCredentials
              .map(
                (c) => `
              <div class="list-row">
                <div><strong>${c.title}</strong><div class="muted-xs">${c.issuer}</div></div>
                <span class="status-pill ${c.status === "verified" ? "status-verified" : "status-pending"}">${c.status}</span>
              </div>`
              )
              .join("")
          : `<p class="muted-xs">No credentials added yet.</p>`
      }
    </div>
  `;
}

function renderAutofill() {
  return `
    ${subviewHeader("Application Autofill", "Retrieve verified student details using an Acadex Student ID.")}
    <div class="panel">
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:flex-end;margin-bottom:1.25rem;">
        <div class="form-group" style="flex:1;min-width:220px;">
          <label for="autofillId">Student ID</label>
          <input id="autofillId" value="${currentUser?.studentId || ""}" placeholder="ACX-26-XXXXXX" />
        </div>
        <button class="btn btn-blue" id="runAutofillBtn">Retrieve &amp; Autofill</button>
      </div>
      <div class="form-grid">
        <div class="form-group"><label>Full Name</label><input id="afName" readonly /></div>
        <div class="form-group"><label>Date of Birth</label><input id="afDob" readonly /></div>
        <div class="form-group"><label>Email</label><input id="afEmail" readonly /></div>
        <div class="form-group"><label>Mobile</label><input id="afMobile" readonly /></div>
        <div class="form-group"><label>Class 10 Details</label><input id="afC10" readonly /></div>
        <div class="form-group"><label>Examination Category</label><input id="afExam" readonly /></div>
      </div>
    </div>
  `;
}

function renderHelp() {
  return `
    ${subviewHeader("Helpline & Support", "Submit a support ticket to the Acadex team.")}
    <form class="panel" id="supportForm">
      <div class="form-grid">
        <div class="form-group full"><label>Subject</label><input name="subject" required /></div>
        <div class="form-group full"><label>Message</label><textarea name="message" rows="4" required></textarea></div>
      </div>
      <div style="margin-top:1rem;"><button type="submit" class="btn btn-blue">Submit Ticket</button></div>
    </form>
  `;
}

function renderSettings() {
  const isLarge = document.body.classList.contains("large-text");
  return `
    ${subviewHeader("Settings", "Customize your display preferences.")}
    <div class="panel">
      <div class="list-row">
        <div><strong>Large Text Mode</strong><div class="muted-xs">Increase base font size</div></div>
        <button class="btn btn-outline btn-sm" id="toggleLargeTextBtn">${isLarge ? "On" : "Off"}</button>
      </div>
    </div>
  `;
}

async function renderAdmin() {
  if (authRole !== "admin") return `<div class="panel"><p>Admin access required.</p></div>`;
  try {
    const data = await api("/api/admin/overview");
    return `
      ${subviewHeader("Admin Monitoring Portal", "System-wide monitoring. Sensitive fields (Aadhaar, passwords, OTPs) are strictly excluded.")}
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-value">${data.stats.totalStudents}</div><div class="muted-xs">Registered Students</div></div>
        <div class="stat-card"><div class="stat-value">${data.stats.verifiedCredentials}</div><div class="muted-xs">Verified Credentials</div></div>
        <div class="stat-card"><div class="stat-value">${data.stats.pendingCredentials}</div><div class="muted-xs">Pending Verifications</div></div>
        <div class="stat-card"><div class="stat-value">${data.stats.openTickets}</div><div class="muted-xs">Open Support Tickets</div></div>
      </div>

      <div class="panel">
        <h3>Registered Students (Non-Sensitive View)</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Student ID</th><th>Name</th><th>Email</th><th>City</th><th>Class 10</th><th>Completion</th></tr></thead>
            <tbody>
              ${data.students
                .map(
                  (s) => `<tr>
                    <td><code>${s.studentId}</code></td>
                    <td>${s.fullName}</td>
                    <td>${s.email}</td>
                    <td>${s.city}</td>
                    <td>${s.class10Board}</td>
                    <td>${s.completion}%</td>
                  </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <h3>Credential Verification Queue</h3>
        <div class="item-list">
          ${data.credentials
            .map(
              (c) => `<div class="list-row">
                <div><strong>${c.title}</strong> (${c.issuer}) &mdash; <span class="muted-xs">${c.student_id}</span></div>
                <div class="row-actions">
                  <span class="status-pill ${c.status === "verified" ? "status-verified" : "status-pending"}">${c.status}</span>
                  ${c.status !== "verified" ? `<button class="btn btn-blue btn-sm admin-verify-btn" data-id="${c.id}">Verify</button>` : ""}
                </div>
              </div>`
            )
            .join("")}
        </div>
      </div>
    `;
  } catch (err) {
    return `<div class="panel"><p>${err.message}</p></div>`;
  }
}

async function syncUser() {
  if (!authToken) return;
  try {
    const data = await api("/api/me");
    currentUser = data.user;
    currentCompletion = data.completion;
    currentCredentials = data.credentials;
    authRole = data.user.role;
  } catch {
    authToken = "";
    authRole = "";
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
  }
}

async function render() {
  await syncUser();
  updateTopAuthButton();
  const route = getCurrentRoute();
  renderDrawer(route);

  const app = document.getElementById("app");
  if (route === "admin") {
    app.innerHTML = await renderAdmin();
  } else {
    const views = {
      home: renderHome,
      auth: renderAuth,
      profile: renderProfile,
      add: renderAddCredential,
      credentials: renderCredentials,
      autofill: renderAutofill,
      help: renderHelp,
      settings: renderSettings
    };
    app.innerHTML = (views[route] || renderHome)();
  }
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      closeDrawer();
      navigate(el.getAttribute("data-nav"));
    });
  });

  const copyBtn = document.getElementById("copyIdBtn");
  if (copyBtn && currentUser) {
    copyBtn.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(currentUser.studentId); } catch {}
      showToast(`Copied ${currentUser.studentId}`);
    });
  }

  let authMode = "login";
  const tabLogin = document.getElementById("tabLogin");
  const tabRegister = document.getElementById("tabRegister");
  const nameGroup = document.getElementById("nameGroup");
  if (tabLogin && tabRegister) {
    tabLogin.onclick = () => {
      authMode = "login";
      tabLogin.classList.add("active");
      tabRegister.classList.remove("active");
      nameGroup.style.display = "none";
    };
    tabRegister.onclick = () => {
      authMode = "register";
      tabRegister.classList.add("active");
      tabLogin.classList.remove("active");
      nameGroup.style.display = "flex";
    };
  }

  const authForm = document.getElementById("authForm");
  if (authForm) {
    authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(authForm);
      try {
        const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
        const res = await api(endpoint, { method: "POST", body: JSON.stringify(Object.fromEntries(fd)) });
        pendingOtpEmail = res.email;
        devOtpHint = res.devOtpHint || "";
        showToast(res.message);
        render();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  const otpForm = document.getElementById("otpForm");
  if (otpForm) {
    otpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = new FormData(otpForm).get("code");
      try {
        const res = await api("/api/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({ email: pendingOtpEmail, code })
        });
        authToken = res.token;
        authRole = res.role;
        localStorage.setItem(TOKEN_KEY, authToken);
        localStorage.setItem(ROLE_KEY, authRole);
        pendingOtpEmail = "";
        devOtpHint = "";
        showToast("2FA Verified — Welcome to Acadex");
        navigate(authRole === "admin" ? "admin" : "home");
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  const cancelOtpBtn = document.getElementById("cancelOtpBtn");
  if (cancelOtpBtn) {
    cancelOtpBtn.onclick = () => {
      pendingOtpEmail = "";
      devOtpHint = "";
      render();
    };
  }

  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(profileForm));
      try {
        await api("/api/me/profile", { method: "PUT", body: JSON.stringify(fd) });
        showToast("Profile & Aadhaar updated");
        render();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  const addCredForm = document.getElementById("addCredForm");
  if (addCredForm) {
    addCredForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(addCredForm));
      try {
        await api("/api/me/credentials", { method: "POST", body: JSON.stringify(fd) });
        showToast("Credential submitted");
        navigate("credentials");
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  const autofillBtn = document.getElementById("runAutofillBtn");
  if (autofillBtn) {
    autofillBtn.addEventListener("click", async () => {
      const sid = document.getElementById("autofillId").value.trim();
      try {
        const d = await api(`/api/autofill?studentId=${encodeURIComponent(sid)}`);
        document.getElementById("afName").value = d.fullName || "";
        document.getElementById("afDob").value = d.dob || "";
        document.getElementById("afEmail").value = d.email || "";
        document.getElementById("afMobile").value = d.mobile || "";
        document.getElementById("afC10").value = d.class10 || "";
        document.getElementById("afExam").value = d.examCategory || "";
        showToast("Autofilled from Acadex");
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  const supportForm = document.getElementById("supportForm");
  if (supportForm) {
    supportForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/support", { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(supportForm))) });
        showToast("Support ticket submitted");
        supportForm.reset();
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  document.querySelectorAll(".admin-verify-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await api("/api/admin/credentials/verify", {
          method: "POST",
          body: JSON.stringify({ credentialId: Number(btn.dataset.id) })
        });
        showToast("Credential verified");
        render();
      } catch (err) {
        showToast(err.message);
      }
    });
  });

  const largeTextBtn = document.getElementById("toggleLargeTextBtn");
  if (largeTextBtn) {
    largeTextBtn.onclick = () => {
      document.body.classList.toggle("large-text");
      render();
    };
  }
}

const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("drawerBackdrop");
const menuToggle = document.getElementById("menuToggle");
const drawerClose = document.getElementById("drawerClose");
function openDrawer() { drawer.classList.add("open"); backdrop.classList.add("open"); }
function closeDrawer() { drawer.classList.remove("open"); backdrop.classList.remove("open"); }
menuToggle.addEventListener("click", openDrawer);
drawerClose.addEventListener("click", closeDrawer);
backdrop.addEventListener("click", closeDrawer);
window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", render);
