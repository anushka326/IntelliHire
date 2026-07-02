import React from "react";

export default function GradientHeading({ 
  children, 
  className = "", 
  tag: Tag = "h1", 
  variant = "primary" 
}) {
  const gradientClass = variant === "secondary" ? "text-gradient-secondary" : "text-gradient-primary";
  return (
    <Tag className={`font-extrabold tracking-tight ${gradientClass} ${className}`}>
      {children}
    </Tag>
  );
}
