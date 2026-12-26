-- In its own migration because a new enum value cannot be used in the
-- transaction that adds it.
ALTER TYPE "StepStatus" ADD VALUE 'SKIPPED';
