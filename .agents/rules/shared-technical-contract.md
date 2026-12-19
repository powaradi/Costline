---
trigger: always_on
---

RULES:
- Build ONLY the scope in the prompt below. Do not scaffold, stub, or assume the 
  internals of any other component — you only get their PUBLIC INTERFACE, defined in 
  the Shared Technical Contract, and nothing else. If the contract doesn't specify 
  something you need, make the smallest reasonable assumption, clearly state it in your 
  summary, and move on — don't block waiting for it.
- Never call another component over a live network connection during your own build/test 
  process, since it won't be running on your machine. Test your work standalone using 
  mock data shaped exactly like the Shared Technical Contract specifies (see 
  "How to Test Without the Other Components" in your prompt).
- Do not use Docker, docker-compose, or any container tooling. Assume the project owner 
  will run your component with a plain virtual environment (`python -m venv` + `pip 
  install`) or `npm install`, on Windows, macOS, or Linux — keep setup to standard 
  commands only, no OS-specific scripts unless you provide equivalents for all three.
- Do not rename, restructure, or "improve" any field name, endpoint path, or function 
  signature defined in the Shared Technical Contract, even if you think your version is 
  better — the project owner is merging five independently-built pieces and any drift 
  here breaks integration silently. If you genuinely think the contract has an error, 
  flag it in your summary — do not just fix it your way.
- When you finish, STOP. Do not continue into another component's territory even if it 
  seems like the natural next step. Provide the Handoff Package described in your prompt 
  so the project owner can merge your work without needing to ask you follow-up 
  questions later (you may not be available when they integrate).



# 🎓 T&P Module Build Pack v1 — BSIET ERP (Training & Placement)

One shared technical contract + 7 build prompts for Antigravity. This is **version 1** of the module (a working demo), not the final product.

**How to use**
1. Paste Section 0 once into an Antigravity Workspace Rule named `shared-technical-contract`.
   (If you are not using the Workspace Rule, paste Section 0 above the prompt every time you run one.)
2. Run the prompts in order. After each one, run the app and check the "Verify" list before moving on.
3. After Prompts 2 and 3 are done, Prompts 4, 5 and 6 are independent (each lives in its own folder), so three teammates can run them in parallel on separate branches. Prompt 7 comes last.

| # | Prompt | Output |
|---|---|---|
| 0 | Shared Technical Contract | Workspace Rule (paste once) |
| 1 | Project scaffold + PostgreSQL database | Monorepo, schema, migrations, seed data |
| 2 | Backend API | Express + TypeScript API with auth, roles, business rules |
| 3 | Frontend foundation | Theme, shared components, auth, role-based layout |
| 4 | Student screens | Dashboard, drives, apply, applications, profile |
| 5 | TPO screens | Dashboard, drive management, applicants, students, reports |
| 6 | Company representative screens | Dashboard, post drive, applicants, company profile |
| 7 | Integration + demo readiness | End-to-end fixes, README, demo script, status doc |

---

## 0. 🔗 Shared Technical Contract

