// Supabase Edge Function (Deno)
// Deploy with: supabase functions deploy submit-quotation
// Optional secrets:
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (auto-injected by Supabase)
//   RESEND_API_KEY, NOTIFICATION_EMAIL, FROM_EMAIL (for email alerts)

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};

async function sendNotificationEmail(record: Record<string, unknown>) {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  const toEmail = Deno.env.get("NOTIFICATION_EMAIL");
  const fromEmail = Deno.env.get("FROM_EMAIL") || "onboarding@resend.dev";
  if (!apiKey || !toEmail) return;

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [toEmail],
      subject: `New Quotation Request: ${record.reference_code}`,
      text: [
        `Reference: ${record.reference_code}`,
        `Name: ${record.full_name}`,
        `Email: ${record.email}`,
        `Mobile: ${record.mobile}`,
        `Service: ${record.service}`,
        `Location: ${record.location}`,
        `Description: ${record.description}`
      ].join("\n")
    })
  });
}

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
    const body = await req.json();
    const required = ["full_name", "mobile", "email", "country", "location", "service", "category", "description"];
    for (const field of required) {
      if (!body[field] || String(body[field]).trim() === "") {
        return new Response(JSON.stringify({ error: `Missing required field: ${field}` }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: "Server configuration incomplete" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const serverRef = `FBC-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const adminClient = createClient(supabaseUrl, serviceKey);

    const record = {
      reference_code: serverRef,
      full_name: String(body.full_name).trim(),
      company_name: body.company_name ? String(body.company_name).trim() : null,
      mobile: String(body.mobile).trim(),
      email: String(body.email).trim(),
      country: String(body.country).trim(),
      location: String(body.location).trim(),
      service: String(body.service).trim(),
      category: String(body.category).trim(),
      area: body.area ? String(body.area).trim() : null,
      budget: body.budget ? String(body.budget).trim() : null,
      start_date: body.start_date || null,
      contact_method: body.contact_method || null,
      description: String(body.description).trim(),
      status: "new"
    };

    const { data, error } = await adminClient
      .from("quotations")
      .insert(record)
      .select("id, reference_code, status, created_at")
      .single();

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    await sendNotificationEmail(record).catch(() => {});

    return new Response(JSON.stringify({ ok: true, quotation: data }), {
      status: 201,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (_err) {
    return new Response(JSON.stringify({ error: "Invalid JSON payload" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});