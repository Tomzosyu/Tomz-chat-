/* TOMZ CHAT — Phase 1: interface behaviour only.
   No accounts or messages exist yet. Firebase arrives in Phase 2. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- Toasts & modal ---------- */
function toast(msg, type = "") {
  const t = document.createElement("div");
  t.className = "toast " + type;
  t.textContent = msg;
  $("#toasts").append(t);
  setTimeout(() => t.remove(), 3500);
}
function dialog({ title, text = "", input = false, ok = "OK" }) {
  return new Promise(res => {
    $("#modal-title").textContent = title;
    $("#modal-text").textContent = text;
    const inp = $("#modal-input");
    inp.classList.toggle("hidden", !input);
    inp.value = "";
    $("#modal-ok").textContent = ok;
    $("#modal").classList.remove("hidden");
    if (input) inp.focus();
    const done = v => { $("#modal").classList.add("hidden"); $("#modal-ok").onclick = $("#modal-cancel").onclick = null; res(v); };
    $("#modal-ok").onclick = () => done(input ? inp.value.trim() : true);
    $("#modal-cancel").onclick = () => done(null);
  });
}

/* ---------- Preferences (localStorage: appearance only, never passwords) ---------- */
const PREF_KEY = "tomz_prefs";
const COLORS = ["#168BFF", "#FF7A18", "#3ecf8e", "#a77bff", "#ff4d8d"];
const defaults = { theme: "dark", color: COLORS[0], compact: false, fontSize: 15 };
let prefs = { ...defaults };
try { prefs = { ...defaults, ...JSON.parse(localStorage.getItem(PREF_KEY)) }; } catch (e) {}
let syncTimer;
function syncSettings() {
  const uid = TomzFirebase.configured && TomzFirebase.currentUid();
  if (!uid) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => TomzFirebase.saveSettings(uid, prefs).catch(() => toast("Could not sync settings to the cloud.", "error")), 800);
}
function savePrefs() { syncSettings(); try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { toast("Could not save preferences.", "error"); } updateStorageInfo(); }
function applyPrefs() {
  document.documentElement.dataset.theme = prefs.theme;
  document.documentElement.style.setProperty("--accent", prefs.color);
  document.documentElement.style.setProperty("--fs", prefs.fontSize + "px");
  document.body.classList.toggle("compact", prefs.compact);
  $$("#theme-seg button").forEach(b => b.classList.toggle("on", b.dataset.v === prefs.theme));
  $$(".sw").forEach(s => s.classList.toggle("on", s.dataset.c === prefs.color));
  $("#compact").checked = prefs.compact;
  $("#fontsize").value = prefs.fontSize;
  $("#fs-val").textContent = prefs.fontSize;
}
function updateStorageInfo() {
  const raw = localStorage.getItem(PREF_KEY);
  $("#storage-info").textContent = raw
    ? `Saved on this device only: appearance preferences (${raw.length} bytes). This is not synced to other devices.`
    : "No preferences are saved on this device.";
}

/* ---------- Boot & auth state ---------- */
function showAuth() { $("#app").classList.add("hidden"); $("#settings").classList.add("hidden"); $("#auth").classList.remove("hidden"); }
let profile = null;
function setAvatar(el, p) {
  const name = (p && p.displayName) || "?";
  el.style.backgroundImage = p && p.avatar ? `url(${p.avatar})` : "";
  el.textContent = p && p.avatar ? "" : name[0].toUpperCase();
}
function renderProfile() {
  $("#me-name").textContent = profile.displayName;
  $("#me-user").textContent = TomzFirebase.fullName(profile.username);
  $("#acc-user").textContent = TomzFirebase.fullName(profile.username);
  $("#display-name").value = profile.displayName;
  setAvatar($("#me-avatar"), profile); setAvatar($("#acc-avatar"), profile);
}
async function showApp(user) {
  const u = TomzFirebase.usernameOf(user);
  profile = { username: u, displayName: user.displayName || u, avatar: "" };
  renderProfile();
  $("#auth").classList.add("hidden");
  $("#app").classList.remove("hidden");
  renderPanel("dm");
  try {
    profile = await TomzFirebase.ensureProfile(user);
    renderProfile();
    const cloud = await TomzFirebase.loadSettings(user.uid);
    if (cloud) { prefs = { ...defaults, ...cloud }; applyPrefs(); try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} updateStorageInfo(); }
  } catch (e) {
    console.error(e);
    toast("Database error. Enable Firestore and publish firestore.rules (see README).", "error");
  }
}
function hideLoader() { $("#loader").classList.add("done"); }
window.addEventListener("load", () => {
  applyPrefs(); updateStorageInfo();
  if (!TomzFirebase.configured) {
    setTimeout(() => { hideLoader(); showAuth(); $("#login-error").textContent = "Firebase is not connected yet. Add your config to config.js (see README)."; }, 700);
    return;
  }
  let first = true;
  TomzFirebase.onChange(user => {
    if (first) { first = false; hideLoader(); }
    user ? showApp(user) : showAuth();
  });
});

