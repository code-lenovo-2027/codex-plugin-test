const STORAGE_KEY = "codex-plugin-test-todos";
const THEME_KEY = "codex-plugin-test-theme";

const DEFAULT_TODOS = [
  {
    id: "sample-1",
    text: "试着添加一条自己的待办",
    completed: false,
    reminderAt: null,
    reminded: false,
  },
  {
    id: "sample-2",
    text: "完成后勾选左侧复选框",
    completed: false,
    reminderAt: null,
    reminded: false,
  },
];

const form = document.querySelector("#todo-form");
const input = document.querySelector("#todo-input");
const list = document.querySelector("#todo-list");
const emptyState = document.querySelector("#empty-state");
const summary = document.querySelector("#summary");
const progressLabel = document.querySelector("#progress-label");
const progressBar = document.querySelector("#progress-bar");
const progressTrack = document.querySelector("#progress-track");
const clearCompletedButton = document.querySelector("#clear-completed");
const filterButtons = Array.from(document.querySelectorAll(".filter"));
const themeToggle = document.querySelector("#theme-toggle");
const themeIcon = document.querySelector("#theme-icon");
const themeLabel = document.querySelector("#theme-label");
const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const reminderInput = document.querySelector("#reminder-input");
const currentTime = document.querySelector("#current-time");
const currentDate = document.querySelector("#current-date");
const nextReminderTitle = document.querySelector("#next-reminder-title");
const nextReminderMeta = document.querySelector("#next-reminder-meta");
const notificationToggle = document.querySelector("#notification-toggle");
const reminderToast = document.querySelector("#reminder-toast");
const reminderToastText = document.querySelector("#reminder-toast-text");
const reminderCompleteButton = document.querySelector("#reminder-complete");
const reminderSnoozeButton = document.querySelector("#reminder-snooze");
const reminderDismissButton = document.querySelector("#reminder-dismiss");

let currentFilter = "all";
let todos = loadTodos();
let activeReminderId = null;

function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function normalizeReminderAt(value) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeTodo(item, index) {
  return {
    id:
      item && typeof item.id === "string"
        ? item.id
        : `restored-${index}-${createId()}`,
    text:
      item && typeof item.text === "string" ? item.text.slice(0, 120) : "",
    completed: Boolean(item && item.completed),
    reminderAt: normalizeReminderAt(item && item.reminderAt),
    reminded: Boolean(item && item.reminded),
  };
}

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_TODOS.map(normalizeTodo);
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return DEFAULT_TODOS.map(normalizeTodo);
    }

    return parsed
      .map(normalizeTodo)
      .filter((todo) => todo.text.trim().length > 0);
  } catch {
    return DEFAULT_TODOS.map(normalizeTodo);
  }
}

function saveTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch {
    // 浏览器禁用本地存储时，页面仍可正常使用。
  }
}

function toDateTimeLocalValue(value) {
  if (!value) {
    return "";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate(),
  )}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function parseReminderInput(value) {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function formatClock(date) {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(
    date.getSeconds(),
  )}`;
}

function formatDate(date) {
  const weekdays = [
    "星期日",
    "星期一",
    "星期二",
    "星期三",
    "星期四",
    "星期五",
    "星期六",
  ];
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${
    weekdays[date.getDay()]
  }`;
}

function formatReminderTime(ms, now) {
  const target = new Date(ms);
  if (Number.isNaN(target.getTime())) {
    return "";
  }
  const nowDate = new Date(now);
  const startOfToday = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate(),
  ).getTime();
  const startOfTarget = new Date(
    target.getFullYear(),
    target.getMonth(),
    target.getDate(),
  ).getTime();
  const dayDiff = Math.round((startOfTarget - startOfToday) / 86400000);
  const hm = `${pad2(target.getHours())}:${pad2(target.getMinutes())}`;

  if (dayDiff === 0) {
    return `今天 ${hm}`;
  }
  if (dayDiff === 1) {
    return `明天 ${hm}`;
  }
  if (dayDiff === -1) {
    return `昨天 ${hm}`;
  }
  if (target.getFullYear() === nowDate.getFullYear()) {
    return `${target.getMonth() + 1}月${target.getDate()}日 ${hm}`;
  }
  return `${target.getFullYear()}年${target.getMonth() + 1}月${target.getDate()}日 ${hm}`;
}

