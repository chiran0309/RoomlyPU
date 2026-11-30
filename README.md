# RoomlyPU: University Room Booking System

Find and book classrooms, labs and seminar rooms at Presidency University.
Built by Team QuizMagic for Web Fusion 2026.

**Live site:** https://roomly-pu.vercel.app

## Test logins (demo data only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@roomlypu.test | Admin@12345 |
| Teacher | teacher@roomlypu.test | Teacher@12345 |
| Student | ayesha@roomlypu.test | Student@12345 |
| Student (club) | cyberclub@roomlypu.test | Student@12345 |

## Features

- Register, log in and log out
- Search rooms by name and type, and see Free or Booked for a chosen time
- Request class and seminar bookings
- View and cancel your own bookings
- Teachers and admins approve or reject requests
- Teachers and admins schedule exams
- View a room's schedule
- Admins add, edit and deactivate rooms (booking history is kept)
- Admins can change user roles and remove users (never their own account, and never the last admin)
- Security Center that runs live attack tests

## Security

- Passwords hashed with bcrypt
- Signed login token (JWT) in a secure cookie
- Role checks on the server for protected actions
- Server-side input validation with Zod
- Overlapping bookings blocked by the server and the database
- Only admins can manage rooms
- Login is limited after 5 failed attempts for an email (counter kept in each server's memory)
- Security headers, including Content-Security-Policy and X-Frame-Options

## Tech stack

Next.js, TypeScript, Tailwind CSS, Prisma 7, PostgreSQL (Neon), Vercel

## Run locally

1. `npm install`
2. Create `.env` with `DATABASE_URL` and `JWT_SECRET` (a long random string)
3. `npx prisma generate`
4. `npx prisma migrate deploy`
5. `npx prisma db seed` (warning: this deletes existing data)
6. `npm run dev`