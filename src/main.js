import { initConfetti } from './confetti.js';

// Setup Confetti
const confetti = initConfetti();

// App State
let state = {
  habits: [],
  activeHabitId: null
};

// Calendar Current Render Pointers
let currentYear = new Date().getFullYear();
let currentMonth = new Date().getMonth();

// Web Audio API feedback triggers
function playCheckinSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    
    osc.start();
    osc.frequency.exponentialRampToValueAtTime(900, ctx.currentTime + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.stop(ctx.currentTime + 0.22);
  } catch (e) {
    console.warn("AudioContext audio prevented or unsupported", e);
  }
}

function playUnlockSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(330, ctx.currentTime); // E4
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    
    osc.start();
    osc.frequency.setValueAtTime(440, ctx.currentTime + 0.08); // A4
    osc.frequency.setValueAtTime(554, ctx.currentTime + 0.16); // C#5
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.24); // E5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.4); // A5
    
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
    osc.stop(ctx.currentTime + 0.65);
  } catch (e) {
    console.warn("AudioContext audio prevented or unsupported", e);
  }
}

// Date Format helper: YYYY-MM-DD
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Load state from localStorage or initialize defaults
function loadState() {
  const saved = localStorage.getItem('streakflow_state');
  if (saved) {
    try {
      state = JSON.parse(saved);
      if (typeof state.experience === 'undefined') state.experience = 0;
      if (typeof state.level === 'undefined') state.level = 1;
      if (typeof state.pilotName === 'undefined') state.pilotName = 'RECON_PILOT';
    } catch (e) {
      console.error("Failed to parse state", e);
      initializeDefaults();
    }
  } else {
    initializeDefaults();
  }
}

function saveState() {
  localStorage.setItem('streakflow_state', JSON.stringify(state));
}

function initializeDefaults() {
  const defaultHabit = {
    id: 'habit-default-coding',
    name: 'LEARN_CODING_1H',
    description: 'Practice daily coding to increase tactical programming levels.',
    duration: 60,
    category: 'Education',
    hue: 180, // Holo Cyan
    createdAt: formatDate(new Date()),
    history: []
  };

  state.habits = [defaultHabit];
  state.activeHabitId = defaultHabit.id;
  state.experience = 0;
  state.level = 1;
  state.pilotName = 'RECON_PILOT';
  saveState();
}

