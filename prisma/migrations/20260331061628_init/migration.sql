-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "role" INTEGER NOT NULL DEFAULT 0,
    "email" TEXT NOT NULL,
    "password" TEXT,
    "tel" TEXT,
    "verifyEmailToken" TEXT,
    "verifyEmailAt" TIMESTAMP(3),
    "lastName" TEXT,
    "firstName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_id_key" ON "User"("id");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
