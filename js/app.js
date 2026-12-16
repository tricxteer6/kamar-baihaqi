// KAMAR BAIHAQI — Cloud Document Storage
// Fitur: 5 bucket, struktur folder standar, upload, drag-drop,
// pencarian rekursif, preview PDF, download, dan hapus file.

const BUCKETS = [
  "bucket-akademik",
  "bucket-dosen",
  "bucket-materi",
  "bucket-administrasi",
  "bucket-arsip"
];

const BUCKET_DESCRIPTIONS = {
  "bucket-akademik": "Penyimpanan data mahasiswa",
  "bucket-dosen": "Penyimpanan data dosen",
  "bucket-materi": "Penyimpanan materi perkuliahan",
  "bucket-administrasi": "Dokumen administrasi",
  "bucket-arsip": "Penyimpanan arsip akademik"
};

const STANDARD_FOLDERS = {
  "bucket-akademik": ["Data_Mahasiswa", "Data_Nilai", "Kartu_Rencana_Studi", "Transkrip_Nilai"],
  "bucket-dosen": ["Data_Dosen", "RPS", "Materi_Pengajaran"],
  "bucket-materi": ["Materi_Kuliah", "Modul", "Presentasi", "Tugas"],
  "bucket-administrasi": ["Surat", "Formulir", "Keuangan", "Akreditasi"],
  "bucket-arsip": ["Arsip_Akademik", "Arsip_Mahasiswa", "Arsip_Dosen", "Arsip_Kegiatan"]
};

const ALLOWED_EXTENSIONS = new Set(["pdf", "docx", "xlsx", "jpg", "jpeg", "doc", "xls", "png"]);
const MIN_FILES_PER_BUCKET = 3;
const PLACEHOLDER = ".emptyFolderPlaceholder";
const $ = (id) => document.getElementById(id);

let activeBucket = null;
let activeFolder = "";
let bucketData = new Map(); // bucket -> { files: [], folders: [] }
let toastTimer = null;
let isSearching = false;

function client() {
  return window.supabaseClient;
}

