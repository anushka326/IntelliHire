import React from "react";

export default function Card({ 
  children, 
  className = "", 
  header, 
  footer, 
  actions,
  ...props 
}) {
  return (
    <div 
      className={`bg-surface border border-white/5 rounded-2xl overflow-hidden ${className}`}
      {...props}
    >
      {(header || actions) && (
        <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center">
          {header && <div className="font-bold text-white text-lg">{header}</div>}
          {actions && <div className="flex gap-2">{actions}</div>}
        </div>
      )}
      
      <div className="p-6">
        {children}
      </div>
      
      {footer && (
        <div className="px-6 py-4 bg-black/10 border-t border-white/5 text-xs text-text-secondary">
          {footer}
        </div>
      )}
    </div>
  );
}
