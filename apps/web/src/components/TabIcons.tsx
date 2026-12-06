import React from 'react';

interface TabIconProps {
  active?: boolean;
  size?: number;
}

// Authentic Apple SF-Symbol pattern: refined stroke when inactive -> crisp solid filled glyph when active
export const IconPractice: React.FC<TabIconProps> = ({ active = false, size = 21 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <rect x="3" y="3" width="8.2" height="8.2" rx="2.6" />
      <rect x="12.8" y="3" width="8.2" height="8.2" rx="2.6" />
      <rect x="3" y="12.8" width="8.2" height="8.2" rx="2.6" />
      <rect x="12.8" y="12.8" width="8.2" height="8.2" rx="4.1" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="3.5" width="7.2" height="7.2" rx="2.1" />
      <rect x="13.3" y="3.5" width="7.2" height="7.2" rx="2.1" />
      <rect x="3.5" y="13.3" width="7.2" height="7.2" rx="2.1" />
      <circle cx="16.9" cy="16.9" r="3.6" />
    </svg>
  );

export const IconFocus: React.FC<TabIconProps> = ({ active = false, size = 21 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2.75a9.25 9.25 0 1 0 9.25 9.25A9.26 9.26 0 0 0 12 2.75Zm.9 9.5a.9.9 0 0 1-.26.64l-2.65 2.65a.9.9 0 1 1-1.27-1.27l2.38-2.38V7.1a.9.9 0 1 1 1.8 0v5.15Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.6" />
      <path d="M12 7.4v4.9l3.1 2.1" />
    </svg>
  );

export const IconReview: React.FC<TabIconProps> = ({ active = false, size = 21 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M6.4 3h11.2A2.4 2.4 0 0 1 20 5.4v13.2a2.4 2.4 0 0 1-2.4 2.4H6.4A2.4 2.4 0 0 1 4 18.6V5.4A2.4 2.4 0 0 1 6.4 3Zm2.1 10.6a1 1 0 0 0-1 1v2a1 1 0 1 0 2 0v-2a1 1 0 0 0-1-1Zm3.5-3.1a1 1 0 0 0-1 1v5.1a1 1 0 1 0 2 0v-5.1a1 1 0 0 0-1-1Zm3.5-3.2a1 1 0 0 0-1 1v8.3a1 1 0 1 0 2 0V8.3a1 1 0 0 0-1-1Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="3.5" width="16" height="17" rx="3" />
      <path d="M8.5 16.5v-2.8M12 16.5v-5.4M15.5 16.5V8.6" />
    </svg>
  );

export const IconPlan: React.FC<TabIconProps> = ({ active = false, size = 21 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M7.5 2.5a1 1 0 0 1 1 1V4h7v-.5a1 1 0 1 1 2 0V4h.7A2.8 2.8 0 0 1 21 6.8v11.4A2.8 2.8 0 0 1 18.2 21H5.8A2.8 2.8 0 0 1 3 18.2V6.8A2.8 2.8 0 0 1 5.8 4h.7v-.5a1 1 0 0 1 1-1Zm8.6 8.6a1 1 0 0 0-1.4-1.4L10.8 13.6l-1.5-1.5a1 1 0 0 0-1.4 1.4l2.2 2.2a1 1 0 0 0 1.4 0l4.6-4.6Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3.5" y="4.5" width="17" height="16" rx="3" />
      <path d="M8 3v3M16 3v3M8.5 13l2.2 2.2 4.8-4.8" />
    </svg>
  );

export const IconProfile: React.FC<TabIconProps> = ({ active = false, size = 21 }) =>
  active ? (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="8.1" r="4.1" />
      <path d="M4.6 19.3c0-3.2 3.3-5.3 7.4-5.3s7.4 2.1 7.4 5.3a1.5 1.5 0 0 1-1.5 1.5H6.1a1.5 1.5 0 0 1-1.5-1.5Z" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8.2" r="3.7" />
      <path d="M5.2 19.6c.4-3 3.2-4.8 6.8-4.8s6.4 1.8 6.8 4.8" />
    </svg>
  );
