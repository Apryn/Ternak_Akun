import { spawn } from "node:child_process";
import crypto from "node:crypto";

const API_URL = "http://127.0.0.1:4000";
const runId = crypto.randomBytes(4).toString("hex");

function spawnProcess(args) {
  return spawn(process.execPath, args, {
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env },
  });
}

async function waitForHealth(timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${API_URL}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error("Timed out waiting for API /health");
}

async function api(path, { method = "GET", token, body, isFormData = false } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData && body !== undefined) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, data: json?.data };
}

function assert(cond, msg) {
  if (!cond) throw new Error(`E2E Assertion Failed: ${msg}`);
}

async function main() {
  const apiProc = spawnProcess(["apps/api/dist/main.js"]);
  const workerProc = spawnProcess(["apps/worker/dist/index.js"]);

  try {
    await waitForHealth();
    const steps = {};

    // Step 1: Login as Super Admin
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminTernak2026!";
    const adminLogin = await api("/auth/login", {
      method: "POST",
      body: { email: "admin@aargroup.local", password: adminPassword },
    });
    assert(adminLogin.status === 201 && adminLogin.data?.accessToken, "Step 1: Super Admin login failed");
    const adminToken = adminLogin.data.accessToken;
    steps.step1_superAdminLogin = "PASSED";

    // Step 2: Create Operator user & verify RBAC isolation
    const opEmail = `operator_${runId}@aargroup.local`;
    const opPass = `OpPass_${runId}!9`;
    const createdOp = await api("/users", {
      method: "POST",
      token: adminToken,
      body: { email: opEmail, fullName: "E2E Operator", password: opPass, roles: ["OPERATOR"] },
    });
    assert(createdOp.status === 201, `Step 2: Create operator failed (${createdOp.status})`);

    const opLogin = await api("/auth/login", {
      method: "POST",
      body: { email: opEmail, password: opPass },
    });
    assert(opLogin.status === 201 && opLogin.data?.accessToken, "Step 2: Operator login failed");
    const opToken = opLogin.data.accessToken;

    const opUsersBlocked = await api("/users", { token: opToken });
    assert(opUsersBlocked.status === 403, `Step 2 RBAC: Operator should get 403 on /users, got ${opUsersBlocked.status}`);
    steps.step2_createOperatorAndRbac = "PASSED";

    // Step 4: Create Niche
    const nicheRes = await api("/niches", {
      method: "POST",
      token: adminToken,
      body: { name: `Otomotif E2E ${runId}`, description: "E2E niche" },
    });
    assert(nicheRes.status === 201 && nicheRes.data?.id, "Step 4: Create niche failed");
    const nicheId = nicheRes.data.id;
    steps.step4_assignNiche = "PASSED";

    // Step 3: Create internal TikTok account assigned to Niche
    const accRes = await api("/accounts", {
      method: "POST",
      token: opToken,
      body: {
        handle: `@aar_e2e_${runId}`,
        displayName: `AAR E2E Account ${runId}`,
        nicheId,
        internalNotes: "Created by RC 1.0 E2E test",
      },
    });
    assert(accRes.status === 201 && accRes.data?.id, "Step 3: Create TikTok account failed");
    const accountId = accRes.data.id;
    steps.step3_createAccount = "PASSED";

    // Step 5: Create Content Pillar & Strategy
    const pillarRes = await api("/pillars", {
      method: "POST",
      token: adminToken,
      body: { nicheId, name: `Tips Harian ${runId}` },
    });
    assert(pillarRes.status === 201 && pillarRes.data?.id, "Step 5: Create pillar failed");
    const pillarId = pillarRes.data.id;

    const stratRes = await api("/strategies", {
      method: "POST",
      token: opToken,
      body: {
        name: `Strategy ${runId}`,
        socialAccountId: accountId,
        nicheId,
        contentPillarId: pillarId,
        targetAudience: "Pengendara motor usia 20-35",
        toneOfVoice: "Informatif & ringkas",
      },
    });
    assert(stratRes.status === 201, "Step 5: Create strategy failed");
    steps.step5_createPillarAndStrategy = "PASSED";

    // Step 6: Generate AI Content Idea
    const ideaRes = await api("/ai/generate", {
      method: "POST",
      token: opToken,
      body: { type: "IDEA", socialAccountId: accountId, nicheId, contentPillarId: pillarId },
    });
    assert(ideaRes.status === 201 && ideaRes.data?.outputData?.ideas?.length > 0, "Step 6: AI Idea failed");
    steps.step6_aiIdeaGeneration = { status: "PASSED", isMock: ideaRes.data.isMock };

    // Step 7: Generate AI Script & Caption and convert to Content Post
    const scriptRes = await api("/ai/generate", {
      method: "POST",
      token: opToken,
      body: {
        type: "SCRIPT",
        socialAccountId: accountId,
        nicheId,
        contentPillarId: pillarId,
        topicTitle: `3 Cara Rawat Motor ${runId}`,
      },
    });
    assert(scriptRes.status === 201 && scriptRes.data?.id, "Step 7: AI Script failed");

    const captionRes = await api("/ai/generate", {
      method: "POST",
      token: opToken,
      body: {
        type: "CAPTION",
        socialAccountId: accountId,
        topicTitle: `3 Cara Rawat Motor ${runId}`,
      },
    });
    assert(captionRes.status === 201 && captionRes.data?.outputData?.caption, "Step 7: AI Caption failed");

    const postRes = await api(`/ai/generations/${scriptRes.data.id}/convert-to-post`, {
      method: "POST",
      token: opToken,
      body: { socialAccountId: accountId },
    });
    assert(postRes.status === 201 && postRes.data?.id, "Step 7: Convert AI to post failed");
    const postId = postRes.data.id;
    steps.step7_aiScriptCaptionAndConvert = "PASSED";

    // Step 8: Upload Media (minimal valid PNG buffer)
    const pngBytes = Buffer.from(
      "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
      "hex",
    );
    const fd = new FormData();
    fd.append("file", new Blob([pngBytes], { type: "image/png" }), `thumb_${runId}.png`);
    fd.append("contentPostId", postId);
    const mediaRes = await api("/media/upload", {
      method: "POST",
      token: opToken,
      body: fd,
      isFormData: true,
    });
    assert(mediaRes.status === 201 && mediaRes.data?.checksumSha256?.length === 64, "Step 8: Media upload failed");
    steps.step8_mediaUpload = "PASSED";

    // Step 9: Edit Content Post
    const editRes = await api(`/content/${postId}`, {
      method: "PATCH",
      token: opToken,
      body: {
        caption: captionRes.data.outputData.caption,
        hashtags: ["#otomotif", "#aargroup"],
        changeSummary: "Added AI caption & hashtags",
      },
    });
    assert(editRes.status === 200 && editRes.data?.revisions?.length >= 2, "Step 9: Edit content failed");
    steps.step9_editContentWithRevision = "PASSED";

    // Step 10: Submit for Approval (and verify Operator cannot self-approve!)
    const submitRes = await api(`/content/${postId}/submit-approval`, {
      method: "POST",
      token: opToken,
    });
    assert(submitRes.status === 201 && submitRes.data?.status === "PENDING_APPROVAL", "Step 10: Submit approval failed");
    const opApproveBlocked = await api(`/content/${postId}/approve`, {
      method: "POST",
      token: opToken,
    });
    assert(opApproveBlocked.status === 403, "Step 10 RBAC: Operator must not be able to approve");
    steps.step10_submitApprovalAndRbac = "PASSED";

    // Step 11: Approve Content as Super Admin
    const approveRes = await api(`/content/${postId}/approve`, {
      method: "POST",
      token: adminToken,
    });
    assert(approveRes.status === 201 && approveRes.data?.status === "APPROVED", "Step 11: Approve failed");
    steps.step11_approveContent = "PASSED";

    // Step 12: Schedule Content + Verify Idempotency Deduplication
    const scheduledIso = new Date(Date.now() + 2000).toISOString();
    const idemKey = `e2e_pub_${runId}`;
    const sched1 = await api("/publishing/schedule", {
      method: "POST",
      token: opToken,
      body: {
        contentPostId: postId,
        scheduledFor: scheduledIso,
        privacyLevel: "SELF_ONLY",
        userConsentRecorded: true,
        idempotencyKey: idemKey,
      },
    });
    assert(sched1.status === 201 && sched1.data?.deduplicated === false, "Step 12: First schedule failed");
    const sched2 = await api("/publishing/schedule", {
      method: "POST",
      token: opToken,
      body: {
        contentPostId: postId,
        scheduledFor: scheduledIso,
        privacyLevel: "SELF_ONLY",
        userConsentRecorded: true,
        idempotencyKey: idemKey,
      },
    });
    assert(sched2.status === 201 && sched2.data?.deduplicated === true, "Step 12: Idempotency deduplication failed");
    const pubJobId = sched1.data.job.id;
    steps.step12_scheduleAndIdempotency = "PASSED";

    // Step 13: Wait briefly for worker dispatch, verify MANUAL_WORKFLOW, and confirm manual publish
    await new Promise((r) => setTimeout(r, 3000));
    const jobBeforeConfirm = await api(`/publishing/jobs/${pubJobId}`, { token: opToken });
    assert(jobBeforeConfirm.data?.mode === "MANUAL_WORKFLOW", "Step 13: Expected MANUAL_WORKFLOW mode");
    const manualConfirm = await api(`/publishing/jobs/${pubJobId}/mark-manual-published`, {
      method: "POST",
      token: opToken,
      body: { notes: "E2E manual publish confirmation" },
    });
    assert(manualConfirm.status === 201 && manualConfirm.data?.status === "PUBLISHED", "Step 13: Manual publish confirm failed");
    steps.step13_publishingWorkflow = "PASSED";

    // Step 14: Verify Status, Publishing Logs, and Audit Trail
    const jobAfter = await api(`/publishing/jobs/${pubJobId}`, { token: adminToken });
    assert(jobAfter.data?.logs?.length >= 2, "Step 14: Missing publishing logs");
    const auditLogs = await api("/audit-logs?limit=20", { token: adminToken });
    assert(auditLogs.status === 200 && auditLogs.data?.length >= 5, "Step 14: Missing audit logs");
    steps.step14_statusLogsAndAudit = "PASSED";

    // Step 15: Record Analytics & Verify Analytics Overview + Account Health + Dashboard
    const snapRes = await api("/analytics/snapshots", {
      method: "POST",
      token: opToken,
      body: {
        socialAccountId: accountId,
        contentPostId: postId,
        source: "MANUAL_ENTRY",
        views: 2500,
        likes: 210,
        comments: 35,
        shares: 18,
        followers: 1200,
      },
    });
    assert(snapRes.status === 201 && snapRes.data?.engagementRate === 10.52, "Step 15: Analytics snapshot failed");
    const [analyticsOv, healthOv, dashOv] = await Promise.all([
      api("/analytics/overview", { token: opToken }),
      api("/analytics/account-health", { token: opToken }),
      api("/dashboard/summary", { token: opToken }),
    ]);
    assert(analyticsOv.status === 200 && healthOv.status === 200 && dashOv.status === 200, "Step 15: Overview queries failed");
    steps.step15_analyticsHealthDashboard = "PASSED";

    // Performance Benchmark: 20 concurrent API reads (simulating 5-20 account active operations)
    const perfStart = performance.now();
    const perfLatencies = [];
    const perfEndpoints = [
      "/dashboard/summary",
      "/accounts",
      "/content",
      "/analytics/account-health",
      "/publishing/jobs",
    ];
    await Promise.all(
      Array.from({ length: 20 }, async (_, idx) => {
        const t0 = performance.now();
        const res = await api(perfEndpoints[idx % perfEndpoints.length], { token: adminToken });
        assert(res.status === 200, `Perf request ${idx} returned ${res.status}`);
        perfLatencies.push(performance.now() - t0);
      }),
    );
    perfLatencies.sort((a, b) => a - b);
    const totalPerfMs = Math.round(performance.now() - perfStart);
    const p50Ms = Math.round(perfLatencies[Math.floor(perfLatencies.length * 0.5)]);
    const p95Ms = Math.round(perfLatencies[Math.floor(perfLatencies.length * 0.95)]);
    const maxMs = Math.round(perfLatencies[perfLatencies.length - 1]);

    // Step 16: Logout & verify revoked session is rejected
    const logoutRes = await api("/auth/logout", { method: "POST", token: opToken });
    assert(logoutRes.status === 201 && logoutRes.data?.loggedOut === true, "Step 16: Logout failed");
    const revokedCheck = await api("/auth/me", { token: opToken });
    assert(revokedCheck.status === 401, `Step 16: Revoked token must return 401, got ${revokedCheck.status}`);
    steps.step16_logoutAndRevocation = "PASSED";

    process.stdout.write(
      `${JSON.stringify(
        {
          status: "PASSED",
          runId,
          e2eStepsPassed: Object.keys(steps).length,
          steps,
          performanceBenchmark: {
            concurrentRequests: 20,
            totalElapsedMs: totalPerfMs,
            p50Ms,
            p95Ms,
            maxMs,
            errors: 0,
          },
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    apiProc.kill("SIGTERM");
    workerProc.kill("SIGTERM");
  }
}

main().catch((err) => {
  process.stderr.write(`${JSON.stringify({ status: "FAILED", error: err.message })}\n`);
  process.exit(1);
});
