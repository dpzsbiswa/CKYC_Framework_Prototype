-- CreateTable
CREATE TABLE "bfi_saved_kycs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bfi_user_id" TEXT NOT NULL,
    "kin" TEXT NOT NULL,
    "kyc_data" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "bfi_saved_kycs_bfi_user_id_fkey" FOREIGN KEY ("bfi_user_id") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "bfi_saved_kycs_bfi_user_id_kin_key" ON "bfi_saved_kycs"("bfi_user_id", "kin");
