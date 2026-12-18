/* =========================================================
   SMART DUCK FARM — SCRIPT.JS (FULL INTEGRATED BACKEND & FRONTEND)
========================================================= */

// URL Web App Google Apps Script
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz28sA7PeVYajsbKWD7oVqEGiUlNboLdHx_KJ9ul19R-v6qmtvXABBhxHzwK9TPRw-f4Q/exec';

const state = {
  temperature: 30.0,
  humidity: 68,
  fanOn: localStorage.getItem('fanStatus') === 'Hidup',
  autoMode: true,
  thresholdOn: parseFloat(localStorage.getItem('thresholdOn')) || 30.0,   // Suhu maks kipas menyala
  thresholdOff: parseFloat(localStorage.getItem('thresholdOff')) || 29.0, // Suhu min kipas mati
  humMax: parseFloat(localStorage.getItem('humMax')) || 80,               // Kelembapan maks kipas menyala
  humMin: parseFloat(localStorage.getItem('humMin')) || 60,               // Kelembapan min kipas mati
};

const SENSOR_UPDATE_INTERVAL_MS = 5000; // Interval pembacaan sensor (5 detik)

/* =========================================================
   1. FUNGSI UTAMA KONTROL KIPAS (BISA DIPANGGIL VIA ONCLICK/JS)
========================================================= */
async function handleFanClick(statusAction) {
  console.log('Mengubah status kipas ke:', statusAction);

  // Update Tampilan Langsung di Browser tanpa Menunggu Respon Server
  updateAllFanUI(statusAction);

  const currentUser = JSON.parse(localStorage.getItem('user'));
  const activeUser = currentUser ? (currentUser.name || currentUser.username) : 'Sistem';
  
  const payload = {
    action: 'logFanAction',
    status: statusAction,
    user: activeUser,
    mode: state.autoMode ? 'Otomatis' : 'Manual',
    suhu: state.temperature || 0,
    kelembapan: state.humidity || 0
  };

  try {
    // Kirim Log ke Google Apps Script (Text/Plain untuk Menghindari Blokir CORS)
    await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });
    
    loadFanHistory(); // Muat ulang tabel riwayat
  } catch (err) {
    console.error('Peringatan: Gagal mengirim log ke Google Sheets, namun UI lokal tetap diperbarui.', err);
  }
}

// Menyelaraskan Elemen UI Status Kipas di Seluruh Halaman
function updateAllFanUI(statusText) {
  const isHidup = statusText === 'Hidup' || statusText === 'HIDUP';
  const displayText = isHidup ? 'Hidup' : 'Mati';
  state.fanOn = isHidup;

  // Menyimpan status ke memori lokal browser
  localStorage.setItem('fanStatus', displayText);

  const fanValueHome = document.getElementById('fanValueHome');
  const fanValueKontrol = document.getElementById('fanValueKontrol');
  const fanStatusBadge = document.getElementById('fanStatusBadge');
  const fanStatusDisplay = document.getElementById('fanStatusDisplay');

  if (fanValueHome) fanValueHome.textContent = displayText;
  if (fanValueKontrol) fanValueKontrol.textContent = displayText;

  if (fanStatusDisplay) {
    fanStatusDisplay.textContent = displayText;
    fanStatusDisplay.className = `fan-status-badge ${isHidup ? 'hidup' : 'mati'}`;
  }

  if (fanStatusBadge) {
    fanStatusBadge.textContent = displayText;
    fanStatusBadge.className = `status-card-value ${isHidup ? 'status-panas' : ''}`;
  }
}

// Memuat Riwayat Kipas (Termasuk Suhu & Kelembapan) dari Google Sheets
async function loadFanHistory() {
  const tabelRiwayatKipas = document.getElementById('tabelRiwayatKipas') || document.getElementById('fanHistoryTableBody');
  if (!tabelRiwayatKipas) return;

  try {
    const response = await fetch(`${SCRIPT_URL}?action=getFanHistory`);
    const logs = await response.json();

    tabelRiwayatKipas.innerHTML = '';

    if (!logs || logs.length === 0) {
      tabelRiwayatKipas.innerHTML = `
        <tr>
          <td colspan="5" class="table-loading">Belum ada riwayat aktivitas kipas.</td>
        </tr>`;
      return;
    }

    // Sinkronisasi status kipas dengan log paling baru jika tersedia
    if (logs[0] && logs[0].status) {
      updateAllFanUI(logs[0].status);
    }

    logs.forEach(log => {
      const isHidup = log.status === 'Hidup' || log.status === 'HIDUP';
      tabelRiwayatKipas.innerHTML += `
        <tr>
          <td>${log.timestamp || log.waktu || '--'}</td>
          <td>
            <span class="fan-status-badge ${isHidup ? 'hidup' : 'mati'}">
              ${log.status}
            </span>
          </td>
          <td>${log.mode || log.user || 'Manual'}</td>
          <td>${log.suhu ? log.suhu + ' °C' : '--'}</td>
          <td>${log.kelembapan ? log.kelembapan + ' %' : '--'}</td>
        </tr>`;
    });
  } catch (err) {
    console.error('Gagal memuat riwayat kipas:', err);
    tabelRiwayatKipas.innerHTML = `
      <tr>
        <td colspan="5" class="table-loading" style="color: red;">Gagal memuat riwayat dari database.</td>
      </tr>`;
  }
}

