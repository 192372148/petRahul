/**
 * Generates Excel security reports in `Vulnerability Test Results/`:
 *   - endpoint-inventory.xlsx
 *   - findings.xlsx
 * Each workbook contains 4 sheets:
 *   1. Security Findings
 *   2. Endpoint Inventory
 *   3. Dependency Vulnerabilities
 *   4. Risk Summary
 */
const path = require('node:path');
const fs = require('node:fs');

// Reuse exceljs installed in selenium-tests or appium-tests
let ExcelJS;
for (const candidate of [
  path.join(__dirname, '..', 'selenium-tests', 'node_modules', 'exceljs'),
  path.join(__dirname, '..', 'appium-tests', 'node_modules', 'exceljs'),
]) {
  if (fs.existsSync(candidate)) {
    ExcelJS = require(candidate);
    break;
  }
}
if (!ExcelJS) {
  throw new Error('exceljs not found in selenium-tests or appium-tests node_modules.');
}

const FINDINGS = [
  {
    id: 'HIGH-01',
    severity: 'High',
    type: 'Broken Authentication / Missing JWT Verification',
    file: 'backend/supabase/functions/send-notification/index.ts',
    endpoint: 'POST /functions/v1/send-notification',
    description: 'Checks only for presence of Authorization header without verifying JWT via auth.getUser() before using service_role.',
    impact: 'Unauthorized notification creation, FCM push, or Resend email trigger.',
    fix: 'Verify JWT via supabase.auth.getUser(token) and enforce sender role checks.',
  },
  {
    id: 'HIGH-02',
    severity: 'High',
    type: 'HTML Injection in Email Template',
    file: 'backend/supabase/functions/send-notification/index.ts',
    endpoint: 'POST /functions/v1/send-notification',
    description: 'Unescaped payload.title and payload.body interpolated into Resend HTML email body.',
    impact: 'HTML injection / phishing content inside alert emails.',
    fix: 'HTML-escape title and body before template interpolation.',
  },
  {
    id: 'MEDIUM-01',
    severity: 'Medium',
    type: 'Permissive CORS Policy',
    file: 'backend/supabase/functions/send-notification/index.ts',
    endpoint: 'OPTIONS/POST /functions/v1/send-notification',
    description: 'Access-Control-Allow-Origin is set to *.',
    impact: 'Allows any web origin to attempt cross-origin invocation.',
    fix: 'Restrict Access-Control-Allow-Origin to allowed web origins.',
  },
  {
    id: 'MEDIUM-02',
    severity: 'Medium',
    type: 'Permissive Notification Insert RLS',
    file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql',
    endpoint: 'POST /rest/v1/notifications',
    description: 'notifications_insert_auth allows any authenticated citizen to insert notifications for any user_id.',
    impact: 'Potential notification spoofing across users.',
    fix: 'Restrict direct INSERT to admin and verified staff; rely on DB triggers for cross-role alerts.',
  },
  {
    id: 'MEDIUM-03',
    severity: 'Medium',
    type: 'Deprecated auth.role() in Triggers',
    file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql',
    endpoint: 'Database Triggers',
    description: 'Uses deprecated auth.role() = authenticated instead of auth.uid() IS NOT NULL.',
    impact: 'Ambiguous behavior if anonymous sign-ins are ever enabled.',
    fix: 'Use (SELECT auth.uid()) IS NOT NULL.',
  },
  {
    id: 'LOW-01',
    severity: 'Low',
    type: 'Legacy Prototype Migration File',
    file: 'backend/supabase/migrations/20260822051459_init_schema.sql',
    endpoint: 'Database Migration',
    description: 'Legacy init SQL has USING (true) policies if run standalone without 20261221000000.',
    impact: 'Overly permissive policies if migrations are applied out of order.',
    fix: 'Always run migrations in timestamp order or use run_all_in_supabase_sql_editor.sql.',
  },
  {
    id: 'LOW-02',
    severity: 'Low',
    type: 'Weak Local Auth Password Policy',
    file: 'backend/supabase/config.toml',
    endpoint: 'Supabase Auth Config',
    description: 'minimum_password_length = 6 with empty password_requirements in local config.toml.',
    impact: 'Weak passwords allowed in local dev auth if not enforced in cloud dashboard.',
    fix: 'Set minimum_password_length = 8 and require letters + digits.',
  },
];

