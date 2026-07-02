import React from "react";

export default function Button({
  children,
  onClick,
  type = "button",
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  ariaLabel,
  ...props
}) {
  const baseStyle = "inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-background active:scale-95";
  
  const variants = {
    primary: "bg-gradient-to-r from-primary to-accent text-white hover:brightness-110 shadow-lg hover:shadow-glow/20 disabled:from-gray-700 disabled:to-gray-800 disabled:text-gray-500 disabled:cursor-not-allowed disabled:active:scale-100",
    secondary: "border border-primary-light/20 bg-primary/10 text-primary-light hover:bg-primary/20 disabled:bg-gray-800/50 disabled:border-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed disabled:active:scale-100",
    danger: "bg-danger text-white hover:bg-danger/80 disabled:bg-gray-800 disabled:text-gray-600 disabled:cursor-not-allowed disabled:active:scale-100"
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3 text-base"
  };

  const isBtnDisabled = disabled || loading;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isBtnDisabled}
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      aria-label={ariaLabel}
      aria-disabled={isBtnDisabled}
      {...props}
    >
      {loading ? (
        <>
          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" aria-hidden="true"></span>
          <span>Loading...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
