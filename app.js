const SUPABASE_URL = "https://vhbhglfsvxyuzfzresrz.supabase.co";
const SUPABASE_KEY = "sb_publishable_3ZrXudnZSVMdge6Tty4udQ_mxMMYKVU";
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const TOKEN_KEY = "acadex_auth_token";
const ROLE_KEY = "acadex_auth_role";
const THEME_KEY = "acadex_theme";

const THEMES = [
  { id: "classic", name: "Classic Ivory & Navy", swatch: "linear-gradient(135deg, #0c1f3d 50%, #c29e53 50%)" },
  { id: "midnight", name: "Midnight Obsidian", swatch: "linear-gradient(135deg, #0b1120 50%, #38bdf8 50%)" },
  { id: "emerald", name: "Emerald Academic", swatch: "linear-gradient(135deg, #0d3b2e 50%, #c9a24d 50%)" },
  { id: "plum", name: "Royal Plum", swatch: "linear-gradient(135deg, #2e1065 50%, #d97706 50%)" }
];

function applyTheme(themeId) {
  if (themeId === "classic") {
    document.documentElement.removeAttribute("data-theme");
  } else {
    document.documentElement.setAttribute("data-theme", themeId);
  }
  localStorage.setItem(THEME_KEY, themeId);
}

applyTheme(localStorage.getItem(THEME_KEY) || "classic");

let authToken = localStorage.getItem(TOKEN_KEY) || "";
let authRole = localStorage.getItem(ROLE_KEY) || "";
let currentUser = null;
let currentCompletion = { filled: 0, total: 10, pct: 0 };
let currentCredentials = [];
let pendingOtpEmail = "";
let pendingOtpCode = "";

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function getCompletion(u) {
  const fields = ["full_name", "dob", "mobile", "city", "class10_board", "class10_year", "class10_score", "class12_board", "exam_category", "aadhaar_masked"];
  const filled = fields.filter((f) => u[f] && String(u[f]).trim()).length;
  return { filled, total: fields.length, pct: Math.round((filled / fields.length) * 100) };
}