function toast(message, duration = 3200) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), duration);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function formatBytes(bytes = 0) {
  if (!bytes) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let size = Number(bytes);
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(unit ? 1 : 0)} ${units[unit]}`;
}

function getExtension(name = "") {
  return name.includes(".") ? name.split(".").pop().toLowerCase() : "";
}

function getCurrentPath(name) {
  return activeFolder ? `${activeFolder}/${name}` : name;
}

function getFileDate(file) {
  const date = file.created_at || file.updated_at || file.last_modified;
  return date ? new Date(date).toLocaleString("id-ID", { dateStyle: "short" }) : "—";
}

function isFolderItem(item) {
  return !item.id && !item.metadata;
}

function renderBuckets() {
  $("bucketNav").innerHTML = BUCKETS.map((bucket) => `
    <button class="bucket-link ${activeBucket === bucket ? "active" : ""}" data-bucket="${escapeHtml(bucket)}" type="button">
      <span class="bucket-icon">▣</span>${escapeHtml(bucket)}
    </button>
  `).join("");

  $("bucketCards").innerHTML = BUCKETS.map((bucket) => {
  const data = bucketData.get(bucket) || {
    files: [],
    folders: []
  };

  const fileCount = data.files.length;
  const folderCount = data.folders.length;

  return `
    <article
      class="bucket-card"
      data-bucket="${escapeHtml(bucket)}"
      tabindex="0"
      role="button"
      aria-label="Buka ${escapeHtml(bucket)}"
    >
      <div class="icon">▤</div>

      <b>${escapeHtml(bucket)}</b>

      <small>
        ${escapeHtml(
          BUCKET_DESCRIPTIONS[bucket] || "Storage bucket"
        )}
      </small>

      <div class="card-bottom">
        <span>
          ${folderCount} folder · ${fileCount} file tersimpan
        </span>
        <span>Buka →</span>
      </div>
    </article>
  `;
}).join("");

  document.querySelectorAll("[data-bucket]").forEach((element) => {
    const handler = () => openBucket(element.dataset.bucket);
    element.addEventListener("click", handler);
    element.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handler();
      }
    });
  });

  $("bucketCount").textContent = BUCKETS.length;
}

function updateOverviewStats() {
  let totalFiles = 0;
  let totalFolders = 0;
  let qualified = 0;

  BUCKETS.forEach((bucket) => {
    const data = bucketData.get(bucket);
    if (!data) return;
    totalFiles += data.files.length;
    totalFolders += data.folders.length;
    if (data.files.length >= MIN_FILES_PER_BUCKET) qualified += 1;
  });

  $("fileCount").textContent = totalFiles;
  $("folderCount").textContent = totalFolders;
  $("qualifiedCount").textContent = `${qualified}/${BUCKETS.length}`;
}

async function scanFolder(bucket, prefix = "", depth = 0, result = { files: [], folders: [] }) {
  if (depth > 15) return result; // Proteksi rekursi folder yang terlalu dalam.

  const { data, error } = await client().storage.from(bucket).list(prefix, {
    limit: 1000,
    sortBy: { column: "name", order: "asc" }
  });

  if (error) throw new Error(`${bucket}: ${error.message}`);

  for (const item of (data || [])) {
    if (item.name === PLACEHOLDER) continue;

    const fullPath = prefix ? `${prefix}/${item.name}` : item.name;

    if (isFolderItem(item)) {
      result.folders.push({ name: item.name, path: fullPath, parent: prefix });
      await scanFolder(bucket, fullPath, depth + 1, result);
    } else {
      result.files.push({
        ...item,
        name: item.name,
        path: fullPath,
        parent: prefix,
        extension: getExtension(item.name)
      });
    }
  }
  return result;
}

async function refreshBucket(bucket) {
  const data = await scanFolder(bucket);
  bucketData.set(bucket, data);
  return data;
}

async function refreshAllBuckets() {
  if (!client()) return;
  $("connectionLabel").textContent = "Memuat data Supabase...";
  await Promise.all(BUCKETS.map(async (bucket) => {
    try {
      await refreshBucket(bucket);
    } catch (error) {
      console.warn(error);
      bucketData.set(bucket, { files: [], folders: [], error: error.message });
    }
  }));
  renderBuckets();
  updateOverviewStats();
  $("connectionLabel").textContent = "Supabase terhubung";
}


async function showOverview() {
  activeBucket = null;
  activeFolder = "";
  isSearching = false;

  $("overviewView").classList.remove("hidden");
  $("bucketView").classList.add("hidden");
  $("pageTitle").textContent = "Overview";
  $("overviewNav").classList.add("active");

  // Tampilkan status memuat, bukan angka 0 sementara.
  $("fileCount").textContent = "Memuat...";
  $("folderCount").textContent = "Memuat...";

  renderBuckets();

  // Ambil ulang seluruh data dari 5 bucket.
  if (client()) {
    await refreshAllBuckets();
  }
}


async function openBucket(bucket) {
  activeBucket = bucket;
  activeFolder = "";
  isSearching = false;
  $("searchInput").value = "";
  $("overviewView").classList.add("hidden");
  $("bucketView").classList.remove("hidden");
  $("pageTitle").textContent = "Storage Bucket";
  $("bucketHeading").textContent = bucket;
  $("bucketDescription").textContent = BUCKET_DESCRIPTIONS[bucket] || "Kelola dokumen dalam bucket ini.";
  $("overviewNav").classList.remove("active");
  $("searchNotice").classList.add("hidden");

  renderBuckets();
  await refreshBucket(bucket);
  renderCurrentFolder();
}

function pathIsInside(path, folder) {
  if (!folder) return true;
  return path.startsWith(`${folder}/`);
}

function renderBreadcrumb() {
  const parts = activeFolder ? activeFolder.split("/") : [];
  let html = `<button class="crumb" data-crumb="" type="button">Root</button>`;
  let built = "";
  parts.forEach((part, index) => {
    built = built ? `${built}/${part}` : part;
    html += ` <span class="crumb-separator">/</span> <button class="crumb" data-crumb="${escapeHtml(built)}" type="button">${escapeHtml(part)}</button>`;
  });
  $("breadcrumb").innerHTML = html;
  document.querySelectorAll("[data-crumb]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFolder = button.dataset.crumb || "";
      $("searchInput").value = "";
      isSearching = false;
      renderCurrentFolder();
    });
  });
  $("backFolderBtn").disabled = !activeFolder;
}

function renderRows(rows) {
  if (!rows.length) {
    $("fileTable").innerHTML = `<tr><td colspan="5" class="empty">${isSearching ? "Tidak ada file yang cocok dengan kata kunci." : "Folder ini belum memiliki file atau subfolder."}</td></tr>`;
    return;
  }

  $("fileTable").innerHTML = rows.map((row) => {
    if (row.kind === "folder") {
      return `<tr>
        <td>📁 ${escapeHtml(row.name)}</td><td>Folder</td><td>—</td><td>${escapeHtml(row.path)}</td>
        <td><button class="file-action" data-open-folder="${encodeURIComponent(row.path)}" type="button">Buka</button></td>
      </tr>`;
    }

    const ext = row.extension || "file";
    const size = row.metadata?.size ? formatBytes(row.metadata.size) : "—";
    const date = getFileDate(row);
    const previewButton = ext === "pdf"
      ? `<button class="file-action" data-preview="${encodeURIComponent(row.path)}" type="button">Lihat PDF</button>`
      : "";
    return `<tr>
      <td>📄 ${escapeHtml(row.name)}</td><td>${escapeHtml(ext.toUpperCase())}</td>
      <td>${escapeHtml(size)}</td><td>${escapeHtml(isSearching ? row.path : date)}</td>
      <td>${previewButton}
        <button class="file-action" data-download="${encodeURIComponent(row.path)}" type="button">Download</button>
        <button class="file-action delete" data-delete="${encodeURIComponent(row.path)}" type="button">Hapus</button>
      </td>
    </tr>`;
  }).join("");

  document.querySelectorAll("[data-open-folder]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFolder = decodeURIComponent(button.dataset.openFolder);
      $("searchInput").value = "";
      isSearching = false;
      $("searchNotice").classList.add("hidden");
      renderCurrentFolder();
    });
  });
  document.querySelectorAll("[data-preview]").forEach((button) => {
    button.addEventListener("click", () => previewPdf(decodeURIComponent(button.dataset.preview)));
  });
  document.querySelectorAll("[data-download]").forEach((button) => {
    button.addEventListener("click", () => downloadFile(decodeURIComponent(button.dataset.download)));
  });
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => deleteFile(decodeURIComponent(button.dataset.delete)));
  });
}

function renderCurrentFolder() {
  if (!activeBucket) return;
  renderBreadcrumb();

  const data = bucketData.get(activeBucket) || { files: [], folders: [] };
  const query = $("searchInput").value.trim().toLocaleLowerCase("id-ID");
  const rows = [];

  if (query) {
    isSearching = true;
    const matches = data.files.filter((file) =>
      file.name.toLocaleLowerCase("id-ID").includes(query) ||
      file.path.toLocaleLowerCase("id-ID").includes(query)
    );
    $("searchNotice").textContent = `Hasil pencarian "${$("searchInput").value}" di seluruh folder ${activeBucket}: ${matches.length} file ditemukan.`;
    $("searchNotice").classList.remove("hidden");
    matches.sort((a, b) => a.path.localeCompare(b.path));
    matches.forEach((file) => rows.push({ ...file, kind: "file" }));
  } else {
    isSearching = false;
    $("searchNotice").classList.add("hidden");
    const folders = data.folders.filter((folder) => folder.parent === activeFolder);
    const files = data.files.filter((file) => file.parent === activeFolder);
    folders.sort((a, b) => a.name.localeCompare(b.name));
    files.sort((a, b) => a.name.localeCompare(b.name));
    folders.forEach((folder) => rows.push({ ...folder, kind: "folder" }));
    files.forEach((file) => rows.push({ ...file, kind: "file" }));
  }
  renderRows(rows);
}

async function reloadActiveBucket() {
  if (!activeBucket) return;
  await refreshBucket(activeBucket);
  renderCurrentFolder();
  renderBuckets();
  updateOverviewStats();
}

// Tidak ada batas maksimal jumlah file. Ketentuan praktikum adalah MINIMAL 3 file per bucket.
async function uploadFiles(fileList) {
  if (!client()) return toast("Konfigurasi Supabase belum tersedia.");
  if (!activeBucket) return toast("Pilih bucket terlebih dahulu.");
  const files = Array.from(fileList || []);
  if (!files.length) return;

  let uploaded = 0;
  const failures = [];

  for (const file of files) {
    const extension = getExtension(file.name);
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      failures.push(`${file.name}: format tidak didukung`);
      continue;
    }

    const path = getCurrentPath(file.name);
    const { error } = await client().storage.from(activeBucket).upload(path, file, {
      upsert: true,
      contentType: file.type || undefined,
      cacheControl: "3600"
    });

    if (error) failures.push(`${file.name}: ${error.message}`);
    else uploaded += 1;
  }

  await reloadActiveBucket();

  if (failures.length) {
    toast(`${uploaded} file berhasil; ${failures.length} gagal. ${failures[0]}`, 6000);
  } else {
    toast(`${uploaded} file berhasil diunggah ke ${activeBucket}.`);
  }
}

async function setupStandardFolders() {
  if (!client()) return toast("Konfigurasi Supabase belum tersedia.");
  const button = $("setupFoldersBtn");
  button.disabled = true;
  button.textContent = "Sedang menyiapkan...";
  const results = [];

  try {
    for (const bucket of BUCKETS) {
      const folderNames = STANDARD_FOLDERS[bucket] || [];
      for (const folderName of folderNames) {
        const { error } = await client().storage.from(bucket).upload(
          `${folderName}/${PLACEHOLDER}`,
          new Blob([""], { type: "text/plain" }),
          { upsert: true, contentType: "text/plain" }
        );
        if (error && !/already exists/i.test(error.message)) {
          results.push(`${bucket}/${folderName}: ${error.message}`);
        }
      }
    }
    await refreshAllBuckets();

    if (results.length) {
      toast(`Struktur folder sebagian dibuat. Periksa izin Storage. ${results[0]}`, 6500);
    } else {
      toast("Struktur folder standar berhasil dibuat pada 5 bucket.");
    }
  } finally {
    button.disabled = false;
    button.textContent = "▤ Siapkan Folder Standar";
  }
}

async function createFolder() {
  if (!activeBucket) return toast("Pilih bucket terlebih dahulu.");
  const name = prompt("Nama folder baru:");
  if (!name || !name.trim()) return;
  const cleanName = name.trim().replace(/[\\/]/g, "-");
  const folderPath = getCurrentPath(cleanName);
  const { error } = await client().storage.from(activeBucket).upload(
    `${folderPath}/${PLACEHOLDER}`,
    new Blob([""], { type: "text/plain" }),
    { upsert: true, contentType: "text/plain" }
  );
  if (error) return toast(`Gagal membuat folder: ${error.message}`);
  await reloadActiveBucket();
  toast(`Folder ${cleanName} berhasil dibuat.`);
}

async function previewPdf(path) {
  const { data, error } = await client().storage.from(activeBucket).createSignedUrl(path, 300);
  if (error) return toast(`Gagal membuka PDF: ${error.message}`);
  $("pdfModalTitle").textContent = path.split("/").pop();
  $("pdfFrame").src = data.signedUrl;
  $("pdfModal").classList.remove("hidden");
}

function closePdfPreview() {
  $("pdfFrame").src = "about:blank";
  $("pdfModal").classList.add("hidden");
}

async function downloadFile(path) {
  const { data, error } = await client().storage.from(activeBucket).createSignedUrl(path, 60, {
    download: path.split("/").pop()
  });
  if (error) return toast(`Gagal membuat link download: ${error.message}`);
  window.open(data.signedUrl, "_blank", "noopener,noreferrer");
}

async function deleteFile(path) {
  const name = path.split("/").pop();
  if (!confirm(`Hapus file "${name}"?`)) return;
  const { error } = await client().storage.from(activeBucket).remove([path]);
  if (error) return toast(`Gagal menghapus file: ${error.message}`);
  await reloadActiveBucket();
  toast("File berhasil dihapus.");
}

async function addBucket() {
  const name = prompt("Nama bucket baru (huruf kecil, angka, dan tanda hubung):");
  if (!name || !name.trim()) return;
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-");
  if (!clean) return toast("Nama bucket tidak valid.");
  if (BUCKETS.includes(clean)) return toast("Bucket sudah ada.");

  const { error } = await client().storage.createBucket(clean, { public: false });
  if (error) return toast(`Gagal membuat bucket: ${error.message}`);

  BUCKETS.push(clean);
  BUCKET_DESCRIPTIONS[clean] = "Bucket penyimpanan tambahan";
  STANDARD_FOLDERS[clean] = ["Dokumen", "Arsip"];
  await refreshBucket(clean);
  renderBuckets();
  updateOverviewStats();
  toast(`Bucket ${clean} berhasil dibuat.`);
}

function initEvents() {
  $("overviewNav").addEventListener("click", showOverview);
  $("addBucketBtn").addEventListener("click", addBucket);
  $("overviewAddBucket").addEventListener("click", addBucket);
  $("setupFoldersBtn").addEventListener("click", setupStandardFolders);
  $("newFolderBtn").addEventListener("click", createFolder);
  $("backFolderBtn").addEventListener("click", () => {
    if (!activeFolder) return;
    const parts = activeFolder.split("/");
    parts.pop();
    activeFolder = parts.join("/");
    $("searchInput").value = "";
    renderCurrentFolder();
  });

  $("searchInput").addEventListener("input", renderCurrentFolder);
  $("fileInput").addEventListener("change", (event) => {
    uploadFiles(event.target.files);
    event.target.value = "";
  });

  $("closePdfModal").addEventListener("click", closePdfPreview);
  $("pdfModal").addEventListener("click", (event) => {
    if (event.target.id === "pdfModal") closePdfPreview();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closePdfPreview();
  });

  const dropZone = $("dropZone");
  ["dragenter", "dragover"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.add("dragover");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    dropZone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dropZone.classList.remove("dragover");
    });
  });
  dropZone.addEventListener("drop", (event) => uploadFiles(event.dataTransfer.files));
}

async function init() {
  initEvents();
  renderBuckets();
  showOverview();

  if (!client()) {
    $("connectionLabel").textContent = "Konfigurasi Supabase belum benar";
    toast("Supabase SDK atau konfigurasi tidak berhasil dimuat.", 5000);
    return;
  }

  await refreshAllBuckets();
}

document.addEventListener("DOMContentLoaded", init);
