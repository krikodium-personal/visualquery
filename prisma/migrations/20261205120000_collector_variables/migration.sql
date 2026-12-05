-- Las variables personalizadas pasan de la encuesta a cada recopilador (enlace).
ALTER TABLE "Collector" ADD COLUMN "customVariables" JSONB NOT NULL DEFAULT '[]';

-- Cada recopilador existente hereda las variables que tenía su encuesta, para que nada deje de capturarse.
-- La columna "Survey"."customVariables" se conserva sin usar.
UPDATE "Collector" c SET "customVariables" = s."customVariables" FROM "Survey" s WHERE s."id" = c."surveyId";