// Calculate Stats for a Habit
function calculateStats(habit) {
  if (!habit) {
    return { currentStreak: 0, longestStreak: 0, totalDays: 0, completionRate: 0 };
  }

  const history = [...new Set(habit.history)].sort();
  const totalDays = history.length;

  // Calculate completion rate based on days since creation
  const createdDate = new Date(habit.createdAt);
  const todayDate = new Date();
  createdDate.setHours(0, 0, 0, 0);
  todayDate.setHours(0, 0, 0, 0);
  const diffTime = Math.abs(todayDate - createdDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  const completionRate = Math.min(100, Math.round((totalDays / diffDays) * 100)) || 0;

  // Longest Streak calculation
  let longestStreak = 0;
  if (history.length > 0) {
    longestStreak = 1;
    let currentTemp = 1;
    for (let i = 1; i < history.length; i++) {
      const prev = new Date(history[i - 1]);
      const curr = new Date(history[i]);
      prev.setHours(0, 0, 0, 0);
      curr.setHours(0, 0, 0, 0);
      const diff = (curr - prev) / (1000 * 60 * 60 * 24);

      if (diff === 1) {
        currentTemp++;
        longestStreak = Math.max(longestStreak, currentTemp);
      } else if (diff > 1) {
        currentTemp = 1;
      }
    }
    longestStreak = Math.max(longestStreak, currentTemp);
  }

  // Current Streak calculation
  let currentStreak = 0;
  const todayStr = formatDate(new Date());
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(yesterday);

  const hasToday = history.includes(todayStr);
  const hasYesterday = history.includes(yesterdayStr);

  if (hasToday || hasYesterday) {
    currentStreak = 1;
    const checkDate = new Date(hasToday ? todayStr : yesterdayStr);
    while (true) {
      checkDate.setDate(checkDate.getDate() - 1);
      const checkStr = formatDate(checkDate);
      if (history.includes(checkStr)) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak, totalDays, completionRate };
}

// Achievements / Badges Definitions
const ACHIEVEMENTS = [
  {
    id: 'first-step',
    name: 'Kickstart',
    description: 'Log your first completed session.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.totalDays >= 1
  },
  {
    id: 'streak-3',
    name: 'Consistent',
    description: 'Reach a 3-day streak.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.longestStreak >= 3
  },
  {
    id: 'streak-7',
    name: 'Weekly Warrior',
    description: 'Unlock by completing a 7-day streak.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
        <path d="M12 8v8"></path>
        <path d="M9 11h6"></path>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.longestStreak >= 7
  },
  {
    id: 'streak-14',
    name: 'Unstoppable',
    description: 'Reach a 14-day streak.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2L2 7l10 5 10-5-10-5z"></path>
        <path d="M2 17l10 5 10-5"></path>
        <path d="M2 12l10 5 10-5"></path>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.longestStreak >= 14
  },
  {
    id: 'streak-30',
    name: 'Legendary Builder',
    description: 'Reach a 30-day streak.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="var(--rare-gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path>
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path>
        <path d="M4 22h16"></path>
        <path d="M10 14.66V17c0 .55-.45 1-1 1H4v2h16v-2h-5c-.55 0-1-.45-1-1v-2.34"></path>
        <path d="M12 2a4 4 0 0 1 4 4v7a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"></path>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.longestStreak >= 30
  },
  {
    id: 'streak-90',
    name: 'Habit Sage',
    description: 'Reach an elite 90-day streak.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="var(--rare-gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"></path>
        <path d="M3 20h18"></path>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => stats.longestStreak >= 90
  },
  {
    id: 'perfect-week',
    name: 'Perfect Week',
    description: 'Complete the habit every day for the last 7 calendar days.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <polyline points="12 6 12 12 14 14"></polyline>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => {
      const dates = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(formatDate(d));
      }
      return dates.every(dateStr => habit.history.includes(dateStr));
    }
  },
  {
    id: 'explorer',
    name: 'Habit Explorer',
    description: 'Track two or more habits concurrently.',
    iconSvg: (hue) => `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"></polygon>
      </svg>
    `,
    checkUnlock: (habit, habits, stats) => habits.length >= 2
  }
];

// Helper to retrieve currently active habit object
function getActiveHabit() {
  return state.habits.find(h => h.id === state.activeHabitId) || state.habits[0];
}

// Update DOM elements representing Habit Details & theme configurations
function updateHabitDetails() {
  const habit = getActiveHabit();
  if (!habit) return;

  // Set Theme Color CSS Custom Properties dynamically
  document.documentElement.style.setProperty('--theme-hue', habit.hue);

  // Focus card detail elements
  document.getElementById('current-habit-title').textContent = habit.name;
  document.getElementById('current-habit-desc').textContent = habit.description || 'No description provided.';
  document.getElementById('current-habit-duration').textContent = `${habit.duration} mins / day`;
  document.getElementById('current-habit-id-display').textContent = habit.id.toUpperCase();
  
  const categoryBadge = document.getElementById('habit-category-badge');
  categoryBadge.textContent = habit.category;
  
  // Render check-in button state
  const checkInBtn = document.getElementById('check-in-button');
  const statusMsg = document.getElementById('check-in-status');
  const todayStr = formatDate(new Date());
  const label = checkInBtn.querySelector('.check-in-label');

  if (habit.history.includes(todayStr)) {
    checkInBtn.classList.add('completed');
    statusMsg.textContent = 'MISSION STATUS: COMPLETED (+100 XP)';
    statusMsg.classList.add('success');
    if (label) label.textContent = 'MISSION COMPLETE';
  } else {
    checkInBtn.classList.remove('completed');
    statusMsg.textContent = 'MISSION STATUS: ACTIVE // READY';
    statusMsg.classList.remove('success');
    if (label) label.textContent = 'COMPLETE LOG';
  }
}

