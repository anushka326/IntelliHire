import React from "react";
import { featuresContent } from "../../constants/landingContent";
import GlassPanel from "../ui/GlassPanel";
import GradientHeading from "../ui/GradientHeading";
import * as LucideIcons from "lucide-react";

export default function Features() {
  return (
    <section className="py-20 border-t border-white/5 relative">
      <div className="max-w-7xl mx-auto px-6">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
            Platform Core Features
          </GradientHeading>
          <p className="text-text-secondary text-base leading-relaxed">
            IntelliHire brings enterprise-grade AI matching, compliance audits, and recruiter tools into a single, unified workflow.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {featuresContent.map((feat) => {
            // Dynamically resolve lucide icons
            const IconComponent = LucideIcons[feat.icon] || LucideIcons.HelpCircle;
            
            return (
              <GlassPanel 
                key={feat.title} 
                hover 
                className="p-6 flex flex-col justify-between h-full border-white/5"
              >
                <div className="space-y-4">
                  <div className="p-3 bg-primary/10 border border-primary/20 text-primary-light rounded-xl w-fit">
                    <IconComponent className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <h3 className="text-lg font-bold text-white">{feat.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{feat.description}</p>
                </div>
              </GlassPanel>
            );
          })}
        </div>

      </div>
    </section>
  );
}
