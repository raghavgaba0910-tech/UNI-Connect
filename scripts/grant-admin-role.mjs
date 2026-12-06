import { randomBytes } from "node:crypto";
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";
import WebSocket from "ws";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const allowedEmail = "raghavgaba0910@gmail.com";
const email = process.argv[2]?.trim().toLowerCase();
const confirmation = process.argv[3];

if (email !== allowedEmail || confirmation !== "--confirm") {
  console.error(`Usage: node .\\scripts\\grant-admin-role.mjs ${allowedEmail} --confirm`);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceRoleKey) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the local environment first.");
  process.exit(1);
}

let lastHttpFailure = null;

async function capturingFetch(input, init) {
  const response = await fetch(input, init);
  if (!response.ok) {
    const body = await response.clone().text().catch(() => "");
    lastHttpFailure = { status: response.status, body };
  }
  return response;
}

function formatProvisioningError(error) {
  const details = {};
  if (error instanceof Error) {
    details.name = error.name;
    details.message = error.message;
  }
  if (error && typeof error === "object") {
    for (const key of ["name", "message", "status", "code", "details", "hint"]) {
      const value = error[key];
      if (typeof value === "string" || typeof value === "number") details[key] = value;
    }
  }
  if (lastHttpFailure) {
    details.httpStatus = lastHttpFailure.status;
    try {
      details.responseBody = JSON.parse(lastHttpFailure.body);
    } catch {
      if (lastHttpFailure.body) details.responseBody = lastHttpFailure.body;
    }
  }
  return Object.keys(details).length > 0 ? JSON.stringify(details, null, 2) : String(error);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
  realtime: { transport: WebSocket },
  global: { fetch: capturingFetch },
});

try {
  const temporaryPassword = `${randomBytes(32).toString("base64url")}A1!`;
  let targetUser = null;
  for (let page = 1; !targetUser; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;

    targetUser = data.users.find((user) => user.email?.toLowerCase() === allowedEmail) ?? null;
    if (targetUser || data.users.length < 1000) break;
  }

  let created = false;
  if (!targetUser) {
    const { error } = await supabase.auth.admin.createUser({
      email: allowedEmail,
      password: temporaryPassword,
      email_confirm: true,
      app_metadata: { role: "admin" },
      user_metadata: { display_name: "Campus Administrator" },
    });
    if (error) throw error;
    created = true;
  } else {
    const { error } = await supabase.auth.admin.updateUserById(targetUser.id, {
      email_confirm: true,
      password: temporaryPassword,
      app_metadata: { ...targetUser.app_metadata, role: "admin" },
    });
    if (error) throw error;
  }

  console.log(`${created ? "Admin account created" : "Existing account confirmed and promoted"} for ${allowedEmail}.`);
  console.log(`Temporary password (shown only here): ${temporaryPassword}`);
  console.log("Save it privately, sign in at /admin/login, then change it immediately.");
} catch (error) {
  console.error("Admin provisioning failed:");
  console.error(formatProvisioningError(error));
  process.exitCode = 1;
}
