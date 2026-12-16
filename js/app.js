const BUCKETS = [
  "bucket-akademik", "bucket-dosen", "bucket-materi",
  "bucket-administrasi", "bucket-arsip"
];
const $ = (id) => document.getElementById(id);
let activeBucket = null;
let activeFolder = "";
let cachedFiles = [];

function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}
function client() { return window.supabaseClient; }
function formatBytes(bytes=0) {
  if (!bytes) return "—";
  const units = ["B","KB","MB","GB"]; let i=0, n=bytes;
  while(n>=1024 && i<units.length-1){n/=1024;i++;}
  return `${n.toFixed(i ? 1 : 0)} ${units[i]}`;
}
function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function renderBuckets() {
  $("bucketNav").innerHTML = BUCKETS.map(b => `<button class="bucket-link ${activeBucket===b?"active":""}" data-bucket="${b}"><span class="bucket-icon">▣</span>${b}</button>`).join("");
  $("bucketCards").innerHTML = BUCKETS.map(b => `<article class="bucket-card" data-bucket="${b}"><div class="icon">▤</div><b>${b}</b><small>Private storage bucket</small><div class="card-bottom"><span>Document Storage</span><span>Open →</span></div></article>`).join("");
  $("bucketCount").textContent = BUCKETS.length;
  document.querySelectorAll("[data-bucket]").forEach(el => el.addEventListener("click", () => openBucket(el.dataset.bucket)));
}
function showOverview() {
  activeBucket = null;
  $("overviewView").classList.remove("hidden"); $("bucketView").classList.add("hidden");
  $("pageTitle").textContent = "Overview"; renderBuckets();
  $("fileCount").textContent = "—"; $("folderCount").textContent = "—";
}
async function openBucket(name) {
  activeBucket = name; activeFolder = "";
  $("overviewView").classList.add("hidden"); $("bucketView").classList.remove("hidden");
  $("pageTitle").textContent = "Storage Bucket"; $("bucketHeading").textContent = name;
  renderBuckets(); await loadFiles();
}
function currentPath(fileName) {
  return activeFolder ? `${activeFolder}/${fileName}` : fileName;
}
async function loadFiles() {
  const db = client();
  $("breadcrumb").textContent = `Root / ${activeFolder || ""}`;
  if (!db) {
    $("fileTable").innerHTML = `<tr><td colspan="5" class="empty">Isi konfigurasi Supabase di js/supabase.js terlebih dahulu.</td></tr>`;
    return;
  }
  const { data, error } = await db.storage.from(activeBucket).list(activeFolder, {
    limit: 100, sortBy: { column: "name", order: "asc" }
  });
  if (error) { $("fileTable").innerHTML = `<tr><td colspan="5" class="empty">${safeText(error.message)}</td></tr>`; return; }
  cachedFiles = (data || []).filter(item => item.name !== ".emptyFolderPlaceholder");
  renderFiles(cachedFiles);
}
function renderFiles(files) {
  const query = $("searchInput").value.toLowerCase();
  const filtered = files.filter(f => f.name.toLowerCase().includes(query));
  if (!filtered.length) {
    $("fileTable").innerHTML = `<tr><td colspan="5" class="empty">Belum ada file di folder ini.</td></tr>`; return;
  }
  $("fileTable").innerHTML = filtered.map(f => {
    const isFolder = !f.id && !f.metadata;
    const type = isFolder ? "Folder" : (f.name.split(".").pop() || "File").toUpperCase();
    const size = f.metadata?.size ? formatBytes(f.metadata.size) : "—";
    const date = f.created_at ? new Date(f.created_at).toLocaleDateString("id-ID") : "—";
    return `<tr><td>${isFolder ? "📁 " : "📄 "}${safeText(f.name)}</td><td>${type}</td><td>${size}</td><td>${date}</td><td>${isFolder
      ? `<button class="file-action" data-open="${safeText(f.name)}">Buka</button>`
      : `${f.name.toLowerCase().endsWith(".pdf")
  ? `<button class="file-action" data-preview="${safeText(f.name)}">Lihat PDF</button>`
  : ""}
  <button class="file-action" data-download="${safeText(f.name)}">Download</button>
  <button class="file-action delete" data-delete="${safeText(f.name)}">Hapus</button>`}</td></tr>`;
  }).join("");
  document.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => { activeFolder = currentPath(b.dataset.open); loadFiles(); }));
  document.querySelectorAll("[data-preview]")
  .forEach(button => {
    button.addEventListener("click", () => {
      previewPdf(button.dataset.preview);
    });
  });
  document.querySelectorAll("[data-download]").forEach(b => b.addEventListener("click", () => downloadFile(b.dataset.download)));
  document.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => deleteFile(b.dataset.delete)));
}
async function uploadFiles(fileList) {
  if (!client()) return toast("Konfigurasikan Supabase terlebih dahulu.");
  if (!activeBucket) return toast("Pilih bucket terlebih dahulu.");
  for (const file of fileList) {
    const ext = file.name.split(".").pop().toLowerCase();
    if (!["pdf","doc","docx","xls","xlsx","jpg","jpeg","png"].includes(ext)) { toast(`Format ${ext} tidak didukung`); continue; }
    const path = currentPath(file.name);
    const { error } = await client().storage.from(activeBucket).upload(path, file, { upsert: true });
    if (error) toast(`Gagal upload ${file.name}: ${error.message}`);
  }
  await loadFiles(); toast("Proses upload selesai.");
}

