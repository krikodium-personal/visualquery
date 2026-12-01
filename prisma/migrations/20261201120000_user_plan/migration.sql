-- Plan de cada cuenta. Las cuentas nuevas empiezan en "free".
ALTER TABLE "User" ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'free';

-- Las cuentas que ya existían conservan todo lo que tienen hoy (sin límites).
UPDATE "User" SET "plan" = 'enterprise';
