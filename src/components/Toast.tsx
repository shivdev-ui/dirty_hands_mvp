import React from 'react';

interface ToastProps {
  message: string | null;
}

export const Toast: React.FC<ToastProps> = ({ message }) => {
  return (
    <div id="toast" className={`toast ${message ? 'show' : ''}`}>
      <span className="kpi-dot emerald"></span>
      <span id="toast-msg">{message || ''}</span>
    </div>
  );
};
