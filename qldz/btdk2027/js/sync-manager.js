// Sync Manager: Offline Queue + Nén ảnh JPEG + Đồng bộ GAS Phụ lục 2
window.SyncManager = (() => {
  const QUEUE_KEY = "pa_btdk_offline_queue_v1";

  function getQueue() {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  }

  function saveQueue(q) {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
    updateQueueBadge();
  }

  function enqueue(item) {
    const q = getQueue();
    q.push({ ...item, queuedAt: new Date().toISOString() });
    saveQueue(q);
  }

  function updateQueueBadge() {
    const el = document.getElementById("offlineQueueBadge");
    if (!el) return;
    const count = getQueue().length;
    el.textContent = count;
    el.classList.toggle("d-none", count === 0);
  }

  async function compressImage(file, maxWidth = 1280) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.8));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  async function syncToPhuLuc2(paMasterMap, executionLogs) {
    const records = Object.entries(executionLogs).map(([paId, log]) => ({
      pa_id: paId,
      phu_luc_1_refs: paMasterMap[paId]?.phu_luc_1_refs || [],
      ...log
    }));
    if (!records.length) {
      alert("Chưa có nhật ký thực hiện nào để đồng bộ.");
      return;
    }
    const res = await fetch(window.APP_CONFIG.gasWebAppUrl, {
      method: "POST",
      body: JSON.stringify({
        action: "syncToPhuLuc2",
        apiToken: window.APP_CONFIG.gasApiToken,
        records
      })
    });
    const data = await res.json();
    if (data.ok) {
      alert(`Đồng bộ thành công ${data.updatedRows} dòng lên Phụ lục 2!`);
    } else {
      alert(`Lỗi đồng bộ: ${data.error}`);
    }
  }

  async function openPdfProxy(fileId) {
    if (!fileId) {
      alert("PA này chưa gắn Google Drive PDF ID.");
      return;
    }
    const url = `${window.APP_CONFIG.gasWebAppUrl}?action=getPdfBase64&fileId=${encodeURIComponent(fileId)}&apiToken=${encodeURIComponent(window.APP_CONFIG.gasApiToken)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!data.ok) {
      alert("Không thể tải PDF: " + data.error);
      return;
    }
    const byteChars = atob(data.base64);
    const bytes = new Uint8Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) bytes[i] = byteChars.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/pdf" });
    window.open(URL.createObjectURL(blob), "_blank");
  }

  window.addEventListener("online", () => {
    const q = getQueue();
    if (q.length > 0) {
      console.log("Online restored, queued items:", q.length);
    }
  });

  return { enqueue, getQueue, updateQueueBadge, compressImage, syncToPhuLuc2, openPdfProxy };
})();
