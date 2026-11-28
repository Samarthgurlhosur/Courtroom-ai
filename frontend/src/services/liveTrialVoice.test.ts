// Test End-to-End Live Courtroom Trial Speech Execution
// Verifies:
// 1. Judge introduction is invoked and processed
// 2. Opposing lawyer rebuttal is invoked and processed
// 3. Consecutive courtroom responses (AI Lawyer + Judge transition) play in exact chronological order
// 4. Trial voice diagnostics record all required fields

import { courtroomVoiceOutput } from './voiceOutput.ts';
import { voiceDiagnostics } from './voiceDiagnostics.ts';

declare const process: any;

function assert(condition: boolean, msg: string) {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

async function runLiveTrialVoiceTest() {
  console.log("=== RUNNING LIVE COURTROOM TRIAL VOICE VERIFICATION ===\n");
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

  const TRIAL_ID = "trial_live_verification_01";
  voiceDiagnostics.setTrialId(TRIAL_ID);

  // STEP 1: Judge Introduction Speech Call
  try {
    const judgeIntroText = "Welcome to court! Today we're looking at 'The Missing Science Fair Trophy'. Both sides will get a turn to speak. Tell me simply what you think happened and what clues you have!";
    
    // Log response received
    voiceDiagnostics.recordResponseReceived('JUDGE', judgeIntroText, 'judge_intro_01');
    
    let introStarted = false;
    let introEnded = false;

    courtroomVoiceOutput.speak({
      id: 'judge_intro_01',
      speaker: 'judge',
      text: judgeIntroText,
      onStart: () => {
        introStarted = true;
      },
      onEnd: () => {
        introEnded = true;
      }
    });

    const lastDiag = voiceDiagnostics.getLastEntry();
    assert(lastDiag !== undefined, "Diagnostic entry must exist");
    assert(lastDiag!.trialId === TRIAL_ID, "Trial ID must match");
    assert(lastDiag!.speaker === 'JUDGE', "Speaker must be JUDGE");
    assert(lastDiag!.voiceInvoked === 'YES', "Voice output invoked must be YES");
    assert(lastDiag!.queueStatus === 'SUCCESS', "Queue status must be SUCCESS");

    logPass("Step 1: Judge Introduction speech is correctly queued and tracked in diagnostics");
  } catch (e) {
    logFail("Step 1: Judge Introduction", e);
  }

  // STEP 2: Opposing Lawyer Response Speech Call
  try {
    const aiLawyerText = "Hold on! Look at Exhibit A again carefully. Being near the science lab doesn't automatically make someone a culprit!";
    
    voiceDiagnostics.recordResponseReceived('OPPOSING_LAWYER', aiLawyerText, 'ai_lawyer_turn_01');

    courtroomVoiceOutput.speak({
      id: 'ai_lawyer_turn_01',
      speaker: 'ai_lawyer',
      text: aiLawyerText
    });

    const lastDiag = voiceDiagnostics.getLastEntry();
    assert(lastDiag!.speaker === 'OPPOSING_LAWYER', "Speaker must be OPPOSING_LAWYER");
    assert(lastDiag!.textLength === aiLawyerText.length, "Text length must match");
    assert(lastDiag!.voiceInvoked === 'YES', "Voice invoked must be YES");

    logPass("Step 2: Opposing Lawyer response is correctly queued and tracked");
  } catch (e) {
    logFail("Step 2: Opposing Lawyer Response", e);
  }

  // STEP 3: Consecutive Courtroom Dialogue (Opposing Lawyer followed immediately by Judge Transition)
  try {
    courtroomVoiceOutput.stop(); // Clean slate

    const lawyerEntry = {
      id: 'entry_lawyer_02',
      speaker: 'ai_lawyer' as const,
      text: "That story sounds fun, but it falls apart when you connect all the clues together!"
    };

    const judgeTransition = {
      id: 'entry_judge_trans_01',
      speaker: 'judge' as const,
      text: "Thank you for the opening statements! Now let's slow down and examine the clues. Pick an exhibit from the file and show us what it proves."
    };

    // Queue in order
    voiceDiagnostics.recordResponseReceived('OPPOSING_LAWYER', lawyerEntry.text, lawyerEntry.id);
    courtroomVoiceOutput.speak({
      id: lawyerEntry.id,
      speaker: lawyerEntry.speaker,
      text: lawyerEntry.text
    });

    voiceDiagnostics.recordResponseReceived('JUDGE', judgeTransition.text, judgeTransition.id);
    courtroomVoiceOutput.speak({
      id: judgeTransition.id,
      speaker: judgeTransition.speaker,
      text: judgeTransition.text
    });

    const history = voiceDiagnostics.getHistory();
    const lastTwo = history.slice(-2);
    assert(lastTwo[0].speaker === 'OPPOSING_LAWYER', "First consecutive speaker must be lawyer");
    assert(lastTwo[1].speaker === 'JUDGE', "Second consecutive speaker must be judge");
    assert(lastTwo[0].voiceInvoked === 'YES', "Lawyer voice must be invoked");
    assert(lastTwo[1].voiceInvoked === 'YES', "Judge voice must be invoked");

    logPass("Step 3: Consecutive AI Lawyer and Judge transition speeches queue in order");
  } catch (e) {
    logFail("Step 3: Consecutive Courtroom Dialogue", e);
  }

  // STEP 4: Verdict Decree Speech Call
  try {
    const verdictDecreeText = "Judgment for the Plaintiff. The security camera timeline and caretaker log substantiate that the defendant was not in the laboratory during the theft.";
    voiceDiagnostics.recordResponseReceived('JUDGE', verdictDecreeText, 'verdict_decree_01');

    courtroomVoiceOutput.speak({
      id: 'verdict_decree_01',
      speaker: 'judge',
      text: verdictDecreeText
    });

    const lastDiag = voiceDiagnostics.getLastEntry();
    assert(lastDiag!.speaker === 'JUDGE', "Verdict speaker must be JUDGE");
    assert(lastDiag!.voiceInvoked === 'YES', "Verdict voice invoked must be YES");

    logPass("Step 4: Final Verdict decree speech is successfully queued and tracked");
  } catch (e) {
    logFail("Step 4: Verdict Decree", e);
  }

  console.log(`\n=== LIVE TRIAL VOICE SUMMARY: ${passed} PASSED, ${failed} FAILED ===\n`);
  return { passed, failed };
}

if (typeof process !== 'undefined') {
  runLiveTrialVoiceTest().then(({ passed, failed }) => {
    process.exit(failed > 0 ? 1 : 0);
  });
}
