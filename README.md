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
| `EMAIL_HOST_USER`     | Dedicated Scholyx Gmail address                                                                                |
| `EMAIL_HOST_PASSWORD` | Google App Password for that address                                                                           |
| `FRONTEND_URL`        | Browser-accessible frontend origin, such as `http://localhost:5173` locally or your HTTPS origin in production |

Django submits emails through `smtp.gmail.com:587` with STARTTLS. Git ignores `backend/.env`. Run `python manage.py migrate` from `backend` before using the APIs or scheduler. With a production frontend, ensure the host serves the React app for direct links to `/verify-email` and `/scholarships/<id>`.

### Verification API

| Method and path                 | Behavior                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/auth/email/request/` | Requires a student access token. Sends or resends the link to the registered address, with a 60-second cooldown and a `Retry-After` header on HTTP 429. |
| `POST /api/auth/email/confirm/` | Accepts a JSON `token` from the verification link. The token expires after 24 hours, can be used once, and is replaced on resend.                       |
| `GET /api/profile/me/`          | Includes the read-only `email_verified` flag.                                                                                                           |

Changing the account email through Django admin clears the verification and any outstanding link. Account maintenance scripts should save email changes with `user.save(update_fields=["email"])` so the same invalidation runs.

### Schedule reminders

Configure an OS scheduler on a host with access to the backend, MySQL, and Gmail SMTP. Run the command every 15 minutes so the target date is checked throughout the day and a failed SMTP submission can be retried. The command determines the target date in Django's configured `TIME_ZONE` (UTC by default). It attempts a reminder up to three times, at least 15 minutes apart while the deadline is still two calendar days away. The database records attempt counts, the last attempt, and successful submission time. The command logs individual outcomes and exits nonzero when a submission fails.

**Linux cron** example using absolute paths to the backend and its virtual environment:

```cron
*/15 * * * * cd /path/to/Scholyx/backend && /path/to/Scholyx/backend/venv/bin/python manage.py send_deadline_reminders >> /path/to/Scholyx/backend/reminders.log 2>&1
```

**Windows Task Scheduler** settings for the same command:

- Trigger daily and repeat every 15 minutes for one day.
- Program/script is the full path to `backend\venv\Scripts\python.exe`.
- Add arguments `manage.py send_deadline_reminders` and set **Start in** to the full path to `backend`.
- Set the task to run whether the user is logged on or not and to skip a new instance if one is already running.

Each student, scholarship, and deadline has one reminder record. Overlapping runs serialize submissions for the same student. SMTP submission and the database commit are separate operations, so an interruption after Gmail accepts a message and before Scholyx records that acceptance can lead to a repeated submission.

### Test the workflow locally

Use a development database and an inbox you control.

1. Configure the environment above, apply migrations, and start Django and Vite. Register or log in as a student using your test inbox.
2. Open the dashboard and click **Verify Email**. Expect the send confirmation. Try **Resend verification email** within a minute to see the cooldown, then after a minute to receive a new link.
3. Open the newest link and click **Verify Email** on the confirmation page. Return to the dashboard and check that the banner disappears. Open the same link again to confirm it is rejected. In Django admin, change the user's email and confirm that the banner returns.
4. In Django admin, create an active scholarship with a deadline exactly two days after `django.utils.timezone.localdate()`. Verify the student's email and mark the scholarship **Interested** in the tracker. For exclusion checks, add a scholarship with no fixed deadline and another due in three days.
5. From `backend`, run `python manage.py send_deadline_reminders` twice. Expect one reminder in the test inbox with working detail and application links, and zero submissions on the second run. For an end-to-end scheduler test, set up the task above and let it process a newly eligible scholarship while logged out of Scholyx.
6. Run the automated backend tests with `python manage.py test` from `backend` and the frontend tests with `npm test` from `frontend`. The backend tests use Django's test mail backend. On Windows PowerShell, use `npm.cmd test` if script execution is disabled.

## 🚧 Project Status

**Currently under development.**

## 👥 Team

- Akanksha
- G Madhura Shastry
- Muralikrishna D
- Niveditha Marcopolo Totar

This project is being developed as a college mini project.

---
