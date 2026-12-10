import React, { useEffect, useState } from 'react';
import '../styles/launch-screen.css';

interface LaunchScreenProps {
  onFinish: () => void;
}

const SESSION_SPLASH_KEY = 'xiaoan_splash_seen_v1';

export const LaunchScreen: React.FC<LaunchScreenProps> = ({ onFinish }) => {
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const alreadySeen = (() => {
      try {
        return sessionStorage.getItem(SESSION_SPLASH_KEY) === '1';
      } catch {
        return false;
      }
    })();
    if (alreadySeen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onFinish();
      return;
    }
    try {
      sessionStorage.setItem(SESSION_SPLASH_KEY, '1');
    } catch {
      // ignore storage errors
    }
    const exitTimer = window.setTimeout(() => setLeaving(true), 480);
    const doneTimer = window.setTimeout(onFinish, 720);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onFinish]);

  return (
    <div
      className={`launch-screen ${leaving ? 'launch-screen--leaving' : ''}`}
      onClick={onFinish}
    >
      <div className="launch-screen__content" role="status" aria-label="小岸正在启动">
        <div className="launch-screen__mark">
          <span className="launch-screen__ripple" />
          <img src="./favicon.png" alt="小岸" width="88" height="88" />
        </div>
        <h1>小岸</h1>
        <p>你的日常备考助手</p>
        <div className="launch-screen__progress"><span /></div>
      </div>
    </div>
  );
};
