/**
 * SignSpeak v2 — V2Demo Page
 *
 * Self-contained demonstration of the full v2 inference pipeline:
 *   Webcam → MediaPipe → frameBuffer → TF.js TCN → commit-stability logic → UI
 *
 * Note: This is a research prototype. It recognises a limited set of
 * ASL word signs and is not a full ASL translator.
 */

import { useRef, useState, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import { useV2HandDetection } from './hooks/useV2HandDetection';
import { useV2Prediction } from './hooks/useV2Prediction';
import V2PredictionBadge from './components/V2PredictionBadge';




// Display name overrides (internal label -> display string)
const DISPLAY_LABELS = {
  THANKYOU: 'THANK YOU',
  ME: 'I / ME',
  FOOD: 'FOOD / EAT',
};
const toDisplayLabel = (label) => DISPLAY_LABELS[label] || label;

// Spoken / sentence labels — clean natural-language words for TTS output.
// Kept separate from DISPLAY_LABELS so slashes never leak into sentences.
const SPOKEN_LABELS = {
  ME: 'I',
  THANKYOU: 'thank you',
  FOOD: 'food',
  BATHROOM: 'bathroom',
};

const PHRASE_MAP = {
  'ME WANT WATER': 'I want water.',
  'ME WANT FOOD': 'I want food.',
  'ME NEED HELP': 'I need help.',
  'ME NEED BATHROOM': 'I need the bathroom.',
  'ME SICK': 'I am sick.',
  'WHERE BATHROOM': 'Where is the bathroom?',
  'MORE WATER PLEASE': 'More water, please.',
};

const toFallbackWord = (label) => {
  return SPOKEN_LABELS[label] ?? label.toLowerCase();
};

const buildSentence = (labels) => {
  const key = labels.join(' ');
  if (PHRASE_MAP[key]) return PHRASE_MAP[key];
  return labels.map(toFallbackWord).join(' ');
};

// ─── Supported Signs Groupings ────────────────────────────────────────────────
const SIGN_GROUPS = [
  {
    name: 'Basic Gestures',
    color: '#D97706',
    signs: ['Hello', 'Yes', 'No', 'Please', 'Sorry', 'Thank You'],
  },
  {
    name: 'Needs & Requests',
    color: '#D97706',
    signs: ['Help', 'Water', 'Food / Eat', 'Bathroom', 'More'],
  },
  {
    name: 'Sentence Builders',
    color: '#4B5563',
    signs: ['I / Me', 'You', 'Want', 'Need', 'Where', 'Home', 'Sick'],
  },
  {
    name: 'Directives',
    color: '#15803D',
    signs: ['Good', 'Stop'],
  },
];

// ─── Clean Vector Icons ────────────────────────────────────────────────────────
const LogoIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#F97316" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 8 }}>
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
  </svg>
);

const TrashIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
  </svg>
);

const DeleteIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
    <line x1="18" y1="9" x2="12" y2="15" />
    <line x1="12" y1="9" x2="18" y2="15" />
  </svg>
);

const CameraIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: 6 }}>
    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
    <circle cx="12" cy="13" r="4" />
  </svg>
);

const SpeakIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
  </svg>
);



const ActivePulseIcon = () => (
  <span style={{ display: 'inline-flex', position: 'relative', width: 6, height: 6, marginRight: 6 }}>
    <span style={{ position: 'absolute', display: 'inline-flex', height: '100%', width: '100%', borderRadius: '50%', backgroundColor: '#F97316', opacity: 0.75 }} />
    <span style={{ position: 'relative', display: 'inline-flex', borderRadius: '50%', height: 6, width: 6, backgroundColor: '#F97316' }} />
  </span>
);

