import React from 'react';
import { ChevronLeft } from 'lucide-react';

interface SubpageNavProps {
  backLabel: string;
  title: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
}

/**
 * 学科子页与模块详情页统一顶部导航栏。
 */
export const SubpageNav: React.FC<SubpageNavProps> = ({ backLabel, title, onBack, rightSlot }) => (
  <div className="ios-nav-bar subject-nav">
    <button type="button" className="ios-back-btn" onClick={onBack}>
      <ChevronLeft size={20} /> {backLabel}
    </button>
    <span className="subject-nav__title">{title}</span>
    {rightSlot ?? <span />}
  </div>
);