// Render Stats & Achievements section
function renderStatsAndAwards() {
  const habit = getActiveHabit();
  const stats = calculateStats(habit);

  // Focus Stats display
  document.getElementById('stat-current-streak').textContent = stats.currentStreak;
  document.getElementById('stat-best-streak').textContent = stats.longestStreak;
  document.getElementById('stat-total-completed').textContent = stats.totalDays;
  document.getElementById('stat-completion-rate').textContent = `${stats.completionRate}%`;
  document.getElementById('stat-progress-bar').style.width = `${stats.completionRate}%`;

  // Render Badges Gallery
  const container = document.getElementById('badges-container');
  container.innerHTML = '';

  ACHIEVEMENTS.forEach(ach => {
    const isUnlocked = habit ? ach.checkUnlock(habit, state.habits, stats) : false;
    
    const badge = document.createElement('div');
    badge.className = `badge-item ${isUnlocked ? 'unlocked' : 'locked'}`;
    badge.title = `${ach.name}: ${ach.description} (${isUnlocked ? 'Unlocked!' : 'Locked'})`;
    badge.innerHTML = ach.iconSvg(habit ? habit.hue : 12);
    
    // Add Click listener to view modal
    badge.addEventListener('click', () => {
      showAchievementDetail(ach, isUnlocked);
    });

    container.appendChild(badge);
  });
}

// Show achievement details inside modal
function showAchievementDetail(ach, isUnlocked) {
  const habit = getActiveHabit();
  const hue = habit ? habit.hue : 146;

  document.getElementById('achievement-modal-title').textContent = isUnlocked ? 'DECRYPTED_MODULE // SUCCESS' : 'ACCESS_RESTRICTED // ENCRYPTED';
  
  const container = document.getElementById('achievement-modal-badge-container');
  container.innerHTML = ach.iconSvg(hue);
  
  document.getElementById('achievement-modal-name').textContent = ach.name;
  document.getElementById('achievement-modal-desc').textContent = ach.description;
  
  const statusBadge = document.getElementById('achievement-modal-status');
  statusBadge.textContent = isUnlocked ? 'DECRYPTED' : 'ENCRYPTED';
  if (isUnlocked) {
    statusBadge.classList.add('unlocked');
  } else {
    statusBadge.classList.remove('unlocked');
  }

  document.getElementById('achievement-modal').classList.add('active');
}

// Generate Month Grid Calendar Days
function renderCalendar() {
  const habit = getActiveHabit();
  const daysGrid = document.getElementById('calendar-days-grid');
  daysGrid.innerHTML = '';

  // Month-Year Heading
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  document.getElementById('calendar-month-year').textContent = `${months[currentMonth]} ${currentYear}`;

  // Week padding logic (Mon = 0, Sun = 6)
  const firstDay = new Date(currentYear, currentMonth, 1);
  let startOffset = firstDay.getDay() - 1; // getDay: 0 is Sun, 1 is Mon
  if (startOffset < 0) startOffset = 6; // Mapping Sunday to end

  const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const today = new Date();
  const todayStr = formatDate(today);

  // Fill preceding empty padding cells
  for (let i = 0; i < startOffset; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'day-cell empty';
    daysGrid.appendChild(emptyCell);
  }

  // Render individual day cells
  for (let day = 1; day <= totalDaysInMonth; day++) {
    const cellDateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const cellDate = new Date(currentYear, currentMonth, day);
    
    const cell = document.createElement('div');
    cell.className = 'day-cell';
    cell.textContent = day;

    // Check matching properties
    if (cellDateStr === todayStr) {
      cell.classList.add('today');
    }
    
    // Future validation
    cellDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    if (cellDate > today) {
      cell.classList.add('future');
    } else {
      // Completed state indicator
      if (habit && habit.history.includes(cellDateStr)) {
        cell.classList.add('completed');
        // Render minimal check icon in completed cells
        cell.innerHTML = `
          ${day}
          <svg class="day-check-icon" viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        `;
      }

      // Add click handler to toggle completed date (past & today only)
      cell.addEventListener('click', () => {
        toggleDateCompletion(cellDateStr);
      });
    }

    daysGrid.appendChild(cell);
  }
}

