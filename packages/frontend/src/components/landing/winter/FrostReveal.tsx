import React from 'react';
import { motion } from 'framer-motion';

export interface FrostRevealProps {
  children: React.ReactNode;
  delay?: number;
}

export const FrostReveal: React.FC<FrostRevealProps> = ({ children, delay = 0 }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 22, scale: 0.992 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.06 }}
      transition={{ duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
};