/* =========================================================
   2. EKSEKUSI SETELAH DOM SELESAI MEMUAT
========================================================= */
document.addEventListener('DOMContentLoaded', () => {

  /* --- A. PROTEKSI HALAMAN (CEK SESI LOGIN) --- */
  const currentUser = JSON.parse(localStorage.getItem('user'));
  const isLoginPage = document.getElementById('loginForm') !== null;

  if (!currentUser && !isLoginPage) {
    window.location.href = 'login.html';
    return;
  }

  /* --- B. TOGGLE PASSWORD & FITUR LOGIN --- */
  const togglePassword = document.getElementById('togglePassword');
  const passwordInput = document.getElementById('passwordInput');
  const loginForm = document.getElementById('loginForm');
  const loginMessage = document.getElementById('loginMessage');
  const btnLogin = document.getElementById('btnLogin');

  if (togglePassword && passwordInput) {
    togglePassword.addEventListener('click', () => {
      const isHidden = passwordInput.type === 'password';
      passwordInput.type = isHidden ? 'text' : 'password';
      togglePassword.classList.toggle('fa-eye', !isHidden);
      togglePassword.classList.toggle('fa-eye-slash', isHidden);
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const usernameInput = document.getElementById('userInput') || document.querySelector('input[type="text"]');
      const username = usernameInput ? usernameInput.value : '';
      const password = passwordInput ? passwordInput.value : '';

      if (loginMessage) {
        loginMessage.style.color = '#333';
        loginMessage.textContent = 'Memeriksa kredensial...';
      }
      if (btnLogin) btnLogin.disabled = true;

      try {
        const response = await fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: "login", username: username, password: password })
        });

        const result = await response.json();

        if (result.status === 'success') {
          if (loginMessage) {
            loginMessage.style.color = 'green';
            loginMessage.textContent = 'Login berhasil! Mengalihkan...';
          }
          localStorage.setItem('user', JSON.stringify(result.user));
          setTimeout(() => {
            window.location.href = 'dashboard.html';
          }, 1000);
        } else {
          if (loginMessage) {
            loginMessage.style.color = 'red';
            loginMessage.textContent = result.message;
          } else {
            alert(result.message);
          }
          if (btnLogin) btnLogin.disabled = false;
        }
      } catch (error) {
        console.error('Error Login:', error);
        if (loginMessage) {
          loginMessage.style.color = 'red';
          loginMessage.textContent = 'Gagal terhubung ke server database.';
        }
        if (btnLogin) btnLogin.disabled = false;
      }
    });
  }

  /* --- C. MEMUAT DATA PROFIL & LOGOUT (SUDAH DIPERBAIKI) --- */
  if (currentUser) {
    const profileNameEl = document.getElementById('profileName');
    const profileUsernameEl = document.getElementById('profileUsername');
    const profileRoleEl = document.getElementById('profileRole');

    if (profileNameEl) profileNameEl.textContent = currentUser.name || '-';
    if (profileUsernameEl) profileUsernameEl.textContent = currentUser.username || '-';
    if (profileRoleEl) profileRoleEl.textContent = currentUser.role || '-';
  }

  const logoutBtn = document.querySelector('.btn-logout-top') || document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      localStorage.removeItem('user');
      localStorage.removeItem('fanStatus');
      window.location.href = 'login.html';
    });
  }

  /* --- D. DASHBOARD & RENDER SUHU --- */
  const tempBlock = document.getElementById('tempBlock');
  const tempValue = document.getElementById('tempValue');
  const humValue = document.getElementById('humValue');
  const fanBlockHome = document.getElementById('fanBlockHome');

  const tempBlockKontrol = document.getElementById('tempBlockKontrol');
  const tempValueKontrol = document.getElementById('tempValueKontrol');
  const fanBlockKontrol = document.getElementById('fanBlockKontrol');

  const fanTempRead = document.getElementById('fanTempRead');
  const fanHumidRead = document.getElementById('fanHumidRead');

  function getTempStatus(temp) {
    if (temp >= 38) return 'panas';
    if (temp <= 22) return 'dingin';
    return 'normal';
  }

  function applyStatusClass(elBlock, status) {
    if (!elBlock) return;
    elBlock.classList.remove('status-normal', 'status-panas', 'status-dingin');
    elBlock.classList.add('status-' + status);
  }

  function renderTemperature() {
    const label = state.temperature.toFixed(1).replace('.', ',') + '°C';
    if (tempValue) tempValue.textContent = label;
    if (tempValueKontrol) tempValueKontrol.textContent = label;
    if (humValue) humValue.textContent = state.humidity + '%';

    if (fanTempRead) fanTempRead.textContent = state.temperature.toFixed(1).replace('.', ',') + ' °C';
    if (fanHumidRead) fanHumidRead.textContent = state.humidity + ' %';

    const status = getTempStatus(state.temperature);
    applyStatusClass(tempBlock, status);
    applyStatusClass(fanBlockHome, status);
    applyStatusClass(tempBlockKontrol, status);
    applyStatusClass(fanBlockKontrol, status);
  }

  /* --- E. EVENT LISTENER TOMBOL KIPAS MANUAL & TOGGLE OTOMATIS --- */
  const onButtons = ['btnFanOn', 'btnNyalakan', 'btnNyalakanKipas'];
  const offButtons = ['btnFanOff', 'btnMatikan', 'btnMatikanKipas'];
  const autoModeToggle = document.getElementById('autoModeToggle');

  onButtons.forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        state.autoMode = false;
        if (autoModeToggle) autoModeToggle.checked = false;
        handleFanClick('Hidup');
      });
    }
  });

  offButtons.forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        state.autoMode = false;
        if (autoModeToggle) autoModeToggle.checked = false;
        handleFanClick('Mati');
      });
    }
  });

  if (autoModeToggle) {
    autoModeToggle.addEventListener('change', () => {
      state.autoMode = autoModeToggle.checked;
    });
  }

  /* --- F. FORM PENGATURAN AMBANG BATAS OTOMATIS --- */
  const thresholdForm = document.getElementById('thresholdForm');

  if (thresholdForm) {
    if (document.getElementById('thresholdOnInput')) document.getElementById('thresholdOnInput').value = state.thresholdOn;
    if (document.getElementById('thresholdOffInput')) document.getElementById('thresholdOffInput').value = state.thresholdOff;
    if (document.getElementById('humMaxInput')) document.getElementById('humMaxInput').value = state.humMax;
    if (document.getElementById('humMinInput')) document.getElementById('humMinInput').value = state.humMin;

    thresholdForm.addEventListener('submit', (e) => {
      e.preventDefault();

      state.thresholdOn = parseFloat(document.getElementById('thresholdOnInput').value) || 30.0;
      state.thresholdOff = parseFloat(document.getElementById('thresholdOffInput').value) || 29.0;
      state.humMax = parseFloat(document.getElementById('humMaxInput').value) || 80;
      state.humMin = parseFloat(document.getElementById('humMinInput').value) || 60;

      localStorage.setItem('thresholdOn', state.thresholdOn);
      localStorage.setItem('thresholdOff', state.thresholdOff);
      localStorage.setItem('humMax', state.humMax);
      localStorage.setItem('humMin', state.humMin);

      saveSettingsToSheet();
      alert('Batas otomatisasi suhu & kelembapan berhasil disimpan!');
    });
  }

  /* --- G. PENYIMPANAN & PEMBACAAN PENGATURAN DATABASE --- */
  async function loadSettings() {
    try {
      const response = await fetch(`${SCRIPT_URL}?action=getSettings`);
      const settings = await response.json();

      if (settings.temp_max) state.thresholdOn = parseFloat(settings.temp_max);
      if (settings.temp_min) state.thresholdOff = parseFloat(settings.temp_min);
      if (settings.hum_max) state.humMax = parseFloat(settings.hum_max);
      if (settings.hum_min) state.humMin = parseFloat(settings.hum_min);

      if (document.getElementById('thresholdOnInput')) document.getElementById('thresholdOnInput').value = state.thresholdOn;
      if (document.getElementById('thresholdOffInput')) document.getElementById('thresholdOffInput').value = state.thresholdOff;
      if (document.getElementById('humMaxInput')) document.getElementById('humMaxInput').value = state.humMax;
      if (document.getElementById('humMinInput')) document.getElementById('humMinInput').value = state.humMin;
    } catch (error) {
      console.error('Gagal memuat pengaturan dari Spreadsheet:', error);
    }
  }

  async function saveSettingsToSheet() {
    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: "updateSettings",
          temp_max: state.thresholdOn,
          temp_min: state.thresholdOff,
          hum_min: state.humMin,
          hum_max: state.humMax
        })
      });
      const result = await response.json();
      console.log('Status Simpan ke Sheets:', result.message);
    } catch (error) {
      console.error('Gagal menyimpan pengaturan ke Spreadsheet:', error);
    }
  }

  /* --- H. PEMANGGILAN HALAMAN RIWAYAT SENSOR --- */
  async function loadHistory() {
    try {
      const response = await fetch(`${SCRIPT_URL}?action=getHistory`);
      const logs = await response.json();

      const tableBody = document.getElementById('tabelRiwayat') || document.querySelector('table tbody');
      if (tableBody) {
        tableBody.innerHTML = '';
        logs.forEach(log => {
          tableBody.innerHTML += `
            <tr>
              <td>${log.timestamp}</td>
              <td>${log.suhu} °C</td>
              <td>${log.kelembapan} %</td>
              <td>${log.status}</td>
            </tr>
          `;
        });
      }
    } catch (error) {
      console.error('Gagal memuat riwayat sensor:', error);
    }
  }

  if (window.location.pathname.includes('riwayat.html')) {
    loadHistory();
  }

  if (window.location.pathname.includes('pengaturan.html')) {
    loadSettings();
  }

  /* --- I. SETUP GRAFIK KELEMBAPAN (CHART.JS) --- */
  let humidityChart;
  const humidityCanvas = document.getElementById('humidityChart');

  if (humidityCanvas && typeof Chart !== 'undefined') {
    const ctx = humidityCanvas.getContext('2d');

    humidityChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [{
          label: 'Kelembapan (%)',
          data: [],
          borderColor: '#4CAF50',
          backgroundColor: 'rgba(76,175,80,0.15)',
          borderWidth: 2,
          tension: 0.35,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: '#4CAF50',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { 
            suggestedMin: 30, 
            suggestedMax: 100, 
            ticks: { font: { size: 9 }, callback: (v) => v + '%' }, 
            grid: { color: '#eef2ee' } 
          },
          x: { 
            ticks: { font: { size: 8 }, maxTicksLimit: 8 }, 
            grid: { display: false } 
          }
        }
      }
    });
  }

  /* --- J. PEMBACAAN SENSOR REAL-TIME DARI GOOGLE SHEETS --- */
  async function fetchLatestSensorFromSheet() {
    try {
      const response = await fetch(`${SCRIPT_URL}?action=getLatestSensor`);
      const data = await response.json();

      if (data && data.suhu) {
        state.temperature = parseFloat(data.suhu);
        state.humidity = parseFloat(data.kelembapan);

        renderTemperature();

        // LOGIKA OTOMATIS KIPAS (Berdasarkan Suhu ATAU Kelembapan)
        if (state.autoMode) {
          const harusNyala = (state.temperature >= state.thresholdOn) || (state.humidity >= state.humMax);
          const harusMati = (state.temperature <= state.thresholdOff) && (state.humidity <= state.humMin);

          if (harusNyala && !state.fanOn) {
            handleFanClick('Hidup');
          } else if (harusMati && state.fanOn) {
            handleFanClick('Mati');
          }
        }

        // UPDATE DATA GRAFIK REAL-TIME
        if (humidityChart) {
          const timeLabel = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

          humidityChart.data.labels.push(timeLabel);
          humidityChart.data.datasets[0].data.push(state.humidity);

          if (humidityChart.data.labels.length > 20) {
            humidityChart.data.labels.shift();
            humidityChart.data.datasets[0].data.shift();
          }

          humidityChart.update();
        }
      }
    } catch (err) {
      console.error('Gagal menarik data sensor dari Google Sheets:', err);
    }
  }

  if (!isLoginPage) {
    fetchLatestSensorFromSheet();
    setInterval(fetchLatestSensorFromSheet, SENSOR_UPDATE_INTERVAL_MS);
  }

  /* --- K. INISIALISASI AWAL --- */
  const savedFanStatus = localStorage.getItem('fanStatus') || 'Mati';
  updateAllFanUI(savedFanStatus);

  if (window.location.pathname.includes('kipas.html') || document.getElementById('tabelRiwayatKipas') || document.getElementById('fanHistoryTableBody')) {
    loadFanHistory();
  }

  renderTemperature();
});