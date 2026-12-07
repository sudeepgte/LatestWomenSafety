-- Additive Glow Space fields. Existing salon, booking, and payment rows are preserved.

ALTER TABLE "Salon" ADD COLUMN "providerType" TEXT NOT NULL DEFAULT 'SALON';
ALTER TABLE "Salon" ADD COLUMN "designation" TEXT;
ALTER TABLE "Salon" ADD COLUMN "whatsapp" TEXT;
ALTER TABLE "Salon" ADD COLUMN "website" TEXT;
ALTER TABLE "Salon" ADD COLUMN "yearEstablished" INTEGER;
ALTER TABLE "Salon" ADD COLUMN "country" TEXT DEFAULT 'India';
ALTER TABLE "Salon" ADD COLUMN "state" TEXT;
ALTER TABLE "Salon" ADD COLUMN "district" TEXT;
ALTER TABLE "Salon" ADD COLUMN "pincode" TEXT;
ALTER TABLE "Salon" ADD COLUMN "landmark" TEXT;
ALTER TABLE "Salon" ADD COLUMN "latitude" DOUBLE PRECISION;
ALTER TABLE "Salon" ADD COLUMN "longitude" DOUBLE PRECISION;
ALTER TABLE "Salon" ADD COLUMN "logoFileId" TEXT;
ALTER TABLE "Salon" ADD COLUMN "coverFileId" TEXT;
ALTER TABLE "Salon" ADD COLUMN "photoFileId" TEXT;
ALTER TABLE "Salon" ADD COLUMN "profileData" JSONB;
ALTER TABLE "Salon" ADD COLUMN "acceptingBookings" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Salon" ADD COLUMN "womenOnly" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Salon" ADD COLUMN "experienceYears" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Salon" ADD COLUMN "primarySpecialization" TEXT;
CREATE INDEX "Salon_providerType_city_idx" ON "Salon"("providerType", "city");

ALTER TABLE "Stylist" ADD COLUMN "photoFileId" TEXT;
ALTER TABLE "Stylist" ADD COLUMN "designation" TEXT;
ALTER TABLE "Stylist" ADD COLUMN "qualifications" TEXT;
ALTER TABLE "Stylist" ADD COLUMN "schedule" JSONB;
ALTER TABLE "Stylist" ADD COLUMN "languages" TEXT;
CREATE INDEX "Stylist_salonId_active_idx" ON "Stylist"("salonId", "active");

ALTER TABLE "SalonService" ADD COLUMN "subcategory" TEXT;
ALTER TABLE "SalonService" ADD COLUMN "imageFileId" TEXT;
ALTER TABLE "SalonService" ADD COLUMN "instructions" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SalonService" ADD COLUMN "homePriceMinor" INTEGER;
ALTER TABLE "SalonService" ADD COLUMN "assigneeIds" JSONB;

ALTER TABLE "SalonOffer" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SalonOffer" ADD COLUMN "discountKind" TEXT NOT NULL DEFAULT 'PERCENT';
ALTER TABLE "SalonOffer" ADD COLUMN "discountMinor" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SalonOffer" ADD COLUMN "usageLimit" INTEGER;
ALTER TABLE "SalonOffer" ADD COLUMN "usedCount" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "SalonOffer" ADD COLUMN "minOrderMinor" INTEGER;
ALTER TABLE "SalonOffer" ADD COLUMN "serviceIds" JSONB;
ALTER TABLE "SalonOffer" ADD COLUMN "packageIds" JSONB;

ALTER TABLE "SalonPackage" ADD COLUMN "imageFileId" TEXT;
ALTER TABLE "SalonPackage" ADD COLUMN "validityDays" INTEGER NOT NULL DEFAULT 90;
ALTER TABLE "SalonPackage" ADD COLUMN "terms" TEXT NOT NULL DEFAULT '';
ALTER TABLE "SalonPackage" ADD COLUMN "included" JSONB;

ALTER TABLE "Booking" ADD COLUMN "snapshot" JSONB;

CREATE TABLE "SalonBlockedDate" (
    "id" TEXT NOT NULL,
    "salonId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalonBlockedDate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SalonBlockedDate_salonId_date_key" ON "SalonBlockedDate"("salonId", "date");
CREATE INDEX "SalonBlockedDate_salonId_idx" ON "SalonBlockedDate"("salonId");
ALTER TABLE "SalonBlockedDate" ADD CONSTRAINT "SalonBlockedDate_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SalonGalleryImage" (
    "id" TEXT NOT NULL,
    "salonId" TEXT NOT NULL,
    "fileId" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT 'PORTFOLIO',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalonGalleryImage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SalonGalleryImage_salonId_sortOrder_idx" ON "SalonGalleryImage"("salonId", "sortOrder");
ALTER TABLE "SalonGalleryImage" ADD CONSTRAINT "SalonGalleryImage_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "SalonPackagePurchase" (
    "id" TEXT NOT NULL,
    "packageId" TEXT NOT NULL,
    "salonId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "bookingId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
    "snapshot" JSONB NOT NULL,
    "entitlements" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SalonPackagePurchase_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SalonPackagePurchase_bookingId_key" ON "SalonPackagePurchase"("bookingId");
CREATE INDEX "SalonPackagePurchase_memberId_status_idx" ON "SalonPackagePurchase"("memberId", "status");
CREATE INDEX "SalonPackagePurchase_salonId_status_idx" ON "SalonPackagePurchase"("salonId", "status");
ALTER TABLE "SalonPackagePurchase" ADD CONSTRAINT "SalonPackagePurchase_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "SalonPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalonPackagePurchase" ADD CONSTRAINT "SalonPackagePurchase_salonId_fkey" FOREIGN KEY ("salonId") REFERENCES "Salon"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalonPackagePurchase" ADD CONSTRAINT "SalonPackagePurchase_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SalonPackagePurchase" ADD CONSTRAINT "SalonPackagePurchase_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "SalonPackageRedemption" (
    "id" TEXT NOT NULL,
    "purchaseId" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SalonPackageRedemption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "SalonPackageRedemption_bookingId_key" ON "SalonPackageRedemption"("bookingId");
CREATE INDEX "SalonPackageRedemption_purchaseId_idx" ON "SalonPackageRedemption"("purchaseId");
ALTER TABLE "SalonPackageRedemption" ADD CONSTRAINT "SalonPackageRedemption_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "SalonPackagePurchase"("id") ON DELETE CASCADE ON UPDATE CASCADE;
