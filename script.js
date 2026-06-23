/**
 * LumiSpend — Expense Tracker
 * A beginner-friendly personal finance dashboard
 * Data persists in localStorage
 */

// ============================================
// Constants & State
// ============================================

const STORAGE_KEY = 'lumispend_transactions';

/** @type {Array<{id: string, description: string, amount: number, type: 'income'|'expense', date: string}>} */
let transactions = [];

/** Current filter: 'all' | 'income' | 'expense' */
let currentFilter = 'all';

/** Current search query */
let searchQuery = '';

// ============================================
// DOM Elements
// ============================================

const els = {
  form: document.getElementById('transactionForm'),
  description: document.getElementById('description'),
  amount: document.getElementById('amount'),
  date: document.getElementById('date'),
  totalBalance: document.getElementById('totalBalance'),
  totalIncome: document.getElementById('totalIncome'),
  totalExpense: document.getElementById('totalExpense'),
  monthLabel: document.getElementById('monthLabel'),
  monthIncome: document.getElementById('monthIncome'),
  monthExpense: document.getElementById('monthExpense'),
  monthNet: document.getElementById('monthNet'),
  progressBar: document.getElementById('progressBar'),
  progressFill: document.getElementById('progressFill'),
  progressPercent: document.getElementById('progressPercent'),
  progressHint: document.getElementById('progressHint'),
  transactionList: document.getElementById('transactionList'),
  emptyState: document.getElementById('emptyState'),
  searchInput: document.getElementById('searchInput'),
  filterBtns: document.querySelectorAll('.filter__btn'),
  clearAllBtn: document.getElementById('clearAllBtn'),
  currentDate: document.getElementById('currentDate'),
  confirmModal: document.getElementById('confirmModal'),
  modalCancel: document.getElementById('modalCancel'),
  modalConfirm: document.getElementById('modalConfirm'),
};

// ============================================
// Initialization
// ============================================

/**
 * Boot the app: load data, set defaults, bind events, render UI
 */
function init() {
  loadFromStorage();
  setDefaultDate();
  updateHeaderDate();
  bindEvents();
  render();
}

/**
 * Set today's date as the default in the date input
 */
function setDefaultDate() {
  const today = new Date().toISOString().split('T')[0];
  els.date.value = today;
}

/**
 * Display formatted date in the header
 */
function updateHeaderDate() {
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  els.currentDate.textContent = new Date().toLocaleDateString('en-US', options);
}

// ============================================
// Event Bindings
// ============================================

function bindEvents() {
  // Add transaction form submit
  els.form.addEventListener('submit', handleAddTransaction);

  // Search input
  els.searchInput.addEventListener('input', (e) => {
    searchQuery = e.target.value.trim().toLowerCase();
    renderTransactionList();
  });

  // Filter buttons
  els.filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      updateFilterUI();
      renderTransactionList();
    });
  });

  // Clear all — open confirmation modal
  els.clearAllBtn.addEventListener('click', openModal);

  // Modal actions
  els.modalCancel.addEventListener('click', closeModal);
  els.modalConfirm.addEventListener('click', handleClearAll);
  els.confirmModal.querySelector('.modal__backdrop').addEventListener('click', closeModal);

  // Close modal on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.confirmModal.hidden) {
      closeModal();
    }
  });
}

// ============================================
// Transaction CRUD
// ============================================

/**
 * Handle form submission — validate and add a new transaction
 */
function handleAddTransaction(e) {
  e.preventDefault();

  const description = els.description.value.trim();
  const amount = parseFloat(els.amount.value);
  const date = els.date.value;
  const type = document.querySelector('input[name="type"]:checked').value;

  // Basic validation
  if (!description || isNaN(amount) || amount <= 0 || !date) {
    shakeForm();
    return;
  }

  const transaction = {
    id: generateId(),
    description,
    amount,
    type,
    date,
  };

  transactions.unshift(transaction); // newest first
  saveToStorage();
  render();

  // Reset form (keep today's date)
  els.form.reset();
  setDefaultDate();
  document.querySelector('input[name="type"][value="income"]').checked = true;
}

/**
 * Delete a single transaction by ID
 */
function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  saveToStorage();
  render();
}

/**
 * Remove all transactions after user confirms
 */
function handleClearAll() {
  transactions = [];
  saveToStorage();
  closeModal();
  render();
}

// ============================================
// localStorage
// ============================================

/**
 * Load transactions from localStorage
 */
function loadFromStorage() {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    transactions = data ? JSON.parse(data) : [];
  } catch {
    transactions = [];
  }
}

/**
 * Save transactions to localStorage
 */
function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

// ============================================
// Calculations
// ============================================

/**
 * Calculate total income, expenses, and balance
 */
function getTotals() {
  let income = 0;
  let expense = 0;

  transactions.forEach((t) => {
    if (t.type === 'income') {
      income += t.amount;
    } else {
      expense += t.amount;
    }
  });

  return {
    income,
    expense,
    balance: income - expense,
  };
}

/**
 * Get income, expense, and net for the current calendar month
 */
function getMonthlyTotals() {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  let income = 0;
  let expense = 0;

  transactions.forEach((t) => {
    const d = new Date(t.date + 'T00:00:00');
    if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
      if (t.type === 'income') {
        income += t.amount;
      } else {
        expense += t.amount;
      }
    }
  });

  return { income, expense, net: income - expense };
}

/**
 * Filter transactions by current filter and search query
 */
