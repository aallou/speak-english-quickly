-- AlterTable
ALTER TABLE "activation_codes" ADD COLUMN     "revoked_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "entitlements" ADD COLUMN     "activation_code" TEXT;

-- Droits déjà ouverts par un code : les deux lignes sont écrites avec la même date à l'activation.
UPDATE "entitlements" e
SET "activation_code" = c."code"
FROM "activation_codes" c
WHERE e."source" = 'code'
  AND c."redeemed_by" = e."user_id"
  AND c."offer_id" = e."offer_id"
  AND c."redeemed_at" = e."granted_at";

-- CreateIndex
CREATE UNIQUE INDEX "entitlements_activation_code_key" ON "entitlements"("activation_code");

-- AddForeignKey
ALTER TABLE "entitlements" ADD CONSTRAINT "entitlements_activation_code_fkey" FOREIGN KEY ("activation_code") REFERENCES "activation_codes"("code") ON DELETE SET NULL ON UPDATE CASCADE;