function formatRelativeTime(ms, now) {
  const diff = ms - now;

  if (diff <= 0) {
    const overdue = -diff;
    if (overdue < 60000) {
      return "已到提醒时间";
    }
    if (overdue < 3600000) {
      return `已逾期 ${Math.floor(overdue / 60000)} 分钟`;
    }
    if (overdue < 86400000) {
      return `已逾期 ${Math.floor(overdue / 3600000)} 小时`;
    }
    return `已逾期 ${Math.floor(overdue / 86400000)} 天`;
  }

  if (diff < 60000) {
    return "即将提醒";
  }
  if (diff < 3600000) {
    return `还有 ${Math.ceil(diff / 60000)} 分钟`;
  }
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    return minutes === 0
      ? `还有 ${hours} 小时`
      : `还有 ${hours} 小时 ${minutes} 分钟`;
  }
  return `还有 ${Math.ceil(diff / 86400000)} 天`;
}

function reminderStatusClass(ms, now) {
  if (ms <= now) {
    return "overdue";
  }
  if (ms - now <= 30 * 60 * 1000) {
    return "soon";
  }
  return "";
}

function formatIcsDateTime(date) {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(
    date.getUTCDate(),
  )}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(
    date.getUTCSeconds(),
  )}Z`;
}

function escapeIcsText(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldIcsLine(line) {
  if (typeof TextEncoder === "undefined") {
    return line;
  }

  const encoder = new TextEncoder();
  const maxBytes = 73;
  const parts = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    if (current.length > 0 && currentBytes + charBytes > maxBytes) {
      parts.push(current);
      current = ` ${char}`;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  parts.push(current);
  return parts.join("\r\n");
}

function buildCalendarFile(todo) {
  const start = new Date(todo.reminderAt);
  if (!todo.reminderAt || Number.isNaN(start.getTime())) {
    return "";
  }

  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const summary = escapeIcsText(todo.text);
  const description = escapeIcsText("来自「我的待办清单」的提醒");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Codex Todo List//CN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${todo.id}@codex-plugin-test`,
    `DTSTAMP:${formatIcsDateTime(new Date())}`,
    `DTSTART:${formatIcsDateTime(start)}`,
    `DTEND:${formatIcsDateTime(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${summary}`,
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

function downloadTodoCalendar(todo) {
  const content = buildCalendarFile(todo);
  if (!content) {
    return false;
  }

  const blob = new Blob([content], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const safeId =
    String(todo.id)
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 40) || "reminder";

  link.href = url;
  link.download = `todo-reminder-${safeId}.ics`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return true;
}

function currentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function applyTheme(theme, persist) {
  const normalizedTheme = theme === "dark" ? "dark" : "light";
  const isDark = normalizedTheme === "dark";

  document.documentElement.dataset.theme = normalizedTheme;

  if (themeIcon) {
    themeIcon.textContent = isDark ? "☀" : "☾";
  }
  if (themeLabel) {
    themeLabel.textContent = isDark ? "浅色模式" : "深色模式";
  }
  if (themeToggle) {
    themeToggle.setAttribute(
      "aria-label",
      isDark ? "切换到浅色模式" : "切换到深色模式",
    );
  }
  if (themeColorMeta) {
    themeColorMeta.setAttribute("content", isDark ? "#0b1120" : "#f4f7fb");
  }

  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, normalizedTheme);
    } catch {
      // 浏览器禁用本地存储时，主题仍可在当前页面切换。
    }
  }
}

function updateClock() {
  const now = new Date();
  if (currentTime) {
    currentTime.textContent = formatClock(now);
  }
  if (currentDate) {
    currentDate.textContent = formatDate(now);
  }
}

function getNextReminder(now) {
  const pending = todos
    .filter((todo) => !todo.completed && todo.reminderAt)
    .map((todo) => ({
      todo,
      ms: new Date(todo.reminderAt).getTime(),
    }))
    .filter((entry) => Number.isFinite(entry.ms))
    .sort((left, right) => left.ms - right.ms);

  return pending[0] || null;
}