// Toggle completion state on a specific date string
function toggleDateCompletion(dateStr) {
  const habit = getActiveHabit();
  if (!habit) return;

  const index = habit.history.indexOf(dateStr);
  const isCompleting = index === -1;

  // Capture stats before toggle to check for new unlocked achievements
  const prevStats = calculateStats(habit);
  const previouslyUnlocked = ACHIEVEMENTS.map(ach => ach.checkUnlock(habit, state.habits, prevStats));

  if (isCompleting) {
    // Add completion record
    habit.history.push(dateStr);
    
    // XP Progression
    state.experience = (state.experience || 0) + 100;
    const newLevel = Math.floor(state.experience / 1000) + 1;
    if (newLevel > state.level) {
      state.level = newLevel;
      setTimeout(() => {
        playUnlockSound();
        alert(`🚀 CHARACTER LEVEL UP! You are now Level ${state.level}!`);
      }, 500);
    }

    // Trigger celebrations
    confetti.trigger(habit.hue);
    playCheckinSound();
  } else {
    // Remove completion record
    habit.history.splice(index, 1);

    // Subtract XP
    state.experience = Math.max(0, (state.experience || 0) - 100);
    state.level = Math.floor(state.experience / 1000) + 1;
  }

  saveState();
  updateHabitDetails();
  renderCalendar();
  renderStatsAndAwards();
  updateXPHUD();

  // Evaluate if new achievements unlocked as a result of check-in
  if (isCompleting) {
    const postStats = calculateStats(habit);
    ACHIEVEMENTS.forEach((ach, i) => {
      const isCurrentlyUnlocked = ach.checkUnlock(habit, state.habits, postStats);
      if (isCurrentlyUnlocked && !previouslyUnlocked[i]) {
        // Achievement was unlocked just now!
        setTimeout(() => {
          playUnlockSound();
          showAchievementDetail(ach, true);
        }, 600);
      }
    });
  }
}

// Populate Selector Option list
function populateHabitsList() {
  const select = document.getElementById('habit-select');
  select.innerHTML = '';

  state.habits.forEach(h => {
    const opt = document.createElement('option');
    opt.value = h.id;
    opt.textContent = h.name;
    opt.selected = h.id === state.activeHabitId;
    select.appendChild(opt);
  });
}

// Switch active habit
function switchActiveHabit(id) {
  state.activeHabitId = id;
  saveState();
  
  // Re-sync UI state
  updateHabitDetails();
  renderCalendar();
  renderStatsAndAwards();
}

