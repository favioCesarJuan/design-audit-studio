import React from 'react';
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';

export interface ReelCompositionProps {
  title: string;
  subtitle: string;
  bgColor: string;
  textColor: string;
  accentColor: string;
}

export const VerticalReel: React.FC<ReelCompositionProps> = ({
  title,
  subtitle,
  bgColor,
  textColor,
  accentColor,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scale = spring({ frame, fps, config: { damping: 14 } });
  const opacity = interpolate(frame, [0, 18], [0, 1], { extrapolateRight: 'clamp' });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: bgColor,
        justifyContent: 'center',
        padding: '0 84px',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <div style={{ transform: `scale(${scale})`, opacity }}>
        <div style={{ width: '100%', height: 3, backgroundColor: accentColor, marginBottom: 42 }} />
        <h1 style={{ color: textColor, fontSize: 74, fontWeight: 700, margin: 0, lineHeight: 1.08 }}>{title}</h1>
        <p style={{ color: accentColor, fontSize: 36, marginTop: 28, fontFamily: 'monospace' }}>{subtitle}</p>
      </div>
    </AbsoluteFill>
  );
};
