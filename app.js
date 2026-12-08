const STORAGE_KEY = "acadex_demo_state_v2";

const DEFAULT_STATE = {
  studentId: "ACX-26-TCTH7",
  profile: {
    fullName: "Aarav Sharma",
    dob: "2008-05-14",
    email: "aarav.sharma@example.edu",
    mobile: "+91 98765 43210",
    city: "Bengaluru",
    class10Board: "CBSE",
    class10Year: "2024",
    class10Score: "94.6%",
    class12Board: "CBSE",
    class12Year: "2026",
    class12Score: "Pending",
    examCategory: "Engineering & Sciences (JEE / CUET)"
  },
  credentials: [
    { id: "c10", title: "Class 10 Marksheet", issuer: "CBSE Board", status: "verified" },
    { id: "c12", title: "Class 12 Marksheet", issuer: "CBSE Board", status: "pending" },
    { id: "slc", title: "School Leaving Certificate", issuer: "National Public School", status: "verified" },
    { id: "exam", title: "Entrance Exam Scorecard", issuer: "NTA Testing Agency", status: "missing" },
    { id: "he", title: "Higher Education Transcript", issuer: "University Portal", status: "missing" }
  ],
  updates: [
    {
      id: "u1",
      title: "Class 12 Board Verification Window Open",
      detail: "Link your provisional roll number to auto-sync results once declared.",
      date: "Today",
      unread: true
    },
    {
      id: "u2",
      title: "CUET & JEE Application Autofill Ready",
      detail: "Your Student ID ACX-26-TCTH7 is compatible with 14 partner portals.",
      date: "2 days ago",
      unread: true
    },
    {
      id: "u3",
      title: "School Leaving Certificate Verified",
      detail: "Cryptographic hash matched with issuing institution.",
      date: "5 days ago",
      unread: true
    }
  ],
  recommendations: [
    {
      id: "r1",
      title: "National Science & Tech Merit Scholarship",
      category: "Scholarship",
      level: "Class 12",
      deadline: "30 Dec 2026",
      match: "96% Match"
    },
    {
      id: "r2",
      title: "B.Tech Computer Science — Early Action",
      category: "Admissions",
      level: "Undergraduate",
      deadline: "15 Jan 2027",
      match: "92% Match"
    },
    {
      id: "r3",
      title: "Young Researchers Summer Fellowship",
      category: "Fellowship",
      level: "Class 12",
      deadline: "10 Feb 2027",
      match: "88% Match"
    },
    {
      id: "r4",
      title: "CUET Central University Common Portal",
      category: "Admissions",
      level: "Undergraduate",
      deadline: "25 Feb 2027",
      match: "95% Match"
    }
  ],
  settings: {
    notifications: true,
    largeText: false
  }
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

let state = loadState();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function getCompletionStats() {
  const fields = Object.values(state.profile);
  const filled = fields.filter((v) => v && String(v).trim() !== "").length;
  const pct = Math.round((filled / fields.length) * 100);
  const verifiedCount = state.credentials.filter((c) => c.status === "verified").length;
  return { filled, total: fields.length, pct, verifiedCount };
}

function getUnreadCount() {
  return state.updates.filter((u) => u.unread).length;
}

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "overview", label: "Overview" },
  { id: "profile", label: "Profile" },
  { id: "add", label: "Add Section" },
  { id: "credentials", label: "Verified Credentials" },
  { id: "updates", label: "Updates" },
  { id: "recs", label: "Recommendations" },
  { id: "autofill", label: "Application Autofill" },
  { id: "settings", label: "Settings" },
  { id: "help", label: "Helpline" },
  { id: "security", label: "Security & Trust" }
];

const ICONS = {
  profile: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  add: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  updates: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  recs: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  credentials: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  help: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
};

function navigate(route) {
  window.location.hash = `#${route}`;
}

function getCurrentRoute() {
  const hash = window.location.hash.replace("#", "").trim();
  return NAV_ITEMS.some((n) => n.id === hash) ? hash : "home";
}

