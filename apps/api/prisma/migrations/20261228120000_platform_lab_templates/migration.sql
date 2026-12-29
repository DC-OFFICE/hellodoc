-- CreateTable
CREATE TABLE "platform"."lab_service_templates" (
    "id" UUID NOT NULL,
    "service_code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "name_normalized" TEXT NOT NULL,
    "default_selling_price" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lab_service_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform"."lab_service_template_items" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "item_name" TEXT NOT NULL,
    "measurement_type" TEXT NOT NULL DEFAULT 'PCS',
    "default_quantity" DECIMAL(14,2) NOT NULL DEFAULT 1,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lab_service_template_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lab_service_templates_service_code_key" ON "platform"."lab_service_templates"("service_code");

-- CreateIndex
CREATE UNIQUE INDEX "lab_service_templates_name_normalized_key" ON "platform"."lab_service_templates"("name_normalized");

-- CreateIndex
CREATE INDEX "lab_service_templates_active_idx" ON "platform"."lab_service_templates"("active");

-- CreateIndex
CREATE INDEX "lab_service_templates_name_idx" ON "platform"."lab_service_templates"("name");

-- CreateIndex
CREATE INDEX "lab_service_template_items_template_id_idx" ON "platform"."lab_service_template_items"("template_id");

-- AddForeignKey
ALTER TABLE "platform"."lab_service_template_items" ADD CONSTRAINT "lab_service_template_items_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "platform"."lab_service_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Seed common clinic lab service templates & required items
INSERT INTO "platform"."lab_service_templates" ("id", "service_code", "name", "name_normalized", "default_selling_price", "active")
VALUES
  ('a1000000-0000-4000-8000-000000000001', 'LAB-CBC-001', 'Full Blood Count (FBC / CBC)', 'full blood count (fbc / cbc)', 1200.00, true),
  ('a1000000-0000-4000-8000-000000000002', 'LAB-FBS-002', 'Fasting Blood Sugar (FBS)', 'fasting blood sugar (fbs)', 450.00, true),
  ('a1000000-0000-4000-8000-000000000003', 'LAB-RBS-003', 'Random Blood Sugar (RBS)', 'random blood sugar (rbs)', 450.00, true),
  ('a1000000-0000-4000-8000-000000000004', 'LAB-UFR-004', 'Urine Full Report (UFR)', 'urine full report (ufr)', 600.00, true),
  ('a1000000-0000-4000-8000-000000000005', 'LAB-LFT-005', 'Liver Function Test (LFT)', 'liver function test (lft)', 2500.00, true),
  ('a1000000-0000-4000-8000-000000000006', 'LAB-RFT-006', 'Renal Function Test (RFT)', 'renal function test (rft)', 1800.00, true),
  ('a1000000-0000-4000-8000-000000000007', 'LAB-LIP-007', 'Lipid Profile', 'lipid profile', 2200.00, true),
  ('a1000000-0000-4000-8000-000000000008', 'LAB-CRP-008', 'C-Reactive Protein (CRP)', 'c-reactive protein (crp)', 1400.00, true),
  ('a1000000-0000-4000-8000-000000000009', 'LAB-ESR-009', 'Erythrocyte Sedimentation Rate (ESR)', 'erythrocyte sedimentation rate (esr)', 500.00, true),
  ('a1000000-0000-4000-8000-000000000010', 'LAB-DENG-010', 'Dengue NS1 Antigen Rapid Test', 'dengue ns1 antigen rapid test', 1800.00, true),
  ('a1000000-0000-4000-8000-000000000011', 'LAB-HBA1-011', 'HbA1c (Glycated Hemoglobin)', 'hba1c (glycated hemoglobin)', 2400.00, true),
  ('a1000000-0000-4000-8000-000000000012', 'LAB-TSH-012', 'Thyroid Stimulating Hormone (TSH)', 'thyroid stimulating hormone (tsh)', 2000.00, true)
ON CONFLICT ("service_code") DO NOTHING;

INSERT INTO "platform"."lab_service_template_items" ("id", "template_id", "item_name", "measurement_type", "default_quantity", "sort_order")
VALUES
  ('b1000000-0000-4000-8000-000000000101', 'a1000000-0000-4000-8000-000000000001', 'EDTA Tube 3ml', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000102', 'a1000000-0000-4000-8000-000000000001', 'Syringe 5ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000103', 'a1000000-0000-4000-8000-000000000001', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000104', 'a1000000-0000-4000-8000-000000000001', 'CBC Hematology Reagent', 'ML', 5.00, 4),

  ('b1000000-0000-4000-8000-000000000201', 'a1000000-0000-4000-8000-000000000002', 'Fluoride Oxalate Tube (Grey Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000202', 'a1000000-0000-4000-8000-000000000002', 'Syringe 3ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000203', 'a1000000-0000-4000-8000-000000000002', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000204', 'a1000000-0000-4000-8000-000000000002', 'Glucose Oxidase Reagent', 'ML', 2.00, 4),

  ('b1000000-0000-4000-8000-000000000301', 'a1000000-0000-4000-8000-000000000003', 'Glucometer Test Strip', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000302', 'a1000000-0000-4000-8000-000000000003', 'Blood Lancet', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000303', 'a1000000-0000-4000-8000-000000000003', 'Alcohol Swab', 'PCS', 1.00, 3),

  ('b1000000-0000-4000-8000-000000000401', 'a1000000-0000-4000-8000-000000000004', 'Sterile Urine Container', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000402', 'a1000000-0000-4000-8000-000000000004', 'Urine Dipstick Strip (10-Parameter)', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000403', 'a1000000-0000-4000-8000-000000000004', 'Microscope Slide', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000404', 'a1000000-0000-4000-8000-000000000004', 'Cover Slip', 'PCS', 1.00, 4),

  ('b1000000-0000-4000-8000-000000000501', 'a1000000-0000-4000-8000-000000000005', 'Plain Clot Activator Tube (Red/Yellow Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000502', 'a1000000-0000-4000-8000-000000000005', 'Syringe 5ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000503', 'a1000000-0000-4000-8000-000000000005', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000504', 'a1000000-0000-4000-8000-000000000005', 'LFT Biochemistry Reagent Kit', 'ML', 4.00, 4),

  ('b1000000-0000-4000-8000-000000000601', 'a1000000-0000-4000-8000-000000000006', 'Plain Clot Activator Tube (Red/Yellow Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000602', 'a1000000-0000-4000-8000-000000000006', 'Syringe 5ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000603', 'a1000000-0000-4000-8000-000000000006', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000604', 'a1000000-0000-4000-8000-000000000006', 'Creatinine & Urea Reagent', 'ML', 3.00, 4),

  ('b1000000-0000-4000-8000-000000000701', 'a1000000-0000-4000-8000-000000000007', 'Plain Clot Activator Tube (Red/Yellow Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000702', 'a1000000-0000-4000-8000-000000000007', 'Syringe 5ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000703', 'a1000000-0000-4000-8000-000000000007', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000704', 'a1000000-0000-4000-8000-000000000007', 'Lipid Panel Reagent Kit', 'ML', 4.00, 4),

  ('b1000000-0000-4000-8000-000000000801', 'a1000000-0000-4000-8000-000000000008', 'Plain Clot Activator Tube (Red/Yellow Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000802', 'a1000000-0000-4000-8000-000000000008', 'Syringe 3ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000803', 'a1000000-0000-4000-8000-000000000008', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000000804', 'a1000000-0000-4000-8000-000000000008', 'CRP Turbidimetric Reagent', 'ML', 1.00, 4),

  ('b1000000-0000-4000-8000-000000000901', 'a1000000-0000-4000-8000-000000000009', 'ESR Sodium Citrate Tube (Black Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000000902', 'a1000000-0000-4000-8000-000000000009', 'Syringe 3ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000000903', 'a1000000-0000-4000-8000-000000000009', 'Alcohol Swab', 'PCS', 1.00, 3),

  ('b1000000-0000-4000-8000-000000001001', 'a1000000-0000-4000-8000-000000000010', 'Dengue NS1 Rapid Test Cassette', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000001002', 'a1000000-0000-4000-8000-000000000010', 'EDTA Tube 3ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000001003', 'a1000000-0000-4000-8000-000000000010', 'Syringe 3ml', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000001004', 'a1000000-0000-4000-8000-000000000010', 'Alcohol Swab', 'PCS', 1.00, 4),

  ('b1000000-0000-4000-8000-000000001101', 'a1000000-0000-4000-8000-000000000011', 'EDTA Tube 3ml', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000001102', 'a1000000-0000-4000-8000-000000000011', 'Syringe 3ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000001103', 'a1000000-0000-4000-8000-000000000011', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000001104', 'a1000000-0000-4000-8000-000000000011', 'HbA1c Assay Cartridge', 'PCS', 1.00, 4),

  ('b1000000-0000-4000-8000-000000001201', 'a1000000-0000-4000-8000-000000000012', 'Plain Clot Activator Tube (Red/Yellow Top)', 'PCS', 1.00, 1),
  ('b1000000-0000-4000-8000-000000001202', 'a1000000-0000-4000-8000-000000000012', 'Syringe 5ml', 'PCS', 1.00, 2),
  ('b1000000-0000-4000-8000-000000001203', 'a1000000-0000-4000-8000-000000000012', 'Alcohol Swab', 'PCS', 1.00, 3),
  ('b1000000-0000-4000-8000-000000001204', 'a1000000-0000-4000-8000-000000000012', 'TSH Immunoassay Reagent', 'PCS', 1.00, 4)
ON CONFLICT ("id") DO NOTHING;
