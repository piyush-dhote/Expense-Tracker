# Expense Tracker with AI Features

## Project Overview

This is a full-stack web application designed to help users manage their personal finances by tracking expenses. The project integrates a robust core system with advanced AI capabilities to provide a smart and intuitive user experience.

## Features

### Core Functionality

* **User Authentication:** Secure user registration, login, and logout using Flask sessions.

* **Expense Management:**

  * Add new expenses with details like description, amount, category, and date.

  * View a comprehensive list of all your recorded expenses.

  * Edit and delete individual expenses.

* **Data Visualization & Filtering:**

  * View a summary of total spending and a breakdown of spending by category.

  * Filter expenses by category and sort by date or amount.

* **Expense Logging:** The database includes triggers (`user_log.sql`) to automatically log all expense insertions, updates, and deletions, providing an audit trail.

### AI-Powered Features (via Google Gemini API)

1. **AI Smart Expense Entry:** Allows users to describe an expense in natural language (e.g., "Bought groceries for $75.50 on July 25th"). The AI automatically extracts and pre-fills the description, amount, category, and date into the form.

2. **AI-Powered Expense Insights:** Users can ask natural language questions about their spending (e.g., "How much did I spend on food last month?") and receive a concise, data-driven answer from the AI.

3. **AI Automated Rule Suggestion:** The AI analyzes the user's spending history to identify patterns and suggest automated categorization rules (e.g., "If description contains 'Starbucks', categorize as 'Food'").

## Tech Stack

* **Frontend:** HTML, Tailwind CSS, JavaScript

* **Backend:** Python with Flask

* **Database:** MySQL

* **AI:** Google Gemini API (`gemini-2.5-flash-preview-05-20`)

* **Deployment:**

  * **Frontend:** Netlify

  * **Backend & Database:** Railway

## Live Project

* **Frontend URL:** `[Your Netlify URL here]`

* **Backend API URL:** `[Your Railway Backend URL here]`

## Local Setup Guide

Follow these steps to run the project on your local machine.

### Prerequisites

* [Python 3.7+](https://www.python.org/downloads/)

* [MySQL Server](https://dev.mysql.com/downloads/mysql/)

* [Git](https://git-scm.com/) (or manually upload files)

* [Google Gemini API Key](https://ai.google.dev/) (optional, but required for AI features)

### 1. Clone the Repository

If you are using Git:

```
git clone [https://github.com/your_username/expense-tracker-project.git](https://github.com/your_username/expense-tracker-project.git)
cd expense-tracker-project

```

### 2. Set Up the Database

* Ensure your local MySQL server is running.

* Execute the `schema.sql` and `user_log.sql` files in your MySQL client (e.g., MySQL Workbench or command line) to create the database, tables, and triggers.

  ```
  # From your project root, assuming you have the MySQL CLI installed
  mysql -u root -p < schema.sql
  mysql -u root -p expense_tracker < user_log.sql
  
  ```

### 3. Configure and Run the Backend

* Install Python dependencies: `pip install -r requirements.txt`

* Open `app.py` and set your local database credentials and a strong secret key.

  ```
  DB_HOST = os.getenv('DB_HOST', 'localhost')
  DB_USER = os.getenv('DB_USER', 'root')
  DB_PASSWORD = os.getenv('DB_PASSWORD', 'your_mysql_password') # Use '' if no password
  DB_NAME = os.getenv('DB_NAME', 'expense_tracker')
  app.secret_key = os.getenv('FLASK_SECRET_KEY', 'your_long_random_hex_string_for_security_here')
  
  ```

* Run the Flask backend server:

  ```
  python3 app.py
  
  ```

  The server will run on `http://127.0.0.1:5000`.

### 4. Serve the Frontend

* Open a **new terminal window** and navigate to your project directory.

* Run a simple Python HTTP server to serve the static files:

  ```
  python3 -m http.server 8000
  
  ```

* Open your web browser and go to `http://localhost:8000`.

## Contributing

We welcome contributions! Please feel free to open issues, submit pull requests, or suggest new features.

## License

This project is licensed under the MIT License.
