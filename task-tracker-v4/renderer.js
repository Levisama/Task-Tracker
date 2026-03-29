const fs = require('fs');
const path = require('path');
const { ipcRenderer, Notification } = require('electron');

const dataPath = path.join(__dirname, 'data.json');
let data = { tasks: [] };

// Robust data loading with validation and migration
function loadData() {
  try {
    if (fs.existsSync(dataPath)) {
      const raw = fs.readFileSync(dataPath, 'utf8');
      data = JSON.parse(raw);
    } else {
      data = { tasks: [] };
      // create initial file
      safeWrite();
    }
  } catch (err) {
    console.error('Error loading data.json, resetting to defaults. Details:', err);
    data = { tasks: [] };
    // backup corrupted file if exists
    try {
      if (fs.existsSync(dataPath)) {
        const bak = dataPath + '.bak';
        fs.copyFileSync(dataPath, bak);
      }
    } catch (e) {
      // ignore bak failure
    }
    safeWrite();
  }
}

// Ensure a safe write to disk with temp file and backup
function safeWrite() {
  try {
    const bakPath = dataPath + '.bak';
    if (fs.existsSync(dataPath)) {
      try { fs.copyFileSync(dataPath, bakPath); } catch (e) { /* ignore backup errors */ }
    }
    const tempPath = dataPath + '.tmp';
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, dataPath);
  } catch (err) {
    console.error('Failed to safely write data.json:', err);
  }
}

// Debounced save to reduce disk IO and guard against concurrent writes
let saveTimer = null;
function saveData() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    // Migrate/sanitize before saving to ensure integrity on disk
    migrateAndSanitizeData();
    safeWrite();
    saveTimer = null;
  }, 150);
}

// Sanitize and migrate data structure to ensure backward compatibility
function migrateAndSanitizeData() {
  if (!data || !Array.isArray(data.tasks)) data.tasks = [];
  data.tasks = data.tasks.map(t => {
    // Ensure required fields exist with sensible defaults
    const title = t.title ?? '';
    const type = t.type ?? 'logic';
    const sprint = t.sprint ?? '';
    const deadline = t.deadline ?? '';
    const notes = t.notes ?? '';
    const completed = !!t.completed;
    const priority = ['low','medium','high'].includes(t.priority) ? t.priority : 'low';
    const alertsEnabled = !!t.alertsEnabled;
    const alertLeadDays = Number.isFinite(+t.alertLeadDays) ? +t.alertLeadDays : 1;
    const notifiedAt = t.notifiedAt ?? '';
    return { title, type, sprint, deadline, notes, completed, priority, alertsEnabled, alertLeadDays, notifiedAt };
  });
}

// UI health status helper
function updateStatus(ok, message) {
  const statusEl = document.getElementById('app-status');
  if (!statusEl) return;
  if (ok) {
    statusEl.textContent = 'OK';
    statusEl.style.backgroundColor = '#d4edda';
    statusEl.style.color = '#155724';
    statusEl.title = 'Funciona correctamente';
  } else {
    statusEl.textContent = 'ERR';
    statusEl.style.backgroundColor = '#f8d7da';
    statusEl.style.color = '#721c24';
    statusEl.title = message || 'Error';
  }
}

// Initial load & migration with health status
function initData() {
  try {
    loadData();
    migrateAndSanitizeData();
    updateStatus(true);
  } catch (err) {
    console.error('Data initialization error', err);
    updateStatus(false, String(err));
  }
}
initData();

// Auto-save every 5 minutes to enhance durability
setInterval(() => {
  try {
    saveData();
  } catch (err) {
    console.error('Autosave failed', err);
    updateStatus(false, 'Autosave error');
  }
}, 5 * 60 * 1000);

const taskList = document.getElementById('task-list');
const modal = document.getElementById('modal');
const addTaskBtn = document.getElementById('add-task-btn');
const saveTaskBtn = document.getElementById('save-task');
const closeModalBtn = document.getElementById('close-modal');

const taskTitle = document.getElementById('task-title');
const taskType = document.getElementById('task-type');
const taskPriority = document.getElementById('task-priority');
const taskSprint = document.getElementById('task-sprint');
const taskDeadline = document.getElementById('task-deadline');
const taskAlerts = document.getElementById('task-alerts');
const taskAlertsLead = document.getElementById('task-alert-lead');
const taskNotes = document.getElementById('task-notes');
const searchInput = document.getElementById('search-input');
const sprintFilter = document.getElementById('sprint-filter');
const progressBarsContainer = document.getElementById('progress-bars');

const exportCsvBtn = document.getElementById('export-csv');
const exportPdfBtn = document.getElementById('export-pdf');
const typeFilterButtons = document.querySelectorAll('.type-filter');
const priorityFilterButtons = document.querySelectorAll('.priority-filter');

function saveData() {
  fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
}

