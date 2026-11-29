import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

// A time slot "N days from today" in Dhaka time (UTC+6)
function slot(dayOffset: number, startHour: number, endHour: number) {
  const dhakaNow = new Date(Date.now() + 6 * 60 * 60 * 1000);
  const y = dhakaNow.getUTCFullYear();
  const m = dhakaNow.getUTCMonth();
  const d = dhakaNow.getUTCDate() + dayOffset;
  return {
    startTime: new Date(Date.UTC(y, m, d, startHour - 6, 0, 0)),
    endTime: new Date(Date.UTC(y, m, d, endHour - 6, 0, 0)),
  };
}

async function main() {
  console.log("Clearing old data...");
  await prisma.auditLog.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.room.deleteMany();
  await prisma.user.deleteMany();

  console.log("Creating users...");
  const adminHash = await bcrypt.hash("Admin@12345", 12);
  const teacherHash = await bcrypt.hash("Teacher@12345", 12);
  const userHash = await bcrypt.hash("Student@12345", 12);

  const admin = await prisma.user.create({
    data: { name: "Admin Office", email: "admin@roomlypu.test", passwordHash: adminHash, role: "ADMIN" },
  });
  const teacher = await prisma.user.create({
    data: { name: "Dr. Rahim Chowdhury", email: "teacher@roomlypu.test", passwordHash: teacherHash, role: "TEACHER" },
  });
  const ayesha = await prisma.user.create({
    data: { name: "Ayesha Rahman", email: "ayesha@roomlypu.test", passwordHash: userHash, role: "USER" },
  });
  const club = await prisma.user.create({
    data: { name: "PU Cyber Security Club", email: "cyberclub@roomlypu.test", passwordHash: userHash, role: "USER" },
  });

  console.log("Creating rooms...");
  await prisma.room.createMany({
    data: [
      { name: "Room 101", type: "CLASSROOM", capacity: 40, building: "Academic Building 1", floor: 1, description: "Standard classroom with a projector and whiteboard.", amenities: ["Projector", "Whiteboard", "Air conditioning"] },
      { name: "Room 102", type: "CLASSROOM", capacity: 40, building: "Academic Building 1", floor: 1, description: "Bright classroom suited for tutorials and group study.", amenities: ["Projector", "Whiteboard"] },
      { name: "Room 204", type: "CLASSROOM", capacity: 60, building: "Academic Building 1", floor: 2, description: "Large classroom with tiered seating.", amenities: ["Projector", "Sound system", "Air conditioning"] },
      { name: "Room 305", type: "CLASSROOM", capacity: 50, building: "Academic Building 1", floor: 3, description: "Quiet upper-floor classroom.", amenities: ["Smart board", "Air conditioning"] },
      { name: "Room 402", type: "CLASSROOM", capacity: 80, building: "Academic Building 1", floor: 4, description: "Our biggest classroom, good for orientations and exams.", amenities: ["Projector", "Sound system", "Air conditioning"] },
      { name: "CSE Lab 1", type: "LABORATORY", capacity: 30, building: "Academic Building 2", floor: 2, description: "Computer lab with 30 workstations.", amenities: ["30 computers", "Projector", "High-speed internet"] },
      { name: "CSE Lab 2", type: "LABORATORY", capacity: 30, building: "Academic Building 2", floor: 2, description: "Programming and database practice lab.", amenities: ["30 computers", "Projector", "High-speed internet"] },
      { name: "Cyber Security Lab", type: "LABORATORY", capacity: 25, building: "Academic Building 2", floor: 3, description: "Isolated network lab for security practice.", amenities: ["25 computers", "Isolated network", "Projector"] },
      { name: "Networking Lab", type: "LABORATORY", capacity: 28, building: "Academic Building 2", floor: 3, description: "Routers and switches for hands-on networking.", amenities: ["Routers", "Switches", "Projector"] },
      { name: "Electronics Lab", type: "LABORATORY", capacity: 24, building: "Science Building", floor: 1, description: "Circuit design and testing equipment.", amenities: ["Oscilloscopes", "Workbenches"] },
      { name: "Seminar Hall A", type: "SEMINAR_ROOM", capacity: 120, building: "Central Auditorium Block", floor: 1, description: "Main hall for workshops and guest lectures.", amenities: ["Stage", "Sound system", "Projector", "Air conditioning"] },
      { name: "Seminar Room B", type: "SEMINAR_ROOM", capacity: 50, building: "Central Auditorium Block", floor: 2, description: "Medium room for club meetings and small seminars.", amenities: ["Projector", "Round tables", "Air conditioning"] },
    ],
  });

  const rooms = await prisma.room.findMany();
  const roomId = (name: string) => rooms.find((r) => r.name === name)!.id;

  // Theory -> classroom, Lab -> laboratory, Seminar -> seminar room.
  // Exams are set by staff and are APPROVED at once.
  console.log("Creating bookings...");
  const bookings = [
    { u: ayesha, room: "Room 101", day: -5, from: 9, to: 11, purpose: "Group study session", status: "APPROVED", type: "CLASS", mode: "THEORY" },
    { u: club, room: "Seminar Hall A", day: -4, from: 14, to: 17, purpose: "Cybersecurity awareness workshop", status: "APPROVED", type: "SEMINAR", mode: null },
    { u: ayesha, room: "CSE Lab 1", day: -3, from: 10, to: 12, purpose: "Project demo practice", status: "APPROVED", type: "CLASS", mode: "LAB" },
    { u: club, room: "Cyber Security Lab", day: -2, from: 15, to: 18, purpose: "CTF practice session", status: "APPROVED", type: "CLASS", mode: "LAB" },
    { u: ayesha, room: "Room 204", day: -1, from: 11, to: 13, purpose: "Thesis presentation rehearsal", status: "APPROVED", type: "CLASS", mode: "THEORY" },
    { u: club, room: "Seminar Hall A", day: 1, from: 10, to: 13, purpose: "Hackathon 2.0 briefing", status: "APPROVED", type: "SEMINAR", mode: null },
    { u: ayesha, room: "CSE Lab 2", day: 1, from: 14, to: 16, purpose: "Database lab revision", status: "APPROVED", type: "CLASS", mode: "LAB" },
    { u: club, room: "Cyber Security Lab", day: 2, from: 16, to: 18, purpose: "Ethical hacking session", status: "APPROVED", type: "CLASS", mode: "LAB" },
    { u: ayesha, room: "Room 305", day: 2, from: 9, to: 11, purpose: "Peer tutoring", status: "APPROVED", type: "CLASS", mode: "THEORY" },
    { u: club, room: "Seminar Room B", day: 3, from: 13, to: 15, purpose: "Club executive meeting", status: "APPROVED", type: "SEMINAR", mode: null },
    { u: ayesha, room: "Networking Lab", day: 4, from: 10, to: 12, purpose: "Packet Tracer practice", status: "APPROVED", type: "CLASS", mode: "LAB" },
    // Exams: fixed, set by the teacher
    { u: teacher, room: "Room 402", day: 1, from: 14, to: 17, purpose: "Data Structures midterm", status: "APPROVED", type: "EXAM", mode: null },
    { u: teacher, room: "CSE Lab 1", day: 2, from: 10, to: 12, purpose: "Programming practical exam", status: "APPROVED", type: "EXAM", mode: null },
    // Pending
    { u: ayesha, room: "Room 102", day: 2, from: 12, to: 14, purpose: "Exam preparation group", status: "PENDING", type: "CLASS", mode: "THEORY" },
    { u: club, room: "Room 402", day: 3, from: 10, to: 12, purpose: "New member orientation", status: "PENDING", type: "CLASS", mode: "THEORY" },
    { u: ayesha, room: "Electronics Lab", day: 5, from: 9, to: 11, purpose: "Circuit design practice", status: "PENDING", type: "CLASS", mode: "LAB" },
    { u: club, room: "CSE Lab 1", day: 5, from: 14, to: 17, purpose: "Web security bootcamp", status: "PENDING", type: "CLASS", mode: "LAB" },
    // Rejected and cancelled (these do not block the room)
    { u: ayesha, room: "Seminar Hall A", day: 1, from: 11, to: 12, purpose: "Birthday get-together", status: "REJECTED", type: "SEMINAR", mode: null },
    { u: club, room: "Room 101", day: 2, from: 10, to: 12, purpose: "Movie night", status: "REJECTED", type: "CLASS", mode: "THEORY" },
    { u: ayesha, room: "Room 204", day: 3, from: 9, to: 10, purpose: "Study group", status: "CANCELLED", type: "CLASS", mode: "THEORY" },
  ] as const;

  for (const b of bookings) {
    await prisma.booking.create({
      data: {
        userId: b.u.id,
        roomId: roomId(b.room),
        purpose: b.purpose,
        status: b.status,
        type: b.type,
        classMode: b.mode,
        ...slot(b.day, b.from, b.to),
      },
    });
  }

  await prisma.auditLog.createMany({
    data: [
      { actorId: admin.id, action: "BOOKING_APPROVED", details: "Approved: Hackathon 2.0 briefing in Seminar Hall A" },
      { actorId: admin.id, action: "BOOKING_REJECTED", details: "Rejected: Birthday get-together in Seminar Hall A (not an academic purpose)" },
      { actorId: teacher.id, action: "EXAM_SCHEDULED", details: "Scheduled exam: Data Structures midterm in Room 402" },
    ],
  });

  console.log(`Done! Created 4 users, 12 rooms, ${bookings.length} bookings.`);
}

main()
  .catch((e) => {
    console.error("Seeding failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());