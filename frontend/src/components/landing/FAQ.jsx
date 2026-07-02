import React, { useState } from "react";
import { faqList } from "../../constants/landingContent";
import GlassPanel from "../ui/GlassPanel";
import GradientHeading from "../ui/GradientHeading";
import { ChevronDown } from "lucide-react";

export default function FAQ() {
  const [activeIdx, setActiveIdx] = useState(null);

  const toggleFaq = (idx) => {
    setActiveIdx((prev) => (prev === idx ? null : idx));
  };

  return (
    <section className="py-20 border-t border-white/5 relative">
      <div className="max-w-4xl mx-auto px-6">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
            Frequently Asked Questions
          </GradientHeading>
          <p className="text-text-secondary text-base leading-relaxed">
            Quick answers to help you understand candidate vectors, data security, and ranking mechanics.
          </p>
        </div>

        {/* Accordion List */}
        <div className="space-y-4">
          {faqList.map((faq, idx) => {
            const isOpen = activeIdx === idx;
            
            return (
              <GlassPanel 
                key={idx}
                className="overflow-hidden border-white/5"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full px-6 py-5 flex justify-between items-center text-left hover:bg-white/2 transition-colors focus:outline-none focus:bg-white/5"
                  aria-expanded={isOpen}
                  aria-controls={`faq-answer-${idx}`}
                  id={`faq-btn-${idx}`}
                >
                  <span className="font-bold text-white text-base pr-4">
                    {faq.question}
                  </span>
                  <ChevronDown 
                    className={`h-5 w-5 text-text-secondary transition-transform duration-300 shrink-0 ${isOpen ? "rotate-180 text-primary-light" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                
                <div
                  id={`faq-answer-${idx}`}
                  role="region"
                  aria-labelledby={`faq-btn-${idx}`}
                  className={`transition-all duration-300 ease-in-out overflow-hidden ${
                    isOpen ? "max-h-[500px] border-t border-white/5 opacity-100" : "max-h-0 opacity-0"
                  }`}
                >
                  <p className="px-6 py-5 text-sm text-text-secondary leading-relaxed bg-black/10">
                    {faq.answer}
                  </p>
                </div>
              </GlassPanel>
            );
          })}
        </div>

      </div>
    </section>
  );
}
