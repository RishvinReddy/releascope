import React from 'react';

export interface LoadingSkeletonProps {
  rows?: number;
  height?: string;
  width?: string;
  className?: string;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  rows = 1,
  height = '20px',
  width = '100%',
  className = ''
}) => {
  return (
    <div className={`skeleton-container ${className}`} aria-busy="true" aria-label="Loading content...">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="skeleton-bar"
          style={{ height, width, marginBottom: rows > 1 ? '8px' : '0' }}
        />
      ))}
    </div>
  );
};
