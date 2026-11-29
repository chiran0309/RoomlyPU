-- CreateEnum
CREATE TYPE "BookingType" AS ENUM ('CLASS', 'SEMINAR', 'EXAM');

-- CreateEnum
CREATE TYPE "ClassMode" AS ENUM ('THEORY', 'LAB');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'TEACHER';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "classMode" "ClassMode",
ADD COLUMN     "type" "BookingType" NOT NULL DEFAULT 'CLASS';

-- CreateIndex
CREATE INDEX "Booking_status_type_idx" ON "Booking"("status", "type");