// Initialize Interactive DOM Event Handlers
function setupEventListeners() {
  // Habit Selection change
  document.getElementById('habit-select').addEventListener('change', (e) => {
    switchActiveHabit(e.target.value);
  });

  // Large Check-In Widget Button
  document.getElementById('check-in-button').addEventListener('click', () => {
    const todayStr = formatDate(new Date());
    toggleDateCompletion(todayStr);
  });

  // Calendar Month Navigation
  document.getElementById('prev-month-btn').addEventListener('click', () => {
    currentMonth--;
    if (currentMonth < 0) {
      currentMonth = 11;
      currentYear--;
    }
    renderCalendar();
  });

  document.getElementById('next-month-btn').addEventListener('click', () => {
    currentMonth++;
    if (currentMonth > 11) {
      currentMonth = 0;
      currentYear++;
    }
    renderCalendar();
  });

  // Modal: Add habit overlay toggle
  const addHabitModal = document.getElementById('add-habit-modal');
  document.getElementById('add-habit-btn').addEventListener('click', () => {
    addHabitModal.classList.add('active');
  });

  const closeAddModal = () => {
    addHabitModal.classList.remove('active');
    document.getElementById('add-habit-form').reset();
    
    // Reset active color selector
    document.querySelectorAll('.color-dot').forEach((d, i) => {
      if (i === 0) d.classList.add('active');
      else d.classList.remove('active');
    });
  };

  document.getElementById('close-add-habit').addEventListener('click', closeAddModal);
  document.getElementById('cancel-add-habit').addEventListener('click', closeAddModal);

  // Form submission: Create new habit
  let selectedHue = 180; // default active color preset holo cyan
  
  const colorDots = document.querySelectorAll('.color-dot');
  colorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      colorDots.forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      selectedHue = parseInt(dot.getAttribute('data-color'));
    });
  });

  document.getElementById('add-habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('habit-name').value.trim();
    const desc = document.getElementById('habit-desc').value.trim();
    const duration = parseInt(document.getElementById('habit-duration').value) || 30;
    const category = document.getElementById('habit-category').value;

    const newHabit = {
      id: 'habit-' + Date.now(),
      name,
      description: desc,
      duration,
      category,
      hue: selectedHue,
      createdAt: formatDate(new Date()),
      history: []
    };

    state.habits.push(newHabit);
    state.activeHabitId = newHabit.id;
    
    saveState();
    populateHabitsList();
    switchActiveHabit(newHabit.id);
    closeAddModal();
    
    // Play celebratory confetti for creating a new goal
    confetti.trigger(newHabit.hue);
    playUnlockSound();
  });

  // Modal Settings
  const settingsModal = document.getElementById('settings-modal');
  document.getElementById('settings-btn').addEventListener('click', () => {
    document.getElementById('settings-pilot-name').value = state.pilotName || '';
    settingsModal.classList.add('active');
  });
  
  document.getElementById('close-settings').addEventListener('click', () => {
    settingsModal.classList.remove('active');
  });

  // Pilot callsign dynamic config
  document.getElementById('settings-pilot-name').addEventListener('input', (e) => {
    state.pilotName = e.target.value.trim() || 'RECON_PILOT';
    saveState();
    updateXPHUD();
  });



  // Export Data JSON
  document.getElementById('export-data-btn').addEventListener('click', () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "streakflow_data_export.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  });

  // Import Data JSON
  const importFileInput = document.getElementById('import-file-input');
  document.getElementById('import-data-btn').addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed && Array.isArray(parsed.habits) && parsed.activeHabitId) {
          state = parsed;
          saveState();
          populateHabitsList();
          switchActiveHabit(state.activeHabitId);
          alert("Data imported successfully!");
          settingsModal.classList.remove('active');
        } else {
          alert("Invalid data format! Make sure you import a valid streakflow JSON file.");
        }
      } catch (err) {
        alert("Failed to parse JSON file!");
        console.error(err);
      }
    };
    reader.readAsText(file);
  });

  // Danger Reset Data
  document.getElementById('clear-data-btn').addEventListener('click', () => {
    if (confirm("🚨 WARNING: Are you absolutely sure you want to reset all goals and streaks? This cannot be undone!")) {
      localStorage.removeItem('streakflow_state');
      initializeDefaults();
      populateHabitsList();
      switchActiveHabit(state.activeHabitId);
      settingsModal.classList.remove('active');
      alert("All data cleared successfully.");
    }
  });

  // Modal: Edit habit overlay toggle
  const editHabitModal = document.getElementById('edit-habit-modal');
  let selectedEditHue = 12;

  const closeEditModal = () => {
    editHabitModal.classList.remove('active');
    document.getElementById('edit-habit-form').reset();
  };

  document.getElementById('edit-habit-btn').addEventListener('click', () => {
    const habit = getActiveHabit();
    if (!habit) return;

    document.getElementById('edit-habit-name').value = habit.name;
    document.getElementById('edit-habit-desc').value = habit.description || '';
    document.getElementById('edit-habit-duration').value = habit.duration;
    document.getElementById('edit-habit-category').value = habit.category;

    selectedEditHue = habit.hue;
    const editColorDots = document.querySelectorAll('.edit-color-dot');
    editColorDots.forEach(dot => {
      const dotHue = parseInt(dot.getAttribute('data-color'));
      if (dotHue === selectedEditHue) {
        dot.classList.add('active');
      } else {
        dot.classList.remove('active');
      }
    });

    editHabitModal.classList.add('active');
  });

  document.getElementById('close-edit-habit').addEventListener('click', closeEditModal);
  document.getElementById('cancel-edit-habit').addEventListener('click', closeEditModal);

  // Edit Form Color presets
  const editColorDots = document.querySelectorAll('.edit-color-dot');
  editColorDots.forEach(dot => {
    dot.addEventListener('click', () => {
      editColorDots.forEach(d => d.classList.remove('active'));
      dot.classList.add('active');
      selectedEditHue = parseInt(dot.getAttribute('data-color'));
    });
  });

  // Edit Form submission
  document.getElementById('edit-habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const habit = getActiveHabit();
    if (!habit) return;

    habit.name = document.getElementById('edit-habit-name').value.trim();
    habit.description = document.getElementById('edit-habit-desc').value.trim();
    habit.duration = parseInt(document.getElementById('edit-habit-duration').value) || 30;
    habit.category = document.getElementById('edit-habit-category').value;
    habit.hue = selectedEditHue;

    saveState();
    populateHabitsList();
    switchActiveHabit(habit.id);
    closeEditModal();
  });

  // Delete active habit goal
  document.getElementById('delete-habit-btn').addEventListener('click', () => {
    const habit = getActiveHabit();
    if (!habit) return;

    if (confirm(`Are you sure you want to delete the goal "${habit.name}" and all its streak history?`)) {
      const index = state.habits.findIndex(h => h.id === habit.id);
      if (index !== -1) {
        state.habits.splice(index, 1);
      }

      if (state.habits.length === 0) {
        initializeDefaults();
      } else {
        state.activeHabitId = state.habits[0].id;
        saveState();
      }

      populateHabitsList();
      switchActiveHabit(state.activeHabitId);
    }
  });

  // Close modals clicking on overlay background
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        if (overlay.id === 'add-habit-modal') {
          closeAddModal();
        } else if (overlay.id === 'edit-habit-modal') {
          closeEditModal();
        }
      }
    });
  });

  // Close Achievement Modal button
  document.getElementById('close-achievement').addEventListener('click', () => {
    document.getElementById('achievement-modal').classList.remove('active');
  });
}

