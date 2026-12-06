import React from 'react';
import { Composition } from 'remotion';
import { VerticalReel, type ReelCompositionProps } from './compositions/VerticalReel.js';

const defaultProps: ReelCompositionProps = {
  title: 'In Astra Caeli',
  subtitle: 'Diseño determinista sin AI-slop',
  bgColor: '#0F1117',
  textColor: '#F8FAFC',
  accentColor: '#D97736',
};

export const Root: React.FC = () => {
  return (
    <>
      <Composition id="VerticalReel9x16" component={VerticalReel} durationInFrames={240} fps={30} width={1080} height={1920} defaultProps={defaultProps} />
      <Composition id="SquarePost1x1" component={VerticalReel} durationInFrames={180} fps={30} width={1080} height={1080} defaultProps={defaultProps} />
      <Composition id="ProductDemo16x9" component={VerticalReel} durationInFrames={300} fps={30} width={1920} height={1080} defaultProps={defaultProps} />
    </>
  );
};
