# Kitale National Polytechnic Portal

Production school management system for Kitale National Polytechnic (Trans Nzoia County, Kenya):
public site, Admin Portal, Staff Portal (lecturer/HOD/registrar/finance) and Student Portal.

- Role-based auth (scrypt-hashed passwords, server-side enforcement)
- Admissions with approval, admission numbers, printable admission letters
- Finance: fee structures, capitation/HELB tracking, payments by admission number, defaulters, CSV export
- Academics: departments, programmes, units, terms; marks entry with HOD approval before publishing
- Hostels, announcements, audit log, exam card blocked above balance threshold
- Persistence: Neon Postgres (JSONB state document) via DATABASE_URL, JSON file fallback locally

Demo logins: admin/admin123 · hod.ict/hod123 · j.mwangi/staff123 · registrar/reg123 ·
finance/fin123 · student ICT-CS6/25280/24 / student123

Run: npm install && npm start (PORT env, binds 0.0.0.0)
