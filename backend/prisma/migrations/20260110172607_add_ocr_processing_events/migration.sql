-- CreateTable
CREATE TABLE "ocr_processing_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "user_id" TEXT,
    "application_id" TEXT,
    "document_id" TEXT,
    "type" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "ocr_confidence" REAL,
    "ocr_json" TEXT,
    "extraction_success" BOOLEAN NOT NULL DEFAULT false,
    "validation_match" BOOLEAN,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ocr_processing_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ocr_processing_events_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
