import React, { useState, useRef, useEffect } from 'react';
import { 
  Play, Pause, RotateCcw, FastForward, 
  CheckCircle, FileText, X, Clock, Video, FileCheck, Layers,
  Gavel, AlertCircle, Sparkles, Send, ShieldCheck, ShieldAlert,
  ChevronLeft, ChevronRight, Scale, Download, RefreshCw
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { EvidenceItem, getCaseOrigin } from '../../types';
import { useGameStore } from '../../store/useGameStore';
import { soundEffects } from '../audio/SoundEffects';
import { api } from '../../services/api';

interface EvidencePlayerModalProps {
  evidence: EvidenceItem;
  onClose: () => void;
}

export const EvidencePlayerModal: React.FC<EvidencePlayerModalProps> = ({ evidence: initialEvidence, onClose }) => {
  const { saveEvidenceNote, session, activeCase, presentEvidence, isLoading, isPresentingEvidence } = useGameStore();
  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string>(initialEvidence.id);

  // Get currently selected evidence item from activeCase or initialEvidence
  const evidence = (activeCase?.evidence || []).find(e => e.id === selectedEvidenceId) || initialEvidence;

  const origin = getCaseOrigin(activeCase);
  const isVisualMedia = !!(
    evidence.evidence_type === 'video' ||
    evidence.is_animated ||
    (evidence.source_url && (evidence.source_url.endsWith('.mp4') || evidence.source_url.endsWith('.webm'))) ||
    evidence.visual_asset_data?.video_url
  );
  const isPaperExhibit = origin !== 'predefined' || (!isVisualMedia && (!!evidence.document_content || evidence.evidence_type === 'statement'));

  const exhibitsList = activeCase?.evidence && activeCase.evidence.length > 0 
    ? activeCase.evidence 
    : [initialEvidence];
  const currentIndex = exhibitsList.findIndex(e => e.id === evidence.id);
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < exhibitsList.length - 1;

  const handlePrevExhibit = () => {
    if (hasPrev) {
      soundEffects.playClick();
      setSelectedEvidenceId(exhibitsList[currentIndex - 1].id);
    }
  };

  const handleNextExhibit = () => {
    if (hasNext) {
      soundEffects.playClick();
      setSelectedEvidenceId(exhibitsList[currentIndex + 1].id);
    }
  };

  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(10.0);
  const [newNote, setNewNote] = useState('');
  const [markedFact, setMarkedFact] = useState<string | null>(null);
  
  // Track live status from session's universal evidence registry
  const liveExhibit = session?.evidence_registry?.[evidence.id] || evidence;
  const isAdmitted = liveExhibit.status === 'accepted';
  const isRejected = liveExhibit.status === 'rejected';
  const isClarification = liveExhibit.status === 'clarification_required';

  const defaultExplanation = evidence.critical_fact
    ? `Your Honor, this exhibit proves that ${evidence.critical_fact.replace(/^this\s+proves\s+that\s+/i, '')}`
    : `Your Honor, this exhibit provides essential physical proof regarding the disputed facts.`;

  const [presentExplanation, setPresentExplanation] = useState(defaultExplanation);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Regeneration state
  const [isRegenOpen, setIsRegenOpen] = useState(false);
  const [regenInstruction, setRegenInstruction] = useState('');
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regenStage, setRegenStage] = useState('');
  const [regenStageIndex, setRegenStageIndex] = useState(0);
  const [regenProgressPct, setRegenProgressPct] = useState(0);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [regenCompletedGenId, setRegenCompletedGenId] = useState<string | null>(null);

  const handleRegenerateFromModal = async () => {
    if (!activeCase || !evidence.id) return;
    setIsRegenerating(true);
    setRegenError(null);
    setRegenStage('Analyzing refinement instructions');
    setRegenStageIndex(1);
    setRegenProgressPct(15);
    soundEffects.playClick();

    try {
      const targetExhibitId = evidence.id;
      await api.startPredefinedExhibitRegeneration(
        activeCase.id,
        targetExhibitId,
        regenInstruction.trim() || 'Standard judicial forensic refinement with enhanced visual clarity.'
      );

      const pollInterval = setInterval(async () => {
        try {
          const status = await api.getPredefinedExhibitRegenStatus(activeCase.id, targetExhibitId);
          if (status) {
            setRegenStage(status.stage_label || 'Generating AI frames');
            setRegenStageIndex(status.stage_index || 4);
            setRegenProgressPct(status.progress_pct || 50);

            if (status.status === 'completed') {
              clearInterval(pollInterval);
              setRegenProgressPct(100);
              setRegenStage('Exhibit successfully regenerated!');
              setRegenCompletedGenId(status.generation_id || null);
              soundEffects.playChime();

              // Refresh case in game store
              const refreshedCase = await api.getCase(activeCase.id);
              if (refreshedCase) {
                useGameStore.setState({ activeCase: refreshedCase });
              }

              setTimeout(() => {
                setIsRegenerating(false);
                setIsRegenOpen(false);
                setRegenInstruction('');
                setRegenStage('');
                setRegenStageIndex(0);
                setRegenProgressPct(0);
                if (videoRef.current) {
                  videoRef.current.currentTime = 0;
                  videoRef.current.load();
                }
              }, 1600);
            } else if (status.status === 'failed') {
              clearInterval(pollInterval);
              setIsRegenerating(false);
              setRegenError(status.error || 'AI generation failed. Please try again.');
            }
          }
        } catch (pollErr) {
          console.error('Polling error', pollErr);
        }
      }, 1200);
    } catch (e: any) {
      console.error('Failed to regenerate exhibit', e);
      setIsRegenerating(false);
      setRegenError(e.message || 'Failed to trigger regeneration.');
    }
  };

  useEffect(() => {
    const defaultExp = evidence.critical_fact
      ? `Your Honor, this exhibit proves that ${evidence.critical_fact.replace(/^this\s+proves\s+that\s+/i, '')}`
      : `Your Honor, this exhibit provides essential physical proof regarding the disputed facts.`;
    setPresentExplanation(defaultExp);
    setCurrentTime(0);
    setNewNote('');
    setMarkedFact(null);
  }, [evidence.id]);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number>();
  const lastTickRef = useRef<number>(performance.now());
  const videoRef = useRef<HTMLVideoElement>(null);

  const isUploadedVideo = !!(
    (evidence.source_url && (evidence.source_url.endsWith('.mp4') || evidence.source_url.endsWith('.webm'))) ||
    evidence.visual_asset_data?.video_url
  );
  const videoSrc = evidence.source_url?.endsWith('.mp4') 
    ? evidence.source_url 
    : (evidence.visual_asset_data?.video_url || evidence.source_url);

  const isUploadedImage = !isUploadedVideo && !!(
    (evidence.source_url && (evidence.source_url.endsWith('.png') || evidence.source_url.endsWith('.jpg') || evidence.source_url.endsWith('.jpeg'))) ||
    evidence.visual_asset_data?.image_url ||
    evidence.poster_url
  );
  const imageSrc = evidence.visual_asset_data?.image_url || evidence.poster_url || evidence.source_url;

  const pdfUrl = evidence.pdf_url || evidence.visual_asset_data?.pdf_url;

  // Canvas animated procedural reconstruction
  useEffect(() => {
    if (isPaperExhibit || isUploadedVideo || isUploadedImage) return;

    let active = true;
    lastTickRef.current = performance.now();

    const render = () => {
      if (!active) return;
      const now = performance.now();
      const delta = (now - lastTickRef.current) / 1000;
      lastTickRef.current = now;

      if (isPlaying) {
        setCurrentTime((prev) => {
          const next = prev + delta * playbackRate;
          return next >= duration ? 0 : next;
        });
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawEvidenceFrame(ctx, canvas.width, canvas.height, currentTime, evidence);
        }
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);
    return () => {
      active = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, playbackRate, duration, currentTime, evidence, isUploadedVideo, isUploadedImage]);

  // Synchronize HTML5 video time if real video is playing
  const handleVideoTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
      if (videoRef.current.duration && !isNaN(videoRef.current.duration)) {
        setDuration(videoRef.current.duration);
      }
    }
  };

  // Master Procedural Scene Renderer
  const drawEvidenceFrame = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    time: number, 
    item: EvidenceItem
  ) => {
    const sceneSpec = item.scene_spec;
    const sceneType = sceneSpec?.scene_type || (
      item.category === 'forensic_reports' ? 'forensic_report' :
      item.category === 'documents' || item.evidence_type === 'statement' ? 'document_scan' :
      item.title.toLowerCase().includes('cctv') || item.evidence_type === 'video' ? 'cctv_alley' : 'cctv_alley'
    );

    // 1. Dark background
    ctx.fillStyle = '#110d0a';
    ctx.fillRect(0, 0, w, h);

    if (item.id === 'EXHIBIT_A' && item.title.includes('Intersection')) {
      // --- PREDEFINED CASE 01: RAINY INTERSECTION ---
      drawIntersectionScene(ctx, w, h, time);
    } else if (item.id === 'EXHIBIT_A' && item.title.includes('Highway')) {
      // --- PREDEFINED CASE 02: HIGHWAY MERGE ---
      drawHighwayScene(ctx, w, h, time);
    } else if (item.id === 'EXHIBIT_A' && item.title.includes('Parking')) {
      // --- PREDEFINED CASE 03: PARKING LOT ---
      drawParkingLotScene(ctx, w, h, time);
    } else if (sceneType === 'forensic_report') {
      // --- FORENSIC RADAR / TOWER TELEMETRY SCANNER ---
      drawForensicTelemetryScene(ctx, w, h, time, item);
    } else if (sceneType === 'document_scan') {
      // --- DOCUMENT & WITNESS DEPOSITION PARCHMENT SCANNER ---
      drawDocumentScanScene(ctx, w, h, time, item);
    } else {
      // --- CUSTOM SURVEILLANCE / ALLEYWAY / CRIME SCENE CCTV ---
      drawCustomCCTVAlleyScene(ctx, w, h, time, item);
    }

    // --- CRT SCANLINES & DIGITAL NOISE OVERLAY ---
    drawScanlinesAndHUD(ctx, w, h, time, item);
  };

  // Render Custom CCTV Alley Scene
  const drawCustomCCTVAlleyScene = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    time: number, 
    item: EvidenceItem
  ) => {
    // Wet pavement gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#101726');
    grad.addColorStop(1, '#080c14');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Perspective Alley Walls
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.22, h * 0.35);
    ctx.lineTo(w * 0.22, h);
    ctx.lineTo(0, h);
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.78, h * 0.35);
    ctx.lineTo(w * 0.78, h);
    ctx.lineTo(w, h);
    ctx.fill();

    // Alleyway floor depth lines
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.22, h * 0.35);
    ctx.lineTo(w * 0.78, h * 0.35);
    ctx.stroke();

    // Rain particles
    ctx.strokeStyle = 'rgba(180, 210, 255, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 45; i++) {
      const rx = (Math.sin(i * 123 + time * 12) * 0.5 + 0.5) * w;
      const ry = ((i * 32 + time * 650) % h);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 20);
      ctx.stroke();
    }

    // Overhead Flickering Street Lamp
    const flicker = Math.sin(time * 30) > 0.8 ? 0.3 : 0.8;
    const lampX = w * 0.5;
    const lampY = h * 0.15;
    ctx.fillStyle = `rgba(253, 224, 71, ${0.15 * flicker})`;
    ctx.beginPath();
    ctx.moveTo(lampX, lampY);
    ctx.lineTo(lampX - 160, h);
    ctx.lineTo(lampX + 160, h);
    ctx.fill();

    // Lamp fixture
    ctx.fillStyle = '#475569';
    ctx.fillRect(lampX - 12, lampY - 8, 24, 10);

    // ACTOR 1: Suspect Figure Movement
    // Moves from East towards camera, pauses at 00:07, sprints away at 00:09
    let suspectX = w * 0.72 - time * 28;
    let suspectY = h * 0.42 + time * 18;
    let suspectHeight = 65;
    let suspectWidth = 24;

    if (time >= 6.5 && time <= 8.5) {
      // Pauses under awning
      suspectX = w * 0.52;
      suspectY = h * 0.55;
    } else if (time > 8.5) {
      // Sprints away down South exit
      suspectX = w * 0.52 - (time - 8.5) * 110;
      suspectY = h * 0.55 + (time - 8.5) * 60;
    }

    // Draw Suspect Figure
    ctx.fillStyle = '#0f172a'; // Dark hoodie
    ctx.fillRect(suspectX - suspectWidth / 2, suspectY - suspectHeight, suspectWidth, suspectHeight);
    // Head / Hood
    ctx.beginPath();
    ctx.arc(suspectX, suspectY - suspectHeight - 8, 12, 0, Math.PI * 2);
    ctx.fill();

    // Suspect Tracking Box & Tag
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(suspectX - suspectWidth / 2 - 6, suspectY - suspectHeight - 22, suspectWidth + 12, suspectHeight + 26);
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('SUBJECT #1 (SUSPECT)', suspectX - 45, suspectY - suspectHeight - 26);

    // Dropped Metallic Object Marker at time >= 6.8s
    if (time >= 6.8) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(w * 0.56, h * 0.72, 8, 5);
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(w * 0.56 + 4, h * 0.72 + 2, 14, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.font = '9px monospace';
      ctx.fillText('OBJ DROPPED', w * 0.56 + 18, h * 0.72 + 6);
    }
  };

  // Render Forensic Telemetry Scene (Radar, Tower Signals, CDR Logs)
  const drawForensicTelemetryScene = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    time: number, 
    item: EvidenceItem
  ) => {
    // Dark Blueprint Grid
    ctx.fillStyle = '#040d1a';
    ctx.fillRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Rotating Radar Sweep
    const centerX = w * 0.45;
    const centerY = h * 0.5;
    const radius = 140;

    // Concentric Range Rings
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    [40, 80, 120, 160].forEach((r) => {
      ctx.beginPath();
      ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Sweep line
    const angle = (time * 1.8) % (Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius);
    ctx.stroke();

    // Tower Nodes
    const towerA = { x: centerX - 90, y: centerY - 60, name: 'SECTOR-02 (RAILWAY CIRCLE)' };
    const towerB = { x: centerX + 110, y: centerY + 50, name: 'SECTOR-01 (ALLEYWAY)' };

    // Draw Tower A (Connected)
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(towerA.x, towerA.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.font = '11px monospace';
    ctx.fillText(`● ${towerA.name}`, towerA.x + 12, towerA.y + 4);

    // Active Ping Ring from Tower A
    const pingR = (time * 60) % 100;
    ctx.strokeStyle = `rgba(34, 197, 94, ${1 - pingR / 100})`;
    ctx.beginPath();
    ctx.arc(towerA.x, towerA.y, pingR, 0, Math.PI * 2);
    ctx.stroke();

    // Draw Tower B (No Ping until time > 7s)
    ctx.fillStyle = time > 7.0 ? '#f59e0b' : '#64748b';
    ctx.beginPath();
    ctx.arc(towerB.x, towerB.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '11px monospace';
    ctx.fillText(`● ${towerB.name}`, towerB.x + 12, towerB.y + 4);

    // Data Telemetry readout card on right
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(w * 0.65, 50, w * 0.32, h - 100);
    ctx.fillRect(w * 0.65, 50, w * 0.32, h - 100);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('FORENSIC CDR TELEMETRY', w * 0.65 + 14, 75);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px monospace';
    ctx.fillText(`DEVICE: IMEI-894102941`, w * 0.65 + 14, 105);
    ctx.fillText(`ACCUSED PHONE PING: -82dBm`, w * 0.65 + 14, 125);
    ctx.fillText(`DISTANCE FROM SCENE: 3.2 KM`, w * 0.65 + 14, 145);
    ctx.fillText(`STATUS: VERIFIED CARRIER LOG`, w * 0.65 + 14, 165);
    ctx.fillText(`TIMESTAMP: 23:11:42 IST`, w * 0.65 + 14, 185);

    if (time > 6.0) {
      ctx.fillStyle = '#22c55e';
      ctx.fillText('ALIBI CORROBORATED 98.4%', w * 0.65 + 14, 220);
    }
  };

  // Render Document & Deposition Scan Scene
  const drawDocumentScanScene = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    time: number, 
    item: EvidenceItem
  ) => {
    // Parchment / Legal Document
    ctx.fillStyle = '#1e1b18';
    ctx.fillRect(0, 0, w, h);

    const docW = w * 0.75;
    const docH = h * 0.82;
    const docX = (w - docW) / 2;
    const docY = (h - docH) / 2;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(docX, docY, docW, docH);

    // Red Judicial Seal
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(docX + 60, docY + 55, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#b91c1c';
    ctx.font = 'bold 9px serif';
    ctx.fillText('COURT SEAL', docX + 32, docY + 58);

    // Document Heading
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 15px serif';
    ctx.fillText(item.title.toUpperCase(), docX + 110, docY + 50);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText(`OFFICIAL EXHIBIT FILE: ${item.id} • ADMITTED IN EVIDENCE`, docX + 110, docY + 68);

    // Document Body text lines
    ctx.fillStyle = '#1e293b';
    ctx.font = '12px serif';
    const lines = [
      '1. Statement recorded under Section 164 of the Criminal Procedure Code.',
      `2. ${item.description.substring(0, 80)}...`,
      `3. Critical finding noted in testimony: "${item.critical_fact.substring(0, 75)}..."`,
      '4. Witness affirmed identification was hampered by poor environmental illumination.',
      '5. Recorded before the Magistrate with verified official stamp and signature.'
    ];

    lines.forEach((line, idx) => {
      // Highlight row 2 as key fact
      if (idx === 2) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.fillRect(docX + 35, docY + 110 + idx * 32 - 14, docW - 70, 22);
        ctx.fillStyle = '#0f172a';
      } else {
        ctx.fillStyle = '#334155';
      }
      ctx.fillText(line, docX + 40, docY + 110 + idx * 32);
    });

    // Signature stamp
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(docX + docW - 160, docY + docH - 65, 130, 45);
    ctx.fillStyle = '#0284c7';
    ctx.font = '10px monospace';
    ctx.fillText('VERIFIED AUTHENTIC', docX + docW - 150, docY + docH - 45);
    ctx.fillText('CLERK OF COURT', docX + docW - 150, docY + docH - 30);
  };

  // Predefined Case 01 Scene
  const drawIntersectionScene = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    ctx.fillStyle = '#1a2332';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4;
    ctx.setLineDash([20, 15]);
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.5, h);
    ctx.moveTo(0, h * 0.5); ctx.lineTo(w * 0.5, h * 0.5);
    ctx.stroke();
    ctx.setLineDash([]);
    // Yellow box
    ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
    ctx.strokeRect(w * 0.35, h * 0.3, w * 0.3, h * 0.4);
    // Blue SUV
    const suvX = (time / duration) * (w * 1.1) - 50;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(suvX, h * 0.45, 70, 36);
  };

  // Predefined Case 02 Scene
  const drawHighwayScene = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    ctx.fillStyle = '#262626';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.setLineDash([25, 20]);
    ctx.strokeRect(0, h * 0.35, w, 1);
    ctx.strokeRect(0, h * 0.65, w, 1);
    ctx.setLineDash([]);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(w * 0.35 + time * 15, h * 0.65, 65, 30);
  };

  // Predefined Case 03 Scene
  const drawParkingLotScene = (ctx: CanvasRenderingContext2D, w: number, h: number, time: number) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.strokeRect(i * 110 + 20, 40, 95, 120);
    }
    ctx.fillStyle = '#64748b';
    ctx.fillRect(240, 80 + (time > 2 ? 30 : 0), 80, 45);
  };

  // HUD & Scanlines
  const drawScanlinesAndHUD = (
    ctx: CanvasRenderingContext2D, 
    w: number, 
    h: number, 
    time: number, 
    item: EvidenceItem
  ) => {
    // Top HUD Bar
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(0, 0, w, 36);

    // Blinking REC dot
    const isBlink = Math.floor(time * 2) % 2 === 0;
    ctx.fillStyle = isBlink ? '#ef4444' : '#7f1d1d';
    ctx.beginPath();
    ctx.arc(22, 18, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4ade80';
    ctx.font = '12px monospace';
    const camLabel = item.scene_spec?.camera_label || 'EVIDENCE RECONSTRUCTION CAM';
    ctx.fillText(`${camLabel} • 30.00 FPS • TIME: 00:0${time.toFixed(1)}s / 00:10.0s`, 36, 22);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${item.id} • ${item.exhibit_label.substring(0, 24)}`, w - 240, 22);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(255, 255, 255, 0.02)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
  };

  const handleSeek = (sec: number) => {
    soundEffects.playClick();
    setCurrentTime(sec);
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
    }
  };

  const handleAddNote = () => {
    if (!newNote.trim()) return;
    saveEvidenceNote(evidence.id, newNote, `00:0${currentTime.toFixed(1)}`);
    setNewNote('');
    soundEffects.playClick();
  };

  const handlePresentToCourt = async () => {
    if (!presentExplanation.trim()) return;
    setIsSubmitting(true);
    soundEffects.playGavel();
    try {
      await presentEvidence(evidence.id, presentExplanation);
      soundEffects.playVerdict();
    } catch (err) {
      console.error('Failed to present evidence:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isPaperExhibit) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md">
        <div className="relative w-full max-w-5xl bg-[#090d16] border border-court-gold/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh]">
          {/* Paper Document Header */}
          <div className="px-6 py-4 border-b border-white/10 bg-court-walnut/80 flex items-center justify-between gap-4">
            <div className="flex items-center space-x-3 min-w-0">
              <span className="p-2 rounded-lg bg-court-gold/20 text-court-gold font-bold text-sm border border-court-gold/30">
                {evidence.id}
              </span>
              <div className="min-w-0">
                <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                  <h3 className="text-lg font-bold text-court-cream font-court-title truncate">
                    {evidence.title}
                  </h3>
                  {isAdmitted && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center space-x-1">
                      <ShieldCheck size={12} />
                      <span>Admitted by Judge</span>
                    </span>
                  )}
                  {isRejected && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center space-x-1">
                      <ShieldAlert size={12} />
                      <span>Rejected</span>
                    </span>
                  )}
                  {isClarification && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center space-x-1">
                      <AlertCircle size={12} />
                      <span>Clarification Needed</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-court-cream/60 truncate">{evidence.exhibit_label}</p>
              </div>
            </div>

            {/* Prev / Next & Close */}
            <div className="flex items-center space-x-2 flex-shrink-0">
              <div className="hidden sm:flex items-center space-x-1 bg-black/40 border border-white/10 rounded-xl p-1">
                <button
                  onClick={handlePrevExhibit}
                  disabled={!hasPrev}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all ${
                    hasPrev ? 'hover:bg-white/10 text-court-gold' : 'text-white/20 cursor-not-allowed'
                  }`}
                  title="Previous Exhibit"
                >
                  <ChevronLeft size={16} />
                  <span className="hidden md:inline">Prev</span>
                </button>
                <span className="text-[11px] font-mono px-2 text-white/50">
                  {currentIndex + 1} / {exhibitsList.length}
                </span>
                <button
                  onClick={handleNextExhibit}
                  disabled={!hasNext}
                  className={`p-1.5 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all ${
                    hasNext ? 'hover:bg-white/10 text-court-gold' : 'text-white/20 cursor-not-allowed'
                  }`}
                  title="Next Exhibit"
                >
                  <span className="hidden md:inline">Next</span>
                  <ChevronRight size={16} />
                </button>
              </div>

              <button
                onClick={() => { soundEffects.playClick(); onClose(); }}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
                title="Close"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {/* Exhibits Navigation Pill Bar */}
          {exhibitsList.length > 1 && (
            <div className="flex items-center space-x-2 px-6 py-2 bg-black/50 border-b border-white/10 overflow-x-auto">
              <span className="text-[10px] text-white/40 uppercase font-mono font-bold tracking-wider shrink-0">
                Exhibit Binder:
              </span>
              {exhibitsList.map((item) => {
                const reg = session?.evidence_registry?.[item.id] || item;
                const isSelected = item.id === evidence.id;
                const admitted = reg.status === 'accepted';
                const rejected = reg.status === 'rejected';
                const clarification = reg.status === 'clarification_required';

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      soundEffects.playClick();
                      setSelectedEvidenceId(item.id);
                    }}
                    className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${
                      isSelected
                        ? 'bg-court-gold text-black border-court-gold shadow'
                        : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border-white/10'
                    }`}
                  >
                    <span>{item.id}</span>
                    {admitted && <span className="w-2 h-2 rounded-full bg-emerald-400" title="Admitted" />}
                    {rejected && <span className="w-2 h-2 rounded-full bg-rose-400" title="Rejected" />}
                    {clarification && <span className="w-2 h-2 rounded-full bg-amber-400" title="Clarification Requested" />}
                  </button>
                );
              })}
            </div>
          )}

          {/* Provenance & Case Identification Bar */}
          <div className="px-6 py-2.5 bg-black/30 border-b border-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
            {evidence.provenance_type === 'user_uploaded' ? (
              <span className="px-2.5 py-0.5 rounded bg-cyan-950/70 border border-cyan-500/40 text-cyan-300 font-mono text-[11px] font-bold">
                [USER-UPLOADED SUPPORTING EXHIBIT — PROVENANCE: USER SUBMITTED]
              </span>
            ) : origin === 'rag' ? (
              <div className="flex items-center space-x-2 text-[11px] text-emerald-300 font-mono">
                <span className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 font-bold">
                  [OFFICIAL INDIAN COURT RECORD — CERTIFIED ADJUDICATED EXHIBIT]
                </span>
                <span className="text-white/50 hidden sm:inline">•</span>
                <span className="text-white/70 hidden sm:inline">
                  {evidence.provenance || activeCase?.source_citation || 'Supreme Court / High Court Record'}
                </span>
              </div>
            ) : (
              <span className="px-2.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-300 font-mono text-[11px] font-bold">
                [AI-GENERATED FICTIONAL EVIDENCE — PREPARED FOR MOCK TRIAL ADJUDICATION]
              </span>
            )}

            <div className="text-[11px] text-white/50 font-mono">
              Integrity Verified • Ready for Judicial Record
            </div>
          </div>

          {/* Main Scrollable Document & Dossier Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Optional User-Uploaded Media Preview */}
            {isUploadedVideo && (
              <div className="rounded-xl overflow-hidden bg-black border border-white/10 p-2">
                <video src={videoSrc} controls className="w-full max-h-72 object-contain rounded-lg" autoPlay loop />
                <p className="text-[10px] text-white/50 mt-1.5 text-center font-mono">User-uploaded video evidence attachment</p>
              </div>
            )}
            {isUploadedImage && (
              <div className="rounded-xl overflow-hidden bg-black border border-white/10 p-2 flex flex-col items-center">
                <img src={imageSrc} alt={evidence.title} className="max-h-80 object-contain rounded-lg shadow-lg" />
                <p className="text-[10px] text-white/50 mt-1.5 font-mono">User-uploaded documentary visual artifact</p>
              </div>
            )}

            {/* Certified ReportLab PDF Download Banner if Available */}
            {pdfUrl && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <div className="flex items-center space-x-2 text-amber-300 text-xs">
                  <FileText size={18} />
                  <div>
                    <span className="font-bold block">Certified Legal Document (ReportLab PDF)</span>
                    <span className="text-[11px] text-amber-200/70 font-mono">Formatted to legal standards with certified docket metadata</span>
                  </div>
                </div>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors shadow"
                >
                  <Download size={14} />
                  <span>Download PDF</span>
                </a>
              </div>
            )}

            {/* Clean Digital Legal Paper Document Sheet */}
            <div className="bg-[#0b1220] border-2 border-amber-500/30 rounded-2xl p-6 sm:p-10 shadow-2xl relative">
              {/* Parchment/Legal Document Letterhead */}
              <div className="border-b-2 border-amber-500/20 pb-5 mb-6 text-center space-y-1">
                <div className="flex items-center justify-center space-x-2 text-court-gold mb-1">
                  <Scale size={24} />
                  <span className="text-xs uppercase font-extrabold tracking-widest">
                    Courtroom AI Judicial Record Repository
                  </span>
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold font-court-title text-court-gold tracking-wide">
                  {evidence.title.toUpperCase()}
                </h2>
                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-white/60 font-mono pt-1">
                  <span>EXHIBIT ID: {evidence.id}</span>
                  <span>•</span>
                  <span>CASE NO: {activeCase?.case_number || 'CIV/2026-IND'}</span>
                  <span>•</span>
                  <span>CATEGORY: {(evidence.category || evidence.evidence_type || 'Legal Record').toUpperCase()}</span>
                </div>
              </div>

              {/* Document Text Body */}
              <div className="text-slate-200 leading-relaxed font-sans text-sm sm:text-base select-text whitespace-pre-wrap">
                {evidence.document_content || evidence.description}
              </div>

              {/* Bottom Verification Seal */}
              <div className="mt-8 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-white/50 font-mono">
                <span>Certified Exhibit entered into Court Record</span>
                <span className="text-court-gold font-bold">Nyaya Adjudication Engine</span>
              </div>
            </div>

            {/* Evidentiary Dossier & Balanced Perspectives */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Critical Legal Point */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-court-gold tracking-wider block mb-1">
                  Key Legal Point Established
                </span>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {evidence.critical_fact || evidence.description}
                </p>
              </div>

              {/* Provenance & Source Information */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider block mb-1">
                  Official Provenance & Statutory Scope
                </span>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {evidence.provenance || (origin === 'rag' ? 'Certified Indian Judicial Precedent' : 'Investigative Case Memo')}
                </p>
                {evidence.reliability_notes && (
                  <p className="text-[11px] text-amber-300/80 mt-1.5 italic">
                    Note: {evidence.reliability_notes}
                  </p>
                )}
              </div>
            </div>

            {/* Dual Adversarial Analysis if present */}
            {evidence.balanced_analysis && (
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  Dual Adversarial Perspectives
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/20">
                    <span className="font-bold text-amber-400 block mb-1">Prosecution Interpretation:</span>
                    <p className="text-amber-200/90 leading-relaxed">{evidence.balanced_analysis.prosecution_interpretation}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-950/30 border border-blue-500/20">
                    <span className="font-bold text-blue-400 block mb-1">Defense Interpretation:</span>
                    <p className="text-blue-200/90 leading-relaxed">{evidence.balanced_analysis.defense_interpretation}</p>
                  </div>
                </div>
                {evidence.balanced_analysis.limitations && evidence.balanced_analysis.limitations.length > 0 && (
                  <div className="text-[11px] text-amber-300/80 flex items-start space-x-1.5 pt-1">
                    <AlertCircle size={14} className="shrink-0 mt-0.5 text-amber-400" />
                    <span><strong>Evidentiary Limitation:</strong> {evidence.balanced_analysis.limitations[0]}</span>
                  </div>
                )}
              </div>
            )}

            {/* Strategy Note Pad */}
            <div className="flex items-center space-x-2">
              <input
                type="text"
                placeholder="Add your note or deduction about this exhibit..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
                className="flex-1 bg-black/60 border border-white/15 rounded-xl px-4 py-2.5 text-xs text-court-cream focus:outline-none focus:border-court-gold"
              />
              <button
                onClick={handleAddNote}
                className="px-4 py-2.5 rounded-xl bg-court-gold text-black font-semibold text-xs hover:bg-court-gold-light"
              >
                Save Note
              </button>
            </div>

            {/* Submit Evidence to Judge Section */}
            {session && (
              <div className="p-5 rounded-2xl border border-court-gold/30 bg-black/50 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Gavel size={20} className="text-court-gold" />
                    <h4 className="text-sm font-bold text-court-gold tracking-wide">
                      Submit Evidence to Judge
                    </h4>
                  </div>
                  <div className="text-xs">
                    {isAdmitted && <span className="text-emerald-400 font-semibold flex items-center space-x-1"><ShieldCheck size={14} /><span>Admitted in Evidence</span></span>}
                    {isRejected && <span className="text-rose-400 font-semibold flex items-center space-x-1"><ShieldAlert size={14} /><span>Ruling Against Admission</span></span>}
                    {isClarification && <span className="text-amber-400 font-semibold flex items-center space-x-1"><AlertCircle size={14} /><span>Requires Clarification</span></span>}
                    {!isAdmitted && !isRejected && !isClarification && <span className="text-white/60">Ready to Submit</span>}
                  </div>
                </div>

                {liveExhibit.judicial_explanation && (
                  <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    isAdmitted ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200' :
                    isRejected ? 'bg-rose-950/40 border-rose-500/30 text-rose-200' :
                    'bg-amber-950/40 border-amber-500/30 text-amber-200'
                  }`}>
                    <p className="font-semibold mb-1">Judge's Ruling:</p>
                    <p>{liveExhibit.judicial_explanation}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs text-court-cream/80 block font-medium">
                    Explain to the Judge why this document is relevant and what it proves:
                  </label>
                  <textarea
                    value={presentExplanation}
                    onChange={(e) => setPresentExplanation(e.target.value)}
                    rows={2}
                    placeholder="State how this exhibit supports your argument..."
                    className="w-full bg-black/70 border border-white/20 rounded-xl px-3 py-2 text-xs text-court-cream focus:outline-none focus:border-court-gold resize-none"
                  />
                  {evidence.critical_fact && (
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[11px] text-white/50">Quick suggest:</span>
                      <button
                        type="button"
                        onClick={() => setPresentExplanation(`Your Honor, this exhibit directly proves that ${evidence.critical_fact}`)}
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-court-gold/10 hover:bg-court-gold/20 text-court-gold border border-court-gold/30 transition-colors"
                      >
                        "Directly proves {evidence.critical_fact.slice(0, 45)}..."
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-white/50">
                    Judge evaluates relevance, authenticity, and legal principles under evidence rules.
                  </span>
                  <button
                    onClick={handlePresentToCourt}
                    disabled={isSubmitting || isPresentingEvidence || isAdmitted}
                    className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 transition-all ${
                      isAdmitted
                        ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/30 cursor-not-allowed'
                        : isSubmitting || isPresentingEvidence
                        ? 'bg-court-gold/50 text-black cursor-wait'
                        : 'bg-court-gold text-black hover:bg-court-gold-light shadow-lg hover:shadow-court-gold/20'
                    }`}
                  >
                    <Gavel size={15} />
                    <span>
                      {isSubmitting || isPresentingEvidence
                        ? 'Submitting to Judge...'
                        : isAdmitted
                        ? '✓ Admitted into Trial Record'
                        : isClarification
                        ? 'Resubmit with Clarification'
                        : 'Submit Evidence to Judge'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Footer Bar with Previous / Next navigation */}
          <div className="px-6 py-3 border-t border-white/10 bg-court-walnut/70 flex items-center justify-between text-xs">
            <button
              onClick={handlePrevExhibit}
              disabled={!hasPrev}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                hasPrev ? 'bg-white/10 hover:bg-white/15 text-court-cream' : 'text-white/20 cursor-not-allowed'
              }`}
            >
              <ChevronLeft size={16} />
              <span>Previous Exhibit</span>
            </button>

            <span className="text-[11px] text-white/50 font-mono">
              Exhibit {currentIndex + 1} of {exhibitsList.length}
            </span>

            <button
              onClick={handleNextExhibit}
              disabled={!hasNext}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
                hasNext ? 'bg-white/10 hover:bg-white/15 text-court-cream' : 'text-white/20 cursor-not-allowed'
              }`}
            >
              <span>Next Exhibit</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="relative w-full max-w-4xl bg-court-bg border border-court-gold/40 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-court-walnut/70">
          <div className="flex items-center space-x-3">
            <span className="p-2 rounded-lg bg-court-gold/20 text-court-gold font-bold text-sm">
              {evidence.id}
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-lg font-bold text-court-cream font-court-title">
                  {evidence.exhibit_label}
                </h3>
                {isAdmitted && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center space-x-1">
                    <ShieldCheck size={12} />
                    <span>Admitted</span>
                  </span>
                )}
                {isRejected && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/20 text-rose-300 border border-rose-500/40 flex items-center space-x-1">
                    <ShieldAlert size={12} />
                    <span>Rejected</span>
                  </span>
                )}
                {isClarification && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center space-x-1">
                    <AlertCircle size={12} />
                    <span>Clarification Needed</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-court-cream/60">{evidence.description}</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {origin === 'predefined' && isVisualMedia && (
              <button
                onClick={() => { soundEffects.playClick(); setIsRegenOpen(true); }}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-court-gold border border-amber-500/40 text-xs font-semibold flex items-center space-x-1.5 transition-colors"
                title="Refine this AI visual exhibit with custom instructions"
              >
                <RefreshCw size={13} className={isRegenerating ? "animate-spin" : ""} />
                <span>Refine / Regenerate</span>
              </button>
            )}
            <button
              onClick={() => { soundEffects.playClick(); onClose(); }}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Case Exhibits Switcher Bar */}
        {activeCase && activeCase.evidence && activeCase.evidence.length > 1 && (
          <div className="flex items-center space-x-2 px-6 py-2.5 bg-black/40 border-b border-white/10 overflow-x-auto">
            <span className="text-[11px] text-white/50 font-bold uppercase tracking-wider whitespace-nowrap">
              Exhibits:
            </span>
            {activeCase.evidence.map((item) => {
              const reg = session?.evidence_registry?.[item.id] || item;
              const isSelected = item.id === evidence.id;
              const admitted = reg.status === 'accepted';
              const rejected = reg.status === 'rejected';
              const clarification = reg.status === 'clarification_required';

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    soundEffects.playClick();
                    setSelectedEvidenceId(item.id);
                  }}
                  className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${
                    isSelected
                      ? 'bg-court-gold text-black border-court-gold shadow'
                      : 'bg-white/5 hover:bg-white/10 text-white/70 hover:text-white border-white/10'
                  }`}
                >
                  <span>{item.id}</span>
                  {admitted && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400" title="Admitted by Court" />
                  )}
                  {rejected && (
                    <span className="w-2 h-2 rounded-full bg-rose-400" title="Rejected by Court" />
                  )}
                  {clarification && (
                    <span className="w-2 h-2 rounded-full bg-amber-400" title="Clarification Requested" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Video / Image / Document / SVG / Canvas Screen Area */}
        <div className="relative bg-[#070b14] flex items-center justify-center aspect-video w-full max-h-[440px] overflow-hidden">
          {isUploadedVideo ? (
            <div className="relative w-full h-full flex items-center justify-center bg-black">
              <video
                key={videoSrc}
                ref={videoRef}
                src={videoSrc}
                controls
                onTimeUpdate={handleVideoTimeUpdate}
                className="w-full h-full object-contain"
                autoPlay
                loop
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/80 backdrop-blur border border-amber-500/40 text-[10px] font-mono text-amber-300 flex items-center space-x-1.5 shadow pointer-events-none">
                <Video size={12} className="text-amber-400" />
                <span>AI-GENERATED VISUAL RECONSTRUCTION — NOT ORIGINAL FOOTAGE</span>
                {evidence.visual_asset_data?.current_generation_id && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-200 border border-amber-500/40">
                    Refined: {evidence.visual_asset_data.current_generation_id.slice(-6)}
                  </span>
                )}
              </div>
            </div>
          ) : isUploadedImage ? (
            <div className="relative w-full h-full flex items-center justify-center bg-black/90 p-2">
              <img
                src={imageSrc}
                alt={evidence.title}
                className="max-w-full max-h-[420px] object-contain rounded-lg border border-slate-700/80 shadow-2xl"
              />
              <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/80 backdrop-blur border border-amber-500/40 text-[10px] font-mono text-amber-300 flex items-center space-x-1.5 shadow pointer-events-none">
                <Sparkles size={12} className="text-amber-400" />
                <span>GENUINE AI EXHIBIT • LOCAL INFERENCE</span>
              </div>
              {evidence.generation_metrics && (
                <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded bg-black/70 border border-slate-700 text-[10px] font-mono text-slate-400">
                  {evidence.generation_metrics.inference_time ? `${evidence.generation_metrics.inference_time}s` : '5 steps'} • {evidence.generation_metrics.model || 'DreamShaper8 LCM'}
                </div>
              )}
            </div>
          ) : evidence.document_content ? (
            <div className="w-full h-full p-6 overflow-y-auto font-mono text-xs text-slate-200 bg-[#070d18] border-b border-slate-800 selection:bg-amber-500 selection:text-black">
              {pdfUrl && (
                <div className="mb-4 flex items-center justify-between p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
                  <div className="flex items-center space-x-2 text-amber-300 text-xs">
                    <FileText size={16} />
                    <span className="font-semibold">Certified Legal Document (ReportLab PDF)</span>
                  </div>
                  <a
                    href={pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-1.5 px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors shadow"
                  >
                    <span>Open / Download PDF</span>
                  </a>
                </div>
              )}
              <pre className="whitespace-pre-wrap leading-relaxed max-w-3xl mx-auto font-mono">
                {evidence.document_content}
              </pre>
            </div>
          ) : evidence.visual_asset_data?.svg_data ? (
            <div 
              className="w-full h-full flex items-center justify-center p-2"
              dangerouslySetInnerHTML={{ __html: evidence.visual_asset_data.svg_data }}
            />
          ) : (
            <canvas
              ref={canvasRef}
              width={760}
              height={420}
              className="w-full h-full object-contain"
            />
          )}

          {/* Video Controls Bar (For Canvas Animated Reconstruction) */}
          {!evidence.document_content && !evidence.visual_asset_data?.svg_data && !isUploadedVideo && !isUploadedImage && (
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 flex flex-col space-x-0 gap-2">
              <input
                type="range"
                min="0"
                max={duration}
                step="0.1"
                value={currentTime}
                onChange={(e) => handleSeek(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-white/20 accent-court-gold rounded-lg cursor-pointer"
              />

              <div className="flex items-center justify-between text-xs text-white/80">
                <div className="flex items-center space-x-3">
                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="p-2 rounded-full bg-court-gold text-black hover:bg-court-gold-light font-bold"
                  >
                    {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  <button
                    onClick={() => handleSeek(0)}
                    className="p-1.5 hover:text-court-gold transition-colors"
                    title="Replay from start"
                  >
                    <RotateCcw size={16} />
                  </button>
                  <span>
                    00:0{currentTime.toFixed(1)} / 00:{duration.toFixed(1)}
                  </span>
                  <button
                    onClick={() => setPlaybackRate(playbackRate === 1.0 ? 0.5 : 1.0)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      playbackRate === 0.5 ? 'border-court-gold text-court-gold' : 'border-white/30 text-white/60'
                    }`}
                  >
                    {playbackRate === 0.5 ? 'SLOW 0.5x' : '1.0x'}
                  </button>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setMarkedFact(evidence.critical_fact)}
                    className="flex items-center space-x-1 px-3 py-1 rounded bg-amber-500/20 text-court-gold border border-court-gold/30 hover:bg-amber-500/30 text-xs"
                  >
                    <CheckCircle size={14} />
                    <span>Mark Key Observation</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Timeline Markers & Evidence Note Pad */}
        <div className="p-5 overflow-y-auto bg-court-walnut/30 space-y-4">
          {/* Key Timestamps Bar */}
          {evidence.timestamps && evidence.timestamps.length > 0 && (
            <div>
              <h4 className="text-xs uppercase tracking-wider text-court-gold font-bold mb-2 flex items-center space-x-1.5">
                <Clock size={14} />
                <span>Verified Timecode Markers (Click to Jump)</span>
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {evidence.timestamps.map((ts, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSeek(ts.seconds)}
                    className={`flex items-start space-x-2.5 p-2 rounded-lg text-left text-xs transition-colors border ${
                      Math.abs(currentTime - ts.seconds) < 0.6
                        ? 'border-court-gold bg-court-gold/15 text-court-cream'
                        : 'border-white/10 bg-black/30 hover:border-white/20 text-white/70'
                    }`}
                  >
                    <span className="font-mono text-court-gold font-bold px-1.5 py-0.5 rounded bg-black/40">
                      {ts.time_str}
                    </span>
                    <span className="flex-1">{ts.description}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Marked Observation Banner */}
          {markedFact && (
            <div className="p-3 rounded-lg bg-emerald-950/40 border border-emerald-500/30 flex items-start space-x-2.5 text-xs text-emerald-200">
              <CheckCircle size={16} className="text-emerald-400 mt-0.5 flex-shrink-0" />
              <div>
                <span className="font-bold text-emerald-300">Observed Fact Noted: </span>
                <span>{markedFact}</span>
              </div>
            </div>
          )}

          {/* Note Taker */}
          <div className="flex items-center space-x-2">
            <input
              type="text"
              placeholder="Add your note or deduction about this exhibit..."
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddNote()}
              className="flex-1 bg-black/40 border border-white/15 rounded-lg px-3 py-2 text-xs text-court-cream focus:outline-none focus:border-court-gold"
            />
            <button
              onClick={handleAddNote}
              className="px-4 py-2 rounded-lg bg-court-gold text-black font-semibold text-xs hover:bg-court-gold-light"
            >
              Save Note
            </button>
          </div>

          {/* Universal Judicial Presentation Card */}
          {session && (
            <div className="p-4 rounded-xl border border-court-gold/30 bg-black/40 space-y-3 mt-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Gavel size={18} className="text-court-gold" />
                  <h4 className="text-sm font-bold text-court-gold tracking-wide">
                    Submit Evidence to Judge
                  </h4>
                </div>
                <div className="text-xs">
                  {isAdmitted && <span className="text-emerald-400 font-semibold flex items-center space-x-1"><ShieldCheck size={13} /><span>Admitted in Evidence</span></span>}
                  {isRejected && <span className="text-rose-400 font-semibold flex items-center space-x-1"><ShieldAlert size={13} /><span>Ruling Against Admission</span></span>}
                  {isClarification && <span className="text-amber-400 font-semibold flex items-center space-x-1"><AlertCircle size={13} /><span>Requires Clarification</span></span>}
                  {!isAdmitted && !isRejected && !isClarification && <span className="text-white/60">Ready to Submit</span>}
                </div>
              </div>

              {/* Provenance, Relevance & Limitations Dossier */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] p-3 rounded-lg bg-black/50 border border-white/10">
                <div>
                  <span className="text-court-gold font-bold block mb-0.5">Key Legal Relevance:</span>
                  <p className="text-court-cream/80">{evidence.critical_fact || evidence.description}</p>
                </div>
                <div>
                  <span className="text-cyan-400 font-bold block mb-0.5">Source & Provenance:</span>
                  <p className="text-court-cream/80">{evidence.provenance || evidence.provenance_type || 'Case Exhibit Registry (Authentic)'}</p>
                </div>
                {(evidence.reliability_notes || (evidence.balanced_analysis && evidence.balanced_analysis.limitations)) && (
                  <div className="md:col-span-2 pt-1 border-t border-white/10">
                    <span className="text-amber-400 font-bold block mb-0.5">Known Reliability Limitations:</span>
                    <p className="text-amber-200/80">{evidence.reliability_notes || evidence.balanced_analysis?.limitations}</p>
                  </div>
                )}
                {evidence.visual_asset_data?.stock_references && evidence.visual_asset_data.stock_references.length > 0 && (
                  <div className="md:col-span-2 pt-1 border-t border-white/10">
                    <span className="text-court-gold font-bold block mb-0.5">Stock Reference Image Conditioning:</span>
                    <p className="text-court-cream/80 text-[10px] font-mono">
                      {evidence.visual_asset_data.stock_references[0].selection_reason || evidence.visual_asset_data.stock_references[0].filename}
                    </p>
                  </div>
                )}
              </div>

              {/* Judicial Feedback banner if previously evaluated */}
              {liveExhibit.judicial_explanation && (
                <div className={`p-3 rounded-lg border text-xs leading-relaxed ${
                  isAdmitted ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-200' :
                  isRejected ? 'bg-rose-950/40 border-rose-500/30 text-rose-200' :
                  'bg-amber-950/40 border-amber-500/30 text-amber-200'
                }`}>
                  <p className="font-semibold mb-1">Judge's Ruling:</p>
                  <p>{liveExhibit.judicial_explanation}</p>
                </div>
              )}

              {/* Input for presentation argument */}
              <div className="space-y-2">
                <label className="text-xs text-court-cream/80 block font-medium">
                  Explain to the Judge why this evidence is relevant and what it proves:
                </label>
                <textarea
                  value={presentExplanation}
                  onChange={(e) => setPresentExplanation(e.target.value)}
                  rows={2}
                  placeholder="State how this exhibit supports your argument..."
                  className="w-full bg-black/60 border border-white/20 rounded-lg px-3 py-2 text-xs text-court-cream focus:outline-none focus:border-court-gold resize-none"
                />
                
                {/* Quick starter chips */}
                {evidence.critical_fact && (
                  <div className="flex flex-wrap gap-1.5 items-center">
                    <span className="text-[11px] text-white/50">Quick suggest:</span>
                    <button
                      type="button"
                      onClick={() => setPresentExplanation(`Your Honor, this exhibit directly proves that ${evidence.critical_fact}`)}
                      className="text-[11px] px-2 py-0.5 rounded bg-court-gold/10 hover:bg-court-gold/20 text-court-gold border border-court-gold/30 transition-colors"
                    >
                      "Directly proves {evidence.critical_fact.slice(0, 35)}..."
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-white/50">
                  Judge evaluates relevance, factual consistency, and your argument.
                </span>
                <button
                  onClick={handlePresentToCourt}
                  disabled={isSubmitting || isPresentingEvidence || isAdmitted}
                  className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center space-x-2 transition-all ${
                    isAdmitted
                      ? 'bg-emerald-900/40 text-emerald-300 border border-emerald-500/30 cursor-not-allowed'
                      : isSubmitting || isPresentingEvidence
                      ? 'bg-court-gold/50 text-black cursor-wait'
                      : 'bg-court-gold text-black hover:bg-court-gold-light shadow-lg hover:shadow-court-gold/20'
                  }`}
                >
                  <Gavel size={15} />
                  <span>
                    {isSubmitting || isPresentingEvidence
                      ? 'Submitting to Judge...'
                      : isAdmitted
                      ? '✓ Admitted into Trial Record'
                      : isClarification
                      ? 'Resubmit with Clarification'
                      : 'Submit Evidence to Judge'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* REGENERATE / REFINE MODAL INSIDE PLAYER */}
      <AnimatePresence>
        {isRegenOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-[#0f172a] border border-amber-500/40 rounded-2xl p-6 max-w-lg w-full shadow-2xl text-slate-100"
            >
              <h3 className="text-lg font-bold text-slate-100 mb-2 flex items-center space-x-2">
                <RefreshCw size={18} className={`text-amber-400 ${isRegenerating ? 'animate-spin' : ''}`} />
                <span>Refine AI Reconstruction ({evidence.id})</span>
              </h3>

              {!isRegenerating && !regenError && (
                <>
                  <p className="text-xs text-slate-400 mb-4">
                    Provide custom visual instructions to refine this exhibit. The AI engine will re-prompt, select stock reference conditioning, and compile a brand-new MP4 animation.
                  </p>

                  <div className="space-y-4 text-xs">
                    <div>
                      <label className="block text-slate-400 font-bold mb-1">Refinement Instructions</label>
                      <textarea
                        rows={3}
                        value={regenInstruction}
                        onChange={e => setRegenInstruction(e.target.value)}
                        placeholder="e.g. Make the lighting darker, show CCTV casing in frame, and increase distance between subjects..."
                        className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-slate-100 focus:border-amber-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end space-x-3 mt-6">
                    <button
                      onClick={() => { setIsRegenOpen(false); setRegenInstruction(''); }}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleRegenerateFromModal}
                      className="flex items-center space-x-2 px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      <RefreshCw size={14} />
                      <span>Regenerate Exhibit</span>
                    </button>
                  </div>
                </>
              )}

              {/* LIVE 6-STAGE PROGRESS UI */}
              {isRegenerating && (
                <div className="py-4 space-y-4">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-amber-400 font-bold">{regenStage || 'Processing...'}</span>
                    <span className="text-slate-400">{regenProgressPct}%</span>
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-white/5">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 via-amber-400 to-emerald-400 transition-all duration-300 rounded-full"
                      style={{ width: `${Math.min(Math.max(regenProgressPct, 8), 100)}%` }}
                    />
                  </div>

                  {/* 6 Stage Checklist */}
                  <div className="grid grid-cols-1 gap-2 pt-2 text-[11px]">
                    {[
                      'Analyzing refinement instructions',
                      'Preparing new visual prompt',
                      'Selecting stock-image references',
                      'Generating AI frames (ComfyUI MPS)',
                      'Creating animated video (FFmpeg H.264)',
                      'Verifying and updating exhibit'
                    ].map((stepName, sIdx) => {
                      const stepNum = sIdx + 1;
                      const isDone = regenStageIndex > stepNum || regenProgressPct === 100;
                      const isCurrent = regenStageIndex === stepNum && regenProgressPct < 100;
                      return (
                        <div
                          key={stepName}
                          className={`flex items-center space-x-2.5 p-2 rounded-lg border transition-colors ${
                            isDone
                              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
                              : isCurrent
                              ? 'bg-amber-950/40 border-amber-500/50 text-amber-300 animate-pulse'
                              : 'bg-slate-900/40 border-white/5 text-slate-500'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                            isDone ? 'bg-emerald-500 text-black' : isCurrent ? 'bg-amber-500 text-black' : 'bg-slate-800 text-slate-400'
                          }`}>
                            {isDone ? '✓' : stepNum}
                          </div>
                          <span className="font-medium">{stepName}</span>
                        </div>
                      );
                    })}
                  </div>

                  {regenCompletedGenId && (
                    <div className="p-3 rounded-lg bg-emerald-900/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center space-x-2">
                      <CheckCircle size={16} />
                      <span>New AI Reconstruction Ready! (Generation: {regenCompletedGenId})</span>
                    </div>
                  )}
                </div>
              )}

              {/* ERROR STATE */}
              {regenError && (
                <div className="py-4 space-y-4">
                  <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/40 text-red-300 text-xs space-y-1">
                    <div className="font-bold flex items-center space-x-1.5">
                      <AlertCircle size={15} />
                      <span>Re-generation Notice</span>
                    </div>
                    <p className="text-red-200/80">{regenError}</p>
                    <p className="text-[10px] text-white/50 pt-1">Previous exhibit video remains completely intact.</p>
                  </div>
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => { setRegenError(null); setIsRegenOpen(false); }}
                      className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-semibold"
                    >
                      Close
                    </button>
                    <button
                      onClick={() => { setRegenError(null); handleRegenerateFromModal(); }}
                      className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                    >
                      Retry Generation
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