function renderTasks() {
  const searchQuery = (searchInput.value || '').toLowerCase();
  const sprintQuery = (sprintFilter.value || '').toLowerCase();
  // active filters
  const activeTypeBtn = Array.from(typeFilterButtons).find(b => b.classList.contains('active'));
  const typeFilter = activeTypeBtn ? activeTypeBtn.dataset.filter : 'all';
  const activePriorityBtn = Array.from(priorityFilterButtons).find(b => b.classList.contains('active'));
  const priorityFilter = activePriorityBtn ? activePriorityBtn.dataset.filter : 'all-priority';

  taskList.innerHTML = '';
  data.tasks
    .filter(t => (typeFilter === 'all' || t.type === typeFilter))
    .filter(t => t.title.toLowerCase().includes(searchQuery) || t.notes.toLowerCase().includes(searchQuery))
    .filter(t => (sprintQuery === '' || (t.sprint || '').toLowerCase().includes(sprintQuery)))
    .filter(t => (priorityFilter === 'all-priority' || t.priority === priorityFilter))
    .forEach((task, idx) => {
      const div = document.createElement('div');
      div.className = 'task-item';
      if (task.completed) div.classList.add('completed');
      div.draggable = true;
      div.dataset.index = idx;
      const priorityClass = task.priority ? 'badge-' + task.priority : 'badge-low';
      div.innerHTML = `<strong>${task.title}</strong> <span class="badge ${priorityClass}">${task.priority || 'low'}</span> [${task.type}] <em>(${task.sprint || 'Sin sprint'})</em><br>Deadline: ${task.deadline || 'N/A'}<br>${task.notes}`;

      // Toggle completed
      div.addEventListener('click', (e) => {
        if (e.target.tagName !== 'BUTTON') {
          task.completed = !task.completed;
          saveData();
          renderTasks();
        }
      });

      // Drag & drop
      div.addEventListener('dragstart', (e) => { div.classList.add('dragging'); e.dataTransfer.setData('text/plain', idx); });
      div.addEventListener('dragend', () => { div.classList.remove('dragging'); });
      div.addEventListener('dragover', e => e.preventDefault());
      div.addEventListener('drop', e => {
        e.preventDefault();
        const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
        const toIndex = idx;
        const [moved] = data.tasks.splice(fromIndex, 1);
        data.tasks.splice(toIndex, 0, moved);
        saveData();
        renderTasks();
      });

      taskList.appendChild(div);
    });

  renderProgress();
  checkDeadlines();
}

function renderProgress() {
  const sprints = {};
  data.tasks.forEach(t => {
    const sp = t.sprint || 'Sin sprint';
    if (!sprints[sp]) sprints[sp] = { total: 0, completed: 0 };
    sprints[sp].total += 1;
    if (t.completed) sprints[sp].completed += 1;
  });
  progressBarsContainer.innerHTML = '';
  Object.entries(sprints).forEach(([s, stats]) => {
    const pct = stats.total === 0 ? 0 : Math.round((stats.completed / stats.total) * 100);
    const bar = document.createElement('div');
    bar.className = 'progress-bar';
    bar.innerHTML = `<div class="progress-bar-inner" style="width:${pct}%">${s}: ${pct}%</div>`;
    progressBarsContainer.appendChild(bar);
  });
}

function checkDeadlines() {
  const now = new Date();
  const today = now.toDateString();
  data.tasks.forEach(task => {
    if (!task.deadline || task.completed) return;
    const deadline = new Date(task.deadline);
    const diffDays = Math.ceil((deadline - now) / (1000 * 60 * 60 * 24));
    const lead = Number.isFinite(task.alertLeadDays) ? task.alertLeadDays : 1;
    if (diffDays >= 0 && diffDays <= lead && task.alertsEnabled) {
      if (task.notifiedAt !== today) {
        new Notification({ title: 'Tarea próxima a vencer', body: `${task.title} vence el ${task.deadline}` }).show();
        task.notifiedAt = today;
        saveData();
      }
    }
  });
}

// Events
addTaskBtn.addEventListener('click', () => modal.classList.remove('hidden'));
closeModalBtn.addEventListener('click', () => modal.classList.add('hidden'));

saveTaskBtn.addEventListener('click', () => {
  const newTask = {
    title: taskTitle.value,
    type: taskType.value,
    sprint: taskSprint.value,
    deadline: taskDeadline.value,
    notes: taskNotes.value,
    completed: false,
    priority: taskPriority.value,
    alertsEnabled: !!taskAlerts.checked,
    alertLeadDays: Number(taskAlertsLead.value) || 1,
    notifiedAt: ''
  };
  data.tasks.push(newTask);
  // reset form
  taskTitle.value = '';
  taskNotes.value = '';
  taskSprint.value = '';
  taskDeadline.value = '';
  taskAlerts.checked = false;
  taskAlertsLead.value = 1;
  modal.classList.add('hidden');
  saveData();
  renderTasks();
});

searchInput.addEventListener('input', renderTasks);
sprintFilter.addEventListener('input', renderTasks);
typeFilterButtons.forEach(button => {
  button.addEventListener('click', () => {
    typeFilterButtons.forEach(b => b.classList.remove('active'));
    button.classList.add('active');
    renderTasks();
  });
});

// Priority filter behavior
priorityFilterButtons.forEach(button => {
  button.addEventListener('click', () => {
    priorityFilterButtons.forEach(b => b.classList.remove('active'));
    button.classList.add('active');
    renderTasks();
  });
});

// Export actions
if (exportCsvBtn) {
  exportCsvBtn.addEventListener('click', async () => {
    const res = await ipcRenderer.invoke('export-csv', data.tasks);
    if (!res.canceled) alert(`CSV guardado en: ${res.filePath}`);
  });
}

if (exportPdfBtn) {
  exportPdfBtn.addEventListener('click', async () => {
    const res = await ipcRenderer.invoke('export-pdf');
    if (!res.canceled) alert(`PDF guardado en: ${res.filePath}`);
  });
}

// Initialize UI
renderTasks();
