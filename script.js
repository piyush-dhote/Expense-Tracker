// script.js

// --- Configuration ---
const API_BASE_URL = 'https://expense-tracker-backend-production-9dd8.up.railway.app/'; // Ensure this matches your Flask backend URL

// --- DOM Elements ---
// Auth elements
const authSection = document.getElementById('authSection');
const authTitle = document.getElementById('authTitle');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const showLoginBtn = document.getElementById('showLoginBtn');
const mainContent = document.getElementById('mainContent');
const loggedInUsernameSpan = document.getElementById('loggedInUsername');
const logoutBtn = document.getElementById('logoutBtn');

// Expense elements
const expenseForm = document.getElementById('expenseForm');
const descriptionInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const categorySelect = document.getElementById('category');
const dateInput = document.getElementById('date');
const expenseListDiv = document.getElementById('expenseList');
const totalSpendingSpan = document.getElementById('totalSpending');
const categorySummaryUl = document.getElementById('categorySummary');
const filterCategorySelect = document.getElementById('filterCategory');
const sortOrderSelect = document.getElementById('sortOrder');
const noExpensesMessage = document.getElementById('noExpensesMessage');

// AI Smart Entry elements
const aiExpenseTextarea = document.getElementById('aiExpenseText');
const analyzeExpenseBtn = document.getElementById('analyzeExpenseBtn');
const analyzeSpinner = document.getElementById('analyzeSpinner');

// AI Insight elements
const aiInsightQueryTextarea = document.getElementById('aiInsightQuery');
const getInsightBtn = document.getElementById('getInsightBtn');
const insightSpinner = document.getElementById('insightSpinner');
const aiInsightResultDiv = document.getElementById('aiInsightResult');

// AI Rules Suggestion elements
const suggestRulesBtn = document.getElementById('suggestRulesBtn');
const rulesSpinner = document.getElementById('rulesSpinner');
const aiRulesResultDiv = document.getElementById('aiRulesResult');


// --- Message Box Elements ---
const messageBox = document.getElementById('messageBox');
const messageText = document.getElementById('messageText');
const messageActions = document.getElementById('messageActions');
let messageBoxCallback = null; // To store the callback for confirm actions

/**
 * Displays a custom message box.
 * @param {string} message The message to display.
 * @param {boolean} isConfirm True if it's a confirmation, false for just a message.
 * @param {function} callback Function to call if confirmed (only for isConfirm=true).
 */
function showMessageBox(message, isConfirm = false, callback = null) {
    messageText.textContent = message;
    messageBox.style.display = 'flex';

    if (isConfirm) {
        messageActions.style.display = 'flex';
        messageBoxCallback = callback;
    } else {
        messageActions.style.display = 'none';
        messageBoxCallback = null;
    }
}

/** Handles confirm button click in message box. */
function handleMessageBoxConfirm() {
    if (messageBoxCallback) {
        messageBoxCallback();
    }
    closeMessageBox();
}

/** Closes the message box. */
function closeMessageBox() {
    messageBox.style.display = 'none';
    messageBoxCallback = null;
}


// --- Helper Functions ---

/**
 * Formats a number as currency.
 * @param {number} amount
 * @returns {string} Formatted currency string.
 */
function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(amount);
}

/**
 * Sets the current date as default for the date input.
 */
