const PRESETS = {
  crispy: {
    divisionName: "Divisi Cetak Crispy",
    calendarDays: 365,
    holidayDays: 73,
    hoursPerDay: 8,
    allowancePct: 21,
    workers: [
      { name: "Karyawan 1", minutes: 329 },
      { name: "Karyawan 2", minutes: 356 },
      { name: "Karyawan 3", minutes: 346 },
    ],
  },
  processing: {
    divisionName: "Divisi Processing Coklat",
    calendarDays: 365,
    holidayDays: 73,
    hoursPerDay: 8,
    allowancePct: 21,
    workers: [
      { name: "Karyawan 1", minutes: 327 },
      { name: "Karyawan 2", minutes: 320 },
      { name: "Karyawan 3", minutes: 324 },
      { name: "Karyawan 4", minutes: 319 },
    ],
  },
};

let workersState = structuredClone(PRESETS.crispy.workers);
const el = (id) => document.getElementById(id);

function fmt(num, digits = 2) {
  return num.toLocaleString("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function renderWorkers() {
  const container = el("workerRows");
  container.innerHTML = "";
  workersState.forEach((w, idx) => {
    const row = document.createElement("div");
    row.className = "worker-row";
    row.innerHTML = `
      <input type="text" value="${w.name}" data-idx="${idx}" data-field="name" placeholder="Nama Karyawan" />
      <input type="number" min="0" step="1" value="${w.minutes}" data-idx="${idx}" data-field="minutes" />
      <button type="button" class="btn btn-remove" data-remove="${idx}" title="Hapus">&times;</button>
    `;
    container.appendChild(row);
  });

  container.querySelectorAll("input").forEach((inp) => {
    inp.addEventListener("input", (e) => {
      const idx = Number(e.target.dataset.idx);
      const field = e.target.dataset.field;
      workersState[idx][field] = field === "minutes" ? Math.max(0, Number(e.target.value) || 0) : e.target.value;
      calculateAll();
    });
  });

  container.querySelectorAll("button[data-remove]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      if (workersState.length <= 1) return;
      workersState.splice(Number(e.target.dataset.remove), 1);
      renderWorkers();
      calculateAll();
    });
  });
}

function classifyFte(fte) {
  if (fte < 1.0) return { label: "Underload", color: "#2563eb" };
  if (fte <= 1.28) return { label: "Normal", color: "#0d9488" };
  return { label: "Overload", color: "#dc2626" };
}

function calculateAll() {
  const divName = el("divisionName").value || "Divisi";
  const calDays = Math.max(1, Number(el("calendarDays").value) || 365);
  const holDays = Math.max(0, Math.min(calDays - 1, Number(el("holidayDays").value) || 0));
  const hrsDay = Math.max(1, Number(el("hoursPerDay").value) || 8);
  const allowPct = Math.max(0, Math.min(80, Number(el("allowancePct").value) || 0));

  const hke = calDays - holDays;
  const effRatio = (100 - allowPct) / 100;
  const totalAvailHours = hke * hrsDay;
  const effHoursYear = totalAvailHours * effRatio;
  const effMinDay = hrsDay * 60 * effRatio;
  const allowMinDay = hrsDay * 60 * (allowPct / 100);

  const workerFtes = workersState.map((w) => {
    const fte = (w.minutes + allowMinDay) / (hrsDay * 60);
    return { name: w.name, minutes: w.minutes, fte, cat: classifyFte(fte) };
  });

  const totalFte = workerFtes.reduce((acc, w) => acc + w.fte, 0);
  const avgFte = workerFtes.length > 0 ? totalFte / workerFtes.length : 0;
  const avgCat = classifyFte(avgFte);
  const actualCount = workerFtes.length;
  const optimalCount = Math.max(1, Math.round(totalFte / 1.15));
  const diff = optimalCount - actualCount;

  el("wkePill").textContent = `WKE: ${fmt(effMinDay, 1)} menit/hari`;
  el("outHke").textContent = `${hke} hari`;
  el("outAnnualWke").textContent = `Total Kerja Efektif: ${fmt(effHoursYear, 1)} jam/thn`;
  el("outAvgFte").textContent = fmt(avgFte, 2);
  el("outCategory").textContent = `Kategori BKN: ${avgCat.label}`;
  el("outTotalFte").textContent = fmt(totalFte, 2);
  el("outActualCount").textContent = `Karyawan Aktual: ${actualCount} orang`;
  el("outOptimalCount").textContent = `${optimalCount} orang`;
  el("outDiffCount").textContent =
    diff === 0 ? "Selisih: 0 orang (Sudah Optimal)" : diff > 0 ? `Saran: Tambah ${diff} orang` : `Saran: Kurangi ${Math.abs(diff)} orang`;

  const alertBox = el("fteAlert");
  if (avgFte > 1.28) {
    alertBox.className = "alert-banner alert-danger";
    alertBox.innerHTML = `<strong>OVERLOAD (${divName}):</strong> Rata-rata indeks FTE (${fmt(avgFte, 2)}) melebihi batas normal 1,28. Disarankan menambah tenaga kerja atau mendistribusikan ulang tugas.`;
  } else if (avgFte < 1.0) {
    alertBox.className = "alert-banner alert-warn";
    alertBox.innerHTML = `<strong>UNDERLOAD (${divName}):</strong> Rata-rata indeks FTE (${fmt(avgFte, 2)}) di bawah 1,00. Staf memiliki kapasitas waktu luang berlebih; pertimbangkan rotasi atau pengayaan tugas.`;
  } else {
    alertBox.className = "alert-banner alert-ok";
    alertBox.innerHTML = `<strong>NORMAL / OPTIMAL (${divName}):</strong> Indeks FTE rata-rata (${fmt(avgFte, 2)}) berada pada rentang ideal BKN (1,00–1,28). Alokasi SDM saat ini sudah seimbang.`;
  }

  el("calcSteps").innerHTML = `
    <div class="step-box">
      <strong>1. Hari Kerja Efektif (HKE)</strong>
      <span class="step-formula">HKE = ${calDays} - ${holDays} = ${hke} hari</span>
      <div>Total jam tersedia = <strong>${totalAvailHours.toLocaleString("id-ID")} jam/tahun</strong></div>
    </div>
    <div class="step-box">
      <strong>2. Waktu Kerja Efektif (WKE)</strong>
      <span class="step-formula">${totalAvailHours} × ${fmt(effRatio * 100, 0)}% = ${fmt(effHoursYear, 1)} jam/thn</span>
      <div>Waktu efektif harian = <strong>${fmt(effMinDay, 1)} menit/hari</strong></div>
    </div>
    <div class="step-box">
      <strong>3. Indeks FTE Rata-rata</strong>
      <span class="step-formula">Total FTE (${fmt(totalFte, 2)}) ÷ ${actualCount} staf</span>
      <div>Indeks FTE = <strong>${fmt(avgFte, 2)} (${avgCat.label})</strong></div>
    </div>
    <div class="step-box">
      <strong>4. Rekomendasi Kebutuhan SDM</strong>
      <span class="step-formula">Aktual: ${actualCount} · Optimal: ${optimalCount}</span>
      <div>Status: <strong>${diff === 0 ? "Sesuai & Seimbang" : diff > 0 ? "Butuh Penambahan" : "Kelebihan Kapasitas"}</strong></div>
    </div>
  `;

  drawFteChart(workerFtes);
}

