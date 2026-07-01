-- CreateTable
CREATE TABLE "kimai_project_mappings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "jira_project_key" TEXT NOT NULL,
    "kimai_project_id" INTEGER NOT NULL,
    "kimai_activity_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kimai_project_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "kimai_project_mappings_user_id_jira_project_key_key" ON "kimai_project_mappings"("user_id", "jira_project_key");

-- AddForeignKey
ALTER TABLE "kimai_project_mappings" ADD CONSTRAINT "kimai_project_mappings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