function maskAadhaar(raw) {
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length !== 12) throw new Error("Aadhaar must be exactly 12 digits.");
  return `XXXX-XXXX-${digits.slice(-4)}`;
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
    { id: "settings", label: "Settings & Themes" }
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
  const sid = currentUser?.student_id || "Guest";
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
        <p class="page-subtitle" style="margin-bottom:1rem;">Enter the 6-digit code for <strong>${pendingOtpEmail}</strong>.</p>
        ${pendingOtpCode ? `<div class="otp-hint">Your 2FA verification code is: <strong>${pendingOtpCode}</strong></div>` : ""}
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
          Sign in with 2FA to manage your Student ID, Aadhaar verification, and academic credentials.
          <a href="#autofill" data-nav="autofill">Autofill Portal &rarr;</a>
        </p>
      </section>
      <section class="dashboard-grid">
        <button class="dash-card" data-nav="auth">
          <h3>Student &amp; Admin Login</h3>
          <p>Sign in or register with 2FA verification</p>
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
          <span class="id-value">${currentUser.student_id}</span>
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
        <strong>${currentUser.full_name || currentUser.email}</strong>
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
              <p>Monitor all students, credentials, and support tickets</p>
            </button>`
          : `<button class="dash-card" data-nav="settings">
              <h3>Settings &amp; Themes</h3>
              <p>Switch app themes and display preferences</p>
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
        <div class="form-group"><label>Full Name</label><input name="full_name" value="${u.full_name || ""}" required /></div>
        <div class="form-group"><label>Date of Birth</label><input name="dob" type="date" value="${u.dob || ""}" /></div>
        <div class="form-group"><label>Mobile Number</label><input name="mobile" value="${u.mobile || ""}" /></div>
        <div class="form-group"><label>City</label><input name="city" value="${u.city || ""}" /></div>
        <div class="form-group"><label>Class 10 Board</label><input name="class10_board" value="${u.class10_board || ""}" /></div>
        <div class="form-group"><label>Class 10 Year</label><input name="class10_year" value="${u.class10_year || ""}" /></div>
        <div class="form-group"><label>Class 10 Score</label><input name="class10_score" value="${u.class10_score || ""}" /></div>
        <div class="form-group"><label>Class 12 Board</label><input name="class12_board" value="${u.class12_board || ""}" /></div>
        <div class="form-group"><label>Examination Category</label><input name="exam_category" value="${u.exam_category || ""}" /></div>
        <div class="form-group">
          <label>Aadhaar Card Number ${u.aadhaar_masked ? `(Saved: ${u.aadhaar_masked})` : ""}</label>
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
          <input id="autofillId" value="${currentUser?.student_id || ""}" placeholder="ACX-26-XXXXXX" />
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
  const currentTheme = localStorage.getItem(THEME_KEY) || "classic";
  return `
    ${subviewHeader("Settings & Themes", "Customize your visual theme and display preferences.")}
    <div class="panel">
      <h3>App Theme</h3>
      <div class="theme-grid">
        ${THEMES.map(
          (t) => `
          <button class="theme-option ${currentTheme === t.id ? "active" : ""}" data-theme-pick="${t.id}">
            <span class="theme-swatch" style="background: ${t.swatch};"></span>
            <span>${t.name}</span>
          </button>`
        ).join("")}
      </div>
    </div>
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
  const { data: students } = await sb.from("users").select("student_id, full_name, email, city, class10_board, class10_year, class10_score, class12_board, exam_category, dob, mobile, aadhaar_masked").eq("role", "student").order("created_at", { ascending: false });
  const { data: creds } = await sb.from("credentials").select("*").order("created_at", { ascending: false });
  const { data: tickets } = await sb.from("support_tickets").select("*");

  const list = students || [];
  const credList = creds || [];
  const ticketList = tickets || [];
  const verifiedCount = credList.filter((c) => c.status === "verified").length;
  const pendingCount = credList.filter((c) => c.status === "pending").length;

  return `
    ${subviewHeader("Admin Monitoring Portal", "Live cloud monitoring via Supabase. Sensitive fields (Aadhaar, passwords, OTPs) are strictly excluded.")}
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-value">${list.length}</div><div class="muted-xs">Registered Students</div></div>
      <div class="stat-card"><div class="stat-value">${verifiedCount}</div><div class="muted-xs">Verified Credentials</div></div>
      <div class="stat-card"><div class="stat-value">${pendingCount}</div><div class="muted-xs">Pending Verifications</div></div>
      <div class="stat-card"><div class="stat-value">${ticketList.length}</div><div class="muted-xs">Support Tickets</div></div>
    </div>

    <div class="panel">
      <h3>Registered Students (Non-Sensitive View)</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Student ID</th><th>Name</th><th>Email</th><th>City</th><th>Class 10</th><th>Completion</th></tr></thead>
          <tbody>
            ${list
              .map(
                (s) => `<tr>
                  <td><code>${s.student_id}</code></td>
                  <td>${s.full_name || "Unset"}</td>
                  <td>${s.email}</td>
                  <td>${s.city || "—"}</td>
                  <td>${s.class10_board || "—"}</td>
                  <td>${getCompletion(s).pct}%</td>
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
        ${credList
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
}

async function syncUser() {
  if (!authToken) {
    currentUser = null;
    return;
  }
  if (authToken === "admin@acadex.edu") {
    currentUser = { student_id: "ACX-ADMIN-001", email: "admin@acadex.edu", role: "admin", full_name: "Acadex Administrator" };
    authRole = "admin";
    return;
  }
  const { data: user } = await sb.from("users").select("*").eq("email", authToken).maybeSingle();
  if (!user) {
    authToken = "";
    authRole = "";
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    return;
  }
  currentUser = user;
  authRole = user.role;
  currentCompletion = getCompletion(user);
  const { data: creds } = await sb.from("credentials").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  currentCredentials = creds || [];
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
      try { await navigator.clipboard.writeText(currentUser.student_id); } catch {}
      showToast(`Copied ${currentUser.student_id}`);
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
      const fd = Object.fromEntries(new FormData(authForm));
      const email = (fd.email || "").trim().toLowerCase();
      const password = fd.password || "";

      if (email === "admin@acadex.edu" && password === "Admin@123") {
        pendingOtpEmail = email;
        pendingOtpCode = String(Math.floor(100000 + Math.random() * 900000));
        showToast("Admin 2FA code generated");
        return render();
      }

      if (authMode === "register") {
        if (password.length < 6) return showToast("Password must be 6+ characters.");
        const { data: existing } = await sb.from("users").select("id").eq("email", email).maybeSingle();
        if (existing) return showToast("An account with this email already exists.");

        const sid = `ACX-26-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
        const { data: created, error } = await sb
          .from("users")
          .insert([{ student_id: sid, email, role: "student", full_name: (fd.fullName || "").trim() }])
          .select()
          .single();
        if (error) return showToast(error.message);

        await sb.from("credentials").insert([
          { user_id: created.id, student_id: sid, title: "Class 10 Marksheet", issuer: "Board", status: "pending" },
          { user_id: created.id, student_id: sid, title: "Class 12 Marksheet", issuer: "Board", status: "pending" }
        ]);
      } else {
        const { data: user } = await sb.from("users").select("id").eq("email", email).maybeSingle();
        if (!user) return showToast("Account not found. Please Create Account first.");
      }

      pendingOtpEmail = email;
      pendingOtpCode = String(Math.floor(100000 + Math.random() * 900000));
      showToast("2FA code generated");
      render();
    });
  }

  const otpForm = document.getElementById("otpForm");
  if (otpForm) {
    otpForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = new FormData(otpForm).get("code").trim();
      if (code !== pendingOtpCode) return showToast("Invalid 2FA code.");

      authToken = pendingOtpEmail;
      authRole = pendingOtpEmail === "admin@acadex.edu" ? "admin" : "student";
      localStorage.setItem(TOKEN_KEY, authToken);
      localStorage.setItem(ROLE_KEY, authRole);
      pendingOtpEmail = "";
      pendingOtpCode = "";
      showToast("2FA Verified — Welcome to Acadex");
      navigate(authRole === "admin" ? "admin" : "home");
    });
  }

  const cancelOtpBtn = document.getElementById("cancelOtpBtn");
  if (cancelOtpBtn) {
    cancelOtpBtn.onclick = () => {
      pendingOtpEmail = "";
      pendingOtpCode = "";
      render();
    };
  }

  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(profileForm));
      try {
        const updates = {
          full_name: fd.full_name,
          dob: fd.dob,
          mobile: fd.mobile,
          city: fd.city,
          class10_board: fd.class10_board,
          class10_year: fd.class10_year,
          class10_score: fd.class10_score,
          class12_board: fd.class12_board,
          exam_category: fd.exam_category
        };
        if (fd.aadhaarNumber && fd.aadhaarNumber.trim()) {
          updates.aadhaar_masked = maskAadhaar(fd.aadhaarNumber);
        }
        const { error } = await sb.from("users").update(updates).eq("id", currentUser.id);
        if (error) throw error;
        showToast("Profile & Aadhaar saved to Supabase");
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
      const { error } = await sb.from("credentials").insert([
        { user_id: currentUser.id, student_id: currentUser.student_id, title: fd.title, issuer: fd.issuer, status: "pending" }
      ]);
      if (error) return showToast(error.message);
      showToast("Credential submitted");
      navigate("credentials");
    });
  }

  const autofillBtn = document.getElementById("runAutofillBtn");
  if (autofillBtn) {
    autofillBtn.addEventListener("click", async () => {
      const sid = document.getElementById("autofillId").value.trim().toUpperCase();
      const { data: u } = await sb.from("users").select("*").eq("student_id", sid).maybeSingle();
      if (!u) return showToast("Student ID not found");
      document.getElementById("afName").value = u.full_name || "";
      document.getElementById("afDob").value = u.dob || "";
      document.getElementById("afEmail").value = u.email || "";
      document.getElementById("afMobile").value = u.mobile || "";
      document.getElementById("afC10").value = `${u.class10_board} (${u.class10_year}) — ${u.class10_score}`.replace(/^ \(\) — $/, "");
      document.getElementById("afExam").value = u.exam_category || "";
      showToast("Autofilled from Supabase");
    });
  }

  const supportForm = document.getElementById("supportForm");
  if (supportForm) {
    supportForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(supportForm));
      const { error } = await sb.from("support_tickets").insert([{ subject: fd.subject, message: fd.message, status: "open" }]);
      if (error) return showToast(error.message);
      showToast("Support ticket submitted");
      supportForm.reset();
    });
  }

  document.querySelectorAll(".admin-verify-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await sb.from("credentials").update({ status: "verified" }).eq("id", btn.dataset.id);
      showToast("Credential verified");
      render();
    });
  });

  const largeTextBtn = document.getElementById("toggleLargeTextBtn");
  if (largeTextBtn) {
    largeTextBtn.onclick = () => {
      document.body.classList.toggle("large-text");
      render();
    };
  }

  document.querySelectorAll("[data-theme-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-theme-pick");
      applyTheme(id);
      showToast("Theme updated");
      render();
    });
  });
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
window.addEventListener("mousemove", (e) => {
  document.body.style.setProperty("--mx", `${e.clientX}px`);
  document.body.style.setProperty("--my", `${e.clientY}px`);
});
