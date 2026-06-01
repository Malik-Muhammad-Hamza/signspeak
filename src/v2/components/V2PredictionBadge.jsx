/**
 * SignSpeak v2 — V2PredictionBadge
 *
 * Displays the current stable prediction label, confidence bar,
 * or an "Uncertain" warning when the model can't decide between
 * two similar signs (e.g. THANKYOU vs GOOD).
 *
 * Props
 * -----
 * label           {string|null}  Stable predicted label
 * confidence      {number}       0–1 confidence of the top-1 class
 * modelReady      {boolean}      Shows loading state when false
 * error           {string|null}  Shows error state when non-null
 * uncertain       {boolean}      Shows amber uncertain badge when true
 * uncertainMessage{string|null}  Human-readable hint (e.g. "Uncertain: Good / Thank You")
 */

export default function V2PredictionBadge({
  label,
  _confidence,
  modelReady,
  error,
  uncertain       = false,
  uncertainMessage = null,
}) {
  if (error) {
    return (
      <div className="v2-prediction-badge" style={{ ...styles.container, ...styles.errorContainer }} title={typeof error === 'string' ? error : undefined}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#B91C1C" strokeWidth="2.5" style={{ flexShrink: 0 }}>
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span style={styles.errorText}>Inference engine error</span>
      </div>
    );
  }

  if (!modelReady) {
    return (
      <div className="v2-prediction-badge" style={styles.container}>
        <div style={styles.loadingSpinner} />
        <span style={styles.loadingText}>Initializing engine…</span>
      </div>
    );
  }

  // ── Uncertain state (THANKYOU ↔ GOOD confused) ─────────────────────────────
  if (uncertain) {
    const needsCorrection = uncertainMessage?.includes('choose correction');

    return (
      <div className="v2-prediction-badge" style={{ ...styles.container, ...styles.uncertainContainer }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2" style={{ flexShrink: 0, marginTop: 1 }}>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <div style={styles.uncertainText}>
          <span style={styles.uncertainTitle}>Sign Ambiguity Detected</span>
          {uncertainMessage && (
            <span style={styles.uncertainHint}>{uncertainMessage}</span>
          )}
          <span style={styles.uncertainSub}>
            {needsCorrection ? 'Select intended word below' : 'Hold gesture clearly in frame'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="v2-prediction-badge" style={styles.container}>
      <span style={styles.metaLabel}>Current Sign</span>
      <span style={styles.label}>{label ?? '—'}</span>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
    padding: '14px 18px',
    borderRadius: '24px',
    background: '#FFFFFF',
    border: '1px solid rgba(120, 86, 48, 0.16)',
    fontSize: '14px',
    color: '#1F2937',
    boxShadow: '0 16px 40px rgba(86, 65, 43, 0.05)',
    width: '100%',
    maxWidth: '100%',
    minWidth: 0,
  },
  errorContainer: {
    background: '#FFF5F5',
    borderColor: 'rgba(185, 28, 28, 0.2)',
    gap: '12px',
  },
  uncertainContainer: {
    borderColor: 'rgba(120, 86, 48, 0.16)',
    background: '#FFF8EF',
    gap: '12px',
    alignItems: 'flex-start',
  },
  uncertainText: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  uncertainTitle: {
    fontWeight: 650,
    color: '#D97706',
    fontSize: '13px',
  },
  uncertainHint: {
    color: '#4B5563',
    fontSize: '12px',
    lineHeight: 1.3,
  },
  uncertainSub: {
    color: '#6B7280',
    fontSize: '11px',
  },
  labelSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  loadingSpinner: {
    width: '16px',
    height: '16px',
    border: '2px solid #EFE2D2',
    borderTop: '2px solid #F97316',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    flexShrink: 0,
  },
  loadingText: {
    color: '#6B7280',
    fontSize: '12px',
    fontWeight: 500,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: '12px',
    fontWeight: 600,
  },
  metaLabel: {
    color: '#6B7280',
    fontSize: '12px',
    fontWeight: 650,
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    whiteSpace: 'nowrap',
  },
  label: {
    color: '#111827',
    fontSize: 'clamp(1.4rem, 6vw, 2.2rem)',
    fontWeight: 800,
    lineHeight: 1,
    overflowWrap: 'anywhere',
  },
};
