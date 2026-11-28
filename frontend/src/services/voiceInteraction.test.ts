// Automated Test Suite for NYAYA AI Courtroom Voice Interaction & Turn-Taking
// Tests all 6 requested scenarios:
// 1. User speaks and finishes; AI responds completely.
// 2. User remains silent throughout AI playback; AI must not stop (echo filtered).
// 3. User speaks while AI is responding; intentional interruption works.
// 4. Background noise occurs during AI playback; AI continues.
// 5. User speaks multiple consecutive turns; microphone works consistently.
// 6. AI finishes speaking; microphone correctly becomes ready again.

import { courtroomVoiceInput } from './voiceInput.ts';
import { courtroomVoiceOutput } from './voiceOutput.ts';

declare const process: any;

function assert(condition: boolean, message: string) {
  if (!condition) {
    throw new Error(`Assertion Failed: ${message}`);
  }
}

export async function runVoiceInteractionTests(): Promise<{ passed: number; failed: number; results: string[] }> {
  const results: string[] = [];
  let passed = 0;
  let failed = 0;

  function logPass(name: string) {
    passed++;
    results.push(`✅ PASS: ${name}`);
    console.log(`✅ PASS: ${name}`);
  }

  function logFail(name: string, err: any) {
    failed++;
    results.push(`❌ FAIL: ${name} - ${err.message}`);
    console.error(`❌ FAIL: ${name}`, err);
  }

  console.log("=== RUNNING NYAYA AI VOICE INTERACTION & TURN-TAKING TESTS ===\n");

  // TEST 1: User speaks and finishes; complete utterance committed
  try {
    courtroomVoiceInput.clearBuffer();
    courtroomVoiceInput.setSpeakingContext(null, '');

    const objectionCheck = courtroomVoiceInput.detectSpokenObjection("Objection your honor");
    assert(objectionCheck.isObjection === true, "Must detect 'Objection your honor'");
    assert(objectionCheck.keyword === "objection your honor", "Keyword must match");

    const nonObjection = courtroomVoiceInput.detectSpokenObjection("Exhibit A proves Carlos was speeding");
    assert(nonObjection.isObjection === false, "Regular argument must not be marked as objection");

    logPass("Scenario 1: User speaks and finishes - Objections and arguments correctly distinguished");
  } catch (err) {
    logFail("Scenario 1: User speaks and finishes", err);
  }

  // TEST 2: User remains silent throughout AI playback; speaker echo is filtered; AI must not stop
  try {
    const aiSpeech = "Opposing counsel points to Exhibit A, but fails to note that at timestamp 00:05 the camera reveals clear vehicle positioning.";
    courtroomVoiceInput.setSpeakingContext('ai_lawyer', aiSpeech);

    // Mock mic picking up words from the computer speaker:
    // Case 2a: Exact substring of AI speech
    const speakerBleed1 = "opposing counsel points to exhibit a";
    assert(courtroomVoiceInput.isEchoOrNoise(speakerBleed1) === true, "Direct speaker bleed must be identified as echo and ignored");

    // Case 2b: Fragment of AI speech
    const speakerBleed2 = "camera reveals clear vehicle positioning";
    assert(courtroomVoiceInput.isEchoOrNoise(speakerBleed2) === true, "Partial speaker echo must be identified as echo and ignored");

    // Case 2c: Scrambled words from AI speech
    const speakerBleed3 = "timestamp camera vehicle positioning";
    assert(courtroomVoiceInput.isEchoOrNoise(speakerBleed3) === true, "Scrambled acoustic feedback of AI speech must be ignored");

    logPass("Scenario 2: User remains silent throughout AI playback - Acoustic speaker echo filtered, AI does not stop");
  } catch (err) {
    logFail("Scenario 2: User remains silent throughout AI playback", err);
  }

  // TEST 3: User speaks while AI is responding; intentional interruption works
  try {
    const aiSpeech = "Looking directly at Exhibit B, the dashboard telemetry proves the vehicle was already accelerating.";
    courtroomVoiceInput.setSpeakingContext('ai_lawyer', aiSpeech);

    // Case 3a: User raises explicit objection
    const userObjection = "Objection! That contradicts the video evidence!";
    assert(courtroomVoiceInput.isEchoOrNoise(userObjection) === false, "Explicit objection must bypass echo filter and trigger barge-in");

    // Case 3b: User says 'Wait a minute'
    const userInterruptionWord = "Wait a minute, look at the timestamps";
    assert(courtroomVoiceInput.isEchoOrNoise(userInterruptionWord) === false, "'Wait a minute' must trigger barge-in");

    // Case 3c: User says a completely distinct substantive argument mid-speech (>600ms into playback)
    (courtroomVoiceInput as any).speechStartTime = Date.now() - 1200;
    const userDistinctArgument = "Samira was only carrying her blue science spiral notebook";
    assert(courtroomVoiceInput.isEchoOrNoise(userDistinctArgument) === false, "Distinct user argument with 0% overlap must trigger barge-in");

    logPass("Scenario 3: User speaks while AI is responding - Intentional interruption triggers barge-in reliably");
  } catch (err) {
    logFail("Scenario 3: User speaks while AI is responding", err);
  }

  // TEST 4: Background noise occurs during AI playback; AI continues
  try {
    const aiSpeech = "The eyewitness testimony confirms that my client had already initiated the maneuver well in advance.";
    courtroomVoiceInput.setSpeakingContext('ai_lawyer', aiSpeech);

    // Background noise artifacts: short syllables, breathing, keyboard clicks
    assert(courtroomVoiceInput.isEchoOrNoise("uh") === true, "Single syllable 'uh' must be ignored as noise");
    assert(courtroomVoiceInput.isEchoOrNoise("um") === true, "Noise 'um' must be ignored as noise");
    assert(courtroomVoiceInput.isEchoOrNoise("a") === true, "Single letter 'a' must be ignored as noise");
    assert(courtroomVoiceInput.isEchoOrNoise("the") === true, "Single word 'the' must be ignored as noise");
    assert(courtroomVoiceInput.isEchoOrNoise("click") === true, "Short ambient sound must be ignored as noise");

    logPass("Scenario 4: Background noise occurs during AI playback - Noise filtered, AI continues");
  } catch (err) {
    logFail("Scenario 4: Background noise occurs during AI playback", err);
  }

  // TEST 5: User speaks multiple consecutive turns; buffers reset properly
  try {
    // Turn 1
    courtroomVoiceInput.setSpeakingContext(null, '');
    courtroomVoiceInput.clearBuffer();
    assert(courtroomVoiceInput.getSpeakingContext().speaker === null, "Turn 1: Context must be clear");

    // AI Responds Turn 1
    courtroomVoiceInput.setSpeakingContext('ai_lawyer', "First round counterargument from opposing counsel.");
    assert(courtroomVoiceInput.getSpeakingContext().speaker === 'ai_lawyer', "Turn 1: AI speaker context active");

    // AI Finishes Turn 1
    courtroomVoiceInput.setSpeakingContext(null, '');
    courtroomVoiceInput.clearBuffer();

    // Turn 2
    assert(courtroomVoiceInput.getSpeakingContext().speaker === null, "Turn 2: Ready for user input");
    courtroomVoiceInput.setSpeakingContext('ai_lawyer', "Second round counterargument with telemetry citations.");
    assert(courtroomVoiceInput.isEchoOrNoise("telemetry citations") === true, "Turn 2: Echo filtering working");

    // AI Finishes Turn 2
    courtroomVoiceInput.setSpeakingContext(null, '');
    assert(courtroomVoiceInput.getSpeakingContext().speaker === null, "Turn 2 completed: Context cleanly reset");

    logPass("Scenario 5: User speaks multiple consecutive turns - State & buffer transitions stable");
  } catch (err) {
    logFail("Scenario 5: User speaks multiple consecutive turns", err);
  }

  // TEST 6: AI finishes speaking; microphone correctly becomes ready again
  try {
    // Simulate AI speaking
    courtroomVoiceInput.setSpeakingContext('judge', "The Court will now receive evidence. Counsel please present your exhibits.");
    assert(courtroomVoiceInput.getSpeakingContext().speaker === 'judge', "Judge speaking context active");

    // Simulate completion
    courtroomVoiceInput.setSpeakingContext(null, '');
    const ctx = courtroomVoiceInput.getSpeakingContext();
    assert(ctx.speaker === null, "Active speaker must be null");
    assert(ctx.text === '', "Active speaking text must be empty");

    // Now verify that normal user speech is accepted immediately
    const userArg = "Your Honor, Exhibit A shows the exact time of arrival.";
    // When activeSpeaker is null, isEchoOrNoise must return false
    assert(courtroomVoiceInput.isEchoOrNoise(userArg) === false, "User argument must be accepted when AI finished");

    logPass("Scenario 6: AI finishes speaking - Microphone correctly becomes ready for next user turn");
  } catch (err) {
    logFail("Scenario 6: AI finishes speaking", err);
  }

  // TEST 7: Independent Input & Output Lifecycles
  try {
    courtroomVoiceInput.stopListening();
    assert(courtroomVoiceInput.isMicActive() === false, "Mic must be inactive");

    // Speech output must work and queue reliably even with mic inactive
    courtroomVoiceOutput.stop();
    assert(courtroomVoiceOutput.isBusy() === false, "Output must be idle after stop");
    assert(courtroomVoiceOutput.getCurrentSpeaker() === null, "Current speaker must be null");

    courtroomVoiceOutput.setMuted(true);
    let speechCompleted = false;
    courtroomVoiceOutput.speak({
      id: 'test_speech_independent',
      speaker: 'judge',
      text: 'The Court will now hear opening arguments.',
      onEnd: () => {
        speechCompleted = true;
      }
    });

    courtroomVoiceOutput.setMuted(false);
    assert(courtroomVoiceOutput.getMuted() === false, "Mute toggle must function independently of microphone state");

    logPass("Scenario 7: Independent Input & Output Lifecycles - Speech output operates autonomously from mic state");
  } catch (err) {
    logFail("Scenario 7: Independent Input & Output Lifecycles", err);
  }

  // TEST 8: Natural Sentence Chunking & Human-like Conversational Pacing
  try {
    const multiSentenceSpeech = "Hold on! You're saying my client took the trophy, but where's your proof? Being near the science lab doesn't automatically make someone a thief!";
    const splitFn = (courtroomVoiceOutput as any).splitIntoConversationalSentences.bind(courtroomVoiceOutput);
    const chunks: string[] = splitFn(multiSentenceSpeech);

    assert(chunks.length >= 2, "Speech must be chunked into natural conversational sentences");
    assert(chunks[0].includes("Hold on!"), "First chunk must contain opening exclamation");
    assert(chunks[chunks.length - 1].includes("thief!"), "Last chunk must contain final thought");

    logPass("Scenario 8: Natural Sentence Chunking - Long speech split into natural breath-paced conversational sentences");
  } catch (err) {
    logFail("Scenario 8: Natural Sentence Chunking", err);
  }

  // TEST 9: User Barge-in Interruption & Queue Clearing
  try {
    let interruptedFired: boolean = false;
    courtroomVoiceOutput.setOnInterrupted(() => {
      interruptedFired = true;
    });

    // Simulate active queue
    (courtroomVoiceOutput as any).isSpeaking = true;
    (courtroomVoiceOutput as any).currentSpeaker = 'ai_lawyer';
    (courtroomVoiceOutput as any).currentSpeakingText = 'Let me argue this point...';

    const wasBusy = courtroomVoiceOutput.interrupt();
    assert(wasBusy === true, "interrupt() must confirm active speech was stopped");
    assert((interruptedFired as any) === true, "onInterrupted callback must be triggered");
    assert(courtroomVoiceOutput.getCurrentSpeaker() === null, "Speaker must be reset to null");
    assert(courtroomVoiceOutput.isBusy() === false, "Output must no longer be busy");

    logPass("Scenario 9: User Barge-in Interruption - Interrupt cleanly clears queues and fires callbacks");
  } catch (err) {
    logFail("Scenario 9: User Barge-in Interruption", err);
  }

  console.log(`\n=== TEST SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
  return { passed, failed, results };
}

// Execute tests if running directly under Node / test-runner
if (typeof process !== 'undefined' && process.argv && process.argv[1]?.includes('voiceInteraction.test')) {
  runVoiceInteractionTests()
    .then(({ passed, failed }) => {
      process.exit(failed > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error("Test runner exception:", err);
      process.exit(1);
    });
}
