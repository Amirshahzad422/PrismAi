import React from 'react';

interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular' | 'rounded';
  width?: string | number;
  height?: string | number;
  lines?: number;
}

const Skeleton: React.FC<SkeletonProps> = ({ 
  className = '', 
  variant = 'text',
  width,
  height,
  lines = 1
}) => {
  const baseClasses = 'animate-pulse bg-gray-200 dark:bg-gray-700';
  
  const variantClasses = {
    text: 'rounded',
    circular: 'rounded-full',
    rectangular: '',
    rounded: 'rounded-lg'
  };

  const style: React.CSSProperties = {};
  if (width) style.width = typeof width === 'number' ? `${width}px` : width;
  if (height) style.height = typeof height === 'number' ? `${height}px` : height;

  if (variant === 'text' && lines > 1) {
    return (
      <div className={className}>
        {Array.from({ length: lines }, (_, index) => (
          <div
            key={index}
            className={`${baseClasses} ${variantClasses[variant]} mb-2 last:mb-0`}
            style={{
              ...style,
              height: '1rem',
              width: index === lines - 1 ? '75%' : '100%'
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      style={style}
    />
  );
};

export const MessageSkeleton: React.FC = () => {
  return (
    <div className="py-6 bg-gray-50 dark:bg-gray-800">
      <div className="max-w-4xl mx-auto px-4">
        <div className="flex gap-4 md:gap-6">
          {/* Avatar skeleton */}
          <div className="flex-shrink-0">
            <Skeleton variant="circular" width={32} height={32} />
          </div>
          
          {/* Content skeleton */}
          <div className="flex-1 space-y-2">
            <Skeleton width={80} height={20} />
            <div className="space-y-2">
              <Skeleton lines={3} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ConversationSkeleton: React.FC = () => {
  return (
    <div className="flex flex-col gap-2 pb-2 text-gray-100 text-sm">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex py-3 px-3 items-center gap-3 rounded-md">
          <Skeleton variant="circular" width={16} height={16} className="flex-shrink-0" />
          <div className="flex-1">
            <Skeleton width="100%" height={16} />
          </div>
        </div>
      ))}
    </div>
  );
};

export const SearchSkeleton: React.FC = () => {
  return (
    <div className="mb-4 max-h-60 overflow-y-auto">
      <div className="text-xs text-gray-400 mb-2 px-3">
        <Skeleton width={120} height={12} />
      </div>
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="p-3 mb-1">
          <Skeleton width="80%" height={14} className="mb-2" />
          <Skeleton lines={2} />
        </div>
      ))}
    </div>
  );
};

export default Skeleton;
