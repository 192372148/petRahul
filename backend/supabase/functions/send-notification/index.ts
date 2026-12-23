// Save the Paws — Edge Function: send-notification
// Deploy with: supabase functions deploy send-notification
// Required secrets (set via `supabase secrets set`):
//   SUPABASE_URL              (auto-injected)
//   SUPABASE_SERVICE_ROLE_KEY (auto-injected)
//   FCM_SERVER_KEY            (optional, legacy FCM server key for push alerts)
//   FCM_ACCESS_TOKEN          (optional, OAuth2 bearer token for FCM HTTP v1)
//   FCM_PROJECT_ID            (optional, Firebase project ID for FCM HTTP v1)
//   RESEND_API_KEY            (optional, for email alerts via Resend)

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface NotificationPayload {
  user_id: string;
  title: string;
  body: string;
  type?: string;
  send_email?: boolean;
  send_push?: boolean;
  email_to?: string;
  related_case_id?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, serviceKey);

    const payload: NotificationPayload = await req.json();
    if (!payload.user_id || !payload.title || !payload.body) {
      return new Response(JSON.stringify({ error: "user_id, title, and body are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Store in-app notification in Supabase
    const { error: dbError } = await supabase.from("notifications").insert({
      user_id: payload.user_id,
      title: payload.title,
      body: payload.body,
      type: payload.type ?? "info",
      related_case_id: payload.related_case_id ?? null,
    });
    if (dbError) throw dbError;

    // 2. Firebase Cloud Messaging (FCM) Push Notification
    let pushSent = false;
    let pushError: string | null = null;
    if (payload.send_push !== false) {
      const { data: userRow } = await supabase
        .from("users")
        .select("fcm_token")
        .eq("id", payload.user_id)
        .maybeSingle();

      const fcmToken = userRow?.fcm_token as string | null | undefined;
      const fcmProjectId = Deno.env.get("FCM_PROJECT_ID");
      const fcmAccessToken = Deno.env.get("FCM_ACCESS_TOKEN");
      const fcmServerKey = Deno.env.get("FCM_SERVER_KEY");

      if (fcmToken && fcmProjectId && fcmAccessToken) {
        const fcmResp = await fetch(
          `https://fcm.googleapis.com/v1/projects/${fcmProjectId}/messages:send`,
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${fcmAccessToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              message: {
                token: fcmToken,
                notification: {
                  title: payload.title,
                  body: payload.body,
                },
                data: {
                  type: payload.type ?? "info",
                  related_case_id: payload.related_case_id ?? "",
                },
              },
            }),
          },
        );
        pushSent = fcmResp.ok;
        if (!fcmResp.ok) {
          pushError = await fcmResp.text();
        }
      } else if (fcmToken && fcmServerKey) {
        const fcmResp = await fetch("https://fcm.googleapis.com/fcm/send", {
          method: "POST",
          headers: {
            Authorization: `key=${fcmServerKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            to: fcmToken,
            notification: {
              title: payload.title,
              body: payload.body,
            },
            data: {
              type: payload.type ?? "info",
              related_case_id: payload.related_case_id ?? "",
            },
          }),
        });
        pushSent = fcmResp.ok;
        if (!fcmResp.ok) {
          pushError = await fcmResp.text();
        }
      }
    }

    // 3. Optional Email via Resend (only if RESEND_API_KEY configured)
    const resendKey = Deno.env.get("RESEND_API_KEY");
    let emailSent = false;
    if (payload.send_email && payload.email_to && resendKey) {
      const emailResp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Save the Paws <alerts@savethepaws.org>",
          to: [payload.email_to],
          subject: payload.title,
          html: `<div style="font-family:Inter,sans-serif;padding:24px;">
            <h2 style="color:#00450d;">${payload.title}</h2>
            <p>${payload.body}</p>
          </div>`,
        }),
      });
      emailSent = emailResp.ok;
    }

    return new Response(JSON.stringify({ success: true, pushSent, pushError, emailSent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
