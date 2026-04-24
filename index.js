/**
 * Quiz Leaderboard Aggregator
 * ───────────────────────────
 * Polls the validator API 10 times (poll 0–9) with a 5-second
 * mandatory delay between calls, deduplicates events by
 * (roundId + participant) composite key, aggregates scores,
 * builds a sorted leaderboard, and submits once.
 */
 
const BASE_URL = "https://devapigw.vidalhealthtpa.com/srm-quiz-task";
const REG_NO   = "RA2311003010930";
const TOTAL_POLLS   = 10;
const POLL_DELAY_MS = 5000; // mandatory 5-second gap
 
// ── Helpers ──────────────────────────────────────────────────────────────────
 
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
 
const log = (msg, data = "") =>
  console.log(`[${new Date().toISOString()}] ${msg}`, data);
 
// ── API Calls ─────────────────────────────────────────────────────────────────
 
async function fetchPoll(pollIndex) {
  const url = `${BASE_URL}/quiz/messages?regNo=${REG_NO}&poll=${pollIndex}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Poll ${pollIndex} failed: HTTP ${res.status} ${res.statusText}`);
  }
  return res.json();
}
 
async function submitLeaderboard(leaderboard) {
  const res = await fetch(`${BASE_URL}/quiz/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ regNo: REG_NO, leaderboard }),
  });
  if (!res.ok) {
    throw new Error(`Submit failed: HTTP ${res.status} ${res.statusText}`);
  }
  return res.json();
}
 
// ── Core Logic ────────────────────────────────────────────────────────────────
 
async function collectAllPolls() {
  const allResponses = [];
 
  for (let poll = 0; poll < TOTAL_POLLS; poll++) {
    log(`Fetching poll ${poll}/${TOTAL_POLLS - 1} …`);
    try {
      const data = await fetchPoll(poll);
      log(`  ✓ Poll ${poll} received`, `| setId=${data.setId} | events=${data.events.length}`);
      allResponses.push(data);
    } catch (err) {
      log(`  ✗ Poll ${poll} error:`, err.message);
      // Still count this poll; push null so we don't break the loop
      allResponses.push(null);
    }
 
    if (poll < TOTAL_POLLS - 1) {
      log(`  ⏳ Waiting ${POLL_DELAY_MS / 1000}s before next poll …`);
      await sleep(POLL_DELAY_MS);
    }
  }
 
  return allResponses;
}
 
function buildLeaderboard(allResponses) {
  /**
   * Deduplication key: `${roundId}::${participant}`
   * This ensures that if the exact same round-participant pair appears
   * in multiple polls, it is counted only once.
   */
  const seen   = new Set();           // tracks dedup keys
  const scores = new Map();           // participant → totalScore
 
  let duplicatesIgnored = 0;
  let eventsProcessed   = 0;
 
  for (const response of allResponses) {
    if (!response || !Array.isArray(response.events)) continue;
 
    for (const event of response.events) {
      const { roundId, participant, score } = event;
      const key = `${roundId}::${participant}`;
 
      if (seen.has(key)) {
        duplicatesIgnored++;
        continue; // duplicate — skip
      }
 
      seen.add(key);
      scores.set(participant, (scores.get(participant) ?? 0) + score);
      eventsProcessed++;
    }
  }
 
  log(`\n📊 Deduplication summary:`);
  log(`   Unique events processed : ${eventsProcessed}`);
  log(`   Duplicates ignored      : ${duplicatesIgnored}`);
 
  // Sort descending by totalScore; ties broken alphabetically
  const leaderboard = Array.from(scores.entries())
    .map(([participant, totalScore]) => ({ participant, totalScore }))
    .sort((a, b) => b.totalScore - a.totalScore || a.participant.localeCompare(b.participant));
 
  return leaderboard;
}
 
function printLeaderboard(leaderboard) {
  const total = leaderboard.reduce((sum, e) => sum + e.totalScore, 0);
 
  console.log("\n╔══════════════════════════════════════╗");
  console.log("║          FINAL LEADERBOARD           ║");
  console.log("╠══════════════════════════════════════╣");
  leaderboard.forEach((entry, i) => {
    const rank = String(i + 1).padStart(2);
    const name = entry.participant.padEnd(20);
    const pts  = String(entry.totalScore).padStart(6);
    console.log(`║  ${rank}. ${name} ${pts} pts  ║`);
  });
  console.log("╠══════════════════════════════════════╣");
  console.log(`║  TOTAL SCORE: ${String(total).padEnd(23)}║`);
  console.log("╚══════════════════════════════════════╝\n");
 
  return total;
}
 
// ── Entry Point ───────────────────────────────────────────────────────────────
 
async function main() {
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("  Quiz Leaderboard Aggregator");
  console.log(`  regNo : ${REG_NO}`);
  console.log(`  polls : ${TOTAL_POLLS}  |  delay : ${POLL_DELAY_MS / 1000}s`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
 
  // Step 1 – Collect
  const allResponses = await collectAllPolls();
 
  // Step 2 – Deduplicate & Aggregate
  const leaderboard = buildLeaderboard(allResponses);
 
  // Step 3 – Display
  printLeaderboard(leaderboard);
 
  // Step 4 – Submit (once)
  log("📤 Submitting leaderboard …");
  try {
    const result = await submitLeaderboard(leaderboard);
    console.log("\n✅ Submission result:");
    console.log(JSON.stringify(result, null, 2));
 
    if (result.isCorrect) {
      console.log("\n🎉 Correct! Leaderboard accepted.");
    } else {
      console.log("\n❌ Incorrect submission. Check deduplication logic.");
      console.log(`   Submitted total : ${result.submittedTotal}`);
      console.log(`   Expected total  : ${result.expectedTotal}`);
    }
  } catch (err) {
    log("✗ Submission error:", err.message);
    process.exit(1);
  }
}
 
main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});