function drawFteChart(workers) {
  const svg = el("fteChart");
  const maxFte = Math.max(1.5, ...workers.map((w) => w.fte)) * 1.15;
  const w = 680;
  const h = 230;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 38;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const yPos = (val) => padT + plotH - (val / maxFte) * plotH;

  const y100 = yPos(1.0);
  const y128 = yPos(1.28);
  const yZero = yPos(0);

  let html = `
    <rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff" rx="8" />
    <rect x="${padL}" y="${y128}" width="${plotW}" height="${y100 - y128}" fill="#ccfbf1" opacity="0.55" />
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${yZero}" stroke="#cbd5e1" stroke-width="1.5" />
    <line x1="${padL}" y1="${yZero}" x2="${w - padR}" y2="${yZero}" stroke="#cbd5e1" stroke-width="1.5" />
    <line x1="${padL}" y1="${y128}" x2="${w - padR}" y2="${y128}" stroke="#dc2626" stroke-width="1.5" stroke-dasharray="5 4" />
    <line x1="${padL}" y1="${y100}" x2="${w - padR}" y2="${y100}" stroke="#0d9488" stroke-width="1.5" stroke-dasharray="5 4" />
    <text x="${w - padR - 4}" y="${y128 - 5}" text-anchor="end" font-size="10.5" fill="#dc2626" font-weight="700">Batas Overload (1,28)</text>
    <text x="${w - padR - 4}" y="${y100 + 13}" text-anchor="end" font-size="10.5" fill="#0f766e" font-weight="700">Batas Normal (1,00)</text>
  `;

  const slotW = plotW / workers.length;
  const barW = Math.min(64, slotW * 0.55);

  workers.forEach((wk, i) => {
    const barH = (wk.fte / maxFte) * plotH;
    const x = padL + i * slotW + (slotW - barW) / 2;
    const y = yZero - barH;
    html += `
      <rect x="${x}" y="${y}" width="${barW}" height="${barH}" rx="6" fill="${wk.cat.color}" />
      <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a">${fmt(wk.fte, 2)}</text>
      <text x="${x + barW / 2}" y="${yZero + 18}" text-anchor="middle" font-size="11.5" fill="#475569">${wk.name}</text>
    `;
  });

  svg.innerHTML = html;
}

function loadPreset(key) {
  const p = PRESETS[key];
  el("divisionName").value = p.divisionName;
  el("calendarDays").value = p.calendarDays;
  el("holidayDays").value = p.holidayDays;
  el("hoursPerDay").value = p.hoursPerDay;
  el("allowancePct").value = p.allowancePct;
  workersState = structuredClone(p.workers);
  renderWorkers();
  calculateAll();
}

["divisionName", "calendarDays", "holidayDays", "hoursPerDay", "allowancePct"].forEach((id) => {
  el(id).addEventListener("input", calculateAll);
});

el("btnAddWorker").addEventListener("click", () => {
  workersState.push({ name: `Karyawan ${workersState.length + 1}`, minutes: 330 });
  renderWorkers();
  calculateAll();
});

el("btnResetJurnal").addEventListener("click", () => loadPreset("crispy"));
el("btnPresetProcessing").addEventListener("click", () => loadPreset("processing"));

loadPreset("crispy");
