import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const OVERLAY_ID = "hlv-announcement-overlay";

function closeBanner() {
  const el = document.getElementById(OVERLAY_ID);
  if (el) el.remove();
}

function renderBanner({ title, message }) {
  closeBanner();

  const overlay = document.createElement("div");
  overlay.id = OVERLAY_ID;
  overlay.style.cssText = [
    "position:fixed",
    "inset:0",
    "background:rgba(0,0,0,0.55)",
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "padding:16px",
    "z-index:99999"
  ].join(";");

  const modal = document.createElement("div");
  modal.style.cssText = [
    "width:100%",
    "max-width:440px",
    "background:#ffffff",
    "color:#111827",
    "border-radius:12px",
    "padding:20px",
    "box-shadow:0 16px 40px rgba(0,0,0,0.28)",
    "font-family:system-ui,-apple-system,sans-serif"
  ].join(";");

  const heading = document.createElement("h3");
  heading.textContent = title || "Thông báo Họ Lê Vinh";
  heading.style.cssText = "margin:0 0 10px;font-size:18px;font-weight:700;";

  const body = document.createElement("p");
  body.textContent = message;
  body.style.cssText = "margin:0 0 18px;line-height:1.55;white-space:pre-line;";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Đóng";
  closeBtn.style.cssText = [
    "padding:8px 16px",
    "border:0",
    "border-radius:8px",
    "background:#111827",
    "color:#ffffff",
    "font-weight:600",
    "cursor:pointer"
  ].join(";");
  closeBtn.addEventListener("click", closeBanner);

  modal.append(heading, body, closeBtn);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);
}

export async function mountAnnouncementBanner(app) {
  try {
    const db = getFirestore(app);
    const snap = await getDoc(doc(db, "announcements", "current"));
    if (!snap.exists()) return;

    const data = snap.data() || {};
    if (data.active !== true || !data.message) return;

    renderBanner({
      title: data.title,
      message: String(data.message)
    });
  } catch (err) {
    console.warn("Không tải được thông báo:", err);
  }
}
