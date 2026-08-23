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