export default function V2Demo() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  const [committedWords, setCommittedWords] = useState([]);
  const [webcamReady,    setWebcamReady]    = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [showSupportedSigns, setShowSupportedSigns] = useState(false);
  const [facingMode, setFacingMode] = useState('user');

  // Close modals on Escape key
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      setShowHowItWorks(false);
      setShowSupportedSigns(false);
    }
  }, []);

  const commitWord = useCallback((label) => {
    setCommittedWords(prev => [...prev, label]);
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  // ── Prediction hook ──────────────────────────────────────────────────────────
  const {
    runPrediction,
    resetPrediction,
    clearOnNoHand,
    liveLabel,
    liveConfidence,
    commitStatus,
    uncertain,
    uncertainMessage,
    correctionOptions,
    commitCorrection,
    modelReady,
    error: modelError,
  } = useV2Prediction({ onCommit: commitWord });

  const toggleCamera = () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setWebcamReady(false);
    setFacingMode(nextMode);
    resetPrediction();
  };

  const handleWebcamError = useCallback((err) => {
    console.warn('[V2Demo] Webcam error:', err);
    if (facingMode === 'environment') {
      alert('Rear camera is not available on this device.');
      setFacingMode('user');
      resetPrediction();
    }
  }, [facingMode, resetPrediction]);

  // ── Hand detection hook ──────────────────────────────────────────────────────
  const { error: handError, handsDetectedCount: _handsDetectedCount } = useV2HandDetection({
    webcamRef,
    canvasRef,
    onSequenceReady: useCallback((seq, detectedCount) => {
      runPrediction(seq, detectedCount);
    }, [runPrediction]),
    onNoHand: clearOnNoHand,
    frameCount: 32,
    enabled: modelReady && webcamReady,
  });



  // ── Controls ─────────────────────────────────────────────────────────────────
  const deleteLastWord = () => setCommittedWords(prev => prev.slice(0, -1));

  const clearAll = () => {
    setCommittedWords([]);
    resetPrediction();
  };

  const speakSentence = () => {
    const sentence = buildSentence(committedWords).trim();
    if (!sentence || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(sentence);
    utt.lang = 'en-US'; utt.rate = 0.9; utt.pitch = 1;
    window.speechSynthesis.speak(utt);
  };

  const handleWebcamReady = useCallback(() => setWebcamReady(true), []);

  // ── UI text ───────────────────────────────────────────────────────────────────
  const detectingText = liveLabel ? toDisplayLabel(liveLabel) : null;

  const isStabilizing = commitStatus === 'Stabilizing…';
  const isCommitted   = commitStatus.startsWith('Committed:');
  const isUncertain   = uncertain;
  const pipelineError = modelError || handError;
  const showCorrections = correctionOptions.length > 0;

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="v2-page-bg">
      <header className="v2-header" style={styles.header}>
        <div className="v2-logo-wrap" style={styles.logoWrap}>
          <LogoIcon />
          <span className="v2-logo-text" style={styles.logoText}>SignSpeak</span>
          <span className="v2-version-badge" style={styles.v2Badge}>v2 TCN</span>
        </div>
        <nav className="v2-nav" style={styles.nav}>
          <button
            type="button"
            className="v2-btn v2-btn-secondary"
            onClick={() => setShowHowItWorks(true)}
          >
            How it works
          </button>
          <button
            type="button"
            className="v2-btn v2-btn-secondary"
            onClick={() => setShowSupportedSigns(true)}
          >
            Supported Signs
          </button>
        </nav>
      </header>

      <main className="v2-main" style={styles.main}>
        {/* ── Left Column: Live Interpreter Dashboard ── */}
        <section className="v2-camera-section" style={styles.cameraSection}>
          <div className="v2-card v2-camera-card">
            <div className="v2-card-header" style={styles.cardHeader}>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <ActivePulseIcon />
                <span style={styles.cardHeaderTitle}>Gesture Camera</span>
              </div>
              <button
                type="button"
                className="v2-btn v2-btn-secondary"
                aria-label="Switch camera"
                style={{
                  padding: '4px 12px',
                  minHeight: '30px',
                  fontSize: '11px',
                  borderRadius: '999px',
                  fontWeight: 600,
                  marginLeft: 'auto',
                  marginRight: '12px',
                  flexShrink: 0,
                }}
                onClick={toggleCamera}
              >
                <CameraIcon />
                Switch Camera
              </button>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 600,
                letterSpacing: '0.02em',
                backgroundColor: pipelineError 
                  ? '#FFF5F5' 
                  : modelReady 
                  ? '#F0FDF4' 
                  : '#FAF7F2',
                border: pipelineError 
                  ? '1px solid rgba(185, 28, 28, 0.2)' 
                  : modelReady 
                  ? '1px solid rgba(21, 128, 61, 0.2)' 
                  : '1px solid rgba(120, 86, 48, 0.15)',
                color: pipelineError 
                  ? '#B91C1C' 
                  : modelReady 
                  ? '#15803D' 
                  : '#6B7280',
              }}>
                <span className="v2-current-word-text" style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: pipelineError 
                    ? '#B91C1C' 
                    : modelReady 
                    ? '#15803D' 
                    : '#EAB308',
                }} />
                {pipelineError 
                  ? 'Engine Offline' 
                  : modelReady 
                  ? 'Engine Active' 
                  : 'Engine Loading'}
              </div>
            </div>

            <div className="v2-camera-wrap" style={styles.cameraWrap}>
              <Webcam
                ref={webcamRef}
                videoConstraints={{
                  width: 640,
                  height: 480,
                  facingMode: { ideal: facingMode },
                }}
                style={styles.webcam}
                mirrored={facingMode === 'user'}
                onUserMedia={handleWebcamReady}
                onUserMediaError={handleWebcamError}
              />
              <canvas ref={canvasRef} width={640} height={480} style={styles.canvas} />
            </div>
          </div>

          <V2PredictionBadge
            label={detectingText}
            confidence={liveConfidence}
            modelReady={modelReady}
            error={pipelineError}
            uncertain={uncertain}
            uncertainMessage={uncertainMessage}
          />
        </section>

        {/* ── Right Column: Sentence Builder & Vocabulary ── */}
        <section className="v2-transcript-section" style={styles.transcriptSection}>
          
          {/* Transcript Panel */}
          <div className="v2-card v2-transcript-card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={styles.panelCardHeader}>
              <span style={styles.panelTitle}>Live Transcript</span>
            </div>

            {/* Current State Row */}
            <div style={styles.currentWordContainer}>
              <span style={styles.currentWordLabel}>Status</span>
              <div style={styles.currentWordContent}>
                <span style={{
                  ...styles.currentWordText,
                  ...(uncertain ? styles.currentWordUncertain : {}),
                  ...(isCommitted ? styles.currentWordCommitted : {}),
                }}>
                  {uncertain
                    ? 'Awaiting correction input'
                    : detectingText
                    ? detectingText
                    : 'Awaiting gesture input'
                  }
                </span>
                
                {liveLabel && (
                  <span style={{
                    ...styles.statusPill,
                    ...(isStabilizing ? styles.pillStabilizing : {}),
                    ...(isCommitted   ? styles.pillCommitted   : {}),
                    ...(isUncertain   ? styles.pillUncertain   : {}),
                  }}>
                    {isStabilizing ? '⏱ Stabilizing' : isCommitted ? '✓ Added' : isUncertain ? '⚠️ Conflicted' : '● Processing'}
                  </span>
                )}
              </div>
            </div>

            {/* Ambiguity Resolution Panel */}
            {showCorrections && (
              <div style={styles.correctionPanel}>
                <div style={styles.correctionLabelRow}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2.5" style={{ marginRight: 6 }}>
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span style={styles.correctionLabel}>Ambiguity resolution required:</span>
                </div>
                <div className="v2-correction-buttons" style={styles.correctionButtons}>
                  {correctionOptions.map(option => (
                    <button
                      key={option.label}
                      type="button"
                      className="v2-btn v2-btn-secondary"
                      style={{ minHeight: '34px', padding: '0 14px', fontSize: '13px' }}
                      onClick={() => commitCorrection(option.label)}
                    >
                      Use "{toDisplayLabel(option.label)}"
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chips Container */}
            <div style={styles.chipsSection}>
              <p style={styles.fieldLabel}>Detected Words</p>
              <div className="v2-word-chips-wrapper" style={styles.wordChipsWrapper}>
                {committedWords.length > 0 ? (
                  committedWords.map((w, i) => (
                    <span key={i} className="v2-vocab-chip" style={{ cursor: 'default' }}>
                      {toDisplayLabel(w)}
                    </span>
                  ))
                ) : (
                  <span style={styles.placeholderText}>No words committed yet.</span>
                )}
              </div>
            </div>

            {/* Synthesizer Display */}
            <div className="v2-sentence-row" style={styles.sentenceRow}>
              <div className="v2-sentence-text-wrapper" style={styles.sentenceTextWrapper}>
                <span style={styles.fieldLabel}>Sentence</span>
                <p style={{
                  ...styles.sentence,
                  color: committedWords.length > 0 ? '#111827' : '#6B7280',
                  fontStyle: committedWords.length > 0 ? 'normal' : 'normal',
                }}>
                  {committedWords.length > 0 ? buildSentence(committedWords) : 'Perform gestures to formulate a sentence.'}
                </p>
              </div>
              <button
                className="v2-btn v2-btn-primary v2-speak-button"
                disabled={committedWords.length === 0}
                onClick={speakSentence}
              >
                <SpeakIcon />
                Speak Phrase
              </button>
            </div>

            <div className="v2-controls-row" style={styles.controlsRow}>
              <button className="v2-btn v2-btn-secondary" onClick={deleteLastWord}>
                <DeleteIcon />
                Delete Last
              </button>
              <button className="v2-btn v2-btn-danger" style={{ backgroundColor: 'rgba(239, 68, 68, 0.08)', color: '#EF4444', borderColor: 'rgba(239, 68, 68, 0.25)' }} onClick={clearAll}>
                <TrashIcon />
                Clear All
              </button>
            </div>
          </div>

          {/* Neural Engine Cards */}
          {!modelReady && !modelError && (
            <div className="v2-status-card" style={styles.statusCard}>
              <div style={styles.spinner} />
              <div style={styles.statusTextCol}>
                <p style={styles.statusTitle}>Synchronizing neural network</p>
                <p style={styles.statusSub}>Establishing interface link. Ensure model.json lives under <code>public/v2/model/</code>.</p>
              </div>
            </div>
          )}
          {modelError && (
            <div className="v2-status-card" style={{ ...styles.statusCard, borderColor: 'rgba(185, 28, 28, 0.2)', background: '#FFF5F5' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#B91C1C" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: 2 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <div style={styles.statusTextCol}>
                <p style={{ ...styles.statusTitle, color: '#B91C1C' }}>Neural Model Missing</p>
                <p style={styles.statusSub}>Please verify that your exported TF.js layers model is placed inside the <code>public/v2/model/</code> path.</p>
              </div>
            </div>
          )}
          {handError && (
            <div className="v2-status-card" style={{ ...styles.statusCard, borderColor: 'rgba(185, 28, 28, 0.2)', background: '#FFF5F5' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#B91C1C" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: 2 }}>
                <path d="M1 21h22L12 2 1 21z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <div style={styles.statusTextCol}>
                <p style={{ ...styles.statusTitle, color: '#B91C1C' }}>Camera access unavailable</p>
                <p style={styles.statusSub}>{handError}</p>
              </div>
            </div>
          )}

        </section>
      </main>

      {/* Modal: How it works */}
      {showHowItWorks && (
        <div
          className="v2-modal-backdrop"
          onClick={() => setShowHowItWorks(false)}
        >
          <div
            className="v2-modal v2-modal-content"
            style={{ padding: '32px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="v2-modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <span className="v2-modal-title" style={{ fontSize: '20px', fontWeight: 750, color: '#111827', letterSpacing: '-0.02em' }}>How SignSpeak Works</span>
              <button
                type="button"
                className="v2-btn v2-btn-secondary"
                style={{ padding: '0 12px', minHeight: '32px', borderRadius: '999px', fontSize: '12px' }}
                onClick={() => setShowHowItWorks(false)}
              >
                Close
              </button>
            </div>
            <div style={styles.stepsContainer}>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>1</span>
                <p style={styles.stepText}>Place your hand clearly inside the camera frame.</p>
              </div>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>2</span>
                <p style={styles.stepText}>Perform one supported sign at a time.</p>
              </div>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>3</span>
                <p style={styles.stepText}>Hold briefly while SignSpeak confirms the gesture.</p>
              </div>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>4</span>
                <p style={styles.stepText}>Lower your hand between repeated signs.</p>
              </div>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>5</span>
                <p style={styles.stepText}>Use correction options if a gesture is uncertain.</p>
              </div>
              <div style={styles.stepItem}>
                <span style={styles.stepNum}>6</span>
                <p style={styles.stepText}>Press <strong>Speak Phrase</strong> to hear the generated sentence.</p>
              </div>
            </div>
            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #EADCCB' }}>
              <p style={{ ...styles.disclaimer, fontSize: '12px', lineHeight: 1.5 }}>
                ⓘ <strong>Prototype note:</strong> SignSpeak supports a limited trained vocabulary and is not a full ASL translator.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Supported Signs */}
      {showSupportedSigns && (
        <div
          className="v2-modal-backdrop"
          onClick={() => setShowSupportedSigns(false)}
        >
          <div
            className="v2-modal v2-modal-content"
            style={{ padding: '32px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="v2-modal-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
              <div>
                <span className="v2-modal-title" style={{ fontSize: '20px', fontWeight: 750, color: '#111827', letterSpacing: '-0.02em', display: 'block' }}>Supported Signs</span>
                <span style={{ fontSize: '12px', color: '#6B7280', marginTop: '4px', display: 'block' }}>20 signs recognized by the model</span>
              </div>
              <button
                type="button"
                className="v2-btn v2-btn-secondary"
                style={{ padding: '0 12px', minHeight: '32px', borderRadius: '999px', fontSize: '12px' }}
                onClick={() => setShowSupportedSigns(false)}
              >
                Close
              </button>
            </div>
            <div style={styles.vocabGrid}>
              {SIGN_GROUPS.map((group) => (
                <div key={group.name} style={styles.vocabGroup}>
                  <span style={styles.vocabGroupTitle}>{group.name}</span>
                  <div style={styles.vocabChips}>
                    {group.signs.map((sign) => (
                      <span key={sign} className="v2-vocab-chip" style={{ cursor: 'default' }}>
                        {sign}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #EADCCB' }}>
              <p style={{ ...styles.disclaimer, fontSize: '12px', lineHeight: 1.5 }}>
                ⓘ Some visually similar signs may show correction options.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const styles = {
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 32px',
    borderBottom: '1px solid rgba(120, 86, 48, 0.15)',
    background: '#FFFFFF',
    position: 'sticky',
    top: 0,
    zIndex: 50,
  },
  logoWrap: {
    display: 'flex',
    alignItems: 'center',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: 750,
    letterSpacing: '-0.02em',
    color: '#111827',
  },
  v2Badge: {
    fontSize: '9px',
    fontWeight: 600,
    letterSpacing: '0.04em',
    padding: '3px 8px',
    borderRadius: '999px',
    background: '#FFF3E6',
    border: '1px solid #EADCCB',
    color: '#EA580C',
    textTransform: 'uppercase',
    marginLeft: '10px',
  },
  nav: {
    display: 'flex',
    gap: '12px',
  },

  main: {
    flex: 1,
    display: 'grid',
    gridTemplateColumns: 'minmax(320px, 640px) 1fr',
    gap: '32px',
    padding: '32px',
    maxWidth: '1200px',
    margin: '0 auto',
    width: '100%',
    boxSizing: 'border-box',
  },
  cameraSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  cardHeader: {
    padding: '16px 20px',
    borderBottom: '1px solid rgba(120, 86, 48, 0.15)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    background: '#FFF8EF',
  },
  cardHeaderTitle: {
    fontSize: '12px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#4B5563',
  },
  cameraIndicator: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '11px',
    fontWeight: 600,
    color: '#EA580C',
  },
  statusDotActive: {
    width: 6,
    height: 6,
    borderRadius: '50%',
    backgroundColor: '#F97316',
    marginRight: 6,
  },
  cameraWrap: {
    position: 'relative',
    lineHeight: 0,
    background: '#04060A',
    width: '100%',
  },
  webcam: {
    width: '100%',
    display: 'block',
  },
  canvas: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  },
  cameraStatusStrip: {
    display: 'flex',
    justifyContent: 'space-around',
    padding: '14px 20px',
    background: '#FAF8F3',
    borderBottom: '1px solid rgba(120, 86, 48, 0.15)',
    gap: '12px',
  },
  statusField: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    alignItems: 'center',
    flex: 1,
    padding: '6px 12px',
    background: '#FFFFFF',
    border: '1px solid rgba(120, 86, 48, 0.12)',
    borderRadius: '12px',
  },
  statusLabel: {
    fontSize: '10px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#6B7280',
    opacity: 0.85,
  },
  statusVal: {
    fontSize: '12px',
    fontWeight: 650,
    color: '#1F2937',
  },
  statusValActive: {
    fontSize: '12px',
    fontWeight: 650,
    color: '#15803D',
  },
  statusValPending: {
    fontSize: '12px',
    fontWeight: 650,
    color: '#EA580C',
  },
  statusValError: {
    fontSize: '12px',
    fontWeight: 650,
    color: '#B91C1C',
  },
  statusValHighlight: {
    fontSize: '12px',
    fontWeight: 650,
    color: '#EA580C',
  },
  statusDivider: {
    width: '1px',
    alignSelf: 'stretch',
    background: '#EFE2D2',
    opacity: 0.8,
  },
  controlsRow: {
    display: 'flex',
    gap: '16px',
    width: '100%',
  },
  transcriptSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '24px',
  },
  panelCardHeader: {
    borderBottom: '1px solid rgba(120, 86, 48, 0.15)',
    paddingBottom: '12px',
  },
  panelTitle: {
    fontSize: '12px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#EA580C',
  },
  currentWordContainer: {
    padding: '14px 18px',
    borderRadius: '16px',
    background: '#FFF8EF',
    border: '1px solid rgba(120, 86, 48, 0.15)',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  currentWordLabel: {
    fontSize: '9px',
    fontWeight: 600,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    opacity: 0.85,
  },
  currentWordContent: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
  },
  currentWordText: {
    fontSize: '20px',
    fontWeight: 750,
    color: '#111827',
    letterSpacing: '-0.02em',
  },
  currentWordUncertain: {
    fontSize: '15px',
    fontWeight: 600,
    color: '#D97706',
  },
  currentWordCommitted: {
    color: '#15803D',
  },
  statusPill: {
    fontSize: '10px',
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: '999px',
    background: '#FFFFFF',
    border: '1px solid #EFE2D2',
    color: '#4B5563',
    whiteSpace: 'nowrap',
  },
  pillStabilizing: {
    background: '#FFF8EF',
    borderColor: '#D97706',
    color: '#D97706',
  },
  pillCommitted: {
    background: '#FFF8EF',
    borderColor: '#15803D',
    color: '#15803D',
  },
  pillUncertain: {
    background: '#FFF5F5',
    borderColor: '#B91C1C',
    color: '#B91C1C',
  },
  correctionPanel: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
    padding: '14px',
    borderRadius: '16px',
    background: '#FFF8EF',
    border: '1px solid rgba(120, 86, 48, 0.15)',
  },
  correctionLabelRow: {
    display: 'flex',
    alignItems: 'center',
  },
  correctionLabel: {
    fontSize: '12px',
    fontWeight: 600,
    color: '#D97706',
  },
  correctionButtons: {
    display: 'flex',
    gap: '8px',
    flexWrap: 'wrap',
  },
  chipsSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  fieldLabel: {
    margin: 0,
    fontSize: '9px',
    fontWeight: 600,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    opacity: 0.85,
  },
  wordChipsWrapper: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    minHeight: '42px',
    padding: '10px 14px',
    borderRadius: '16px',
    background: '#FFF8EF',
    border: '1px solid rgba(120, 86, 48, 0.15)',
    alignItems: 'center',
  },
  placeholderText: {
    color: '#6B7280',
    fontSize: '13px',
  },
  sentenceRow: {
    padding: '14px 18px',
    borderRadius: '16px',
    background: '#FFF8EF',
    border: '1px solid rgba(120, 86, 48, 0.15)',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    flexWrap: 'wrap',
  },
  sentenceTextWrapper: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    minWidth: '200px',
  },
  sentence: {
    margin: 0,
    fontSize: '15px',
    lineHeight: 1.5,
    fontWeight: 500,
  },
  statusCard: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
    padding: '14px 18px',
    borderRadius: '16px',
    border: '1px solid rgba(120, 86, 48, 0.15)',
    background: '#FFF8EF',
  },
  spinner: {
    width: '18px',
    height: '18px',
    flexShrink: 0,
    border: '2px solid #EFE2D2',
    borderTopColor: '#F97316',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  statusTextCol: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  statusTitle: {
    margin: 0,
    fontWeight: 650,
    color: '#111827',
    fontSize: '13px',
  },
  statusSub: {
    margin: 0,
    fontSize: '12px',
    color: '#4B5563',
    lineHeight: 1.4,
  },
  vocabBoxHeader: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
    borderBottom: '1px solid rgba(120, 86, 48, 0.15)',
    paddingBottom: '12px',
  },
  vocabBoxTitle: {
    fontSize: '12px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#EA580C',
  },
  vocabBoxSub: {
    fontSize: '11px',
    color: '#6B7280',
  },
  vocabGrid: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  vocabGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  vocabGroupTitle: {
    fontSize: '10px',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    color: '#4B5563',
  },
  vocabChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '6px',
  },
  hintTitle: {
    margin: 0,
    fontWeight: 600,
    fontSize: '12px',
    color: '#EA580C',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  },
  stepsContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  stepItem: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
  },
  stepNum: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '18px',
    height: '18px',
    borderRadius: '50%',
    background: '#FFF3E6',
    border: '1px solid #EFE2D2',
    color: '#EA580C',
    fontSize: '10px',
    fontWeight: 700,
    flexShrink: 0,
    marginTop: 2,
  },
  stepText: {
    margin: 0,
    fontSize: '13px',
    lineHeight: 1.5,
    color: '#4B5563',
  },
  disclaimer: {
    margin: 0,
    fontSize: '11px',
    color: '#6B7280',
  },
};
