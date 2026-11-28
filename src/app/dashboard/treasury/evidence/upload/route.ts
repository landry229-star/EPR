import { createHash, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getTreasurySpace } from "@/lib/treasury";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";
import type { TreasuryEvidenceType } from "../../evidence-types";

const maxFileSize = 10 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

function isTreasuryEvidenceType(value: string): value is TreasuryEvidenceType {
  return value === "expense" || value === "advance" || value === "closure";
}

function formText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirect(request: NextRequest, editionId: string, entityType: string, error?: string) {
  const targetPath = entityType === "advance"
    ? "/dashboard/treasury/advances"
    : entityType === "closure"
      ? "/dashboard/treasury/closures"
      : "/dashboard/treasury/expenses";
  const target = new URL(targetPath, request.url);
  target.searchParams.set("editionId", editionId);
  target.searchParams.set(error ? "error" : "saved", error ?? "evidence");
  return NextResponse.redirect(target, { status: 303 });
}

function hasExpectedSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "application/pdf") return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  if (mimeType === "image/png") return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return false;
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const editionId = formText(form, "editionId");
  const entityType = formText(form, "entityType");
  const entityId = formText(form, "entityId");
  const description = formText(form, "description");
  const file = form.get("file");
  if (!isUuid(editionId) || !isUuid(entityId) || !isTreasuryEvidenceType(entityType)) {
    return NextResponse.redirect(new URL("/dashboard/treasury", request.url), { status: 303 });
  }
  const access = await getTreasurySpace(editionId);
  if (access.error || !access.space) return redirect(request, editionId, entityType, "evidence_forbidden");
  if (!(file instanceof File) || file.size < 1 || file.size > maxFileSize ||
      !allowedTypes.has(file.type) || description.length > 2000) {
    return redirect(request, editionId, entityType, "file_invalid");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasExpectedSignature(bytes, file.type)) return redirect(request, editionId, entityType, "file_invalid");

  const originalName = file.name.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const name = originalName.length >= 2 ? originalName.slice(-180) : "Justificatif financier";
  const supabase = await createSupabaseServerClient();
  const documentKey = randomUUID();
  const versionKey = randomUUID();
  const { data: documentId, error: documentError } = await supabase.schema("finance").rpc(
    "create_financial_evidence_document",
    {
      target_edition_id: editionId,
      target_entity_type: entityType,
      target_entity_id: entityId,
      target_name: name,
      target_description: description,
      target_idempotency_key: documentKey,
    },
  );
  if (documentError || !isUuid(documentId)) return redirect(request, editionId, entityType, "document");

  const safeName = originalName.replace(/[^A-Za-z0-9._-]/g, "_").slice(-120) || "document";
  const storagePath = `edition/${editionId}/finance/${documentId}/${versionKey}-${safeName}`;
  const { error: uploadError } = await supabase.storage
    .from("epr-documents")
    .upload(storagePath, bytes, { contentType: file.type, upsert: false });
  if (uploadError) {
    const { error: cleanupError } = await supabase.storage.from("epr-documents").remove([storagePath]);
    return redirect(request, editionId, entityType, cleanupError ? "cleanup" : "upload");
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { error: versionError } = await supabase.schema("finance").rpc(
    "add_financial_evidence_version",
    {
      target_edition_id: editionId,
      target_document_id: documentId,
      target_storage_path: storagePath,
      target_size_bytes: file.size,
      target_mime_type: file.type,
      target_sha256: sha256,
      target_idempotency_key: versionKey,
    },
  );
  if (versionError) {
    const { error: cleanupError } = await supabase.storage.from("epr-documents").remove([storagePath]);
    return redirect(request, editionId, entityType, cleanupError ? "cleanup" : "version");
  }
  return redirect(request, editionId, entityType);
}
