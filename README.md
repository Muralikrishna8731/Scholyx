# 🎓 Scholyx — Scholarship Information and Eligibility Checker

A web-based platform designed to help students discover scholarship opportunities and check their eligibility based on academic performance, family income, category, course, and other scholarship requirements.

## 📌 About the Project

Finding suitable scholarships can be challenging because eligibility criteria vary across scholarship providers. Scholyx aims to provide a centralized platform where students can explore scholarship opportunities, understand eligibility requirements, and determine whether they qualify based on their profiles.

## ✨ Key Features

- 🔍 Browse and search available scholarships
- 🎯 Check scholarship eligibility based on student profiles
- 📋 View scholarship eligibility criteria
- 💰 View scholarship benefits and amounts
- 📅 Track application deadlines
- 📄 View required documents
- 🔖 Save relevant scholarships

## 🛠️ Technology Stack

### Frontend

- React.js
- Vite

### Backend

- Python
- Django
- Django REST Framework

### Database

- MySQL

### Development Tools

- Git and GitHub
- Visual Studio Code
- Postman

## 📂 Project Structure

```text
Scholyx/
├── backend/
│   ├── config/
│   ├── accounts/
│   ├── scholarships/
│   ├── eligibility/
│   ├── manage.py
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## 🚀 Getting Started

### Prerequisites

Ensure the following tools are installed:

- Python
- Node.js and npm
- MySQL
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/Madhurashastry14/Scholyx.git
cd Scholyx
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
python -m venv venv
```

Activate the virtual environment.

**Windows (PowerShell):**

```powershell
.\venv\Scripts\Activate.ps1
```

Install the Python dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside the `backend` directory and configure your local MySQL credentials:

```env
DB_NAME=scholyx
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_HOST=localhost
DB_PORT=3306
```

Create the `scholyx` database in MySQL if it does not already exist.

Run the database migrations and populate the scholarship eligibility pickers:

```bash
python manage.py migrate
python manage.py seed_eligibility_options
```

Start the Django development server:

```bash
python manage.py runserver
```

The backend will be available at `http://127.0.0.1:8000/`.

### 3. Frontend Setup

Open a new terminal and navigate to the frontend directory from the repository root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed in the terminal, usually `http://localhost:5173/`.

## Email verification and deadline reminders

Set these values in the private `backend/.env` file using `backend/.env.example` as a reference. Keep the existing database settings.

| Variable              | Value                                                                                                          |
| --------------------- | -------------------------------------------------------------------------------------------------------------- |
| `EMAIL_HOST_USER`     | scholyx.team@gmail.com                                                                                         |
| `EMAIL_HOST_PASSWORD` | Google App Password for that address                                                                           |
| `FRONTEND_URL`        | Browser-accessible frontend origin, such as `http://localhost:5173` locally or your HTTPS origin in production |

Django submits emails through `smtp.gmail.com:587` with STARTTLS. Git ignores `backend/.env`. Run `python manage.py migrate` from `backend` before using the APIs or scheduler.

### Schedule reminders

Configure an OS scheduler on a host with access to the backend, MySQL, and Gmail SMTP. Run the command once daily at 9:00 AM to check for upcoming scholarship deadlines and send reminders to eligible students.

The command determines the target date using Django's configured `TIME_ZONE` (UTC by default). It attempts a reminder up to three times, at least 15 minutes apart, while the deadline is still two calendar days away. The database records attempt counts, the last attempt, and successful submission time. The command logs individual outcomes and exits nonzero when a submission fails.

**Linux cron** example using absolute paths to the backend and its virtual environment:

```cron
0 9 * * * cd /path/to/Scholyx/backend && /path/to/Scholyx/backend/venv/bin/python manage.py send_deadline_reminders >> /path/to/Scholyx/backend/reminders.log 2>&1
```

**Windows Task Scheduler** settings for the same command:

- Set the trigger to run daily at 9:00 AM.
- Set the recurrence interval to one day.
- Disable task repetition.
- Set **Program/script** to the full path to `backend\venv\Scripts\python.exe`.
- Set **Add arguments** to `manage.py send_deadline_reminders`.
- Set **Start in** to the full path to `backend`.
- Configure the task to run whether the user is logged on or not.
- Enable **Run task as soon as possible after a scheduled start is missed**.
- Select **Do not start a new instance** if the task is already running.

## 🚧 Project Status

**Currently under development.**

## 👥 Team

- Akanksha
- G Madhura Shastry
- Muralikrishna D
- Niveditha Marcopolo Totar

This project is being developed as a college mini project.

---
