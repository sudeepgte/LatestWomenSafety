-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "detailsJson" JSONB;

-- AlterTable
ALTER TABLE "EventHostProfile" ADD COLUMN     "approvalAcknowledgedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "InvestorInterest" ADD COLUMN     "additionalMessage" TEXT,
ADD COLUMN     "adminNote" TEXT,
ADD COLUMN     "consentEntrepreneur" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "consentInvestor" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "dueDiligenceNotes" TEXT,
ADD COLUMN     "introductionApprovedAt" TIMESTAMP(3),
ADD COLUMN     "investmentApproach" TEXT,
ADD COLUMN     "preferredDiscussionMethod" TEXT,
ADD COLUMN     "proposedAmountMinor" INTEGER,
ADD COLUMN     "referenceCode" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "reviewedById" TEXT,
ADD COLUMN     "scheduledDiscussionAt" TIMESTAMP(3),
ALTER COLUMN "status" SET DEFAULT 'INTEREST_SUBMITTED';

-- AlterTable
ALTER TABLE "InvestorProfile" ADD COLUMN     "professionalData" JSONB,
ADD COLUMN     "verificationRef" TEXT;

-- AlterTable
ALTER TABLE "Proposal" ADD COLUMN     "allowMultipleInvestors" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "businessName" TEXT,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "currentRevenueMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "expectedMonthlyRevenueMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "fundedMinor" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "imageFileIds" JSONB,
ADD COLUMN     "investmentApproach" TEXT NOT NULL DEFAULT 'Equity',
ADD COLUMN     "overview" TEXT,
ADD COLUMN     "pitchDeckFileId" TEXT,
ADD COLUMN     "productService" TEXT,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "supportingDocIds" JSONB,
ADD COLUMN     "videoUrl" TEXT;