function setTodayDate() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${yyyy}-${mm}-${dd}`;
}

/**
 * Fetches data from the API.
 * Includes credentials for session management.
 * @param {string} endpoint The API endpoint.
 * @param {string} method HTTP method (GET, POST, PUT, DELETE).
 * @param {object} [data=null] Data to send with POST/PUT requests.
 * @returns {Promise<object>} JSON response from the API.
 */
async function fetchData(endpoint, method = 'GET', data = null) {
    const options = {
        method: method,
        headers: {
            'Content-Type': 'application/json',
        },
        credentials: 'include' // IMPORTANT: Send cookies (session ID)
    };
    if (data) {
        options.body = JSON.stringify(data);
    }

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
        if (response.status === 401) { // Unauthorized
            showMessageBox('Session expired or not logged in. Please log in again.');
            showAuthSection(); // Show login/register form
            return null; // Indicate failure
        }
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
        }
        return await response.json();
    } catch (error) {
        console.error('Fetch error:', error);
        showMessageBox(`Error: ${error.message || 'Something went wrong.'}`);
        throw error; // Re-throw to allow calling functions to handle
    }
}

/**
 * Renders the list of expenses in the UI.
 * @param {Array<object>} expenses The array of expense objects.
 */
function renderExpenses(expenses) {
    expenseListDiv.innerHTML = ''; // Clear existing list

    if (expenses.length === 0) {
        noExpensesMessage.style.display = 'block';
        return;
    } else {
        noExpensesMessage.style.display = 'none';
    }

    expenses.forEach(expense => {
        const expenseCard = document.createElement('div');
        expenseCard.className = 'bg-white p-4 rounded-lg shadow flex flex-col sm:flex-row justify-between items-start sm:items-center';
        expenseCard.innerHTML = `
            <div class="flex-grow mb-2 sm:mb-0">
                <p class="text-lg font-semibold text-gray-900">${expense.description}</p>
                <p class="text-gray-600 text-sm">Category: <span class="font-medium">${expense.category}</span></p>
                <p class="text-gray-600 text-sm">Date: ${expense.expense_date}</p>
            </div>
            <div class="flex items-center space-x-3">
                <span class="text-xl font-bold text-red-600">${formatCurrency(expense.amount)}</span>
                <button class="edit-btn bg-yellow-500 hover:bg-yellow-600 text-white p-2 rounded-full shadow-md transition duration-300" data-id="${expense.id}">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.38-2.828-2.828z" />
                    </svg>
                </button>
                <button class="delete-btn bg-red-500 hover:bg-red-600 text-white p-2 rounded-full shadow-md transition duration-300" data-id="${expense.id}">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd" />
                    </svg>
                </button>
            </div>
        `;
        expenseListDiv.appendChild(expenseCard);
    });

    // Add event listeners for delete and edit buttons
    document.querySelectorAll('.delete-btn').forEach(button => {
        button.addEventListener('click', (event) => {
            const id = event.currentTarget.dataset.id;
            showMessageBox('Are you sure you want to delete this expense?', true, () => deleteExpense(id));
        });
    });

    document.querySelectorAll('.edit-btn').forEach(button => {
        button.addEventListener('click', (event) => {
            const id = parseInt(event.currentTarget.dataset.id, 10);
            const expenseToEdit = expenses.find(exp => exp.id === id);
            if (expenseToEdit) {
                populateFormForEdit(expenseToEdit);
            }
        });
    });
}

/**
 * Populates the form with expense data for editing.
 * @param {object} expense The expense object to edit.
 */
function populateFormForEdit(expense) {
    descriptionInput.value = expense.description;
    amountInput.value = expense.amount;
    categorySelect.value = expense.category;
    dateInput.value = expense.expense_date;

    // Change button to "Update" and store expense ID
    const submitButton = expenseForm.querySelector('button[type="submit"]');
    submitButton.textContent = 'Update Expense';
    submitButton.classList.remove('bg-green-500', 'hover:bg-green-600');
    submitButton.classList.add('bg-blue-500', 'hover:bg-blue-600');
    submitButton.dataset.editId = expense.id; // Store ID for update operation
}

/**
 * Resets the form after adding/updating an expense.
 */
function resetForm() {
    expenseForm.reset();
    setTodayDate(); // Set today's date again
    const submitButton = expenseForm.querySelector('button[type="submit"]');
    submitButton.textContent = 'Add Expense';
    submitButton.classList.remove('bg-blue-500', 'hover:bg-blue-600');
    submitButton.classList.add('bg-green-500', 'hover:bg-green-600');
    delete submitButton.dataset.editId; // Remove edit ID
}

/**
 * Fetches and renders the total spending summary.
 */
async function renderTotalSpending() {
    try {
        const summary = await fetchData('/summary/total');
        if (summary) { // Ensure summary is not null (due to 401)
            totalSpendingSpan.textContent = formatCurrency(summary.grand_total);
        }
    } catch (error) {
        console.error('Failed to fetch total spending:', error);
        totalSpendingSpan.textContent = formatCurrency(0);
    }
}

/**
 * Fetches and renders the category spending summary.
 */
async function renderCategorySummary() {
    try {
        const summary = await fetchData('/summary/categories');
        categorySummaryUl.innerHTML = ''; // Clear existing
        if (summary) { // Ensure summary is not null (due to 401)
            if (summary.length === 0) {
                categorySummaryUl.innerHTML = '<li class="text-center text-gray-500">No category data.</li>';
                return;
            }
            summary.forEach(item => {
                const li = document.createElement('li');
                li.textContent = `${item.category}: ${formatCurrency(item.total_amount)}`;
                categorySummaryUl.appendChild(li);
            });
        }
    } catch (error) {
        console.error('Failed to fetch category summary:', error);
        categorySummaryUl.innerHTML = '<li class="text-center text-gray-500">Error loading summary.</li>';
    }
}

/**
 * Fetches all expenses, applies filters and sorts, then renders them.
 */
let allExpenses = []; // Store all fetched expenses globally

async function fetchAndRenderAllExpenses() {
    try {
        const expenses = await fetchData('/expenses');
        if (expenses) { // Ensure expenses is not null (due to 401)
            allExpenses = expenses;
            applyFiltersAndSort();
        }
    } catch (error) {
        console.error('Failed to fetch expenses:', error);
        renderExpenses([]); // Render empty list on error
    }
}

/**
 * Applies current filters and sort order to allExpenses and renders.
 */
function applyFiltersAndSort() {
    let filteredExpenses = [...allExpenses]; // Create a mutable copy

    const selectedCategory = filterCategorySelect.value;
    if (selectedCategory !== 'all') {
        filteredExpenses = filteredExpenses.filter(expense => expense.category === selectedCategory);
    }

    const sortOption = sortOrderSelect.value;
    filteredExpenses.sort((a, b) => {
        if (sortOption === 'date_desc') {
            return new Date(b.expense_date) - new Date(a.expense_date);
        } else if (sortOption === 'date_asc') {
            return new Date(a.expense_date) - new Date(b.expense_date);
        } else if (sortOption === 'amount_desc') {
            return b.amount - a.amount;
        } else if (sortOption === 'amount_asc') {
            return a.amount - b.amount;
        }
        return 0; // Should not happen
    });

    renderExpenses(filteredExpenses);
}

// --- Authentication Logic ---

/** Shows the authentication section and hides main content. */
function showAuthSection() {
    authSection.classList.remove('hidden');
    mainContent.classList.add('hidden-until-login');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    authTitle.textContent = 'Login';
    loggedInUsernameSpan.textContent = ''; // Clear username on logout/auth screen
}

/** Shows the main expense tracker content and hides auth section. */
async function showMainContent(username) {
    authSection.classList.add('hidden');
    mainContent.classList.remove('hidden-until-login');
    loggedInUsernameSpan.textContent = username;
    // Load user-specific data after successful login
    await fetchAndRenderAllExpenses();
    await renderTotalSpending();
    await renderCategorySummary();
}

/** Checks if a user is already logged in on page load. */
async function checkLoginStatus() {
    try {
        const response = await fetchData('/@me');
        if (response && response.user_id) {
            showMessageBox(`Welcome back, ${response.username}!`);
            showMainContent(response.username);
        } else {
            showAuthSection();
        }
    } catch (error) {
        console.error('Error checking login status:', error);
        showAuthSection(); // Default to showing login if check fails
    }
}

// --- AI Feature 1: Full Natural Language Expense Entry ---

/**
 * Calls the backend to analyze expense text using Gemini AI.
 */
async function analyzeExpenseWithAI() {
    const expenseText = aiExpenseTextarea.value.trim();
    if (!expenseText) {
        showMessageBox('Please enter some text to analyze.');
        return;
    }

    analyzeExpenseBtn.disabled = true;
    analyzeSpinner.classList.remove('hidden');

    try {
        const response = await fetchData('/analyze-expense', 'POST', { text: expenseText });
        if (response) {
            // Populate the form with AI-extracted data
            descriptionInput.value = response.description || '';
            amountInput.value = response.amount || '';
            categorySelect.value = response.category || '';
            dateInput.value = response.date || '';

            showMessageBox('Expense details analyzed and pre-filled!');
        }
    } catch (error) {
        console.error('AI analysis failed:', error);
        showMessageBox('Failed to analyze expense with AI. Please try again or enter manually.');
    } finally {
        analyzeExpenseBtn.disabled = false;
        analyzeSpinner.classList.add('hidden');
    }
}

// --- AI Feature 2: AI Expense Insights ---

/**
 * Calls the backend to get AI-powered insights based on user's query.
 */
async function getAiInsight() {
    const userQuery = aiInsightQueryTextarea.value.trim();
    if (!userQuery) {
        showMessageBox('Please enter a question for AI insights.');
        return;
    }

    getInsightBtn.disabled = true;
    insightSpinner.classList.remove('hidden');
    aiInsightResultDiv.textContent = 'Analyzing your expenses...'; // Show loading message

    try {
        const response = await fetchData('/ai-insight', 'POST', { query: userQuery });
        if (response && response.insight) {
            aiInsightResultDiv.textContent = response.insight;
            showMessageBox('AI insight generated!');
        } else {
            aiInsightResultDiv.textContent = 'Could not generate insight. Please try a different question.';
        }
    } catch (error) {
        console.error('AI insight failed:', error);
        aiInsightResultDiv.textContent = 'Error getting AI insight. Please try again.';
    } finally {
        getInsightBtn.disabled = false;
        insightSpinner.classList.add('hidden');
    }
}

// --- AI Feature 3: Automated Rule Suggestion ---

/**
 * Calls the backend to get AI-powered automated rule suggestions.
 */
async function suggestAutomatedRules() {
    suggestRulesBtn.disabled = true;
    rulesSpinner.classList.remove('hidden');
    aiRulesResultDiv.textContent = 'Analyzing your spending patterns for rule suggestions...'; // Show loading message

    try {
        const response = await fetchData('/suggest-rules', 'GET'); // GET request as no body needed
        if (response && response.suggestions) {
            aiRulesResultDiv.textContent = response.suggestions;
            showMessageBox('AI rule suggestions generated!');
        } else {
            aiRulesResultDiv.textContent = 'No sufficient expense data to suggest rules yet. Add more expenses!';
        }
    } catch (error) {
        console.error('AI rule suggestion failed:', error);
        aiRulesResultDiv.textContent = 'Error getting AI rule suggestions. Please try again.';
    } finally {
        suggestRulesBtn.disabled = false;
        rulesSpinner.classList.add('hidden');
    }
}


// --- Event Listeners ---

// Toggle between login and register forms
showRegisterBtn.addEventListener('click', () => {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    authTitle.textContent = 'Register';
});

showLoginBtn.addEventListener('click', () => {
    registerForm.classList.add('hidden');
    loginForm.classList.remove('hidden');
    authTitle.textContent = 'Login';
});

// Handle Login Form Submission
loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = loginForm.elements.username.value;
    const password = loginForm.elements.password.value;

    try {
        const response = await fetchData('/login', 'POST', { username, password });
        if (response && response.user_id) {
            showMessageBox('Login successful!');
            loginForm.reset();
            showMainContent(response.username);
        }
    } catch (error) {
        // Error handled by fetchData
    }
});

// Handle Registration Form Submission
registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const username = registerForm.elements.username.value;
    const password = registerForm.elements.password.value;

    try {
        const response = await fetchData('/register', 'POST', { username, password });
        if (response && response.user_id) {
            showMessageBox('Registration successful! Please log in.');
            registerForm.reset();
            showAuthSection(); // Go back to login form
        }
    } catch (error) {
        // Error handled by fetchData
    }
});

// Handle Logout
logoutBtn.addEventListener('click', async () => {
    showMessageBox('Are you sure you want to log out?', true, async () => {
        try {
            const response = await fetchData('/logout', 'POST');
            if (response) { // Check if fetchData returned a valid response
                showMessageBox('Logged out successfully!');
                showAuthSection(); // Show login/register form
            }
        } catch (error) {
            // Log the error for debugging, fetchData already shows a message to the user
            console.error('Logout failed:', error);
        }
    });
});

// Handle AI Analyze Button Click (Full Natural Language Entry)
analyzeExpenseBtn.addEventListener('click', analyzeExpenseWithAI);

// Handle AI Insight Button Click
getInsightBtn.addEventListener('click', getAiInsight);

// Handle AI Suggest Rules Button Click
suggestRulesBtn.addEventListener('click', suggestAutomatedRules);


// Handle Expense Form Submission
expenseForm.addEventListener('submit', async (event) => {
    event.preventDefault(); // Prevent default form submission

    const expenseData = {
        description: descriptionInput.value,
        amount: parseFloat(amountInput.value),
        category: categorySelect.value,
        date: dateInput.value
    };

    const editId = expenseForm.querySelector('button[type="submit"]').dataset.editId;

    try {
        if (editId) {
            // Update existing expense
            const response = await fetchData(`/expenses/${editId}`, 'PUT', expenseData);
            if (response) showMessageBox('Expense updated successfully!');
        } else {
            // Add new expense
            const response = await fetchData('/expenses', 'POST', expenseData);
            if (response) showMessageBox('Expense added successfully!');
        }
        resetForm();
        // Re-fetch and render all data after successful operation
        await fetchAndRenderAllExpenses();
        await renderTotalSpending();
        await renderCategorySummary();
    } catch (error) {
        // Error message already handled by fetchData
    }
});

filterCategorySelect.addEventListener('change', applyFiltersAndSort);
sortOrderSelect.addEventListener('change', applyFiltersAndSort);

// --- Initial Load ---
window.onload = async () => {
    setTodayDate();
    await checkLoginStatus(); // Check login status on page load
};

/**
 * Deletes an expense from the database and updates the UI.
 * @param {string} id The ID of the expense to delete.
 */
async function deleteExpense(id) {
    try {
        const response = await fetchData(`/expenses/${id}`, 'DELETE');
        if (response) showMessageBox('Expense deleted successfully!');
        // Re-fetch and render all data after deletion
        await fetchAndRenderAllExpenses();
        await renderTotalSpending();
        await renderCategorySummary();
    } catch (error) {
        // Error message already handled by fetchData
    }
}