function updateNextReminder() {
  if (!nextReminderTitle || !nextReminderMeta) {
    return;
  }

  const now = Date.now();
  const next = getNextReminder(now);

  if (!next) {
    nextReminderTitle.textContent = "暂无待办提醒";
    nextReminderMeta.textContent = "添加任务时可以设置提醒时间";
    nextReminderMeta.className = "next-reminder-meta";
    return;
  }

  nextReminderTitle.textContent = next.todo.text;
  nextReminderMeta.textContent = `${formatReminderTime(next.ms, now)} · ${formatRelativeTime(
    next.ms,
    now,
  )}`;
  const status = reminderStatusClass(next.ms, now);
  nextReminderMeta.className = `next-reminder-meta${
    status ? ` ${status}` : ""
  }`;
}

function updateTaskReminderTimes() {
  const now = Date.now();
  for (const badge of document.querySelectorAll("[data-reminder-id]")) {
    const todo = todos.find((item) => item.id === badge.dataset.reminderId);
    if (!todo || !todo.reminderAt) {
      badge.className = "todo-reminder-badge";
      badge.textContent = "";
      continue;
    }

    const ms = new Date(todo.reminderAt).getTime();
    if (!Number.isFinite(ms)) {
      badge.className = "todo-reminder-badge";
      badge.textContent = "";
      continue;
    }

    if (todo.completed) {
      badge.className = "todo-reminder-badge";
      badge.textContent = `⏰ ${formatReminderTime(ms, now)} · 已完成`;
      continue;
    }

    const status = reminderStatusClass(ms, now);
    badge.className = `todo-reminder-badge${status ? ` ${status}` : ""}`;
    badge.textContent = `⏰ ${formatReminderTime(ms, now)} · ${formatRelativeTime(
      ms,
      now,
    )}`;
  }
}

function showReminderToast(todo) {
  if (!reminderToast || !reminderToastText) {
    return;
  }
  reminderToastText.textContent = todo.text;
  reminderToast.hidden = false;
}

function hideReminderToast() {
  if (reminderToast) {
    reminderToast.hidden = true;
  }
  if (reminderToastText) {
    reminderToastText.textContent = "";
  }
  activeReminderId = null;
}

function sendBrowserNotification(todo) {
  if (!("Notification" in window) || Notification.permission !== "granted") {
    return;
  }
  try {
    new Notification("待办提醒", {
      body: todo.text,
      tag: `codex-todo-${todo.id}`,
    });
  } catch {
    // 某些浏览器或文件页面不允许创建系统通知。
  }
}

function updateNotificationButton() {
  if (!notificationToggle) {
    return;
  }

  if (
    !("Notification" in window) ||
    typeof Notification.requestPermission !== "function"
  ) {
    notificationToggle.textContent = "浏览器不支持通知";
    notificationToggle.disabled = true;
    notificationToggle.classList.remove("granted");
    return;
  }

  const permission = Notification.permission;
  notificationToggle.classList.remove("granted");

  if (permission === "granted") {
    notificationToggle.textContent = "通知已开启";
    notificationToggle.disabled = true;
    notificationToggle.classList.add("granted");
  } else if (permission === "denied") {
    notificationToggle.textContent = "通知已被阻止";
    notificationToggle.disabled = true;
  } else {
    notificationToggle.textContent = "开启浏览器通知";
    notificationToggle.disabled = false;
  }
}

function checkDueReminders() {
  if (activeReminderId) {
    return;
  }

  const now = Date.now();
  const due = todos.find(
    (todo) =>
      !todo.completed &&
      todo.reminderAt &&
      !todo.reminded &&
      new Date(todo.reminderAt).getTime() <= now,
  );

  if (!due) {
    return;
  }

  activeReminderId = due.id;
  due.reminded = true;
  saveTodos();
  updateNextReminder();
  updateTaskReminderTimes();
  showReminderToast(due);
  sendBrowserNotification(due);
}

