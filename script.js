// ====== KONFIGURASI ======
// Endpoint backend / API Anda yang menerima data form
// (kosongkan untuk mode demo: data hanya ditampilkan di console).
const SUBMIT_ENDPOINT = "";

// Opsional: redirect ke halaman thank-you setelah submit.
// Halaman ini yang bisa dipakai sebagai sinyal "form selesai" (Engagement Signal).
const THANK_YOU_URL = "thank-you.html"; // halaman terpisah, dipakai sebagai sinyal submit

// ====== ELEMEN ======
const form = document.getElementById("lead-form");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");
const thankYouEl = document.getElementById("thank-you");

// Ambil ID kontak dari link pesan (?cid=...) agar identitasnya sama
// dengan kontak yang menerima email/WhatsApp.
const params = new URLSearchParams(window.location.search);
document.getElementById("contact_key").value = params.get("cid") || "";

// ====== VALIDASI ======
function normalizePhone(raw) {
  let p = raw.replace(/[\s\-().]/g, "");
  if (p.startsWith("+62")) return p;
  if (p.startsWith("62")) return "+" + p;
  if (p.startsWith("0")) return "+62" + p.slice(1);
  return p;
}

const rules = {
  name: (v) => (v.trim().length >= 2 ? "" : "Nama minimal 2 karakter."),
  // Email dan telepon opsional secara terpisah: hanya divalidasi jika diisi.
  email: (v) =>
    v.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
      ? ""
      : "Format email tidak valid.",
  phone: (v) =>
    v.trim() === "" || /^\+62\d{8,13}$/.test(normalizePhone(v))
      ? ""
      : "Nomor telepon tidak valid (contoh: 081234567890).",
};

// Minimal salah satu dari email atau telepon harus diisi.
function validateContact() {
  const hasEmail = document.getElementById("email").value.trim() !== "";
  const hasPhone = document.getElementById("phone").value.trim() !== "";
  const message = hasEmail || hasPhone ? "" : "Isi minimal salah satu: email atau nomor telepon.";
  document.getElementById("contact-error").textContent = message;
  return !message;
}

function validateField(id) {
  const input = document.getElementById(id);
  const message = rules[id](input.value);
  document.getElementById(id + "-error").textContent = message;
  input.classList.toggle("invalid", Boolean(message));
  return !message;
}

Object.keys(rules).forEach((id) => {
  document.getElementById(id).addEventListener("blur", () => validateField(id));
});

// ====== IDENTITAS KE SALESFORCE ======
// Mengirim identitas orang yang submit ke Data 360 lewat Interactions SDK,
// supaya kunjungan anonim (cookie) bisa ditautkan ke individu.
// PENTING: nilai eventType dan nama atribut HARUS cocok dengan skema data stream
// yang sudah di-deploy (cek Data Streams > External Tracking). Verifikasi dulu,
// terutama untuk telepon (nama atribut di bawah masih perkiraan).
async function identifyVisitor(p) {
  try {
    const sdk =
      (typeof window.getSalesforceInteractions === "function" &&
        window.getSalesforceInteractions()) ||
      window.SalesforceInteractions;
    if (!sdk || typeof sdk.sendEvent !== "function") {
      console.warn("Interactions SDK belum siap, identitas tidak dikirim.");
      return;
    }

    if (p.email) {
      await sdk.sendEvent({
        user: { attributes: { eventType: "contactPointEmail", emailAddress: p.email } },
      });
    }
    if (p.phone) {
      await sdk.sendEvent({
        user: { attributes: { eventType: "contactPointPhone", phoneNumber: p.phone } },
      });
    }

    // Beri waktu request terkirim sebelum halaman berpindah.
    await new Promise((resolve) => setTimeout(resolve, 500));
  } catch (err) {
    console.warn("Gagal mengirim identitas ke Salesforce:", err);
  }
}

// ====== SUBMIT ======
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  statusEl.textContent = "";

  const fieldsValid = Object.keys(rules).map(validateField).every(Boolean);
  const contactValid = validateContact();
  if (!fieldsValid || !contactValid) return;

  const payload = {
    form_id: document.getElementById("form_id").value,
    contact_key: document.getElementById("contact_key").value,
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim().toLowerCase(),
    phone: document.getElementById("phone").value.trim()
      ? normalizePhone(document.getElementById("phone").value)
      : "",
    submitted_at: new Date().toISOString(),
  };

  submitBtn.disabled = true;
  submitBtn.textContent = "Mengirim...";

  try {
    if (SUBMIT_ENDPOINT) {
      const res = await fetch(SUBMIT_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
    } else {
      console.log("Demo mode, payload:", payload);
    }

    // Kirim identitas (email/telepon) sebelum pindah halaman.
    // Kunjungan ke thank-you.html (beacon Salesforce) tetap menjadi sinyal submit.
    await identifyVisitor(payload);

    if (THANK_YOU_URL) {
      const next = new URL(THANK_YOU_URL, window.location.href);
      if (payload.contact_key) next.searchParams.set("cid", payload.contact_key);
      window.location.href = next.toString();
      return;
    }
    form.classList.add("hidden");
    thankYouEl.classList.remove("hidden");
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Gagal mengirim. Silakan coba lagi.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Kirim";
  }
});