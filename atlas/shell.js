const STORAGE_KEY = "atlas.sommelier.v1";

const toastEl = document.getElementById("atlas-toast");
const aboutEl = document.getElementById("atlas-about");
const installBtn = document.getElementById("btn-install");
const importInput = document.getElementById("import-file");

let deferredPrompt = null;
let toastTimer = 0;

function toast(message) {
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, 2800);
}

function readProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function downloadProgress() {
  const payload = {
    app: "atlas-del-sommelier",
    version: 1,
    exportedAt: new Date().toISOString(),
    progress: readProgress(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "atlas-sommelier-progreso.json";
  link.click();
  URL.revokeObjectURL(url);
  toast("Copia de progreso descargada");
}

function applyProgress(raw) {
  const data = raw && raw.progress ? raw.progress : raw;
  if (!data || typeof data !== "object") {
    throw new Error("El archivo no contiene progreso del atlas");
  }
  const clean = {
    favs: Array.isArray(data.favs) ? data.favs.filter((id) => typeof id === "string").slice(0, 500) : [],
    notes: data.notes && typeof data.notes === "object" ? data.notes : {},
    compare: Array.isArray(data.compare) ? data.compare.filter((id) => typeof id === "string").slice(0, 3) : [],
    stats: data.stats && typeof data.stats === "object" ? data.stats : { ok: 0, total: 0 },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
}

document.getElementById("btn-about").addEventListener("click", () => aboutEl.showModal());
document.getElementById("btn-export").addEventListener("click", downloadProgress);
document.getElementById("btn-import").addEventListener("click", () => importInput.click());

importInput.addEventListener("change", async () => {
  const file = importInput.files && importInput.files[0];
  importInput.value = "";
  if (!file) return;
  try {
    applyProgress(JSON.parse(await file.text()));
    toast("Progreso cargado. Recargando el atlas…");
    setTimeout(() => location.reload(), 500);
  } catch (error) {
    toast(error.message || "No se pudo leer esa copia");
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  installBtn.hidden = false;
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.hidden = true;
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
