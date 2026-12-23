/**
 * Save the Paws — Baseline / Load Test Runner
 * Default: 100 virtual users running continuously for 60 seconds.
 */
const fs = require('node:fs');
const path = require('node:path');

let ExcelJS = null;
for (const candidate of [
  path.join(__dirname, '..', 'selenium-tests', 'node_modules', 'exceljs'),
  path.join(__dirname, '..', 'appium-tests', 'node_modules', 'exceljs'),
]) {
  if (fs.existsSync(candidate)) {
    ExcelJS = require(candidate);
    break;
  }
}

const TARGET_URL = process.env.TARGET_URL || 'http://127.0.0.1:3016';
const VUS = Number(process.env.VUS || 100);
const DURATION_SEC = Number(process.env.DURATION_SEC || 60);
const ROUTES = ['/', '/login', '/about', '/how-it-works', '/services', '/sos-info'];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runLoadTest() {
  const endTime = Date.now() + DURATION_SEC * 1000;
  const latencies = [];
  let totalRequests = 0;
  let successCount = 0;
  let errorCount = 0;
  const perRoute = {};
  for (const r of ROUTES) perRoute[r] = { count: 0, ok: 0, err: 0, sumMs: 0 };

  console.log(`Starting Baseline Load Test: ${VUS} Virtual Users for ${DURATION_SEC}s against ${TARGET_URL}...`);
  const testStart = Date.now();

  async function virtualUser(vuId) {
    let i = vuId;
    while (Date.now() < endTime) {
      const route = ROUTES[i % ROUTES.length];
      i++;
      const reqStart = performance.now();
      try {
        const res = await fetch(`${TARGET_URL}${route}`);
        await res.arrayBuffer();
        const ms = performance.now() - reqStart;
        latencies.push(ms);
        totalRequests++;
        perRoute[route].count++;
        perRoute[route].sumMs += ms;
        if (res.ok) {
          successCount++;
          perRoute[route].ok++;
        } else {
          errorCount++;
          perRoute[route].err++;
        }
      } catch {
        const ms = performance.now() - reqStart;
        latencies.push(ms);
        totalRequests++;
        errorCount++;
        perRoute[route].count++;
        perRoute[route].err++;
        perRoute[route].sumMs += ms;
      }
    }
  }

  await Promise.all(Array.from({ length: VUS }, (_, idx) => virtualUser(idx)));
  const elapsedSec = (Date.now() - testStart) / 1000;

  latencies.sort((a, b) => a - b);
  const sumMs = latencies.reduce((acc, v) => acc + v, 0);
  const avgMs = latencies.length ? sumMs / latencies.length : 0;
  const minMs = latencies.length ? latencies[0] : 0;
  const maxMs = latencies.length ? latencies[latencies.length - 1] : 0;
  const p95Ms = percentile(latencies, 95);
  const p99Ms = percentile(latencies, 99);
  const rps = totalRequests / elapsedSec;

  console.log('\n=== BASELINE LOAD TEST RESULTS ===');
  console.log(`Virtual Users (VUs): ${VUS}`);
  console.log(`Duration:            ${elapsedSec.toFixed(2)}s`);
  console.log(`Total Requests:      ${totalRequests}`);
  console.log(`Successful (2xx):    ${successCount}`);
  console.log(`Failed:              ${errorCount}`);
  console.log(`Requests/sec (RPS):  ${rps.toFixed(2)} req/sec`);
  console.log(`Response Time Min:   ${minMs.toFixed(2)} ms`);
  console.log(`Response Time Avg:   ${avgMs.toFixed(2)} ms`);
  console.log(`Response Time p95:   ${p95Ms.toFixed(2)} ms`);
  console.log(`Response Time p99:   ${p99Ms.toFixed(2)} ms`);
  console.log(`Response Time Max:   ${maxMs.toFixed(2)} ms`);

  if (ExcelJS) {
    const reportsDir = path.join(__dirname, 'reports');
    fs.mkdirSync(reportsDir, { recursive: true });
    const outPath = path.join(reportsDir, 'Load_Test_Report.xlsx');

    const wb = new ExcelJS.Workbook();
    const s1 = wb.addWorksheet('Summary');
    s1.columns = [
      { header: 'Metric', key: 'metric', width: 30 },
      { header: 'Value', key: 'value', width: 30 },
    ];
    s1.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    s1.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
    s1.addRows([
      { metric: 'Target URL', value: TARGET_URL },
      { metric: 'Virtual Users (Concurrent)', value: VUS },
      { metric: 'Duration (seconds)', value: Number(elapsedSec.toFixed(2)) },
      { metric: 'Total Requests', value: totalRequests },
      { metric: 'Successful Requests', value: successCount },
      { metric: 'Failed Requests', value: errorCount },
      { metric: 'Requests per Second (RPS)', value: Number(rps.toFixed(2)) },
      { metric: 'Min Response Time (ms)', value: Number(minMs.toFixed(2)) },
      { metric: 'Average Response Time (ms)', value: Number(avgMs.toFixed(2)) },
      { metric: 'p95 Response Time (ms)', value: Number(p95Ms.toFixed(2)) },
      { metric: 'p99 Response Time (ms)', value: Number(p99Ms.toFixed(2)) },
      { metric: 'Max Response Time (ms)', value: Number(maxMs.toFixed(2)) },
    ]);

    const s2 = wb.addWorksheet('Route Breakdown');
    s2.columns = [
      { header: 'Route', key: 'route', width: 24 },
      { header: 'Total Requests', key: 'count', width: 16 },
      { header: 'Success (2xx)', key: 'ok', width: 16 },
      { header: 'Errors', key: 'err', width: 12 },
      { header: 'Avg Response (ms)', key: 'avg', width: 20 },
    ];
    s2.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    s2.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF203E32' } };
    for (const r of ROUTES) {
      const st = perRoute[r];
      s2.addRow({
        route: r,
        count: st.count,
        ok: st.ok,
        err: st.err,
        avg: st.count ? Number((st.sumMs / st.count).toFixed(2)) : 0,
      });
    }

    await wb.xlsx.writeFile(outPath);
    console.log(`\nExcel report generated: ${outPath}`);
  }
}

runLoadTest().catch((err) => {
  console.error('Load test failed:', err);
  process.exit(1);
});