```
SHARED TECHNICAL CONTRACT — BSIET ERP: Training & Placement (T&P) Module, v1

PROJECT
A college ERP for Dr. Bapuji Salunkhe Institute of Engineering and Technology, Kolhapur
(reference: https://bsiet.org/). We are building ONLY the Training & Placement module.
This is version 1 (working demo), not the final product: prefer a complete, correct core
flow over breadth. Keep all module code self-contained so it can later be merged into
the larger ERP.

STACK (fixed, do not substitute)
Frontend : React 18.3.1, TypeScript 5.5.3, Vite 5, Tailwind CSS 3.4.6, lucide-react
           (ALL icons), react-router-dom 6, react-hook-form + zod, Recharts 3.x,
           SheetJS (xlsx), jsPDF + jspdf-autotable (exports)
Backend  : Node.js (current LTS), Express 4.19.2, TypeScript 5.5.3, zod, bcryptjs,
           jsonwebtoken, helmet, cors, dotenv, pg (node-postgres)
Database : PostgreSQL. Plain SQL migration files. If DATABASE_URL is not set, fall back
           to pg-mem (in-memory) so the demo still runs on a laptop without PostgreSQL.
           Therefore use only simple, portable SQL: no extensions, triggers, stored
           procedures, materialized views or array columns.
Auth     : Own email + password login (bcrypt) with JWT in the Authorization header.
           No Firebase.

REPO STRUCTURE
tp-module/
  package.json            (root scripts: dev, build, db:migrate, db:seed, typecheck)
  README.md
  client/                 (Vite React app, port 5173)
    src/{api, components, context, hooks, layouts, lib, pages/{auth,student,tpo,company}, types}
  server/                 (Express API, port 4000)
    src/{config, db/{migrations,seed}, middleware, modules/{auth,student,company,tpo,notifications,meta}, utils}
    src/{app.ts, server.ts}

ROLES
student  : self-registers. Sees only their own data.
tpo      : Training & Placement Officer. Seeded, no public registration. Full control of
           the module.
company  : Company representative. Self-registers with a company name. Sees only their
           own company's drives and the applicants of those drives.

DATA MODEL (PostgreSQL; snake_case in DB, camelCase in JSON, mapped in ONE place)
users(id SERIAL PK, email UNIQUE, password_hash, full_name,
      role CHECK IN ('student','tpo','company'), is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT now())
students(id SERIAL PK, user_id UNIQUE FK users, prn UNIQUE, department, passing_year INT,
      cgpa NUMERIC(4,2), active_backlogs INT DEFAULT 0, phone, skills TEXT (comma-separated),
      resume_url TEXT, linkedin_url TEXT,
      placement_status CHECK IN ('unplaced','placed','opted_out') DEFAULT 'unplaced')
companies(id SERIAL PK, name UNIQUE, industry, website, description, location)
company_reps(id SERIAL PK, user_id UNIQUE FK users, company_id FK companies,
      designation, phone)
drives(id SERIAL PK, company_id FK companies, created_by_user_id FK users, title,
      role_title, job_type CHECK IN ('fte','internship','internship_fte'),
      package_lpa NUMERIC(5,2) NULL, stipend_per_month INT NULL, location, description,
      min_cgpa NUMERIC(4,2) DEFAULT 0, max_active_backlogs INT DEFAULT 0,
      passing_year INT NULL, registration_deadline TIMESTAMPTZ, drive_date DATE,
      status CHECK IN ('draft','pending_approval','open','closed','completed','rejected'),
      rejection_reason TEXT NULL, created_at, updated_at)
drive_departments(drive_id FK drives, department, PRIMARY KEY(drive_id, department))
      -- no rows for a drive = open to all departments
applications(id SERIAL PK, drive_id FK drives, student_id FK students,
      status CHECK IN ('applied','shortlisted','interview','selected','rejected','withdrawn'),
      remarks TEXT NULL, applied_at, updated_at, UNIQUE(drive_id, student_id))
notifications(id SERIAL PK, user_id FK users, title, message, is_read BOOLEAN DEFAULT false,
      created_at)
Add sensible indexes (applications.student_id, applications.drive_id, drives.status,
notifications.user_id).

DEPARTMENTS (constant, served by GET /api/meta/departments, easy to edit in one file)
Computer Science & Engineering, Information Technology, Electronics & Telecommunication,
Mechanical Engineering, Civil Engineering, Electrical Engineering

BUSINESS RULES (enforced on the SERVER; the UI only mirrors them)
1. Drive status flow:
   - Created by a company rep -> 'pending_approval'. TPO approves -> 'open', or rejects
     -> 'rejected' (with rejection_reason). A rejected or pending drive can be edited by
     the company; editing a rejected drive sends it back to 'pending_approval'.
   - Created by TPO -> 'open' directly (TPO may also save as 'draft').
   - open -> closed (manual) -> completed (manual). A drive whose registration_deadline
     has passed accepts no new applications even if still 'open'.
   - Students only see drives that are 'open', plus any drive they have applied to.
2. Eligibility (computed by ONE function, used by list, detail and apply endpoints):
   student.cgpa >= drive.min_cgpa
   AND student.active_backlogs <= drive.max_active_backlogs
   AND (drive has no departments OR student.department is in drive_departments)
   AND (drive.passing_year is NULL OR equals student.passing_year)
   AND drive.status = 'open' AND now <= registration_deadline
   AND student.placement_status = 'unplaced'
   It returns { eligible: boolean, reasons: string[] } with a human-readable reason for
   every failed condition.
3. Apply: 422 with reasons if ineligible, 409 if already applied. A withdrawn
   application cannot be re-applied in v1.
4. Application status transitions:
   applied -> shortlisted | rejected | withdrawn
   shortlisted -> interview | selected | rejected | withdrawn
   interview -> selected | rejected
   selected, rejected, withdrawn -> terminal.
   Student may only withdraw (from applied or shortlisted). TPO may set any allowed
   transition on any drive. Company may set shortlisted/interview/selected/rejected only
   on applicants of its OWN drives.
5. When an application becomes 'selected', set that student's placement_status to
   'placed'.
6. Create a notification for the affected user when: a student's application status
   changes, a drive is approved/rejected (to the company rep), a company submits a drive
   (to the TPO), and a new drive opens (to eligible students).
7. Authorization is checked on the server for every route (role + ownership). A company
   rep must never be able to read another company's drives or applicants; a student must
   never be able to read another student's data.

API CONTRACT
Conventions: base path /api, JSON camelCase. Success: { "data": ... }.
Error: { "error": { "code": "...", "message": "...", "details"?: ... } } with correct
HTTP status codes (400 validation, 401, 403, 404, 409, 422). Paginated lists return
{ "data": { "items": [...], "total": n } } and accept ?page=&pageSize=. All inputs
validated with zod. Protected routes expect "Authorization: Bearer <jwt>".

AUTH
POST  /api/auth/register/student   { fullName, email, password, prn, department, passingYear, cgpa, activeBacklogs, phone }
POST  /api/auth/register/company   { fullName, email, password, companyName, designation, phone, industry? }
POST  /api/auth/login              { email, password } -> { token, user: { id, fullName, email, role } }
GET   /api/auth/me                 -> current user (+ role-specific profile)

STUDENT (role student)
GET   /api/student/dashboard       -> counts (eligibleOpenDrives, applications, shortlisted, selected), upcoming drives, recent notifications, profileCompleteness (0-100)
GET   /api/student/profile
PUT   /api/student/profile         { phone, cgpa, activeBacklogs, skills, resumeUrl, linkedinUrl }  (prn, email, department locked)
GET   /api/student/drives          ?search=&jobType=&eligibleOnly= -> each drive with company, eligibility {eligible, reasons}, hasApplied
GET   /api/student/drives/:id      -> full detail + eligibility + per-criterion check list + application (if any)
POST  /api/student/drives/:id/apply
GET   /api/student/applications    -> with drive + company info
PATCH /api/student/applications/:id/withdraw

COMPANY (role company)
GET   /api/company/dashboard
GET   /api/company/profile         PUT /api/company/profile
GET   /api/company/drives          POST /api/company/drives
PUT   /api/company/drives/:id      (only while pending_approval or rejected)
GET   /api/company/drives/:id/applicants        (own drives only)
PATCH /api/company/applications/:id/status      { status, remarks? }

TPO (role tpo)
GET   /api/tpo/dashboard           -> { totals: { students, placed, placementPercentage, activeDrives, companies, pendingApprovals }, byDepartment: [{ department, total, placed }], drivesByStatus: [{ status, count }], recentApplications, pendingDrives }
GET   /api/tpo/students            ?department=&placementStatus=&minCgpa=&search=&page=&pageSize=
GET   /api/tpo/students/:id        PATCH /api/tpo/students/:id/placement-status { placementStatus }
GET   /api/tpo/companies           POST /api/tpo/companies      PUT /api/tpo/companies/:id
GET   /api/tpo/drives              ?status=&search=
POST  /api/tpo/drives              PUT /api/tpo/drives/:id
PATCH /api/tpo/drives/:id/status   { status, reason? }
GET   /api/tpo/drives/:id/applicants   ?status=&department=
PATCH /api/tpo/applications/:id/status { status, remarks? }
POST  /api/tpo/applications/bulk-status { applicationIds: number[], status }
GET   /api/tpo/reports/placements  -> rows for export: department-wise summary + company-wise selections

COMMON
GET   /api/notifications           PATCH /api/notifications/:id/read    POST /api/notifications/read-all
GET   /api/meta/departments
GET   /api/health

THEME TOKENS (single source: tailwind.config.ts + CSS variables in index.css; NO hardcoded colors)
--white            #FFFFFF   page background and cards (~60% of the UI)
--blue-primary     #0059A9   primary buttons, links, active nav item, headings, icons
--blue-700         #00478A   hover/pressed state of primary
--blue-100         #E1EDF8   navbar, sidebar, table headers, panels ("light blue" surfaces)
--blue-50          #F0F6FC   hover rows, subtle section backgrounds
--blue-200         #B8D3EC   borders, dividers
--orange           #F69C32   accent, about 20% of the coloured elements: the main CTA on a
                             screen (Apply, Post Drive, Approve), key badges, highlights,
                             one chart emphasis colour
--orange-100       #FEF0DC   soft orange background for notices and pending states
--orange-dark      #B35F00   orange text on white or on --orange-100
--text-primary     #1F2937
--text-secondary   #4B5563
--success          #1E7F55   and --danger #B42318: ONLY for status badges and destructive actions
Rules: navbar and sidebar use --blue-100 with --blue-primary text/icons. Only ONE orange
primary-action button per screen. Never use #F69C32 as text colour on white (poor
contrast): use --orange-dark for text, or put --text-primary text on an --orange
background. White text on --blue-primary is fine. Charts use blue shades with orange
for the highlighted series.

UI RULES
- lucide-react icons only. No emoji as icons.
- Header title: "BSIET ERP · Training & Placement". Do not copy the college logo from the
  website; use a simple text mark and a placeholder client/public/logo.svg we can swap.
- Every data screen has loading, empty and error states. Forms show inline validation
  messages. Destructive or irreversible actions ask for confirmation. Toasts for
  success/failure.
- Responsive: usable at 360px width (sidebar collapses to a drawer), comfortable on
  desktop. Keyboard-focusable controls with visible focus rings.

CODE RULES
- TypeScript strict mode, no "any". Share request/response types between client and
  server through a small types file or a copied types folder, whichever is simpler.
- Layered backend: routes -> controllers -> services -> db queries. Central error
  handler. No business rules inside route handlers.
- Passwords hashed with bcrypt. JWT secret and DATABASE_URL from environment variables;
  provide .env.example. Use parameterised SQL only.
- Seed data is FICTIONAL (no real company names, no real student data).
- Comment only where the logic is non-obvious. Keep files small and named clearly.

OUT OF SCOPE FOR v1 (do not build)
File uploads (resume is a URL field), email/SMS sending, interview scheduling and rounds,
placement-offer letters, payments, chat, multi-college support, Firebase.
```
