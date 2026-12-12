import React, { useState } from 'react';
import API from '../utils/apiClient';

/**
 * InlineFeedback component renders a simple rating UI and optional email extraction.
 * Props:
 * - sessionId: ID of the current chat session.
 * - onClose: callback to close the feedback UI.
 * - onRatingSubmit: callback when a rating is selected.
 * - hasSubmittedFeedback: boolean indicating if rating has been submitted.
 * - setHasSubmittedFeedback: setter to update submitted state.
 * - extractionEmail, setExtractionEmail: email state for extraction.
 * - extractionLoading, setExtractionLoading: loading state for email extraction.
 * - extractionDone, setExtractionDone: flag when extraction completed.
 */
export default function InlineFeedback({
  sessionId,
  onClose,
  onRatingSubmit,
  hasSubmittedFeedback,
  setHasSubmittedFeedback,
  extractionEmail,
  setExtractionEmail,
  extractionLoading,
  setExtractionLoading,
  extractionDone,
  setExtractionDone,
  showClose = false,
}) {
  const [localRating, setLocalRating] = useState(null);
  const [hover, setHover] = useState(0);

  const submitRating = (rating) => {
    setLocalRating(rating);
    setHasSubmittedFeedback(true);
    if (onRatingSubmit) onRatingSubmit(rating);
    // Persist rating to backend (simple fire‑and‑forget)
    if (sessionId) {
      API.patch(`/chat/sessions/${sessionId}`, { feedbackScore: rating })
        .catch((e) => console.warn('Feedback save error', e));
    }
  };

  const submitEmail = async () => {
    if (!extractionEmail) return;
    setExtractionLoading(true);
    try {
      await API.post(`/chat/sessions/${sessionId}/extract`, { email: extractionEmail });
      setExtractionDone(true);
    } catch (e) {
      console.warn('Email extraction error', e);
    } finally {
      setExtractionLoading(false);
    }
  };

  return (
    <div style={{ padding: '16px', background: '#fff', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {!hasSubmittedFeedback ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>Rate this session:</span>
          {[...Array(5)].map((_, i) => {
            const rating = i + 1;
            return (
              <span
                key={rating}
                style={{
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: rating <= (hover || localRating) ? '#ffb400' : '#d1d5db',
                }}
                onMouseEnter={() => setHover(rating)}
                onMouseLeave={() => setHover(0)}
                onClick={() => submitRating(rating)}
                title={`${rating} star${rating > 1 ? 's' : ''}`}
              >
                ★
              </span>
            );
          })}
        </div>
      ) : (
        <div>
          <p>Thank you for your feedback!</p>
          {extractionDone ? (
            <p style={{ color: '#166534' }}>Email saved successfully.</p>
          ) : (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="email"
                placeholder="Enter your email for follow‑up"
                value={extractionEmail}
                onChange={(e) => setExtractionEmail(e.target.value)}
                disabled={extractionLoading}
                style={{ flex: 1, padding: '8px', border: '1px solid #e2e8f0', borderRadius: '4px' }}
              />
              <button
                onClick={submitEmail}
                disabled={extractionLoading || !extractionEmail}
                style={{
                  padding: '8px 12px',
                  background: extractionLoading ? '#cbd5e1' : '#6366f1',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: extractionLoading ? 'default' : 'pointer',
                }}
              >
                {extractionLoading ? 'Saving…' : 'Save Email'}
              </button>
            </div>
          )}
        </div>
      )}
      {showClose && onClose && (
        <button
          onClick={onClose}
          style={{ alignSelf: 'flex-end', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer' }}
        >
          Close
        </button>
      )}
    </div>
  );
}