function renderDrawer(activeRoute) {
  const nav = document.getElementById("drawerNav");
  const unread = getUnreadCount();
  nav.innerHTML = NAV_ITEMS.map((item) => {
    const badge = item.id === "updates" && unread > 0 ? `<span class="pill-badge">${unread}</span>` : "";
    return `<a href="#${item.id}" class="drawer-link ${activeRoute === item.id ? "active" : ""}" data-nav="${item.id}">
      <span>${item.label}</span>
      ${badge}
    </a>`;
  }).join("");
}

function subviewHeader(title, subtitle) {
  return `
    <div class="subview-header">
      <a href="#home" class="back-link" data-nav="home">&larr; Back to home</a>
      <span class="pill-badge">ID: ${state.studentId}</span>
    </div>
    <h1 class="page-title">${title}</h1>
    <p class="page-subtitle">${subtitle}</p>
  `;
}

function renderHome() {
  const { pct, filled, total } = getCompletionStats();
  const unread = getUnreadCount();

  return `
    <section class="hero-section">
      <div class="id-pill-card">
        <div class="id-pill-left">
          <span class="id-label">Your Student ID</span>
          <span class="id-value">${state.studentId}</span>
        </div>
        <button class="btn btn-navy" id="copyIdBtn">Copy ID</button>
      </div>
      <p class="hero-caption">
        Use this ID to retrieve your saved details in compatible application forms.
        <a href="#autofill" data-nav="autofill">Try the autofill demo &rarr;</a>
      </p>
    </section>

    <section class="completion-strip">
      <div class="completion-info">
        <strong>${state.profile.fullName || "Student"}</strong>
        <span class="muted-xs">&bull; Profile ${pct}% complete (${filled}/${total} fields)</span>
      </div>
      <div class="completion-bar-wrap" aria-label="Profile completion">
        <div class="completion-bar-fill" style="width: ${pct}%"></div>
      </div>
    </section>

    <section class="dashboard-grid">
      <button class="dash-card" data-nav="profile">
        <span class="card-icon">${ICONS.profile}</span>
        <h3>Profile</h3>
        <p>View and edit your personal and academic details</p>
      </button>

      <button class="dash-card" data-nav="add">
        <span class="card-icon">${ICONS.add}</span>
        <h3>Add Section</h3>
        <p>Add academic details and documents</p>
      </button>

      <button class="dash-card" data-nav="updates">
        ${unread > 0 ? `<span class="unread-badge">${unread}</span>` : ""}
        <span class="card-icon">${ICONS.updates}</span>
        <h3>Updates</h3>
        <p>Notifications and reminders</p>
      </button>

      <button class="dash-card" data-nav="recs">
        <span class="card-icon">${ICONS.recs}</span>
        <h3>Recommendation</h3>
        <p>Sample academic opportunities</p>
      </button>

      <button class="dash-card" data-nav="credentials">
        <span class="card-icon">${ICONS.credentials}</span>
        <h3>Verified Credential</h3>
        <p>Your documents and their status</p>
      </button>

      <button class="dash-card" data-nav="help">
        <span class="card-icon">${ICONS.help}</span>
        <h3>Helpline</h3>
        <p>Guides, FAQs and support</p>
      </button>
    </section>
  `;
}

function renderProfile() {
  const p = state.profile;
  return `
    ${subviewHeader("Student Profile", "Manage your personal identity and academic records stored locally.")}
    <form class="panel" id="profileForm">
      <div class="form-grid">
        <div class="form-group">
          <label for="fullName">Full Name</label>
          <input id="fullName" name="fullName" value="${p.fullName}" required />
        </div>
        <div class="form-group">
          <label for="dob">Date of Birth</label>
          <input id="dob" name="dob" type="date" value="${p.dob}" />
        </div>
        <div class="form-group">
          <label for="email">Email Address</label>
          <input id="email" name="email" type="email" value="${p.email}" />
        </div>
        <div class="form-group">
          <label for="mobile">Mobile Number</label>
          <input id="mobile" name="mobile" value="${p.mobile}" />
        </div>
        <div class="form-group">
          <label for="class10Board">Class 10 Board</label>
          <input id="class10Board" name="class10Board" value="${p.class10Board}" />
        </div>
        <div class="form-group">
          <label for="class10Score">Class 10 Score</label>
          <input id="class10Score" name="class10Score" value="${p.class10Score}" />
        </div>
        <div class="form-group">
          <label for="class12Board">Class 12 Board</label>
          <input id="class12Board" name="class12Board" value="${p.class12Board}" />
        </div>
        <div class="form-group">
          <label for="examCategory">Examination Category</label>
          <input id="examCategory" name="examCategory" value="${p.examCategory}" />
        </div>
      </div>
      <div style="margin-top: 1.25rem; display: flex; gap: 0.75rem;">
        <button type="submit" class="btn btn-blue">Save Profile</button>
        <button type="button" class="btn btn-outline" data-nav="autofill">Test Autofill</button>
      </div>
    </form>
  `;
}

