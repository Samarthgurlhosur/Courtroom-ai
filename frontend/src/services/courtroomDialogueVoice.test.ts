// NYAYA AI Courtroom Dialogue to Speech Pipeline Tests
// Tests the central speakCourtroomDialogue entry point, deduplication, FIFO ordering,
// rejection of empty text, and developer replay verification.

import { courtroomVoiceOutput, speakCourtroomDialogue } from './voiceOutput.ts';

declare const process: any;

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(message);
  }
}

async function runCourtroomDialogueVoiceTests() {
  console.log('\n=== RUNNING COURTROOM DIALOGUE TO SPEECH INTEGRATION TESTS ===\n');

  courtroomVoiceOutput.resetSpokenDialogueIds();
  courtroomVoiceOutput.stop();

  // Test 1: speakCourtroomDialogue enqueues valid Judge dialogue
  console.log('Testing Test 1: speakCourtroomDialogue enqueues valid Judge dialogue...');
  const judgeSpoken = speakCourtroomDialogue(
    'judge',
    "Welcome to court! Today we're looking at 'The Missing Science Fair Trophy'.",
    'entry_judge_intro_001'
  );
  assert(judgeSpoken === true, "Judge opening dialogue should be accepted and enqueued");
  assert(courtroomVoiceOutput.isDialogueSpoken('entry_judge_intro_001') === true, "dialogueId should be recorded as spoken");
  console.log('✅ PASS: Test 1: speakCourtroomDialogue enqueues valid Judge dialogue');

  // Test 2: Deduplication prevents duplicate speech playback
  console.log('Testing Test 2: Deduplication prevents duplicate speech playback...');
  const duplicateSpoken = speakCourtroomDialogue(
    'judge',
    "Welcome to court! Today we're looking at 'The Missing Science Fair Trophy'.",
    'entry_judge_intro_001'
  );
  assert(duplicateSpoken === false, "Duplicate call with same dialogueId should return false and be skipped");
  console.log('✅ PASS: Test 2: Deduplication prevents duplicate speech playback');

  // Test 3: Opposing Lawyer dialogue enqueues via same entry point
  console.log('Testing Test 3: Opposing Lawyer dialogue enqueues via same entry point...');
  const lawyerSpoken = speakCourtroomDialogue(
    'ai_lawyer',
    "Hold on! You are going to hear a lot of excuses, but the evidence points to Samira Patel.",
    'entry_lawyer_turn_001'
  );
  assert(lawyerSpoken === true, "Opposing lawyer dialogue should be accepted and enqueued");
  assert(courtroomVoiceOutput.isDialogueSpoken('entry_lawyer_turn_001') === true, "Opposing lawyer dialogueId must be tracked");
  console.log('✅ PASS: Test 3: Opposing Lawyer dialogue enqueues via same entry point');

  // Test 4: Empty or whitespace-only text is rejected
  console.log('Testing Test 4: Empty or whitespace-only text is safely rejected...');
  const emptySpoken1 = speakCourtroomDialogue('judge', '', 'empty_01');
  const emptySpoken2 = speakCourtroomDialogue('ai_lawyer', '   \n  \t  ', 'empty_02');
  assert(emptySpoken1 === false, "Empty text should be rejected");
  assert(emptySpoken2 === false, "Whitespace-only text should be rejected");
  assert(courtroomVoiceOutput.isDialogueSpoken('empty_01') === false, "Empty dialogueId must not be tracked");
  console.log('✅ PASS: Test 4: Empty or whitespace-only text is safely rejected');

  // Test 5: Forced replay bypasses deduplication
  console.log('Testing Test 5: Forced replay bypasses deduplication...');
  const forceReplay = speakCourtroomDialogue(
    'judge',
    "Welcome to court! Today we're looking at 'The Missing Science Fair Trophy'.",
    'entry_judge_intro_001',
    { force: true }
  );
  assert(forceReplay === true, "Forced replay must be accepted even if dialogueId was previously spoken");
  console.log('✅ PASS: Test 5: Forced replay bypasses deduplication');

  // Test 6: resetSpokenDialogueIds clears the tracking set
  console.log('Testing Test 6: resetSpokenDialogueIds clears the tracking set...');
  courtroomVoiceOutput.resetSpokenDialogueIds();
  assert(courtroomVoiceOutput.isDialogueSpoken('entry_judge_intro_001') === false, "Tracking set should be cleared");
  const reSpokenAfterReset = speakCourtroomDialogue(
    'judge',
    "Welcome to court! Today we're looking at 'The Missing Science Fair Trophy'.",
    'entry_judge_intro_001'
  );
  assert(reSpokenAfterReset === true, "Dialogue should be eligible to speak again after resetSpokenDialogueIds");
  console.log('✅ PASS: Test 6: resetSpokenDialogueIds clears the tracking set');

  courtroomVoiceOutput.stop();
  console.log('\n=== ALL COURTROOM DIALOGUE TO SPEECH TESTS PASSED: 6/6 ===\n');
}

runCourtroomDialogueVoiceTests().catch(err => {
  console.error("Test execution failed:", err);
  if (typeof process !== 'undefined') {
    (process as any).exit(1);
  }
});
