-- CreateTable
CREATE TABLE "kimai_source_mappings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "source_key" TEXT NOT NULL,
    "kimai_project_id" INTEGER NOT NULL,
    "kimai_activity_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kimai_source_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kimai_source_mappings_user_id_source_source_key_key" ON "kimai_source_mappings"("user_id", "source", "source_key");

-- MigrateData
INSERT INTO "kimai_source_mappings" ("id", "user_id", "source", "source_key", "kimai_project_id", "kimai_activity_id", "created_at", "updated_at")
SELECT "id", "user_id", 'jira', "jira_project_key", "kimai_project_id", "kimai_activity_id", "created_at", "updated_at"
FROM "kimai_project_mappings";

-- DropForeignKey
ALTER TABLE "kimai_project_mappings" DROP CONSTRAINT "kimai_project_mappings_user_id_fkey";

-- DropTable
DROP TABLE "kimai_project_mappings";

-- AddForeignKey
ALTER TABLE "kimai_source_mappings" ADD CONSTRAINT "kimai_source_mappings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
