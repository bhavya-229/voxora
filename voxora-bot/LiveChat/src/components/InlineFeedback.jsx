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
}) {
  const submitEmail = async () => {
    if (!extractionEmail) return;
    setExtractionLoading(true);
    try {
      await API.post(`/chat/sessions/${sessionId}/extract_email`, { email: extractionEmail });
      setExtractionDone(true);
    } catch (e) {
      console.warn('Email extraction error', e);
    } finally {
      setExtractionLoading(false);
    }
  };

  return (
    <div style={{ padding: '16px', background: '#fff', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div>
        {extractionDone ? (
          <p style={{ color: '#166534', margin: 0, fontWeight: 700 }}>Email saved successfully.</p>
        ) : (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>Extract Customer Email:</span>
            <input
              type="email"
              placeholder="mwxx.hitarth@gmail.com"
              value={extractionEmail}
              onChange={(e) => setExtractionEmail(e.target.value)}
              disabled={extractionLoading}
              style={{ flex: 1, padding: '8px', border: '1px solid #e2e8f0', borderRadius: '4px', fontFamily: 'inherit' }}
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
                fontWeight: 700,
                fontFamily: 'inherit',
              }}
            >
              {extractionLoading ? 'Saving…' : 'Save Email'}
            </button>
          </div>
        )}
      </div>
      <button
        onClick={onClose}
        style={{ alignSelf: 'flex-end', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '11px', fontWeight: 700 }}
      >
        Close
      </button>
    </div>
  );
}
