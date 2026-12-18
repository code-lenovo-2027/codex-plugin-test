const STORAGE_KEY = "codex-plugin-test-todos";
const THEME_KEY = "codex-plugin-test-theme";

const DEFAULT_TODOS = [
  {
    id: "sample-1",
    text: "试着添加一条自己的待办",
    completed: false,
  },
  {
    id: "sample-2",
    text: "完成后勾选左侧复选框",
    completed: false,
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

let currentFilter = "all";
let todos = loadTodos();

function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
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

    item.append(checkbox, text, deleteButton);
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
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) {
    return;
  }

  todos.unshift({
    id: createId(),
    text: text.slice(0, 120),
    completed: false,
  });
  input.value = "";
  saveTodos();
  render();
  input.focus();
});

list.addEventListener("change", (event) => {
  const checkbox = event.target.closest(
    'input[type="checkbox"][data-action="toggle"]',
  );
  if (!checkbox) {
    return;
  }

  const todo = todos.find((item) => item.id === checkbox.dataset.id);
  if (!todo) {
    return;
  }

  todo.completed = checkbox.checked;
  saveTodos();
  render();
});

list.addEventListener("click", (event) => {
  const deleteButton = event.target.closest(
    'button[data-action="delete"]',
  );
  if (!deleteButton) {
    return;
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
  todos = todos.filter((todo) => !todo.completed);
  saveTodos();
  render();
});

if (themeToggle) {
  themeToggle.addEventListener("click", () => {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });
}

applyTheme(currentTheme(), false);
render();