function visibleTodos() {
  if (currentFilter === "active") {
    return todos.filter((todo) => !todo.completed);
  }
  if (currentFilter === "completed") {
    return todos.filter((todo) => todo.completed);
  }
  return todos;
}

function render() {
  const visible = visibleTodos();
  list.replaceChildren();

  if (visible.length === 0) {
    emptyState.hidden = false;
    if (currentFilter === "active") {
      emptyState.textContent = "所有任务都完成啦。";
    } else if (currentFilter === "completed") {
      emptyState.textContent = "还没有已完成的任务。";
    } else {
      emptyState.textContent = "还没有任务，先添加第一条吧。";
    }
  } else {
    emptyState.hidden = true;
  }

  for (const todo of visible) {
    const item = document.createElement("li");
    item.className = `todo-item${todo.completed ? " completed" : ""}`;

    const main = document.createElement("div");
    main.className = "todo-main";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "todo-checkbox";
    checkbox.checked = todo.completed;
    checkbox.dataset.action = "toggle";
    checkbox.dataset.id = todo.id;
    checkbox.setAttribute(
      "aria-label",
      todo.completed
        ? `将“${todo.text}”标记为未完成`
        : `将“${todo.text}”标记为已完成`,
    );

    const text = document.createElement("span");
    text.className = "todo-text";
    text.textContent = todo.text;

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-btn";
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = todo.id;
    deleteButton.setAttribute("aria-label", `删除任务“${todo.text}”`);
    deleteButton.textContent = "删除";

    main.append(checkbox, text, deleteButton);

    const reminderRow = document.createElement("div");
    reminderRow.className = "todo-reminder-row";

    const reminderLabel = document.createElement("label");
    reminderLabel.className = "reminder-row-label";
    reminderLabel.htmlFor = `todo-reminder-${todo.id}`;
    reminderLabel.textContent = "提醒时间";

    const reminderEditor = document.createElement("input");
    reminderEditor.type = "datetime-local";
    reminderEditor.id = `todo-reminder-${todo.id}`;
    reminderEditor.className = "todo-reminder-input";
    reminderEditor.dataset.action = "set-reminder";
    reminderEditor.dataset.id = todo.id;
    reminderEditor.value = toDateTimeLocalValue(todo.reminderAt);
    reminderEditor.setAttribute(
      "aria-label",
      `设置任务“${todo.text}”的提醒时间`,
    );

    const reminderBadge = document.createElement("span");
    reminderBadge.className = "todo-reminder-badge";
    reminderBadge.dataset.reminderId = todo.id;

    const calendarButton = document.createElement("button");
    calendarButton.type = "button";
    calendarButton.className = "calendar-btn";
    calendarButton.dataset.action = "calendar";
    calendarButton.dataset.id = todo.id;
    calendarButton.textContent = "加入手机日历";

    if (!todo.reminderAt) {
      calendarButton.disabled = true;
      calendarButton.title = "请先设置提醒时间";
    } else if (todo.completed) {
      calendarButton.disabled = true;
      calendarButton.title = "任务已完成";
    } else {
      calendarButton.title = "下载 .ics 日历文件，打开后可添加到手机系统日历";
    }

    reminderRow.append(
      reminderLabel,
      reminderEditor,
      reminderBadge,
      calendarButton,
    );
    item.append(main, reminderRow);
    list.append(item);
  }

  const total = todos.length;
  const completed = todos.filter((todo) => todo.completed).length;
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

  summary.textContent = total === 0 ? "0 项任务" : `${completed} / ${total} 已完成`;
  progressLabel.textContent = `${percent}%`;
  progressBar.style.width = `${percent}%`;
  progressTrack.setAttribute("aria-valuenow", String(percent));
  clearCompletedButton.disabled = completed === 0;

  updateClock();
  updateNextReminder();
  updateTaskReminderTimes();
  checkDueReminders();
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    return;
  }

  const reminderAt = reminderInput
    ? parseReminderInput(reminderInput.value)
    : null;

  todos.unshift({
    id: createId(),
    text: text.slice(0, 120),
    completed: false,
    reminderAt,
    reminded: false,
  });
  input.value = "";
  if (reminderInput) {
    reminderInput.value = "";
  }
  saveTodos();
  render();
  input.focus();
});

