-- CreateEnum
CREATE TYPE "AgreementStatus" AS ENUM ('DRAFT', 'PENDING_SIGNATURES', 'ENTREPRENEUR_SIGNED', 'INVESTOR_SIGNED', 'SIGNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FundingTransactionStatus" AS ENUM ('INTEREST_SUBMITTED', 'UNDER_ADMIN_REVIEW', 'INTRODUCTION_PENDING', 'INTRODUCTION_APPROVED', 'DISCUSSION_SCHEDULED', 'DUE_DILIGENCE', 'NEGOTIATION', 'AGREEMENT_PENDING', 'AGREEMENT_SIGNED', 'FUNDING_APPROVED', 'PAYMENT_INITIATED', 'PAYMENT_PENDING', 'PAYMENT_SUCCESS', 'PAYMENT_FAILED', 'ESCROW_FUNDED', 'SETTLEMENT_PENDING', 'PARTIALLY_RELEASED', 'SETTLED', 'REFUND_PENDING', 'REFUNDED', 'DISPUTED', 'CANCELLED', 'CLOSED');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'MAKER_APPROVED', 'RESOLVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "InterestStatus" ADD VALUE 'INTEREST_SUBMITTED';
ALTER TYPE "InterestStatus" ADD VALUE 'UNDER_ADMIN_REVIEW';
ALTER TYPE "InterestStatus" ADD VALUE 'MORE_INFORMATION_REQUIRED';
ALTER TYPE "InterestStatus" ADD VALUE 'INTRODUCTION_PENDING';
ALTER TYPE "InterestStatus" ADD VALUE 'INTRODUCTION_APPROVED';
ALTER TYPE "InterestStatus" ADD VALUE 'DISCUSSION_SCHEDULED';
ALTER TYPE "InterestStatus" ADD VALUE 'DUE_DILIGENCE';
ALTER TYPE "InterestStatus" ADD VALUE 'NEGOTIATION';
ALTER TYPE "InterestStatus" ADD VALUE 'AGREEMENT_PENDING';
ALTER TYPE "InterestStatus" ADD VALUE 'AGREEMENT_SIGNED';
ALTER TYPE "InterestStatus" ADD VALUE 'WITHDRAWN';
ALTER TYPE "InterestStatus" ADD VALUE 'REJECTED';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ProposalStatus" ADD VALUE 'APPROVED';
ALTER TYPE "ProposalStatus" ADD VALUE 'FUNDED';
