// ====== KONFIGURASI ======
// Endpoint backend / API Anda yang menerima data form
// (kosongkan untuk mode demo: data hanya ditampilkan di console).
const SUBMIT_ENDPOINT = "";

// ====== ELEMEN ======
const form = document.getElementById("lead-form");
const submitBtn = document.getElementById("submit-btn");
const statusEl = document.getElementById("status");

// Ambil ID kontak dari link pesan (?cid=...) agar identitasnya sama
// dengan kontak yang menerima email/WhatsApp.
const params = new URLSearchParams(window.location.search);
const initialCid = params.get("cid") || "";
document.getElementById("contact_key").value = initialCid;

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
  const message =
    hasEmail || hasPhone
      ? ""
      : "Isi minimal salah satu: email atau nomor telepon.";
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

    // Clear / reset isi form setelah submit sukses
    form.reset();

    // Pastikan input hidden tetap memiliki nilainya kembali setelah form.reset()
    document.getElementById("contact_key").value = initialCid;
    document.getElementById("form_id").value = "lead-form-01";

    // Tampilkan notifikasi sukses dan kembalikan state tombol
    statusEl.textContent = "Terima kasih! Data Anda berhasil dikirim.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Kirim";
  } catch (err) {
    console.error(err);
    statusEl.textContent = "Gagal mengirim. Silakan coba lagi.";
    submitBtn.disabled = false;
    submitBtn.textContent = "Kirim";
  }
});
