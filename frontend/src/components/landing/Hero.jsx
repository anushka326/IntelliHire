import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { heroContent } from "../../constants/landingContent";
import Button from "../ui/Button";
import { Sparkles, Brain, CheckCircle, ArrowRight } from "lucide-react";

export default function Hero({ onGetStarted }) {
  const shouldReduceMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);

  // Cycle active step in mock visual for the interactive AI workflow representation
  useEffect(() => {
    if (shouldReduceMotion) return;
    const interval = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % 3);
    }, 4000);
    return () => clearInterval(interval);
  }, [shouldReduceMotion]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.15 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: shouldReduceMotion ? 0 : 25 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
  };

  return (
    <section className="relative min-h-[90vh] flex items-center justify-center pt-24 pb-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-6 w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center relative z-10">
        
        {/* Left: Text & CTAs */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="lg:col-span-7 text-left space-y-6"
        >
          <motion.span 
            variants={itemVariants}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/20 bg-primary/5 text-xs font-bold text-secondary tracking-wider uppercase"
          >
            <Sparkles className="h-3 w-3" /> {heroContent.badge}
          </motion.span>
          
          <motion.h1 
            variants={itemVariants}
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-tight"
          >
            {heroContent.titlePart1}{" "}
            <span className="text-gradient-primary block sm:inline">{heroContent.titlePart2}</span>
          </motion.h1>
          
          <motion.p 
            variants={itemVariants}
            className="text-lg text-text-secondary leading-relaxed max-w-2xl"
          >
            {heroContent.subtitle}
          </motion.p>
          
          <motion.div 
            variants={itemVariants}
            className="flex flex-wrap gap-4 pt-2"
          >
            <Button onClick={onGetStarted} size="lg" aria-label="Access the platform">
              {heroContent.ctaPrimary} <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button onClick={onGetStarted} variant="secondary" size="lg" aria-label="Explore platform dashboard features">
              {heroContent.ctaSecondary}
            </Button>
          </motion.div>
          
          {/* Trust Highlights */}
          <motion.div 
            variants={itemVariants}
            className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-6 border-t border-white/5"
          >
            {heroContent.highlights.map((h, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-text-secondary">
                <CheckCircle className="h-4 w-4 text-success" />
                <span>{h}</span>
              </div>
            ))}
          </motion.div>
        </motion.div>

        {/* Right: Framer Motion AI Matching Flow Visual */}
        <div className="lg:col-span-5 relative w-full h-[400px] lg:h-[450px] flex items-center justify-center">
          <div className="absolute inset-0 bg-gradient-to-tr from-primary/10 to-accent/5 rounded-3xl border border-white/5 backdrop-blur-sm -z-10" />
          
          {/* Dotted Connection Path */}
          {!shouldReduceMotion && (
            <svg className="absolute w-full h-full pointer-events-none" xmlns="http://www.w3.org/2000/svg">
              <path 
                d="M 100,100 Q 200,200 300,100" 
                fill="none" 
                stroke="rgba(255,255,255,0.06)" 
                strokeWidth="2" 
                strokeDasharray="6,6"
              />
              <path 
                d="M 100,300 Q 200,200 300,300" 
                fill="none" 
                stroke="rgba(255,255,255,0.06)" 
                strokeWidth="2" 
                strokeDasharray="6,6"
              />
            </svg>
          )}

          <div className="relative w-full px-6 flex flex-col gap-6 select-none">
            
            {/* Step 1: Job Description Input Visual */}
            <motion.div 
              animate={shouldReduceMotion ? {} : { 
                scale: activeStep === 0 ? 1.03 : 1,
                borderColor: activeStep === 0 ? "rgba(37, 99, 235, 0.4)" : "rgba(255,255,255,0.05)"
              }}
              className="glass-panel p-4 rounded-xl border flex items-center gap-3 transition-colors"
            >
              <div className="p-2 bg-primary/20 rounded-lg text-primary-light">
                <Brain className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-text-secondary">Role Profile</div>
                <div className="text-sm font-bold text-white truncate">Senior React Engineer</div>
              </div>
              <div className="text-[10px] bg-primary/15 border border-primary/20 text-secondary px-2 py-0.5 rounded font-bold uppercase">
                Active
              </div>
            </motion.div>

            {/* Step 2: Semantic Match Pulse Gauge */}
            <div className="flex items-center justify-center my-1">
              <motion.div 
                animate={shouldReduceMotion ? {} : {
                  scale: activeStep === 1 ? [1, 1.1, 1] : 1,
                  boxShadow: activeStep === 1 ? "0 0 25px rgba(99, 102, 241, 0.25)" : "0 0 0px transparent"
                }}
                className="w-16 h-16 rounded-full bg-gradient-to-tr from-primary to-accent flex items-center justify-center text-white border border-white/10 shadow-glow/30"
              >
                <Sparkles className="h-7 w-7" />
              </motion.div>
            </div>

            {/* Step 3: Match Results Cards */}
            <motion.div 
              animate={shouldReduceMotion ? {} : {
                scale: activeStep === 2 ? 1.03 : 1,
                borderColor: activeStep === 2 ? "rgba(16, 185, 129, 0.4)" : "rgba(255,255,255,0.05)"
              }}
              className="glass-panel p-4 rounded-xl border flex items-center gap-3 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-success/15 border border-success/30 flex items-center justify-center text-success font-bold text-xs">
                JD
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold text-white truncate">Jane Doe (Anonymized)</div>
                <div className="text-xs text-text-secondary truncate">Python • React • NLP expert</div>
              </div>
              <div className="text-xs font-bold text-success bg-success/10 border border-success/20 px-2 py-0.5 rounded-full">
                94% Match
              </div>
            </motion.div>

          </div>
        </div>

      </div>
    </section>
  );
}
