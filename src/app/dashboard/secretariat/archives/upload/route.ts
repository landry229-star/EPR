import { createHash, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSecretariatSpace } from "@/lib/secretariat";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isUuid } from "@/modules/spaces/domain/presidency-utils";

const maxFileSize = 10 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

function formText(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function redirect(request: NextRequest, organizationId: string, error?: string) {
  const target = new URL("/dashboard/secretariat/archives", request.url);
  target.searchParams.set("organizationId", organizationId);
  target.searchParams.set(error ? "error" : "saved", error ?? "1");
  return NextResponse.redirect(target);
}

function hasExpectedSignature(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "application/pdf") return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  if (mimeType === "image/png") return bytes.slice(0, 8).join(",") === "137,80,78,71,13,10,26,10";
  if (mimeType === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  return false;
}

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const organizationId = formText(form, "organizationId");
  const existingDocumentId = formText(form, "documentId");
  if (!isUuid(organizationId)) return NextResponse.redirect(new URL("/dashboard", request.url));
  const access = await getSecretariatSpace(organizationId);
  if (access.error || !access.space) return redirect(request, organizationId, "access");

  const file = form.get("file");
  const name = formText(form, "name");
  const category = formText(form, "category");
  const description = formText(form, "description");
  const confidentiality = formText(form, "confidentiality");
  const documentKey = formText(form, "documentKey") || randomUUID();
  const versionKey = formText(form, "versionKey") || randomUUID();
  if (!(file instanceof File) || file.size < 1 || file.size > maxFileSize ||
      !allowedTypes.has(file.type) || name.length < 2 || name.length > 180 ||
      category.length < 2 || category.length > 80 || description.length > 2000 ||
      (!existingDocumentId && !["internal", "restricted"].includes(confidentiality)) ||
      (existingDocumentId && !isUuid(existingDocumentId))) {
    return redirect(request, organizationId, "invalid_file");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasExpectedSignature(bytes, file.type)) return redirect(request, organizationId, "invalid_file");
  const supabase = await createSupabaseServerClient();
  let documentId = existingDocumentId;
  if (!documentId) {
    const { data, error } = await supabase.schema("documents").rpc("create_archive_document", {
      target_organization_id: organizationId,
      target_name: name,
      target_category: category,
      target_description: description,
      target_confidentiality: confidentiality,
      target_idempotency_key: documentKey,
    });
    if (error || !isUuid(data)) return redirect(request, organizationId, "metadata");
    documentId = data;
  }

  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, "_").slice(-120) || "document";
  const storagePath = `org/${organizationId}/doc/${documentId}/${versionKey}-${safeName}`;
  const { error: uploadError } = await supabase.storage
    .from("epr-documents")
    .upload(storagePath, bytes, { contentType: file.type, upsert: false });
  if (uploadError) return redirect(request, organizationId, "upload");

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { error: versionError } = await supabase.schema("documents").rpc("add_archive_version", {
    target_document_id: documentId,
    target_organization_id: organizationId,
    target_storage_path: storagePath,
    target_size_bytes: file.size,
    target_mime_type: file.type,
    target_sha256: sha256,
    target_idempotency_key: versionKey,
  });
  if (versionError) {
    const { error: cleanupError } = await supabase.storage.from("epr-documents").remove([storagePath]);
    return redirect(request, organizationId, cleanupError ? "version_cleanup" : "version");
  }
  return redirect(request, organizationId);
}
