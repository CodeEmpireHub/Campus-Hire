# CampusHire

**Full-stack campus placement and recruitment management portal**

An independent MCA final-semester capstone built with the MERN stack to connect students and college placement administrators. CampusHire manages the recruitment process in one application, from job discovery and eligibility checks to applications, interview scheduling and placement analytics.

`React 19` · `JavaScript (ES6+)` · `Node.js` · `Express.js` · `MongoDB` · `REST APIs`

[Features](#features) · [Architecture](#architecture) · [Code tour](#code-tour) · [Local setup](#local-setup) · [API reference](#api-reference)

## Project at a glance

| | |
| :--- | :--- |
| **Project type** | Independent MCA final-semester academic capstone |
| **Users** | Students and placement administrators |
| **Frontend** | React, Vite, React Router, Context API, Axios, Chart.js |
| **Backend** | Node.js, Express, REST APIs, JWT, bcrypt, Multer, Nodemailer |
| **Database** | MongoDB, Mongoose; 5 data models and compound indexes |
| **Architecture** | Separate frontend and backend, 9 API modules, controller and middleware layers |

## Features

| Student portal | Administrator portal |
| :--- | :--- |
| Browse and filter jobs by location, type and eligibility | Create, edit and close job postings |
| Maintain academic profile and upload a PDF resume | Review and manage student profiles |
| Apply to eligible jobs and withdraw applications | Shortlist, reject or select applicants |
| Track application status and interview schedules | Schedule, update and cancel interviews |
| Receive portal announcements and email updates | Publish notifications and review placement analytics |

### Business logic

- Validates profile completion, job status, application deadline and minimum CGPA before creating an application.
- Supports server-side job search, filters, sorting and pagination.
- Prevents duplicate job applications using a compound unique MongoDB index; handles duplicate-key errors with HTTP 409.
- Links interviews to applications, students and jobs; supports online, offline and telephonic interview details.
- Aggregates placement data by branch, company, month and CGPA for administrative dashboards.

## Architecture

```mermaid
flowchart LR
    Student[Student] --> UI[React frontend]
    Admin[Placement admin] --> UI
    UI -->|Axios / REST API| API[Express backend]
    API --> Middleware[JWT and role middleware]
    Middleware --> Controllers[Business logic / controllers]
    Controllers --> Models[Mongoose models]
    Models --> DB[(MongoDB)]
    Controllers --> Files[Protected PDF storage]
    Controllers --> Mail[Nodemailer / SMTP]
```

**Data models:** User, Job, Application, Interview and Notification. An application references a student and a job; an interview references the application, student and job.

## Security and data integrity

- Password hashing with bcrypt and JWT authentication through HTTP-only cookies (`Secure` in production and `SameSite=Strict`).
- Server-side role checks for administrative routes, together with frontend protected routes.
- Authentication and API rate limits, configured CORS and a global error handler.
- Authenticated resume download with owner/admin authorization, filename validation, PDF signature checks and a 5 MB upload limit.
- Database-level duplicate application protection with a unique compound index.
- Environment files and uploaded resumes are excluded from Git by the repository's ignore rules.

These controls are implemented in the source code; the project has not undergone a production security audit.

## Code tour

Start here to understand the implementation rather than reading every file.

| What to review | Source |
| :--- | :--- |
| API entry point, route registration and middleware | [server.js](backend/server.js) |
| Authentication, password reset and role checks | [authController.js](backend/controllers/authController.js), [authMiddleware.js](backend/middleware/authMiddleware.js), [adminMiddleware.js](backend/middleware/adminMiddleware.js) |
| Eligibility rules and duplicate handling | [applicationController.js](backend/controllers/applicationController.js), [Application.js](backend/models/Application.js) |
| Search, filters and pagination | [jobController.js](backend/controllers/jobController.js) |
| Interview scheduling and email workflow | [interviewController.js](backend/controllers/interviewController.js), [emailService.js](backend/services/emailService.js) |
| Resume authorization and upload validation | [uploadController.js](backend/controllers/uploadController.js), [uploadMiddleware.js](backend/middleware/uploadMiddleware.js) |
| Aggregation and data visualization | [analyticsController.js](backend/controllers/analyticsController.js), [Analytics.jsx](frontend/src/components/Admin/Analytics.jsx) |
| Frontend routing, session state and API calls | [App.jsx](frontend/src/App.jsx), [AuthContext.jsx](frontend/src/context/AuthContext.jsx), [axios.js](frontend/src/api/axios.js) |

<details>
<summary>Repository structure</summary>

```text
Campus-Hire/
├── backend/
│   ├── config/        Database configuration
│   ├── controllers/   Business logic
│   ├── middleware/    Authentication, authorization, uploads
│   ├── models/        MongoDB schemas and indexes
│   ├── routes/        REST API endpoints
│   ├── services/      Email delivery
│   ├── templates/
│   ├── seed.js
│   └── server.js
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   └── App.jsx
│   └── package.json
└── README.md
```

</details>

## Local setup

### 1. Prerequisites

- Node.js 22.12+ and npm
- A running MongoDB instance
- Optional SMTP test account for email workflows

```bash
git clone https://github.com/CodeEmpireHub/Campus-Hire.git
cd Campus-Hire
```

### 2. Backend

```bash
cd backend
npm run dev
```

Create `backend/.env`:

```dotenv
PORT=5000
Mongodb_URI=mongodb://127.0.0.1:27017/CampusHireDemo
Frontend_URI=http://localhost:5173
NODE_ENV=development
JWT_SECRET=replace_with_a_long_random_secret

# Optional: configure a test SMTP account to exercise mail delivery.
# EMAIL_HOST=smtp.example.com
# EMAIL_PORT=587
# EMAIL_USER=your_test_account
# EMAIL_PASS=your_test_password
# EMAIL_FROM=CampusHire <noreply@example.com>
```

```bash
npm run dev
```

Health endpoint: `http://localhost:5000/health`. It reports the server and database connection status.

### 3. Frontend

Open a second terminal from the repository root.

```bash
cd frontend
npm run dev
```

Create `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

```bash
npm run dev
```

Open `http://localhost:5173`.

### 4. Explore the demo

1. Register a student using fictional profile information and a sample PDF resume.
2. To demonstrate administrator features, promote a separate test account to the `admin` role in the **local demo database** using MongoDB Compass or your database administration tool. Public signup creates students, not admins.
3. Sign in as the test admin and create a job with a future deadline. As the student, submit an eligible application.
4. Review the application as admin, change its status and schedule an interview. Return to the student dashboard to view the updates.
5. Optional sample data: `npm run seed` from `backend/` after an admin exists. **The seeder replaces existing jobs and notifications. Only run it against a disposable demo database.** Seeded companies, opportunities and placement figures are demonstration data, not verified live hiring or actual institutional results.

No live deployment or hosted demo is claimed. Do not use real student records or production credentials for this walkthrough.

## API reference

All application endpoints below use the `/api` prefix.

| Module | Representative operations |
| :--- | :--- |
| Auth | `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`, logout and password reset |
| Profile | `GET /profile`, `PUT /profile` |
| Jobs | `GET /jobs`, `GET /jobs/:id`, admin create, update and delete |
| Applications | `POST /applications`, `GET /applications/my`, admin status updates and student withdrawal |
| Interviews | `GET /interviews/my`, admin scheduling, updates, deletion and shortlisted applications |
| Notifications | `GET /notifications`, admin posting and deletion |
| Uploads | `POST /upload/resume`, `GET /upload/resume/download/:filename`, resume info and deletion |
| Admin | `GET /admin/stats`, student management |
| Analytics | `GET /analytics/overview`, branches, companies, monthly trends and CGPA distribution |

The complete route definitions are in [backend/routes](backend/routes).

## Verification and next steps

Frontend commands:

```bash
cd frontend
npm run dev
npm run build
```

A quality-improvement branch adds automated API regression tests, an isolated MongoDB index test, frontend lint and build checks, and a GitHub Actions workflow. In [pull request #1](https://github.com/CodeEmpireHub/Campus-Hire/pull/1), both CI jobs passed: **21 backend tests, 0 failures**, plus frontend lint and production build. These changes are pending review and merge into `main`; see the pull request for the exact implementation and results.

Remaining milestones: review and merge the tested changes, harden deployment configuration, and publish a demo using synthetic data. No production deployment is claimed.

---

**Built by [CodeEmpireHub](https://github.com/CodeEmpireHub)** · Independent MCA academic project
