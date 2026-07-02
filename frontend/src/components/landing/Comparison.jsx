import React from "react";
import { comparisonData } from "../../constants/landingContent";
import GlassPanel from "../ui/GlassPanel";
import GradientHeading from "../ui/GradientHeading";
import { Check, X } from "lucide-react";

export default function Comparison() {
  return (
    <section id="comparison" className="py-20 border-t border-white/5 relative bg-black/10">
      <div className="max-w-5xl mx-auto px-6">
        
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-16 space-y-4">
          <GradientHeading tag="h2" className="text-3xl sm:text-4xl font-extrabold">
            {comparisonData.title}
          </GradientHeading>
          <p className="text-text-secondary text-base leading-relaxed">
            See how IntelliHire replaces legacy keyword queries with semantic comprehension and built-in fraud prevention.
          </p>
        </div>

        {/* Table layout */}
        <GlassPanel className="overflow-hidden border-white/5">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-white/5">
                  <th className="py-4 px-6 text-sm font-bold text-white uppercase tracking-wider">
                    {comparisonData.headers[0]}
                  </th>
                  <th className="py-4 px-6 text-sm font-bold text-text-secondary uppercase tracking-wider">
                    {comparisonData.headers[1]}
                  </th>
                  <th className="py-4 px-6 text-sm font-bold text-primary-light uppercase tracking-wider">
                    {comparisonData.headers[2]}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {comparisonData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-white/2 transition-colors">
                    <td className="py-4.5 px-6 font-semibold text-white">
                      {row.name}
                    </td>
                    <td className="py-4.5 px-6 text-text-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <X className="h-4 w-4 text-danger" aria-hidden="true" />
                        {row.traditional}
                      </span>
                    </td>
                    <td className="py-4.5 px-6 text-white font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="h-4 w-4 text-success" aria-hidden="true" />
                        {row.intellihire}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassPanel>

      </div>
    </section>
  );
}
