import React, { useEffect, useState } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

export interface AnimatedCounterProps {
  value: number;
  duration?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}

export const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  duration = 0.8,
  className = '',
  prefix = '',
  suffix = ''
}) => {
  const spring = useSpring(value, {
    mass: 0.8,
    stiffness: 85,
    damping: 18,
    duration: duration * 1000
  });

  const display = useTransform(spring, (current) => {
    return Math.round(current).toLocaleString();
  });

  const [displayValue, setDisplayValue] = useState<string>(value.toLocaleString());

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    const unsubscribe = display.on('change', (latest) => {
      setDisplayValue(latest);
    });
    return () => unsubscribe();
  }, [display]);

  return (
    <motion.span className={className}>
      {prefix}
      {displayValue}
      {suffix}
    </motion.span>
  );
};