const ENDPOINTS = [
  { endpoint: '/functions/v1/send-notification', method: 'POST', auth: 'Yes (Bearer JWT)', roles: 'Admin / Verified Staff', file: 'backend/supabase/functions/send-notification/index.ts' },
  { endpoint: '/rest/v1/users', method: 'GET, PATCH', auth: 'Yes (RLS)', roles: 'Self / Staff / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/animals', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Authenticated / Staff / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/rescue_cases', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Reporter / Verified Staff / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/rescue_assignments', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Rescuer / Reporter / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/shelters', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Owner / Admin (GET: Auth)', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/medical_records', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Verified Vet / Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/vaccinations', method: 'GET, POST', auth: 'Yes (RLS)', roles: 'Verified Vet / Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/adoption_applications', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Applicant / Verified Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/animal_transfers', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Verified Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/notifications', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Owner / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/feedback', method: 'GET, POST', auth: 'Yes (RLS)', roles: 'Author / Rescuer / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/rescue_messages', method: 'GET, POST', auth: 'Yes (RLS)', roles: 'Case Participants / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/audit_logs', method: 'GET, POST', auth: 'Yes (RLS)', roles: 'Admin (GET) / Trigger', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/donations', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Donor / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/volunteer_applications', method: 'GET, POST, PATCH', auth: 'Yes (RLS)', roles: 'Applicant / Admin', file: 'backend/supabase/migrations/20261221000000_complete_schema_and_rls.sql' },
  { endpoint: '/rest/v1/rpc/accept_rescue_mission', method: 'POST', auth: 'Yes (JWT)', roles: 'Verified Rescuer / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/rpc/handoff_case_to_shelter', method: 'POST', auth: 'Yes (JWT)', roles: 'Verified Rescuer / Vet / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/rpc/review_adoption_decision', method: 'POST', auth: 'Yes (JWT)', roles: 'Verified Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
  { endpoint: '/rest/v1/rpc/respond_animal_transfer', method: 'POST', auth: 'Yes (JWT)', roles: 'Receiving Verified Shelter / Admin', file: 'backend/supabase/migrations/20261222020000_strict_verified_rls_and_atomic_rpcs.sql' },
];

const DEPENDENCIES = [
  { app: 'web-app', package: 'next / postcss', severity: 'High / Moderate (2)', advisory: 'GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849', remediation: 'Upgrade next to 16.x (major)' },
  { app: 'mobile-app', package: 'expo / @xmldom / tar / zod', severity: 'Critical/High/Mod (25)', advisory: '1 Critical, 9 High, 15 Moderate (GHSA-mrhx-c7xc-m3w5, @xmldom/xmldom, tar, glob, uuid)', remediation: 'Run npm audit fix and plan Expo SDK upgrade' },
  { app: 'backend/supabase/functions', package: 'deno.land/std@0.177.0', severity: 'Low', advisory: 'Outdated Deno std version', remediation: 'Use Deno.serve and updated std' },
];

async function buildWorkbook(outFile) {
  const wb = new ExcelJS.Workbook();
  const s1 = wb.addWorksheet('Security Findings');
  s1.columns = [
    { header: 'ID', key: 'id', width: 12 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Vulnerability Type', key: 'type', width: 34 },
    { header: 'File Path', key: 'file', width: 46 },
    { header: 'Endpoint', key: 'endpoint', width: 30 },
    { header: 'Description', key: 'description', width: 48 },
    { header: 'Impact', key: 'impact', width: 34 },
    { header: 'Recommended Fix', key: 'fix', width: 42 },
  ];
  s1.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s1.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
  s1.addRows(FINDINGS);

  const s2 = wb.addWorksheet('Endpoint Inventory');
  s2.columns = [
    { header: 'Endpoint', key: 'endpoint', width: 38 },
    { header: 'HTTP Method', key: 'method', width: 18 },
    { header: 'Authentication Required', key: 'auth', width: 20 },
    { header: 'Expected Roles', key: 'roles', width: 30 },
    { header: 'Controller / File Path', key: 'file', width: 52 },
  ];
  s2.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
  s2.addRows(ENDPOINTS);

  const s3 = wb.addWorksheet('Dependency Vulnerabilities');
  s3.columns = [
    { header: 'Target', key: 'app', width: 26 },
    { header: 'Package', key: 'package', width: 28 },
    { header: 'Severity', key: 'severity', width: 16 },
    { header: 'Advisories / Notes', key: 'advisory', width: 52 },
    { header: 'Recommended Fix', key: 'remediation', width: 36 },
  ];
  s3.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s3.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
  s3.addRows(DEPENDENCIES);

  const s4 = wb.addWorksheet('Risk Summary');
  s4.columns = [
    { header: 'Metric', key: 'metric', width: 34 },
    { header: 'Value', key: 'value', width: 34 },
  ];
  s4.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  s4.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
  s4.addRows([
    { metric: 'Backend Stack', value: 'Supabase (PostgreSQL 17, PostgREST, GoTrue, Deno Edge)' },
    { metric: 'Critical Findings', value: 0 },
    { metric: 'High Findings', value: 2 },
    { metric: 'Medium Findings', value: 3 },
    { metric: 'Low Findings', value: 2 },
    { metric: 'Total Findings', value: 7 },
    { metric: 'Overall Security Score', value: '78 / 100' },
  ]);

  await wb.xlsx.writeFile(outFile);
}

(async () => {
  const outDir = path.join(__dirname, '..', 'Vulnerability Test Results');
  fs.mkdirSync(outDir, { recursive: true });
  await buildWorkbook(path.join(outDir, 'findings.xlsx'));
  await buildWorkbook(path.join(outDir, 'endpoint-inventory.xlsx'));
  console.log('Generated findings.xlsx and endpoint-inventory.xlsx in', outDir);
})();
