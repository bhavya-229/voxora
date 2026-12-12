import React, { useState, useEffect, useRef } from 'react';

export default function InlineTypewriter({ text, speed = 40, audioDuration, onComplete }) {
  const [displayedText, setDisplayedText] = useState('');
  const indexRef = useRef(0);

  useEffect(() => {
    setDisplayedText('');
    indexRef.current = 0;
    
    if (!text) {
      if (onComplete) onComplete();
      return;
    }

    // Dynamic speed based on EXACT audio duration if provided
    let currentSpeed = speed;
    if (audioDuration && typeof audioDuration === 'number' && audioDuration > 0) {
      // audioDuration is in seconds. Calculate ms per character.
      currentSpeed = Math.floor((audioDuration * 1000) / text.length);
      // safety bounds
      if (currentSpeed < 10) currentSpeed = 10;
      if (currentSpeed > 100) currentSpeed = 100;
    } else {
      if (text.length > 150) currentSpeed = 30;
      if (text.length > 300) currentSpeed = 20;
      if (text.length > 600) currentSpeed = 15;
    }

    const interval = setInterval(() => {
      if (indexRef.current < text.length) {
        setDisplayedText((prev) => prev + text.charAt(indexRef.current));
        indexRef.current += 1;
      } else {
        setDisplayedText(text);
        clearInterval(interval);
        if (onComplete) onComplete();
      }
    }, currentSpeed);

    return () => clearInterval(interval);
  }, [text, speed]);

  const formatTextWithMarkdown = (str) => {
    if (!str) return null;
    const parts = str.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span style={{ whiteSpace: 'pre-wrap' }}>
        {parts.map((part, index) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={index} className="font-bold">{part.slice(2, -2)}</strong>;
          }
          return part;
        })}
      </span>
    );
  };

  return <span>{formatTextWithMarkdown(displayedText)}</span>;
}
