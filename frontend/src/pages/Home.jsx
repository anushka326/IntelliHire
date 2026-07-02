import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authService } from "../services/api";
import { 
  technologiesUsed, 
  howItWorksSteps, 
  securitySectionContent 
} from "../constants/landingContent";
import { navLinks } from "../constants/landingLinks";
import { landingStats } from "../constants/landingStats";

// Import landing sections
import Hero from "../components/landing/Hero";
import Features from "../components/landing/Features";
import Comparison from "../components/landing/Comparison";
import FAQ from "../components/landing/FAQ";
import Testimonials from "../components/landing/Testimonials";
import Footer from "../components/landing/Footer";

// Import UI elements
import Button from "../components/ui/Button";
import GlassPanel from "../components/ui/GlassPanel";
import GradientHeading from "../components/ui/GradientHeading";
import ScoreBadge from "../components/ui/ScoreBadge";
import { 
  ShieldCheck, 
  Users, 
  Percent,
  UserCheck
} from "lucide-react";

// Intersection Observer Lazy Load Wrapper
function LazySection({ children, id }) {
  const [inView, setInView] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px 100px 0px" }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} id={id} className="w-full scroll-mt-20">
      {inView ? children : <div className="h-24 w-full flex items-center justify-center bg-transparent" />}
    </div>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    setIsAuthenticated(authService.isAuthenticated());
    
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleCTA = () => {
    if (authService.isAuthenticated()) {
      navigate("/dashboard");
    } else {
      navigate("/login");
    }
  };

  const handleSignup = () => {
    navigate("/signup");
  };

  return (
    <div className="min-h-screen bg-background text-text-primary relative font-sans">
      {/* Global Background Blobs */}
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1" />
        <div className="blob blob-2" />
        <div className="blob blob-3" />
      </div>

      {/* Sticky Navbar */}
      <nav 
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
          scrolled 
            ? "py-3 bg-background/80 border-b border-white/5 backdrop-blur-md shadow-lg" 
            : "py-5 bg-transparent"
        }`}
        aria-label="Global Navigation"
      >
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          {/* Logo & Tagline */}
          <div className="flex flex-col text-left">
            <Link to="/" className="flex items-center gap-2" aria-label="IntelliHire Home">
              <img src="/assets/logo.svg" alt="" className="h-7 w-7" aria-hidden="true" />
              <span className="text-xl font-bold tracking-tight text-white font-serif">IntelliHire</span>
            </Link>
            <span className="text-[9px] text-text-secondary font-medium tracking-wide mt-0.5 max-w-[200px] sm:max-w-none truncate" aria-hidden="true">
              Not Just Matching Skills, Discovering Potential.
            </span>
          </div>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center gap-6">
            {navLinks.map((link) => (
              <a 
                key={link.label}
                href={link.href}
                className="text-sm font-semibold text-text-secondary hover:text-white transition-colors"
              >
                {link.label}
              </a>
            ))}
          </div>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Button 
                onClick={() => navigate("/dashboard")} 
                size="sm"
                ariaLabel="Go to your Recruiter Dashboard"
              >
                Go to Dashboard
              </Button>
            ) : (
              <>
                <Button 
                  onClick={handleCTA} 
                  variant="secondary" 
                  size="sm"
                  ariaLabel="Login to the platform"
                >
                  Login
                </Button>
                <Button 
                  onClick={handleSignup} 
                  size="sm"
                  ariaLabel="Sign up for a new recruiter account"
                >
                  Sign Up
                </Button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <Hero onGetStarted={handleCTA} />


      {/* About Section */}
      <section id="intelligence" className="py-20 relative scroll-mt-20">
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <span className="text-xs font-extrabold tracking-widest text-primary-light uppercase">
              Semantic Resume Intelligence
            </span>
            <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Uncovering True Potential, Not Just Keyword Tags
            </GradientHeading>
            <p className="text-text-secondary text-base leading-relaxed">
              IntelliHire represents the next generation of recruitment screening. By combining deep semantic vector matching with structured career progression and active behavioral data, the platform extracts qualified candidate suitability indices offline without relying on costly external network lookups.
            </p>
            <div className="space-y-3">
              {[
                "Reduces manual resume screening by over 80%",
                "Built-in honeypots capture manipulated descriptions",
                "Explainable metrics provide transparent recommendations"
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-3 text-sm text-white">
                  <ShieldCheck className="h-5 w-5 text-success shrink-0" aria-hidden="true" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-accent/5 rounded-3xl border border-white/5 -z-10" />
            <GlassPanel className="p-8 border-white/5 space-y-6">
              <h3 className="text-lg font-bold text-white">Matching Formula Breakdown</h3>
              <div className="space-y-3.5">
                {[
                  { label: "Semantic Embeddings Match", weight: "40%" },
                  { label: "Verified Skills Relevance", weight: "20%" },
                  { label: "Experience sweetspot (5-9 Yrs)", weight: "15%" },
                  { label: "Career Progression & Stability", weight: "10%" },
                  { label: "Platform completeness & activity", weight: "10%" },
                  { label: "Transferable Candidate Potential", weight: "5%" }
                ].map((item, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="flex justify-between text-xs font-semibold text-text-secondary">
                      <span>{item.label}</span>
                      <span className="text-secondary font-bold">{item.weight}</span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-primary to-secondary" 
                        style={{ width: item.weight }}
                        aria-label={`Weight distribution: ${item.weight}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </GlassPanel>
          </div>
        </div>
      </section>

      {/* Lazy Loaded Features Section */}
      <LazySection id="features">
        <Features />
      </LazySection>

      {/* How It Works Section */}
      <section id="how-it-works" className="py-20 border-t border-white/5 relative bg-black/5 scroll-mt-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
              How IntelliHire Works
            </GradientHeading>
            <p className="text-text-secondary text-base leading-relaxed">
              Our automated, offline semantic screening pipeline runs locally on your CPU in four simple steps.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative">
            {howItWorksSteps.map((step, idx) => (
              <div key={idx} className="relative group text-center md:text-left">
                <div className="text-5xl font-black text-white/10 mb-4 tracking-tighter">
                  {step.step}
                </div>
                <h3 className="text-base font-bold text-white mb-2">{step.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{step.description}</p>
                {idx < 3 && (
                  <div 
                    className="hidden md:block absolute top-6 -right-4 text-primary-light/30 font-extrabold text-lg select-none"
                    aria-hidden="true"
                  >
                    &rarr;
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Lazy Loaded Comparison Section */}
      <LazySection>
        <Comparison />
      </LazySection>

      {/* Statistics Highlights Section */}
      <section className="py-20 border-t border-white/5 relative">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-2 md:grid-cols-5 gap-8">
          {landingStats.map((stat, idx) => (
            <div key={idx} className="text-center p-4">
              <div className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight flex items-baseline justify-center">
                <span>{stat.value.toLocaleString()}</span>
                <span className="text-primary-light ml-0.5">{stat.suffix}</span>
              </div>
              <div className="text-sm font-semibold text-text-secondary mt-2 truncate">{stat.label}</div>
              <div className="text-[10px] text-text-secondary/60 mt-1">{stat.desc}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Screenshots Section (Reused actual dashboard UI components dynamically) */}
      <section className="py-20 border-t border-white/5 bg-black/5 relative">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
              Recruiter Platform Preview
            </GradientHeading>
            <p className="text-text-secondary text-base leading-relaxed">
              Explore dynamic component blocks built directly from our actual recruiter dashboard templates.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Visual Previews 1: Matched Candidate List */}
            <GlassPanel className="p-6 border-white/5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Shortlist Matcher</h4>
                  <span className="text-[9px] bg-primary/25 border border-primary/20 text-secondary px-2 py-0.5 rounded font-bold uppercase">Dynamic preview</span>
                </div>
                <div className="space-y-3">
                  {[
                    { name: "John Doe (Anonymized)", title: "Lead AI Engineer", score: 0.94 },
                    { name: "Jane Smith (Anonymized)", title: "Senior Python Developer", score: 0.82 },
                    { name: "Bob Johnson (Anonymized)", title: "NLP Specialist", score: 0.65 }
                  ].map((cand, idx) => (
                    <div key={idx} className="p-3 bg-white/2 border border-white/5 rounded-xl flex justify-between items-center text-xs">
                      <div>
                        <div className="font-bold text-white">{cand.name}</div>
                        <div className="text-text-secondary mt-0.5 text-[10px]">{cand.title}</div>
                      </div>
                      <ScoreBadge score={cand.score} />
                    </div>
                  ))}
                </div>
              </div>
            </GlassPanel>

            {/* Visual Previews 2: Candidate Score Details Card */}
            <GlassPanel className="p-6 border-white/5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">AI Profile Analysis</h4>
                  <span className="text-[9px] bg-primary/25 border border-primary/20 text-secondary px-2 py-0.5 rounded font-bold uppercase">Dynamic preview</span>
                </div>
                <div className="p-4 bg-white/2 border border-white/5 rounded-xl space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 bg-primary/10 border border-primary/20 rounded-xl text-primary-light">
                      <UserCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h5 className="font-bold text-white text-sm">Transferable Potential Match</h5>
                      <p className="text-[10px] text-text-secondary mt-0.5">Calculated by local potential heuristics</p>
                    </div>
                  </div>
                  <p className="text-xs text-text-secondary leading-relaxed">
                    "Candidate shows learning velocity: transitioned from Python Backend to NLP models within 12 months, demonstrating 95% proficiency progression rate."
                  </p>
                  <div className="flex gap-2">
                    <span className="px-2 py-0.5 bg-success/15 border border-success/20 rounded text-[9px] font-bold text-success">Verified Skills</span>
                    <span className="px-2 py-0.5 bg-secondary/15 border border-secondary/20 rounded text-[9px] font-bold text-secondary">Expert Tier</span>
                  </div>
                </div>
              </div>
            </GlassPanel>

            {/* Visual Previews 3: Platform KPI Widgets */}
            <GlassPanel className="p-6 border-white/5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">Analytics Widget</h4>
                  <span className="text-[9px] bg-primary/25 border border-primary/20 text-secondary px-2 py-0.5 rounded font-bold uppercase">Dynamic preview</span>
                </div>
                <div className="space-y-3.5">
                  <div className="flex justify-between items-center p-3 bg-white/2 border border-white/5 rounded-xl">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-text-secondary">Total Processed Pool</div>
                      <div className="text-2xl font-bold text-white mt-1">100,000</div>
                    </div>
                    <Users className="h-5 w-5 text-secondary" />
                  </div>
                  <div className="flex justify-between items-center p-3 bg-white/2 border border-white/5 rounded-xl">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-text-secondary">Match Score average</div>
                      <div className="text-2xl font-bold text-white mt-1">76.5%</div>
                    </div>
                    <Percent className="h-5 w-5 text-success" />
                  </div>
                </div>
              </div>
            </GlassPanel>

          </div>
        </div>
      </section>

      {/* Security Section */}
      <section id="security" className="py-20 border-t border-white/5 relative scroll-mt-20">
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
            <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
              {securitySectionContent.title}
            </GradientHeading>
            <p className="text-text-secondary text-base leading-relaxed">
              {securitySectionContent.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {securitySectionContent.features.map((feat) => (
              <GlassPanel key={feat.title} className="p-6 border-white/5 h-full">
                <h3 className="text-base font-bold text-white mb-2">{feat.title}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">{feat.desc}</p>
              </GlassPanel>
            ))}
          </div>
        </div>
      </section>

      {/* Lazy Loaded Testimonials Carousel */}
      <LazySection>
        <Testimonials />
      </LazySection>

      {/* Lazy Loaded FAQ Accordion */}
      <LazySection id="faq">
        <FAQ />
      </LazySection>

      {/* CTA Section */}
      <section className="py-24 border-t border-white/5 bg-gradient-to-b from-transparent to-primary/10 relative text-center">
        <div className="max-w-4xl mx-auto px-6 space-y-6">
          <GradientHeading tag="h2" className="text-4xl sm:text-5xl font-extrabold leading-tight">
            Ready to Transform Your Hiring?
          </GradientHeading>
          <p className="text-text-secondary text-base leading-relaxed max-w-lg mx-auto">
            Experience semantic search indexing, automated ranking explanations, and candidate potential metrics in a single interface.
          </p>
          <div className="flex justify-center gap-4 pt-2">
            {isAuthenticated ? (
              <Button onClick={() => navigate("/dashboard")} size="lg" aria-label="Go directly to dashboard">
                Enter Platform Dashboard
              </Button>
            ) : (
              <>
                <Button onClick={handleSignup} size="lg" aria-label="Create a new account">
                  Create Free Account
                </Button>
                <Button onClick={handleCTA} variant="secondary" size="lg" aria-label="Log in to your account">
                  Sign In
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Monochromatic Trust Section */}
      <section className="py-12 border-t border-white/5 bg-black/10 select-none">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-8">
            <h3 className="text-xs font-bold uppercase tracking-widest text-text-secondary">
              Core Engineered Technologies
            </h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6 items-start text-center">
            {technologiesUsed.map((tech) => (
              <div 
                key={tech.name}
                className="p-4 rounded-xl border border-white/5 bg-white/2 hover:border-primary/20 transition-all duration-300"
              >
                <div className="text-sm font-bold text-white mb-1.5">{tech.name}</div>
                <div className="text-[10px] text-text-secondary leading-tight">{tech.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
}