list.addEventListener("change", (event) => {
  const checkbox = event.target.closest(
    'input[type="checkbox"][data-action="toggle"]',
  );
  if (checkbox) {
    const todo = todos.find((item) => item.id === checkbox.dataset.id);
    if (!todo) {
      return;
    }

    todo.completed = checkbox.checked;
    if (todo.completed && activeReminderId === todo.id) {
      hideReminderToast();
    }
    saveTodos();
    render();
    return;
  }

  const reminderEditor = event.target.closest(
    'input[data-action="set-reminder"]',
  );
  if (!reminderEditor) {
    return;
  }

  const todo = todos.find((item) => item.id === reminderEditor.dataset.id);
  if (!todo) {
    return;
  }

  todo.reminderAt = parseReminderInput(reminderEditor.value);
  todo.reminded = false;
  if (activeReminderId === todo.id) {
    hideReminderToast();
  }
  saveTodos();
  render();
});

list.addEventListener("click", (event) => {
  const calendarButton = event.target.closest('button[data-action="calendar"]');
  if (calendarButton) {
    const todo = todos.find((item) => item.id === calendarButton.dataset.id);
    if (!todo || !todo.reminderAt) {
      return;
    }

    if (downloadTodoCalendar(todo)) {
      calendarButton.textContent = "已生成 ✓";
      calendarButton.disabled = true;
      setTimeout(() => {
        if (calendarButton.isConnected) {
          calendarButton.textContent = "加入手机日历";
          calendarButton.disabled = false;
        }
      }, 1800);
    }
    return;
  }

  const deleteButton = event.target.closest(
    'button[data-action="delete"]',
  );
  if (!deleteButton) {
    return;
  }

  if (deleteButton.dataset.id === activeReminderId) {
    hideReminderToast();
  }
  todos = todos.filter((item) => item.id !== deleteButton.dataset.id);
  saveTodos();
  render();
});

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter || "all";
    for (const candidate of filterButtons) {
      const isActive = candidate === button;
      candidate.classList.toggle("active", isActive);
      candidate.setAttribute("aria-selected", String(isActive));
    }
    render();
  });
}

clearCompletedButton.addEventListener("click", () => {
  const removesActiveReminder =
    activeReminderId &&
    todos.some((todo) => todo.id === activeReminderId && todo.completed);
  todos = todos.filter((todo) => !todo.completed);
  if (removesActiveReminder) {
    hideReminderToast();
  }
  saveTodos();
  render();
});

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });
}

if (reminderCompleteButton) {
  reminderCompleteButton.addEventListener("click", () => {
    if (!activeReminderId) {
      hideReminderToast();
      return;
    }

    const todo = todos.find((item) => item.id === activeReminderId);
    if (todo) {
      todo.completed = true;
      todo.reminded = true;
      saveTodos();
    }
    hideReminderToast();
    render();
  });
}

if (reminderSnoozeButton) {
  reminderSnoozeButton.addEventListener("click", () => {
    if (!activeReminderId) {
      hideReminderToast();
      return;
    }

    const todo = todos.find((item) => item.id === activeReminderId);
    if (todo) {
      todo.reminderAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      todo.reminded = false;
      saveTodos();
    }
    hideReminderToast();
    render();
  });
}

if (reminderDismissButton) {
  reminderDismissButton.addEventListener("click", () => {
    hideReminderToast();
    checkDueReminders();
  });
}

if (notificationToggle) {
  notificationToggle.addEventListener("click", async () => {
    try {
      await Notification.requestPermission();
    } catch {
      // 当前页面环境可能不支持通知权限申请。
    }
    updateNotificationButton();
  });
}

applyTheme(currentTheme(), false);
updateNotificationButton();
render();

setInterval(() => {
  updateClock();
  updateNextReminder();
  updateTaskReminderTimes();
  checkDueReminders();
}, 1000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateClock();
    updateNextReminder();
    updateTaskReminderTimes();
    checkDueReminders();
  }
});
