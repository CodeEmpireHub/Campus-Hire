# CampusHire - Campus Placement Portal

CampusHire is a full-stack Campus Placement Portal built with the MERN stack (MongoDB, Express, React, Node.js). It helps students discover job opportunities, apply for positions, upload resumes, and track their application status — while admins manage jobs, applications, students, and notifications.

## Tech Stack

**Frontend:** React 19, Vite, React Router, Axios, React Hot Toast, React Icons, Chart.js

**Backend:** Node.js, Express.js, MongoDB (Mongoose), JWT Authentication, bcryptjs, Multer, Nodemailer, Cookie Parser, CORS, Express Rate Limiter

## Project Structure

```
CampusHire-/
├── backend/
│   ├── config/           # Database connection
│   ├── controllers/      # Route controllers
│   ├── middleware/       # Auth, admin, upload middleware
│   ├── models/           # Mongoose schemas
│   ├── routes/           # API route definitions
│   ├── services/         # Email service
│   ├── uploads/resumes/  # Uploaded resumes (not committed)
│   ├── seed.js           # Database seeder
│   ├── server.js         # Express app entry point
│   ├── .env              # Environment variables (not committed)
│   └── .gitignore
├── frontend/
│   ├── src/
│   │   ├── api/          # Axios instance
│   │   ├── components/   # React components
│   │   └── context/      # Auth context
│   ├── .env              # Environment variables (not committed)
│   └── .gitignore
└── README.md
```

## Environment Variables

### Backend (`backend/.env`)

```env
PORT=5000
Mongodb_URI=mongodb://127.0.0.1:27017/HirePlace
Frontend_URI=http://localhost:5173
NODE_ENV=development
JWT_SECRET=your_jwt_secret_key
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:5000/api
```

## Setup & Installation

### Prerequisites
- Node.js (v18 or higher)
- MongoDB (running locally or MongoDB Atlas)
- npm or yarn

### 1. Clone the Repository

```bash
git clone https://github.com/CodeEmpireHub/Campus-Hire.git
cd Campus-Hire
```

### 2. Install Dependencies

**Backend:**
```bash
cd backend
npm install
```

**Frontend:**
```bash
cd frontend
npm install
```

### 3. Configure Environment

Create `backend/.env` with your MongoDB connection string and JWT secret.  
Create `frontend/.env` with your API URL.

### 4. Run the Servers

**Backend** (port 5000):
```bash
cd backend
npm start          # Production
npm run dev        # Development (nodemon)
```

**Frontend** (port 5173):
```bash
cd frontend
npm run dev
```

### 5. Seed the Database

After starting the backend, run the seeder:

```bash
cd backend
npm run seed
```

> **Note:** An admin user must exist before seeding. Create one via the registration flow or manually insert an admin into the `users` collection with `role: "admin"`.

**Admin credentials (if created via setup):**
- Email: `admin@campushire.com`
- Password: `admin123`

## API Endpoints

### Authentication
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/auth/signup` | Register user | Public |
| POST | `/api/auth/login` | Login | Public |
| POST | `/api/auth/logout` | Logout | Authenticated |
| GET | `/api/auth/me` | Get current user | Authenticated |
| POST | `/api/auth/forgot-password` | Password reset link | Public |
| POST | `/api/auth/reset-password/:token` | Reset password | Public |

### Jobs
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/jobs` | List all jobs | Public |
| POST | `/api/jobs` | Create job | Admin |

### Applications
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/applications` | Apply for job | Student |
| GET | `/api/applications/my` | My applications | Student |
| GET | `/api/applications` | All applications | Admin |
| PUT | `/api/applications/:id` | Update status | Admin |
| DELETE | `/api/applications/:id/withdraw` | Withdraw application | Student |

### Resume (Protected)
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/upload/resume` | Upload resume | Authenticated |
| GET | `/api/upload/resume` | Get resume info | Authenticated |
| GET | `/api/upload/resume/download/:filename` | Download resume | Owner/Admin |
| DELETE | `/api/upload/resume` | Delete resume | Authenticated |

### Notifications
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/notifications` | List notifications | Authenticated |
| POST | `/api/notifications` | Send notification | Admin |
| DELETE | `/api/notifications/:id` | Delete notification | Admin |

### Admin
| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/api/admin/stats` | Dashboard stats | Admin |
| GET | `/api/admin/students` | All students | Admin |
| DELETE | `/api/admin/students/:id` | Delete student | Admin |

## Security Features

1. **Authentication Security:**
   - JWT tokens in httpOnly, secure, sameSite=strict cookies
   - No token/password logging in middleware or controllers
   - Passwords hashed with bcrypt (salt rounds: 10)
   - Role-based access control (student vs admin)

2. **Resume Protection:**
   - `/uploads` directory NOT publicly served
   - Resumes only via authenticated download endpoint
   - Access restricted to resume owner or admin
   - Path traversal prevention (filename sanitization)
   - PDF content validation (magic bytes check)
   - 5 MB file size limit

3. **Data Integrity:**
   - Unique compound index on `Application(student, job)` prevents duplicate applications
   - Duplicate applications return HTTP 409

## Testing

### Backend Tests
```bash
cd backend
npm test
```
Tests use **Jest** + **Supertest** with isolated in-memory MongoDB (`mongodb-memory-server`).

### Frontend Lint & Build
```bash
cd frontend
npm run lint      # ESLint
npm run build     # Production build
npm run preview   # Preview production build
```

## .gitignore

Both `backend/` and `frontend/` have dedicated `.gitignore` files excluding:
- `node_modules/`, `.env`, `dist/`, `*.log`
- Editor files (`.vscode/`, `.idea`, `.DS_Store`)
- `uploads/resumes/` (user-uploaded files)

## License

ISC

---

**CampusHire** — Connecting students with opportunities.