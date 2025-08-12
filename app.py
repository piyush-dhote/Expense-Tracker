# web app setup
from flask import Flask, request, jsonify, session
from flask_cors import CORS
import mysql.connector
from datetime import datetime
import os
from werkzeug.security import generate_password_hash, check_password_hash
import google.generativeai as genai # Gemini API
import json

app = Flask(__name__)
app.secret_key = os.getenv('FLASK_SECRET_KEY', 'default-secret-key-for-dev')

CORS(app, resources={r"/*": {"origins": "*", "supports_credentials": True, "allow_headers": ["Content-Type", "Authorization", "X-Requested-With"], "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"]}})


# Database Connection and Configuration 
DB_HOST = os.getenv('MYSQLHOST')
DB_USER = os.getenv('MYSQLUSER')
DB_PASSWORD = os.getenv('MYSQLPASSWORD')
DB_NAME = os.getenv('MYSQLDATABASE')

# Gemini API Config
genai.configure(api_key=os.getenv("GEMINI_API_KEY", "YOUR_API_KEY_HERE"))

def get_db_connection():
    """Establishes databse connection"""
    try:
        conn = mysql.connector.connect(
            host = DB_HOST,
            user = DB_USER,
            password = DB_PASSWORD,
            database = DB_NAME
        )
        return conn
    except mysql.connector.Error as err:
        print(f"Error conneting to the Database: {err}")
        return None

# getting current user id 
def get_current_user_id():
    return session.get('user_id')
 
