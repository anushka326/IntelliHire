import React, { useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { testimonialsContent } from "../../constants/landingTestimonials";
import GlassPanel from "../ui/GlassPanel";
import GradientHeading from "../ui/GradientHeading";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";

export default function Testimonials() {
  const shouldReduceMotion = useReducedMotion();
  const [currentIdx, setCurrentIdx] = useState(0);
  const items = testimonialsContent.testimonials;

  const nextSlide = () => {
    setCurrentIdx((prev) => (prev + 1) % items.length);
  };

  const prevSlide = () => {
    setCurrentIdx((prev) => (prev - 1 + items.length) % items.length);
  };

  return (
    <section id="testimonials" className="py-20 border-t border-white/5 bg-black/5 relative">
      <div className="max-w-4xl mx-auto px-6">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
            {testimonialsContent.sectionTitle}
          </GradientHeading>
          <span className="inline-block text-xs font-semibold text-danger bg-danger/10 border border-danger/20 px-3 py-1 rounded-full uppercase tracking-wider">
            {testimonialsContent.sectionDisclaimer}
          </span>
        </div>

        {/* Carousel Container */}
        <div className="relative flex items-center justify-center min-h-[300px]">
          
          {/* Navigation Buttons */}
          <button
            onClick={prevSlide}
            className="absolute left-0 lg:-left-16 p-2 rounded-full border border-white/5 bg-surface/50 text-text-secondary hover:text-white hover:bg-surface focus:outline-none focus:ring-2 focus:ring-primary z-20"
            aria-label="Previous testimonial"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
          
          <button
            onClick={nextSlide}
            className="absolute right-0 lg:-right-16 p-2 rounded-full border border-white/5 bg-surface/50 text-text-secondary hover:text-white hover:bg-surface focus:outline-none focus:ring-2 focus:ring-primary z-20"
            aria-label="Next testimonial"
          >
            <ChevronRight className="h-6 w-6" />
          </button>

          {/* Active Testimonial Card */}
          <div className="w-full max-w-2xl px-12 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentIdx}
                initial={{ opacity: 0, x: shouldReduceMotion ? 0 : 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: shouldReduceMotion ? 0 : -40 }}
                transition={{ duration: 0.3 }}
              >
                <GlassPanel className="p-8 border-white/5 flex flex-col justify-between h-full relative">
                  
                  {/* Star Rating */}
                  <div className="flex gap-1 mb-6 text-warning">
                    {[...Array(items[currentIdx].rating)].map((_, i) => (
                      <Star key={i} className="h-5 w-5 fill-current" aria-hidden="true" />
                    ))}
                  </div>

                  {/* Review Text */}
                  <p className="text-lg text-text-primary italic leading-relaxed mb-8">
                    "{items[currentIdx].review}"
                  </p>

                  {/* User Profile */}
                  <div className="flex items-center gap-4 border-t border-white/5 pt-6">
                    <img 
                      src={items[currentIdx].avatar} 
                      alt="" 
                      className="w-12 h-12 rounded-full object-cover border border-white/10"
                      aria-hidden="true"
                    />
                    <div>
                      <h4 className="font-bold text-white text-base">
                        {items[currentIdx].name}
                      </h4>
                      <p className="text-xs text-text-secondary">
                        {items[currentIdx].role} • <span className="text-primary-light font-semibold">{items[currentIdx].company}</span>
                      </p>
                    </div>
                  </div>

                </GlassPanel>
              </motion.div>
            </AnimatePresence>
          </div>

        </div>

        {/* Carousel Indicators */}
        <div className="flex justify-center gap-2.5 mt-8">
          {items.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIdx(i)}
              className={`w-2.5 h-2.5 rounded-full transition-all ${currentIdx === i ? "bg-primary-light w-6" : "bg-white/20 hover:bg-white/40"}`}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={currentIdx === i ? "true" : "false"}
            />
          ))}
        </div>

      </div>
    </section>
  );
}
