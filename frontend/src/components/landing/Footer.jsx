import React from "react";
import { footerLinks, supportEmail } from "../../constants/landingLinks";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-black/30 border-t border-white/5 pt-16 pb-8 relative z-10">
      <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 mb-12">
        
        {/* Left Column: Brand details */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <img src="/assets/logo.svg" alt="IntelliHire logo" className="h-8 w-8" />
            <span className="text-xl font-bold tracking-tight text-white font-serif">IntelliHire</span>
          </div>
          <p className="text-sm text-text-secondary max-w-sm">
            Not Just Matching Skills, Discovering Potential.
          </p>
          <div className="text-xs text-text-secondary pt-2">
            <span className="font-semibold text-white">Support:</span>{" "}
            <a href={`mailto:${supportEmail}`} className="text-primary-light hover:underline">
              {supportEmail}
            </a>
          </div>
        </div>

        {/* Links Column 1: Platform */}
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Platform</h4>
          <ul className="space-y-2 text-sm text-text-secondary">
            {footerLinks.platform.map((link) => (
              <li key={link.label}>
                <a href={link.href} className="hover:text-white transition-colors">{link.label}</a>
              </li>
            ))}
          </ul>
        </div>

        {/* Links Column 2: Resources */}
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Resources</h4>
          <ul className="space-y-2 text-sm text-text-secondary">
            {footerLinks.resources.map((link) => (
              <li key={link.label}>
                <a href={link.href} className="hover:text-white transition-colors">{link.label}</a>
              </li>
            ))}
          </ul>
        </div>

        {/* Links Column 3: Legal & Company */}
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-4">Company</h4>
          <ul className="space-y-2 text-sm text-text-secondary">
            {footerLinks.company.map((link) => (
              <li key={link.label}>
                <a href={link.href} className="hover:text-white transition-colors">{link.label}</a>
              </li>
            ))}
          </ul>
        </div>

      </div>

      {/* Bottom Bar */}
      <div className="max-w-7xl mx-auto px-6 border-t border-white/5 pt-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-text-secondary">
        <div>
          &copy; {currentYear} IntelliHire. All rights reserved.
        </div>
        <div className="flex items-center gap-1">
          <span>Built with ❤️ using React • FastAPI • MongoDB</span>
        </div>
      </div>
    </footer>
  );
}