/* ---------- Auth forms ---------- */
$$(".tab").forEach(t => t.onclick = () => {
  $$(".tab").forEach(x => x.classList.toggle("active", x === t));
  $("#login-form").classList.toggle("hidden", t.dataset.tab !== "login");
  $("#register-form").classList.toggle("hidden", t.dataset.tab !== "register");
});
$$(".eye").forEach(b => b.onclick = () => {
  const i = b.previousElementSibling, show = i.type === "password";
  i.type = show ? "text" : "password";
  b.textContent = show ? "Hide" : "Show";
});
const validUser = u => /^[a-z0-9_]{3,20}$/.test(u);
async function submitAuth(form, errEl, fn) {
  const btn = $("button[type=submit]", form);
  if (!TomzFirebase.configured) { errEl.textContent = "Firebase is not connected yet. See README."; return; }
  btn.disabled = true; const label = btn.textContent; btn.textContent = "Please wait…";
  try { await fn(); form.reset(); }
  catch (e) { errEl.textContent = TomzFirebase.friendly(e); }
  finally { btn.disabled = false; btn.textContent = label; }
}
$("#register-form").onsubmit = e => {
  e.preventDefault();
  const u = $("#reg-user").value.trim().toLowerCase(), p = $("#reg-pass").value, p2 = $("#reg-pass2").value, err = $("#reg-error");
  err.textContent = !validUser(u) ? "Username must be 3–20 characters: a–z, 0–9 or underscore."
    : p.length < 6 ? "Password needs at least 6 characters."
    : p !== p2 ? "Passwords do not match." : "";
  if (err.textContent) return;
  submitAuth(e.target, err, async () => { await TomzFirebase.register(u, p); toast("Welcome to TOMZ CHAT!", "ok"); });
};
$("#login-form").onsubmit = e => {
  e.preventDefault();
  const u = $("#login-user").value.trim().toLowerCase(), p = $("#login-pass").value, err = $("#login-error");
  err.textContent = !validUser(u) ? "Enter your username without .tomz.io." : !p ? "Enter your password." : "";
  if (err.textContent) return;
  submitAuth(e.target, err, () => TomzFirebase.login(u, p, $("#remember").checked));
};
$("#forgot").onclick = () => dialog({ title: "Forgot your password?", text: "Accounts use a username only, with no email address, so TOMZ CHAT cannot send a reset email. While logged in, you can change your password in Settings (added in Phase 7). A recovery option is covered in the README.", ok: "Got it" });
$("#preview-btn").onclick = () => { $("#auth").classList.add("hidden"); $("#app").classList.remove("hidden"); renderPanel("dm"); };
$("#logout-btn").onclick = async () => {
  if (!(await dialog({ title: "Log out?", text: "You will need your password to log back in.", ok: "Log out" }))) return;
  if (TomzFirebase.configured) await TomzFirebase.logout(); else showAuth();
  toast("Logged out.");
};

/* ---------- App shell ---------- */
const app = $("#app");
function closeDrawers() { app.classList.remove("nav-open", "mem-open"); $("#members").classList.remove("open"); }
$("#menu-btn").onclick = () => app.classList.add("nav-open");
$("#scrim").onclick = closeDrawers;
$("#members-btn").onclick = () => {
  const m = $("#members"), open = m.classList.toggle("open");
  app.classList.toggle("mem-open", open && innerWidth <= 720);
};

