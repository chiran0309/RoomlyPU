import { prisma } from "../../../lib/prisma";

export async function GET() {
  const rooms = await prisma.room.count();
  return Response.json({ status: "ok", rooms });
}