import { useState } from 'react';
import { Exercise } from '../types/fitness';
import { ExercisePoseDiagram } from './ExercisePoseDiagram';

interface ExerciseMediaProps {
  exercise: Exercise;
  variant?: 'card' | 'thumb' | 'detail';
  className?: string;
}

export function ExerciseMedia({
  exercise,
  variant = 'card',
  className = '',
}: ExerciseMediaProps) {
  const [imgError, setImgError] = useState(false);

  const hasPhoto = Boolean(exercise.imageUrl && exercise.imageUrl.trim().length > 0 && !imgError);
  const isDualPose = Boolean(exercise.isDualPosePhoto);

  if (!hasPhoto) {
    return (
      <div className={`w-full h-full bg-white ${className}`}>
        <ExercisePoseDiagram exercise={exercise} compact={variant === 'thumb'} />
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full bg-white flex items-center justify-center overflow-hidden ${
        variant === 'thumb' ? 'p-1' : 'p-2 sm:p-3'
      } ${className}`}
    >
      <img
        src={exercise.imageUrl}
        alt={
          isDualPose
            ? `${exercise.name} start and peak positions`
            : `${exercise.name} anatomical exercise guide`
        }
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
      />
    </div>
  );
}