function renderAddSection() {
  return `
    ${subviewHeader("Add Academic Section", "Add a new examination, board record, or institutional document.")}
    <form class="panel" id="addSectionForm">
      <div class="form-grid">
        <div class="form-group">
          <label for="secTitle">Document / Section Title</label>
          <input id="secTitle" name="title" placeholder="e.g., JEE Main Session 1 Scorecard" required />
        </div>
        <div class="form-group">
          <label for="secIssuer">Issuing Authority</label>
          <input id="secIssuer" name="issuer" placeholder="e.g., National Testing Agency" required />
        </div>
      </div>
      <div style="margin-top: 1.25rem;">
        <button type="submit" class="btn btn-blue">Add to Credentials</button>
      </div>
    </form>
  `;
}

function renderCredentials() {
  return `
    ${subviewHeader("Verified Credentials", "Track your academic documents and simulated verification status.")}
    <div class="panel item-list">
      ${state.credentials
        .map((c) => {
          const badgeClass =
            c.status === "verified" ? "status-verified" : c.status === "pending" ? "status-pending" : "status-missing";
          const label = c.status === "verified" ? "Verified" : c.status === "pending" ? "Pending" : "Not Uploaded";
          return `
            <div class="list-row">
              <div>
                <strong>${c.title}</strong>
                <div class="muted-xs">${c.issuer}</div>
              </div>
              <div class="row-actions">
                <span class="status-pill ${badgeClass}">${label}</span>
                ${
                  c.status !== "verified"
                    ? `<button class="btn btn-outline btn-sm verify-btn" data-id="${c.id}">Simulate Verify</button>`
                    : ""
                }
              </div>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function renderUpdates() {
  return `
    ${subviewHeader("Updates & Reminders", "Stay on top of verification windows and application deadlines.")}
    <div style="margin-bottom: 1rem;">
      <button class="btn btn-outline btn-sm" id="markAllReadBtn">Mark all as read</button>
    </div>
    <div class="panel item-list">
      ${state.updates
        .map(
          (u) => `
          <div class="list-row ${u.unread ? "unread" : ""}">
            <div>
              <strong>${u.title}</strong>
              <div class="muted-xs">${u.date} &bull; ${u.detail}</div>
            </div>
            <div class="row-actions">
              ${
                u.unread
                  ? `<button class="btn btn-outline btn-sm read-btn" data-id="${u.id}">Mark read</button>`
                  : `<span class="muted-xs">Read</span>`
              }
            </div>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

function renderRecommendations(filterCat = "All") {
  const filtered =
    filterCat === "All" ? state.recommendations : state.recommendations.filter((r) => r.category === filterCat);

  return `
    ${subviewHeader("Recommendations", "Sample academic opportunities matched to your profile.")}
    <div style="display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem;">
      ${["All", "Scholarship", "Admissions", "Fellowship"]
        .map(
          (cat) =>
            `<button class="btn btn-sm ${filterCat === cat ? "btn-navy" : "btn-outline"} rec-filter" data-cat="${cat}">${cat}</button>`
        )
        .join("")}
    </div>
    <div class="panel item-list">
      ${filtered
        .map(
          (r) => `
          <div class="list-row">
            <div>
              <strong>${r.title}</strong>
              <div class="muted-xs">${r.category} &bull; ${r.level} &bull; Deadline: ${r.deadline}</div>
            </div>
            <div class="row-actions">
              <span class="status-pill status-verified">${r.match}</span>
              <button class="btn btn-blue btn-sm" data-nav="autofill">Apply</button>
            </div>
          </div>
        `
        )
        .join("")}
    </div>
  `;
}

function renderAutofill() {
  return `
    ${subviewHeader("Application Autofill Demo", "Retrieve your saved Acadex profile using your Student ID.")}
    <div class="panel">
      <div style="display: flex; gap: 0.75rem; flex-wrap: wrap; align-items: flex-end; margin-bottom: 1.25rem;">
        <div class="form-group" style="flex: 1; min-width: 220px;">
          <label for="autofillId">Enter Student ID</label>
          <input id="autofillId" value="${state.studentId}" />
        </div>
        <button class="btn btn-blue" id="runAutofillBtn">Retrieve & Autofill</button>
      </div>
      <div class="form-grid" id="autofillFields">
        <div class="form-group"><label>Full Name</label><input id="afName" placeholder="Waiting for autofill..." /></div>
        <div class="form-group"><label>Date of Birth</label><input id="afDob" placeholder="Waiting for autofill..." /></div>
        <div class="form-group"><label>Email</label><input id="afEmail" placeholder="Waiting for autofill..." /></div>
        <div class="form-group"><label>Mobile</label><input id="afMobile" placeholder="Waiting for autofill..." /></div>
        <div class="form-group"><label>Class 10 Board & Year</label><input id="afC10" placeholder="Waiting for autofill..." /></div>
        <div class="form-group"><label>Examination Category</label><input id="afExam" placeholder="Waiting for autofill..." /></div>
      </div>
    </div>
  `;
}

function renderOverview() {
  const { pct, filled, total, verifiedCount } = getCompletionStats();
  return `
    ${subviewHeader("Account Overview", "Summary of your Acadex academic identity.")}
    <div class="dashboard-grid">
      <div class="panel"><h3>${pct}%</h3><p class="muted-xs">Profile Completion (${filled}/${total} fields)</p></div>
      <div class="panel"><h3>${verifiedCount}/${state.credentials.length}</h3><p class="muted-xs">Verified Credentials</p></div>
      <div class="panel"><h3>${getUnreadCount()}</h3><p class="muted-xs">Unread Notifications</p></div>
    </div>
  `;
}

function renderSettings() {
  return `
    ${subviewHeader("Settings", "Customize display preferences and manage local prototype data.")}
    <div class="panel item-list">
      <div class="list-row">
        <div>
          <strong>Large Text Mode</strong>
          <div class="muted-xs">Increase base font size for easier reading</div>
        </div>
        <button class="btn btn-outline btn-sm" id="toggleLargeTextBtn">${state.settings.largeText ? "On" : "Off"}</button>
      </div>
      <div class="list-row">
        <div>
          <strong>Reset Demo Data</strong>
          <div class="muted-xs">Restore default sample profile and credentials</div>
        </div>
        <button class="btn btn-outline btn-sm" id="resetDemoBtn">Reset</button>
      </div>
    </div>
  `;
}

function renderHelp() {
  return `
    ${subviewHeader("Helpline & FAQs", "Guides, frequently asked questions, and simulated support.")}
    <div class="panel">
      <h3>Frequently Asked Questions</h3>
      <p><strong>How does Student ID autofill work?</strong><br/>Share your <code>${state.studentId}</code> ID on compatible portals to populate verified fields instantly.</p>
      <p><strong>Is my data sent to a server?</strong><br/>No. This demonstration prototype stores all data locally in your browser.</p>
    </div>
  `;
}

function renderSecurity() {
  return `
    ${subviewHeader("Security & Trust", "Planned production architecture principles for Acadex.")}
    <div class="panel">
      <p>In production, Acadex uses end-to-end encrypted credential vaults, explicit student consent before any portal autofill, and cryptographic issuer signatures.</p>
    </div>
  `;
}

function render() {
  document.body.classList.toggle("large-text", Boolean(state.settings.largeText));
  const route = getCurrentRoute();
  renderDrawer(route);

  const app = document.getElementById("app");
  const views = {
    home: renderHome,
    overview: renderOverview,
    profile: renderProfile,
    add: renderAddSection,
    credentials: renderCredentials,
    updates: renderUpdates,
    recs: () => renderRecommendations("All"),
    autofill: renderAutofill,
    settings: renderSettings,
    help: renderHelp,
    security: renderSecurity
  };

  app.innerHTML = (views[route] || renderHome)();
  bindViewEvents();
}

function bindViewEvents() {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      closeDrawer();
      navigate(el.getAttribute("data-nav"));
    });
  });

  const copyBtn = document.getElementById("copyIdBtn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(state.studentId);
      } catch {}
      showToast(`Copied ${state.studentId} to clipboard`);
    });
  }

  const profileForm = document.getElementById("profileForm");
  if (profileForm) {
    profileForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(profileForm);
      for (const [k, v] of fd.entries()) state.profile[k] = v;
      saveState();
      showToast("Profile saved locally");
    });
  }

  const addForm = document.getElementById("addSectionForm");
  if (addForm) {
    addForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(addForm);
      state.credentials.push({
        id: `c_${Date.now()}`,
        title: fd.get("title"),
        issuer: fd.get("issuer"),
        status: "pending"
      });
      saveState();
      showToast("Section added to Verified Credentials");
      navigate("credentials");
    });
  }

  document.querySelectorAll(".verify-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cred = state.credentials.find((c) => c.id === btn.dataset.id);
      if (cred) {
        cred.status = "verified";
        saveState();
        showToast(`${cred.title} marked as Verified`);
        render();
      }
    });
  });

  document.querySelectorAll(".read-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const item = state.updates.find((u) => u.id === btn.dataset.id);
      if (item) {
        item.unread = false;
        saveState();
        render();
      }
    });
  });

  const markAllBtn = document.getElementById("markAllReadBtn");
  if (markAllBtn) {
    markAllBtn.addEventListener("click", () => {
      state.updates.forEach((u) => (u.unread = false));
      saveState();
      showToast("All updates marked as read");
      render();
    });
  }

  document.querySelectorAll(".rec-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("app").innerHTML = renderRecommendations(btn.dataset.cat);
      bindViewEvents();
    });
  });

  const autofillBtn = document.getElementById("runAutofillBtn");
  if (autofillBtn) {
    autofillBtn.addEventListener("click", () => {
      const p = state.profile;
      document.getElementById("afName").value = p.fullName;
      document.getElementById("afDob").value = p.dob;
      document.getElementById("afEmail").value = p.email;
      document.getElementById("afMobile").value = p.mobile;
      document.getElementById("afC10").value = `${p.class10Board} (${p.class10Year}) — ${p.class10Score}`;
      document.getElementById("afExam").value = p.examCategory;
      showToast("Application form autofilled from Acadex ID");
    });
  }

  const largeTextBtn = document.getElementById("toggleLargeTextBtn");
  if (largeTextBtn) {
    largeTextBtn.addEventListener("click", () => {
      state.settings.largeText = !state.settings.largeText;
      saveState();
      render();
    });
  }

  const resetBtn = document.getElementById("resetDemoBtn");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      state = structuredClone(DEFAULT_STATE);
      saveState();
      showToast("Demo data reset");
      render();
    });
  }
}

/* Drawer Controls */
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("drawerBackdrop");
const menuToggle = document.getElementById("menuToggle");
const drawerClose = document.getElementById("drawerClose");

function openDrawer() {
  drawer.classList.add("open");
  backdrop.classList.add("open");
  menuToggle.setAttribute("aria-expanded", "true");
}

function closeDrawer() {
  drawer.classList.remove("open");
  backdrop.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}

menuToggle.addEventListener("click", openDrawer);
drawerClose.addEventListener("click", closeDrawer);
backdrop.addEventListener("click", closeDrawer);

window.addEventListener("hashchange", render);
window.addEventListener("DOMContentLoaded", render);