function getFilteredTransactions() {
  return transactions.filter((t) => {
    // Type filter
    if (currentFilter !== 'all' && t.type !== currentFilter) {
      return false;
    }

    // Search filter (description or amount)
    if (searchQuery) {
      const descMatch = t.description.toLowerCase().includes(searchQuery);
      const amountMatch = t.amount.toString().includes(searchQuery);
      if (!descMatch && !amountMatch) {
        return false;
      }
    }

    return true;
  });
}

// ============================================
// Rendering
// ============================================

/**
 * Re-render the entire UI
 */
function render() {
  renderSummaryCards();
  renderMonthlySummary();
  renderTransactionList();
}

/**
 * Update the three summary cards at the top
 */
function renderSummaryCards() {
  const { income, expense, balance } = getTotals();

  els.totalIncome.textContent = formatCurrency(income);
  els.totalExpense.textContent = formatCurrency(expense);
  els.totalBalance.textContent = formatCurrency(balance);

  // Color balance based on positive/negative
  els.totalBalance.style.color = balance >= 0 ? 'var(--balance)' : 'var(--expense)';
}

/**
 * Update monthly overview section and progress bar
 */
function renderMonthlySummary() {
  const now = new Date();
  const monthName = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  els.monthLabel.textContent = monthName;

  const { income, expense, net } = getMonthlyTotals();

  els.monthIncome.textContent = formatCurrency(income);
  els.monthExpense.textContent = formatCurrency(expense);
  els.monthNet.textContent = formatCurrency(net);
  els.monthNet.style.color = net >= 0 ? 'var(--income)' : 'var(--expense)';

  // Progress bar: percentage of income spent
  let percent = 0;
  if (income > 0) {
    percent = Math.min(Math.round((expense / income) * 100), 100);
  }

  els.progressFill.style.width = `${percent}%`;
  els.progressPercent.textContent = `${percent}%`;
  els.progressBar.setAttribute('aria-valuenow', percent);

  // Warning color when spending exceeds 80% of income
  if (percent >= 80) {
    els.progressFill.classList.add('progress__fill--warning');
    els.progressHint.textContent = percent >= 100
      ? 'You have spent all or more than your monthly income.'
      : 'You are approaching your monthly spending limit.';
  } else {
    els.progressFill.classList.remove('progress__fill--warning');
    els.progressHint.textContent = income > 0
      ? `You have used ${percent}% of this month's income.`
      : 'Add transactions to see your spending progress.';
  }
}

/**
 * Render the filtered transaction list
 */
function renderTransactionList() {
  const filtered = getFilteredTransactions();
  els.transactionList.innerHTML = '';

  // Show/hide empty state
  const showEmpty = filtered.length === 0;
  els.emptyState.classList.toggle('empty-state--visible', showEmpty);
  els.transactionList.style.display = showEmpty ? 'none' : 'flex';

  filtered.forEach((t) => {
    els.transactionList.appendChild(createTransactionElement(t));
  });
}

/**
 * Build a single transaction list item element
 */
function createTransactionElement(transaction) {
  const li = document.createElement('li');
  li.className = 'transaction-item';
  li.dataset.id = transaction.id;

  const isIncome = transaction.type === 'income';
  const sign = isIncome ? '+' : '-';

  li.innerHTML = `
    <div class="transaction-item__icon transaction-item__icon--${transaction.type}" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        ${isIncome
          ? '<path d="M12 19V5M5 12l7-7 7 7"/>'
          : '<path d="M12 5v14M19 12l-7 7-7-7"/>'}
      </svg>
    </div>
    <div class="transaction-item__info">
      <div class="transaction-item__desc">${escapeHtml(transaction.description)}</div>
      <div class="transaction-item__date">${formatDate(transaction.date)}</div>
    </div>
    <span class="transaction-item__amount transaction-item__amount--${transaction.type}">
      ${sign}${formatCurrency(transaction.amount)}
    </span>
    <button class="transaction-item__delete" aria-label="Delete ${escapeHtml(transaction.description)}" title="Delete">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 6L6 18M6 6l12 12"/>
      </svg>
    </button>
  `;

  // Bind delete button
  li.querySelector('.transaction-item__delete').addEventListener('click', () => {
    deleteTransaction(transaction.id);
  });

  return li;
}

/**
 * Highlight the active filter button
 */
function updateFilterUI() {
  els.filterBtns.forEach((btn) => {
    const isActive = btn.dataset.filter === currentFilter;
    btn.classList.toggle('filter__btn--active', isActive);
    btn.setAttribute('aria-selected', isActive);
  });
}

// ============================================
// Modal
// ============================================

function openModal() {
  els.confirmModal.hidden = false;
  els.modalConfirm.focus();
}

function closeModal() {
  els.confirmModal.hidden = true;
}

// ============================================
// Utilities
// ============================================

/**
 * Format a number as USD currency
 */
function formatCurrency(amount) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

/**
 * Format a date string (YYYY-MM-DD) for display
 */
function formatDate(dateStr) {
  const date = new Date(dateStr + 'T00:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * Generate a unique ID for transactions
 */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/**
 * Escape HTML to prevent XSS in rendered strings
 */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/**
 * Visual feedback when form validation fails
 */
function shakeForm() {
  els.form.style.animation = 'none';
  els.form.offsetHeight; // trigger reflow
  els.form.style.animation = 'shake 0.4s ease';
}

// Add shake keyframes dynamically
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%, 100% { transform: translateX(0); }
    20%, 60% { transform: translateX(-6px); }
    40%, 80% { transform: translateX(6px); }
  }
`;
document.head.appendChild(shakeStyle);

// ============================================
// Start the app
// ============================================

init();