async function previewPdf(name) {
  const { data, error } = await client()
    .storage
    .from(activeBucket)
    .createSignedUrl(currentPath(name), 300);

  if (error) {
    return toast("Gagal membuka PDF: " + error.message);
  }

  $("pdfModalTitle").textContent = name;
  $("pdfFrame").src = data.signedUrl;
  $("pdfModal").classList.remove("hidden");
}

function closePdfPreview() {
  $("pdfFrame").src = "about:blank";
  $("pdfModal").classList.add("hidden");
}

async function downloadFile(name) {
  const { data, error } = await client().storage.from(activeBucket).createSignedUrl(currentPath(name), 60);
  if (error) return toast(error.message);
  window.open(data.signedUrl, "_blank", "noopener");
}
async function deleteFile(name) {
  if (!confirm(`Hapus file ${name}?`)) return;
  const { error } = await client().storage.from(activeBucket).remove([currentPath(name)]);
  if (error) return toast(error.message);
  toast("File berhasil dihapus."); loadFiles();
}
async function createFolder() {
  const name = prompt("Nama folder baru:");
  if (!name || !name.trim()) return;
  const folder = currentPath(name.trim().replaceAll("/", "-"));
  const { error } = await client().storage.from(activeBucket).upload(`${folder}/.emptyFolderPlaceholder`, new Blob([""]), { upsert: true });
  if (error) return toast(error.message);
  toast("Folder berhasil dibuat."); loadFiles();
}
async function addBucket() {
  const name = prompt("Nama bucket baru (huruf kecil, angka, dan tanda hubung):");
  if (!name) return;
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9-]/g,"-");
  if (BUCKETS.includes(clean)) return toast("Bucket sudah ada.");
  const { error } = await client().storage.createBucket(clean, { public: false });
  if (error) return toast(error.message);
  BUCKETS.push(clean); renderBuckets(); toast("Bucket berhasil dibuat.");
}
function init() {
  renderBuckets(); showOverview();
  $("closePdfModal").addEventListener(
  "click",
  closePdfPreview
);

$("pdfModal").addEventListener("click", (e) => {
  if (e.target.id === "pdfModal") {
    closePdfPreview();
  }
});
  $("connectionLabel").textContent = client() ? "Supabase siap" : "Atur konfigurasi Supabase";
  $("addBucketBtn").addEventListener("click", addBucket);
  $("overviewAddBucket").addEventListener("click", addBucket);
  $("newFolderBtn").addEventListener("click", createFolder);
  $("fileInput").addEventListener("change", e => { uploadFiles(e.target.files); e.target.value = ""; });
  $("searchInput").addEventListener("input", () => renderFiles(cachedFiles));
  document.querySelector('[data-view="overview"]').addEventListener("click", showOverview);
  const drop = $("dropZone");
  ["dragenter","dragover"].forEach(evt => drop.addEventListener(evt, e => { e.preventDefault(); drop.classList.add("dragover"); }));
  ["dragleave","drop"].forEach(evt => drop.addEventListener(evt, e => { e.preventDefault(); drop.classList.remove("dragover"); }));
  drop.addEventListener("drop", e => uploadFiles(e.dataTransfer.files));
}
document.addEventListener("DOMContentLoaded", init);
