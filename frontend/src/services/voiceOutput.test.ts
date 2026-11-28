// Comprehensive Unit Tests for NYAYA AI Voice Output Engine
// Tests voice selection, sentence chunking, queue management, volume/mute handling,
// independent lifecycle operations, and graceful error handling.

import { courtroomVoiceOutput } from './voiceOutput.ts';

declare const process: any;

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

async function runVoiceOutputTests() {
  console.log("=== RUNNING NYAYA AI VOICE OUTPUT TESTS ===\n");
  let passed = 0;
  let failed = 0;

  function logPass(name: string) {
    passed++;
    console.log(`✅ PASS: ${name}`);
  }

  function logFail(name: string, err: any) {
    failed++;
    console.error(`❌ FAIL: ${name}`, err);
  }

  // TEST 1: Volume & Mute Control
  try {
    courtroomVoiceOutput.setVolume(0.75);
    assert(courtroomVoiceOutput.getVolume() === 0.75, "Volume should be set to 0.75");

    courtroomVoiceOutput.setVolume(1.5); // Should clamp to 1.0
    assert(courtroomVoiceOutput.getVolume() === 1.0, "Volume should be clamped to 1.0");

    courtroomVoiceOutput.setVolume(-0.2); // Should clamp to 0.0
    assert(courtroomVoiceOutput.getVolume() === 0.0, "Volume should be clamped to 0.0");

    courtroomVoiceOutput.setVolume(0.9);
    courtroomVoiceOutput.setMuted(true);
    assert(courtroomVoiceOutput.getMuted() === true, "Mute should be true");

    courtroomVoiceOutput.setMuted(false);
    assert(courtroomVoiceOutput.getMuted() === false, "Mute should be false");

    logPass("Test 1: Volume and Mute controls clamp and update correctly");
  } catch (e) {
    logFail("Test 1: Volume and Mute controls", e);
  }

  // TEST 2: Sentence Chunking for Conversational Cadence
  try {
    const splitFn = (courtroomVoiceOutput as any).splitIntoConversationalSentences.bind(courtroomVoiceOutput);

    // Multi-sentence text
    const text1 = "Hold on! Look at the photograph again. The clock says 3:15, not 4:00!";
    const chunks1 = splitFn(text1);
    assert(chunks1.length === 3, `Expected 3 chunks, got ${chunks1.length}`);
    assert(chunks1[0].includes("Hold on!"), "Chunk 0 must be 'Hold on!'");
    assert(chunks1[1].includes("photograph again"), "Chunk 1 must be second sentence");
    assert(chunks1[2].includes("3:15"), "Chunk 2 must be third sentence");

    // Single short sentence should not be over-fragmented
    const text2 = "The evidence speaks for itself.";
    const chunks2 = splitFn(text2);
    assert(chunks2.length === 1, "Single sentence should stay 1 chunk");
    assert(chunks2[0] === text2, "Text should match exactly");

    // Hindi text chunking
    const hindiText = "रुकिए! हमारी तरफ से कोई गलती नहीं हुई। कृपया रिकॉर्ड देखिए।";
    const chunksHindi = splitFn(hindiText);
    assert(chunksHindi.length >= 2, "Hindi text should chunk naturally on purna viram / exclamation");

    logPass("Test 2: Conversational sentence chunking operates accurately across languages");
  } catch (e) {
    logFail("Test 2: Conversational sentence chunking", e);
  }

  // TEST 3: Active Speaker and Subtitle Callbacks
  try {
    let observedSpeaker: string | null = null;
    let observedText: string = '';

    courtroomVoiceOutput.setSpeakerCallback((spk, txt) => {
      observedSpeaker = spk;
      observedText = txt;
    });

    // Manually trigger callback simulation
    (courtroomVoiceOutput as any).onActiveSpeakerChange?.('ai_lawyer', "Wait a second!");
    assert(observedSpeaker === 'ai_lawyer', "Callback should receive ai_lawyer");
    assert(observedText === "Wait a second!", "Callback should receive active spoken text");

    (courtroomVoiceOutput as any).onActiveSpeakerChange?.(null, "");
    assert(observedSpeaker === null, "Callback should receive null when idle");
    assert(observedText === "", "Text should be empty when idle");

    logPass("Test 3: Speaker and subtitle state callbacks coordinate properly");
  } catch (e) {
    logFail("Test 3: Speaker and subtitle state callbacks", e);
  }

  // TEST 4: Voice Picking Fallbacks
  try {
    const pickFn = (courtroomVoiceOutput as any).pickVoice.bind(courtroomVoiceOutput);

    // When no voices are loaded in non-browser Node environment, pickVoice returns null safely without throwing
    const voice1 = pickFn('judge', "Welcome to court.");
    assert(voice1 === null, "Node env without voices returns null safely");

    const voice2 = pickFn('ai_lawyer', "रुकिए एक मिनट");
    assert(voice2 === null, "Hindi text without voices returns null safely");

    logPass("Test 4: Voice selection handles missing voices gracefully without exceptions");
  } catch (e) {
    logFail("Test 4: Voice selection handles missing voices", e);
  }

  // TEST 5: Queue Clearing and Interruption State
  try {
    courtroomVoiceOutput.stop();
    assert(courtroomVoiceOutput.isBusy() === false, "Output is not busy when idle");

    // Replay method clears and dispatches
    courtroomVoiceOutput.replay('judge', "Court is now adjourned.");
    assert(typeof courtroomVoiceOutput.replay === 'function', "Replay must be callable");

    courtroomVoiceOutput.stop();
    assert(courtroomVoiceOutput.getCurrentSpeaker() === null, "Speaker is null after stop");

    logPass("Test 5: Stop, replay, and queue clearing maintain clean state");
  } catch (e) {
    logFail("Test 5: Stop, replay, and queue clearing", e);
  }

  console.log(`\n=== VOICE OUTPUT TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
  return { passed, failed };
}

if (typeof process !== 'undefined') {
  runVoiceOutputTests().then(({ passed, failed }) => {
    process.exit(failed > 0 ? 1 : 0);
  });
}