function renderPanel(view) {
  $("#server-name").textContent = view === "dm" ? "Direct messages" : "Server";
  $("#panel-body").innerHTML = view === "dm"
    ? `<p class="muted pad">Direct messages and friends appear here from Phase 4 and 6.</p>`
    : `<div class="group">Text channels <button class="icon-btn" id="new-chan" title="Create channel" style="width:24px;height:24px">+</button></div>
       <button class="chan active"># welcome</button>
       <div class="group">Voice channels</div>
       <button class="chan off" id="voice">🔊 Lounge <span class="tag">Not available</span></button>`;
  const nc = $("#new-chan"); if (nc) nc.onclick = () => toast("Creating channels is enabled in Phase 5.");
  const v = $("#voice"); if (v) v.onclick = () => toast("Voice chat is not implemented in TOMZ CHAT.", "error");
}
$(".rail-logo").onclick = () => { renderPanel("dm"); closeDrawers(); };
$("#add-server").onclick = async () => {
  const name = await dialog({ title: "Create a server", text: "Give your server a name.", input: true, ok: "Create" });
  if (name) toast("Servers are saved to Firebase in Phase 5.");
};
$("#explore").onclick = () => toast("Server discovery arrives in Phase 5.");
$("#search-btn").onclick = () => toast("Message search arrives in Phase 4.");
$("#attach-btn").onclick = () => toast("File uploads arrive in Phase 6.");
$("#emoji-btn").onclick = () => toast("Emoji picker arrives in Phase 6.");
$("#composer").onsubmit = e => {
  e.preventDefault();
  if ($("#msg-input").value.trim()) toast("Sending is switched on in Phase 4.");
};

/* ---------- Settings ---------- */
$("#open-settings").onclick = () => $("#settings").classList.remove("hidden");
$("#close-settings").onclick = () => $("#settings").classList.add("hidden");
$$(".set-tab").forEach(t => t.onclick = () => {
  $$(".set-tab").forEach(x => x.classList.toggle("active", x === t));
  $$(".set-pane").forEach(p => p.classList.toggle("active", p.id === "set-" + t.dataset.set));
});
$$("#theme-seg button").forEach(b => b.onclick = () => { prefs.theme = b.dataset.v; applyPrefs(); savePrefs(); });
COLORS.forEach(c => {
  const s = document.createElement("button");
  s.className = "sw"; s.dataset.c = c; s.style.background = c; s.setAttribute("aria-label", "Theme color " + c);
  s.onclick = () => { prefs.color = c; applyPrefs(); savePrefs(); };
  $("#swatches").append(s);
});
$("#compact").onchange = e => { prefs.compact = e.target.checked; applyPrefs(); savePrefs(); };
$("#fontsize").oninput = e => { prefs.fontSize = +e.target.value; applyPrefs(); savePrefs(); };
$("#clear-prefs").onclick = async () => {
  if (await dialog({ title: "Clear saved preferences?", text: "Appearance settings on this device will reset.", ok: "Clear" })) {
    localStorage.removeItem(PREF_KEY); prefs = { ...defaults }; applyPrefs(); updateStorageInfo(); toast("Preferences cleared.", "ok");
  }
};

/* ---------- Profile editing ---------- */
function needLogin() { if (!TomzFirebase.currentUid()) { toast("Log in with a real account to edit your profile.", "error"); return true; } }
async function updateMyProfile(changes, okMsg) {
  if (needLogin()) return;
  try { await TomzFirebase.saveProfile(TomzFirebase.currentUid(), changes); profile = { ...profile, ...changes }; renderProfile(); toast(okMsg, "ok"); }
  catch (e) { console.error(e); toast("Could not save. Check your connection and Firestore rules.", "error"); }
}
$("#name-save").onclick = () => {
  const n = $("#display-name").value.trim();
  if (!n || n.length > 32) return toast("Display name must be 1–32 characters.", "error");
  updateMyProfile({ displayName: n }, "Display name saved.");
};
function resizeImage(file, size = 128) {
  return new Promise((res, rej) => {
    if (!file.type.startsWith("image/")) return rej(new Error("Choose an image file."));
    if (file.size > 5 * 1024 * 1024) return rej(new Error("Image must be under 5 MB."));
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = size;
      const m = Math.min(img.width, img.height);
      c.getContext("2d").drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, size, size);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => rej(new Error("Could not read that image."));
    img.src = url;
  });
}
$("#avatar-pick").onclick = () => $("#avatar-file").click();
$("#avatar-file").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  try { updateMyProfile({ avatar: await resizeImage(f) }, "Profile picture updated."); }
  catch (err) { toast(err.message, "error"); }
};
$("#avatar-clear").onclick = () => updateMyProfile({ avatar: "" }, "Profile picture removed.");