function updateXPHUD() {
  if (typeof state.experience === 'undefined') state.experience = 0;
  if (typeof state.level === 'undefined') state.level = 1;
  if (typeof state.pilotName === 'undefined') state.pilotName = 'RECON_PILOT';

  let rank = 'RECON_CADET';
  if (state.level >= 20) rank = 'STAR_VANGUARD';
  else if (state.level >= 10) rank = 'SYSTEM_COMMANDER';
  else if (state.level >= 5) rank = 'SPACE_PIONEER';
  else if (state.level >= 2) rank = 'FLIGHT_OFFICER';

  const nextLevelXP = state.level * 1000;
  const relativeXP = state.experience % 1000;
  const percentage = (relativeXP / 1000) * 100;

  document.getElementById('player-level').textContent = state.level;
  document.getElementById('player-rank').textContent = rank;
  document.getElementById('player-xp-display').textContent = `${state.experience} / ${nextLevelXP} XP`;
  document.getElementById('player-xp-bar').style.width = `${percentage}%`;
  
  const pilotLabel = document.querySelector('.character-name');
  if (pilotLabel) {
    pilotLabel.textContent = state.pilotName.toUpperCase();
  }
}

// App Initialization entry
let initialized = false;
function init() {
  if (initialized) return;
  initialized = true;
  loadState();
  populateHabitsList();
  updateHabitDetails();
  renderCalendar();
  renderStatsAndAwards();
  updateXPHUD();
  setupEventListeners();
}

// Kickoff
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
