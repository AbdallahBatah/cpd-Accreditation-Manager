# CPD Standards Office — Accreditation & Training Management System

## Overview
A comprehensive web platform for trainers to apply for CPD accreditation, manage courses, and issue QR-verified certificates to students. Built with Python Flask and PostgreSQL. Branded as "CPD Standards Office" with a blue color scheme (Tailwind blue-700/800/900) derived from the official CPD logo (static/logo.png). Red is reserved for semantic states only (errors, rejected badges, reject/delete buttons, logout).

## Project Structure
```
├── app.py                 # Main Flask application with routes and models
├── templates/             # HTML templates
│   ├── base.html          # Base layout with navigation
│   ├── index.html         # Landing page
│   ├── login.html         # User login
│   ├── register.html      # Trainer registration
│   ├── dashboard.html     # Trainer dashboard
│   ├── profile.html       # Profile editing
│   ├── payment.html       # Payment page
│   ├── new_course.html    # Course submission form
│   ├── my_courses.html    # Course listing
│   ├── edit_course.html   # Course editing
│   ├── issue_certificate.html  # Certificate generation
│   ├── verify.html        # Certificate verification result
│   ├── verify_form.html   # Certificate verification form
│   ├── library.html       # Resource library
│   ├── sidebar.html       # Sidebar component
│   └── admin/             # Admin templates
│       ├── dashboard.html # Admin dashboard
│       └── resources.html # Resource management
├── static/                # Static files
│   ├── logo.png           # CPD logo
│   └── qrcodes/           # Generated QR codes
└── uploads/               # Uploaded files
```

## User Roles
- **Trainer**: Apply for accreditation, submit courses, issue certificates
- **Admin (CRO)**: Approve applications, review courses, manage resources

## Workflow States
1. **Applied** - Registration submitted
2. **Pending Payment** - Approved by CRO, awaiting fees
3. **Active** - Payment completed, can submit courses
4. **Accredited** - All materials approved, can issue certificates
5. **Suspended** - Subscription expired

## Features
- User authentication with Flask-Login
- Admin creates trainer/training-center accounts (entity_type: trainer/center) with auto-generated accreditation number (CPD-YYYY-NNNNN), accreditation date + expiry, account status (active/inactive/payment_due), and billing type (free/per_certificate/per_batch)
- Inactive accounts cannot log in; payment_due or expired accreditation blocks certificate issuance (issuance_allowed decorator)
- Paid billing types issue certificates as unpaid; admin can bulk mark them paid from the trainer detail page
- Agreements: admin uploads per-trainer agreement files (max 5 MB, PDF/Word/image) stored in uploads/agreements/; download restricted to admin + owning trainer (generic /download route blocks agreements dir + path traversal)
- Admin trainer detail page /admin/user/<id> (templates/admin/view_user.html): accreditation info, journey timeline, submitted forms, courses (+ quick add accredited course), certificates paid/unpaid, agreements
- Admin course management: /admin/course/add (templates/admin/add_course.html) creates a course and assigns it to any trainer/center (auto course number, approved by default); admin edit course can reassign a course to another account; links in navbar dropdown + Users & Courses page
- Course document checklist (COURSE_DOCUMENTS in app.py: handouts, pre/post-test, CV, evaluation, consents): uploaded vs missing chips shown per course on trainer /courses page (with missing count + upload link) and on admin trainer detail page; trainers can upload missing documents on approved courses without losing approval (edit_course only resets non-approved courses to pending)
- Navbar profile dropdown (base.html) lists all pages per role: admin sees Users, Add Trainer/Center, Add Course, Accreditations, Certificates, Resources; trainers see Courses, Submit Course, Accreditations, Issue/Bulk Certificates, Library
- Bulk certificate issuing via Excel (.xlsx/.xlsm), CSV, or pasted name list with Arabic/English headers
- Trainer/center logos: trainer uploads from profile (PNG/JPG ≤2 MB, ≤3000px, validated + re-encoded via Pillow into static/logos/); admin approves/rejects (admin dashboard + trainer detail page); approved logo (users.logo_path vs pending_logo_path) shows on profile, admin views, and bottom-center of certificate PDFs
- Multi-step trainer accreditation workflow
- Course material uploads with policy agreements
- PDF certificate generation with QR codes
- Public certificate verification
- Admin dashboard for approvals
- Referral system with discount credits
- Subscription renewal alerts
- Resource library for accredited trainers

## Running the Application
```bash
python app.py
```

## Default Admin Account
- Email: admin@icpd.org
- Password: admin123

## Recent Changes
- Initial implementation completed on January 1, 2026
- Three accreditation categories added: Conference, Trainer, Online Course — each with dedicated submission forms and admin review workflow
- AccreditationApplication model with type-specific fields; admin dashboard shows pending accreditations
- Sidebar updated with "Accreditations" link for trainers; admin sidebar includes Accreditations page
- Admin can approve, reject, or request changes on accreditation applications with notes
- August 23, 2026: Full rebrand to "CPD Standards Office" — new logo (transparent PNG) and favicon, all brand reds switched to blue across templates and the certificate PDF; seeded admin email remains admin@icpd.org for login compatibility
