import React from "react";
import { AlertCircle } from "lucide-react";
import Button from "./Button";

export default function ErrorState({ 
  title = "Something went wrong", 
  message = "An error occurred while loading this section.", 
  onRetry, 
  icon: Icon = AlertCircle 
}) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center glass-panel border-white/5 rounded-2xl max-w-lg mx-auto">
      <div className="p-3.5 bg-danger/10 border border-danger/20 rounded-2xl text-danger mb-4">
        <Icon className="h-8 w-8" aria-hidden="true" />
      </div>
      <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
      <p className="text-sm text-text-secondary max-w-sm mb-6 leading-relaxed">{message}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary" size="sm" aria-label="Retry loading data">
          Try Again
        </Button>
      )}
    </div>
  );
}
