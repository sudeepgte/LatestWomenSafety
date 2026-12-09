-- Additive ids and emergency contacts for the Flutter client.
CREATE TABLE "PublicAlias" (
    "id" SERIAL NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PublicAlias_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PublicAlias_entity_entityId_key" ON "PublicAlias"("entity", "entityId");
CREATE INDEX "PublicAlias_entity_id_idx" ON "PublicAlias"("entity", "id");

CREATE TABLE "TrustedContact" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "relation" TEXT,
    "whatsapp" TEXT,
    "notifySms" BOOLEAN NOT NULL DEFAULT false,
    "notifyEmail" BOOLEAN NOT NULL DEFAULT false,
    "notifyCall" BOOLEAN NOT NULL DEFAULT false,
    "notifyWhatsapp" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TrustedContact_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TrustedContact_userId_idx" ON "TrustedContact"("userId");

ALTER TABLE "TrustedContact" ADD CONSTRAINT "TrustedContact_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
