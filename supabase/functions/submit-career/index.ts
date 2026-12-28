// Supabase Edge Function (Deno) for multipart career applications + private CV upload.
// Deploy with: supabase functions deploy submit-career
// Required secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};

const MAX_CV_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = [".pdf", ".doc", ".docx"];

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }

  try {
    const formData = await req.formData();
    const fullName = String(formData.get("full_name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const summary = String(formData.get("summary") ?? "").trim();
    const cv = formData.get("cv");

    if (!fullName || !email || !summary) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: "Server configuration incomplete" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const refCode = `JOB-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const adminClient = createClient(supabaseUrl, serviceKey);

    let storagePath: string | null = null;
    let originalName: string | null = null;

    if (cv instanceof File && cv.size > 0) {
      originalName = cv.name;
      const lower = cv.name.toLowerCase();
      if (!ALLOWED_EXT.some((ext) => lower.endsWith(ext))) {
        return new Response(JSON.stringify({ error: "Unsupported CV file type" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
      if (cv.size > MAX_CV_BYTES) {
        return new Response(JSON.stringify({ error: "CV exceeds 5 MB limit" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const safeName = cv.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      storagePath = `${refCode}/${safeName}`;
      const bytes = new Uint8Array(await cv.arrayBuffer());
      const { error: uploadErr } = await adminClient.storage
        .from("career-cvs")
        .upload(storagePath, bytes, { contentType: cv.type || "application/octet-stream", upsert: false });

      if (uploadErr) {
        return new Response(JSON.stringify({ error: uploadErr.message }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    const { data, error } = await adminClient
      .from("career_applications")
      .insert({
        reference_code: refCode,
        full_name: fullName,
        email,
        summary,
        cv_storage_path: storagePath,
        cv_original_name: originalName,
        status: "new"
      })
      .select("id, reference_code, status, created_at")
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    return new Response(JSON.stringify({ ok: true, application: data }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (_err) {
    return new Response(JSON.stringify({ error: "Invalid multipart payload" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});