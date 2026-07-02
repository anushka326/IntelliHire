import React from "react";
import { motion } from "framer-motion";
import GlassPanel from "./GlassPanel";

export default function StatCard({ 
  label, 
  value, 
  change, 
  icon: Icon, 
  colorClass = "text-primary", 
  delay = 0,
  ...props 
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      {...props}
    >
      <GlassPanel className="p-6 relative overflow-hidden h-full">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-xs font-semibold uppercase text-text-secondary tracking-wider">{label}</p>
            <h3 className="text-3xl font-bold text-white mt-2">{value}</h3>
          </div>
          {Icon && (
            <div className={`p-3 bg-white/5 border border-white/10 rounded-xl ${colorClass}`}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>
        {change && (
          <div className="text-xs text-text-secondary mt-4 flex items-center gap-1">
            {change}
          </div>
        )}
      </GlassPanel>
    </motion.div>
  );
}