-- CreateTable
CREATE TABLE "InvestmentAgreement" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "interestId" TEXT NOT NULL,
    "investorId" TEXT NOT NULL,
    "entrepreneurId" TEXT NOT NULL,
    "agreedAmountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "investmentType" TEXT NOT NULL,
    "termsSummary" TEXT NOT NULL,
    "status" "AgreementStatus" NOT NULL DEFAULT 'PENDING_SIGNATURES',
    "entrepreneurSignedAt" TIMESTAMP(3),
    "investorSignedAt" TIMESTAMP(3),
    "adminVerifiedById" TEXT,
    "adminVerifiedAt" TIMESTAMP(3),
    "documentFileId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InvestmentAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingTransaction" (
    "id" TEXT NOT NULL,
    "transactionRef" TEXT NOT NULL,
    "fundingRef" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "interestId" TEXT NOT NULL,
    "agreementId" TEXT NOT NULL,
    "investorId" TEXT NOT NULL,
    "entrepreneurId" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "feeMinor" INTEGER NOT NULL DEFAULT 0,
    "totalPayableMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "paymentMethod" TEXT NOT NULL DEFAULT 'ESCROW_GATEWAY',
    "paymentProvider" TEXT NOT NULL DEFAULT 'SANDBOX_ESCROW',
    "providerOrderId" TEXT,
    "providerPaymentId" TEXT,
    "bankReference" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "status" "FundingTransactionStatus" NOT NULL DEFAULT 'FUNDING_APPROVED',
    "escrowStatus" TEXT,
    "settlementRef" TEXT,
    "settlementAmountMinor" INTEGER,
    "settledAt" TIMESTAMP(3),
    "authorizedById" TEXT,
    "authorizedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundingTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingRefundDispute" (
    "id" TEXT NOT NULL,
    "referenceCode" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "requestedById" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "providerRefundRef" TEXT,
    "makerAdminId" TEXT,
    "makerAt" TIMESTAMP(3),
    "checkerAdminId" TEXT,
    "checkerAt" TIMESTAMP(3),
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FundingRefundDispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FundingActivity" (
    "id" TEXT NOT NULL,
    "transactionId" TEXT,
    "interestId" TEXT,
    "proposalId" TEXT,
    "actorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT,
    "note" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FundingActivity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "InvestmentAgreement_referenceCode_key" ON "InvestmentAgreement"("referenceCode");

-- CreateIndex
CREATE UNIQUE INDEX "InvestmentAgreement_interestId_key" ON "InvestmentAgreement"("interestId");

-- CreateIndex
CREATE INDEX "InvestmentAgreement_proposalId_idx" ON "InvestmentAgreement"("proposalId");

-- CreateIndex
CREATE INDEX "InvestmentAgreement_investorId_idx" ON "InvestmentAgreement"("investorId");

-- CreateIndex
CREATE INDEX "InvestmentAgreement_entrepreneurId_idx" ON "InvestmentAgreement"("entrepreneurId");

-- CreateIndex
CREATE UNIQUE INDEX "FundingTransaction_transactionRef_key" ON "FundingTransaction"("transactionRef");

-- CreateIndex
CREATE UNIQUE INDEX "FundingTransaction_fundingRef_key" ON "FundingTransaction"("fundingRef");

-- CreateIndex
CREATE UNIQUE INDEX "FundingTransaction_idempotencyKey_key" ON "FundingTransaction"("idempotencyKey");

-- CreateIndex
CREATE INDEX "FundingTransaction_proposalId_status_idx" ON "FundingTransaction"("proposalId", "status");

-- CreateIndex
CREATE INDEX "FundingTransaction_investorId_status_idx" ON "FundingTransaction"("investorId", "status");

-- CreateIndex
CREATE INDEX "FundingTransaction_entrepreneurId_status_idx" ON "FundingTransaction"("entrepreneurId", "status");

-- CreateIndex
CREATE INDEX "FundingTransaction_providerOrderId_idx" ON "FundingTransaction"("providerOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "FundingRefundDispute_referenceCode_key" ON "FundingRefundDispute"("referenceCode");

-- CreateIndex
CREATE INDEX "FundingRefundDispute_transactionId_idx" ON "FundingRefundDispute"("transactionId");

-- CreateIndex
CREATE INDEX "FundingRefundDispute_status_idx" ON "FundingRefundDispute"("status");

-- CreateIndex
CREATE INDEX "FundingActivity_transactionId_idx" ON "FundingActivity"("transactionId");

-- CreateIndex
CREATE INDEX "FundingActivity_interestId_idx" ON "FundingActivity"("interestId");

-- CreateIndex
CREATE INDEX "FundingActivity_proposalId_idx" ON "FundingActivity"("proposalId");

-- CreateIndex
CREATE UNIQUE INDEX "InvestorInterest_referenceCode_key" ON "InvestorInterest"("referenceCode");

-- AddForeignKey
ALTER TABLE "InvestmentAgreement" ADD CONSTRAINT "InvestmentAgreement_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentAgreement" ADD CONSTRAINT "InvestmentAgreement_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "InvestorInterest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentAgreement" ADD CONSTRAINT "InvestmentAgreement_investorId_fkey" FOREIGN KEY ("investorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvestmentAgreement" ADD CONSTRAINT "InvestmentAgreement_entrepreneurId_fkey" FOREIGN KEY ("entrepreneurId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingTransaction" ADD CONSTRAINT "FundingTransaction_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingTransaction" ADD CONSTRAINT "FundingTransaction_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "InvestorInterest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingTransaction" ADD CONSTRAINT "FundingTransaction_agreementId_fkey" FOREIGN KEY ("agreementId") REFERENCES "InvestmentAgreement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingTransaction" ADD CONSTRAINT "FundingTransaction_investorId_fkey" FOREIGN KEY ("investorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingTransaction" ADD CONSTRAINT "FundingTransaction_entrepreneurId_fkey" FOREIGN KEY ("entrepreneurId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingRefundDispute" ADD CONSTRAINT "FundingRefundDispute_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "FundingTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingRefundDispute" ADD CONSTRAINT "FundingRefundDispute_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingActivity" ADD CONSTRAINT "FundingActivity_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "FundingTransaction"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingActivity" ADD CONSTRAINT "FundingActivity_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "InvestorInterest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingActivity" ADD CONSTRAINT "FundingActivity_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FundingActivity" ADD CONSTRAINT "FundingActivity_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
