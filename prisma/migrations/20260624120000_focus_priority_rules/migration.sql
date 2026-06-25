-- CreateTable
CREATE TABLE "jira_waiting_columns" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "project_key" TEXT NOT NULL,
    "status_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "jira_waiting_columns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "focus_dismissals" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "snooze_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "focus_dismissals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "jira_waiting_columns_user_id_project_key_status_name_key" ON "jira_waiting_columns"("user_id", "project_key", "status_name");

-- CreateIndex
CREATE UNIQUE INDEX "focus_dismissals_user_id_source_external_id_key" ON "focus_dismissals"("user_id", "source", "external_id");

-- AddForeignKey
ALTER TABLE "jira_waiting_columns" ADD CONSTRAINT "jira_waiting_columns_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "focus_dismissals" ADD CONSTRAINT "focus_dismissals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