# user authentication
@app.route('/register', methods=['POST'])
def register_user():
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid or empty JSON data'}), 400

    username = data.get('username')
    password = data.get('password')

    if not all([username, password]):
        return jsonify({'error': 'Missing username or password'}), 400

    hashed_password = generate_password_hash(password)

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    try:
        query = "INSERT INTO users (username, password) VALUES (%s, %s)"
        cursor.execute(query, (username, hashed_password))
        conn.commit()
        return jsonify({'message': 'User registered successfully', 'user_id': cursor.lastrowid}), 201
    except mysql.connector.Error as err:
        if err.errno == 1062: # MySQL error code for duplicate entry (UNIQUE constraint)
            return jsonify({'error': 'Username already exists'}), 409
        conn.rollback()
        return jsonify({'error': 'Failed to register user'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/login', methods=['POST'])
def login_user():
    """Logs in an existing user and sets session."""
    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid or empty JSON data'}), 400

    username = data.get('username')
    password = data.get('password')

    if not all([username, password]):
        return jsonify({'error': 'Missing username or password'}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = "SELECT id, password FROM users WHERE username = %s"
        cursor.execute(query, (username,))
        user = cursor.fetchone()

        if user and check_password_hash(user['password'], password):
            session['user_id'] = user['id'] # Store user ID in session
            session['username'] = username # Store username in session
            return jsonify({'message': 'Login successful', 'user_id': user['id'], 'username': username}), 200
        else:
            return jsonify({'error': 'Invalid username or password'}), 401
    except mysql.connector.Error as err:
        return jsonify({'error': 'Failed to login'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/logout', methods=['POST'])
def logout_user():
    """Logs out the current user by clearing the session."""
    session.pop('user_id', None)
    session.pop('username', None)
    return jsonify({'message': 'Logged out successfully'}), 200

@app.route('/@me', methods=['GET'])
def get_current_user_info():
    """Returns information about the currently logged-in user."""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'message': 'Not logged in'}), 401
    return jsonify({'user_id': user_id, 'username': session.get('username')}), 200

# Expense API Endpoints
@app.route('/expenses', methods = ['POST'])
def add_expense():
    """Adding a new expense for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid JSON data'}), 400

    description = data.get('description')
    amount = data.get('amount')
    category = data.get('category')
    expense_date = data.get('date') # YYYY-MM-DD

    # Validating data at every step
    if not all([description, amount, category, expense_date]):
        return jsonify({'error': 'Missing required files'}), 400
    try:
        amount = float(amount)
        # Validating date format
        datetime.strptime(expense_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Invalid amount or date format (use YYYY-MM-DD)'}), 400
    
    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    try:
        query = "INSERT INTO expenses (user_id, description, amount, category, expense_date) VALUES (%s, %s, %s, %s, %s)"
        cursor.execute(query, (user_id, description, amount, category, expense_date))
        conn.commit()
        return jsonify({'message': 'Expense added successfully', 'id': cursor.lastrowid}), 201
    except mysql.connector.Error as err:
        conn.rollback()
        return jsonify({'error': 'Failed to add expense'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/expenses', methods = ['GET'])
def get_expences():
    """Retrieving all expenses from the database for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = """
            SELECT id, description, amount, category, expense_date, created_at 
            FROM expenses
            WHERE user_id = %s 
            ORDER BY expense_date DESC, created_at DESC
        """
        cursor.execute(query, (user_id,))
        expenses = cursor.fetchall()

        # Format date objects to strings for JSON serialization
        for expense in expenses:
            if isinstance(expense['expense_date'], datetime):
                expense['expense_date'] = expense['expense_date'].strftime('%Y-%m-%d')
            if isinstance(expense['created_at'], datetime):
                expense['created_at'] = expense['created_at'].isoformat()
        return jsonify(expenses), 200
    except mysql.connector.Error as err:
        return jsonify({'error': 'Failed to retrieve expenses'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/expenses/<int:expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    """Deletes an expense by its ID for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    try:
        query = """
            DELETE FROM expenses
            WHERE id = %s AND user_id = %s
        """
        cursor.execute(query, (expense_id, user_id))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({'message': 'Expense not found or not authorized'}), 404
        return jsonify({'message': 'Expense deleted successfully'}), 200
    except mysql.connector.Error as err:
        conn.rollback()
        return jsonify({'error': 'Failed to delete expense'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/expenses/<int:expense_id>', methods=['PUT'])
def update_expense(expense_id):
    """Updates an existing expense for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid JSON data'}), 400

    description = data.get('description')
    amount = data.get('amount')
    category = data.get('category')
    expense_date = data.get('date')

    # validation again
    if not all([description, amount, category, expense_date]):
        return jsonify({'error': 'Missing required fields for update'}), 400
    try:
        amount = float(amount)
        datetime.strptime(expense_date, '%Y-%m-%d')
    except ValueError:
        return jsonify({'error': 'Invalid amount or date format (use YYYY-MM-DD)'}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor()
    try:
        query = """
            UPDATE expenses
            SET description = %s, amount = %s, category = %s, expense_date = %s
            WHERE id = %s AND user_id = %s
        """
        cursor.execute(query, (description, amount, category, expense_date, expense_id, user_id))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({'message': 'Expense not found or not authorized'}), 404
        return jsonify({'message': 'Expense updated successfully'}), 200
    except mysql.connector.Error as err:
        conn.rollback()
        return jsonify({'error': 'Failed to update expense'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/summary/categories', methods=['GET'])
def get_summary_by_categories():
    """Retrieves total spending per category for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = """
            SELECT category, SUM(amount) AS total_amount
            FROM expenses
            WHERE user_id = %s
            GROUP BY category
            ORDER BY total_amount DESC
        """

        cursor.execute(query, (user_id,))
        summary = cursor.fetchall()
        return jsonify(summary), 200
    except mysql.connector.Error as err:
        return jsonify({'error': 'Failed to retrieve category summary'}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/summary/total', methods=['GET'])
def get_total_spending():
    """Retrieves the grand total spending for current user"""
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = """
            SELECT SUM(amount) AS grand_total
            FROM expenses
            WHERE user_id = %s
        """

        cursor.execute(query, (user_id,))
        result = cursor.fetchone()
        grand_total = result['grand_total'] if result and result['grand_total'] else 0.00
        return jsonify({'grand_total': float(grand_total)}), 200
    except mysql.connector.Error as err:
        return jsonify({'error': 'Failed to retrieve total spending'}), 500
    finally:
        cursor.close()
        conn.close()

# AI Feature 1: Expense Entry
@app.route('/analyze-expense', methods=['POST'])
def analyze_expense_text():
    """
    Analyzes natural language text using Gemini AI to extract expense details (description, amount, category, date).
    """
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid JSON data'}), 400

    expense_text = data.get('text')

    if not expense_text:
        return jsonify({'error': 'Missing expense text for AI analysis'}), 400

    response_schema = {
        "type": "OBJECT",
        "properties": {
            "description": {"type": "STRING", "description": "A concise description of the expense."},
            "amount": {"type": "NUMBER", "description": "The numerical amount of the expense."},
            "category": {"type": "STRING", "description": "The category of the expense (e.g., Food, Transport, Utilities, Entertainment, Shopping, Healthcare, Education, Rent, Salary, Other). If unsure, use 'Other'."},
            "date": {"type": "STRING", "description": "The date of the expense in YYYY-MM-DD format. If not specified, use today's date."}
        },
        "required": ["description", "amount", "category", "date"]
    }

    prompt = f"""
    Extract the following details from the expense text provided by the user:
    - description (a concise summary)
    - amount (numerical value)
    - category (choose from: Food, Transport, Utilities, Entertainment, Shopping, Healthcare, Education, Rent, Salary, Other. If not clear, default to 'Other')
    - date (in YYYY-MM-DD format. If not explicitly mentioned, use today's date).

    Return the extracted information as a JSON object matching the following schema:
    {json.dumps(response_schema, indent=2)}

    Expense Text: "{expense_text}"
    """
    try:
        model = genai.GenerativeModel('gemini-2.5-flash-preview-05-20')
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                response_mime_type="application/json",
                response_schema=response_schema
            )
        )

        if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
            extracted_data_str = response.candidates[0].content.parts[0].text
            extracted_data = json.loads(extracted_data_str)

            # Basic validation of extracted data
            if not all(k in extracted_data for k in ["description", "amount", "category", "date"]):
                raise ValueError("AI did not return all required fields.")

            # Ensure amount is float and date is valid
            try:
                extracted_data['amount'] = float(extracted_data['amount'])
            except ValueError:
                extracted_data['amount'] = 0.00 # Default to 0 if invalid

            try:
                datetime.strptime(extracted_data['date'], '%Y-%m-%d')
            except ValueError:
                extracted_data['date'] = datetime.now().strftime('%Y-%m-%d') # Default to today if invalid
            return jsonify(extracted_data), 200
        else:
            return jsonify({'error': 'Failed to get a valid AI response for analysis.'}), 500

    except genai.types.BlockedPromptException as e:
        return jsonify({'error': 'AI analysis request was blocked due to safety concerns.'}), 400
    except json.JSONDecodeError as e:
        return jsonify({'error': 'AI returned malformed data. Try rephrasing.'}), 500
    except Exception as e:
        return jsonify({'error': f'An unexpected error occurred: {str(e)}'}), 500

# AI Feature 2: Expense Q&A
@app.route('/ai-insight', methods=['POST'])
def get_ai_insight():
    """
    Provides AI-powered insights based on user's expenses and a natural language query.
    """
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    data = request.get_json()
    if not data:
        return jsonify({'error': 'Invalid JSON data'}), 400

    user_query = data.get('query')

    if not user_query:
        return jsonify({'error': 'Missing user query for AI insight'}), 400

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = "SELECT description, amount, category, expense_date FROM expenses WHERE user_id = %s ORDER BY expense_date ASC"
        cursor.execute(query, (user_id,))
        expenses = cursor.fetchall()

        # Format expenses into a readable string for the LLM
        expense_data_str = "Here is the user's expense data:\n"
        if expenses:
            for exp in expenses:
                # Ensure date is formatted correctly for the prompt
                expense_date_formatted = exp['expense_date'].strftime('%Y-%m-%d') if isinstance(exp['expense_date'], datetime) else str(exp['expense_date'])
                expense_data_str += f"- {exp['description']} (Amount: {exp['amount']:.2f}, Category: {exp['category']}, Date: {expense_date_formatted})\n"
        else:
            expense_data_str += "No expenses recorded yet."

        # Construct the prompt for the LLM
        prompt = f"""
        You are an expense analysis AI. I will provide you with a user's expense data and their question.
        Analyze the provided expense data to answer the user's question accurately and concisely.
        If the question cannot be answered from the provided data, state that clearly.
        Do not make up information. Focus only on the expense data provided.

        {expense_data_str}

        User's question: "{user_query}"

        Provide your insight/summary based on the above data.
        """
        model = genai.GenerativeModel('gemini-2.5-flash-preview-05-20')
        response = model.generate_content(prompt)

        if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
            ai_response_text = response.candidates[0].content.parts[0].text
            return jsonify({'insight': ai_response_text}), 200
        else:
            return jsonify({'error': 'Failed to get a valid response from AI.'}), 500

    except genai.types.BlockedPromptException as e:
        return jsonify({'error': 'AI request was blocked due to safety concerns.'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to get AI insight: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()

# AI Feature 3: Automatic Suggestion(Categories)
@app.route('/suggest-rules', methods=['GET'])
def suggest_rules():
    """
    Analyzes recent expenses for the current user and suggests automated categorization rules.
    """
    user_id = get_current_user_id()
    if user_id is None:
        return jsonify({'error': 'Authentication required. Please log in.'}), 401

    conn = get_db_connection()
    if conn is None:
        return jsonify({'error': 'Database connection failed'}), 500

    cursor = conn.cursor(dictionary=True)
    try:
        query = "SELECT description, category FROM expenses WHERE user_id = %s ORDER BY expense_date DESC, created_at DESC LIMIT 50"
        cursor.execute(query, (user_id,))
        recent_expenses = cursor.fetchall()

        if not recent_expenses:
            return jsonify({'suggestions': 'No sufficient expense data to suggest rules yet. Add more expenses!'}), 200

        expense_list_str = "Here are some recent expenses:\n"
        for exp in recent_expenses:
            expense_list_str += f"- Description: '{exp['description']}', Category: '{exp['category']}'\n"

        prompt = f"""
        Analyze the following list of recent expenses. Identify common patterns where certain keywords in the 'Description' consistently map to a specific 'Category'.
        Suggest automated categorization rules based on these patterns.
        For each rule, provide:
        1. A keyword or phrase from the description.
        2. The category it should map to.
        3. A brief explanation of the pattern.

        Format your suggestions clearly, for example:
        - Rule: If description contains 'Starbucks', categorize as 'Food'. (Pattern: 'Starbucks' is always categorized as 'Food')
        - Rule: If description contains 'Uber' or 'Lyft', categorize as 'Transport'. (Pattern: Ride-sharing services are consistently 'Transport')

        If no clear patterns are found, state that.
        {expense_list_str}

        Automated Rule Suggestions:
        """
        model = genai.GenerativeModel('gemini-2.5-flash-preview-05-20')
        response = model.generate_content(prompt)

        if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
            ai_suggestions = response.candidates[0].content.parts[0].text
            return jsonify({'suggestions': ai_suggestions}), 200
        else:
            return jsonify({'error': 'Failed to get AI rule suggestions.'}), 500

    except genai.types.BlockedPromptException as e:
        return jsonify({'error': 'AI request was blocked due to safety concerns.'}), 400
    except Exception as e:
        return jsonify({'error': f'Failed to get AI rule suggestions: {str(e)}'}), 500
    finally:
        cursor.close()
        conn.close()

if __name__ == '__main__':
    print(f"Database Host: {DB_HOST}")
    print(f"Database Name: {DB_NAME}")
    app.run(debug=True)
