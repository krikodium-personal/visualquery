-- Grupos de encuestas (carpetas del panel) y ajustes de avisos por encuesta.
ALTER TABLE "Survey" ADD COLUMN "surveyGroupId" TEXT;

CREATE TABLE "SurveyGroup" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SurveyGroup_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SurveyNotificationSetting" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "surveyId" TEXT NOT NULL,
    "onResponse" BOOLEAN NOT NULL DEFAULT false,
    "daily" BOOLEAN NOT NULL DEFAULT true,
    "weekly" BOOLEAN NOT NULL DEFAULT false,
    "onLimit" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SurveyNotificationSetting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SurveyGroup_ownerId_idx" ON "SurveyGroup"("ownerId");
CREATE UNIQUE INDEX "SurveyNotificationSetting_userId_surveyId_key" ON "SurveyNotificationSetting"("userId", "surveyId");

ALTER TABLE "Survey" ADD CONSTRAINT "Survey_surveyGroupId_fkey" FOREIGN KEY ("surveyGroupId") REFERENCES "SurveyGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SurveyGroup" ADD CONSTRAINT "SurveyGroup_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SurveyNotificationSetting" ADD CONSTRAINT "SurveyNotificationSetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SurveyNotificationSetting" ADD CONSTRAINT "SurveyNotificationSetting_surveyId_fkey" FOREIGN KEY ("surveyId") REFERENCES "Survey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
