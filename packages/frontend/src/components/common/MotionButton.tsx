import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface MotionButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: React.ReactNode;
  iconPosition?: 'left' | 'right';
  className?: string;
  disabled?: boolean;
  type?: 'button' | 'submit' | 'reset';
  'aria-label'?: string;
}

export const MotionButton: React.FC<MotionButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  iconPosition = 'left',
  className = '',
  disabled = false,
  type = 'button',
  ...rest
}) => {
  const variantClass = `btn-${variant}`;
  const sizeClass = size === 'md' ? '' : `btn-${size}`;
  const isDisabled = disabled || loading;

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      className={`btn ${variantClass} ${sizeClass} ${loading ? 'loading' : ''} ${className}`.trim()}
      whileHover={!isDisabled ? { y: -1.5, scale: 1.01 } : undefined}
      whileTap={!isDisabled ? { scale: 0.98 } : undefined}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      {...rest}
    >
      {loading ? (
        <span className="btn-spinner-wrapper" aria-hidden="true">
          <Loader2 size={size === 'sm' ? 13 : 16} className="btn-spinner animate-spin" />
          <span className="btn-loading-text">{children}</span>
        </span>
      ) : (
        <>
          {icon && iconPosition === 'left' && (
            <span className="btn-icon btn-icon-left" aria-hidden="true">
              {icon}
            </span>
          )}
          {children && <span className="btn-text">{children}</span>}
          {icon && iconPosition === 'right' && (
            <span className="btn-icon btn-icon-right btn-arrow-icon" aria-hidden="true">
              {icon}
            </span>
          )}
        </>
      )}
    </motion.button>
  );
};

