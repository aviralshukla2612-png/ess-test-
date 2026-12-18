"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  ShieldCheck,
  Home,
  User,
  Mail,
  Briefcase,
  CheckCircle2,
  Lock
} from "lucide-react";
import Logo from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import { useAssessment } from "@/context/AssessmentContext";

export default function CompletedPage() {
  const { resetAssessment, candidateInfo } = useAssessment();
  const [submissionData, setSubmissionData] = useState(null);
  const [submissionId, setSubmissionId] = useState("");

  useEffect(() => {
    // Generate unique corporate submission receipt
    const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
    setSubmissionId(`ESS-DEV-${randomHex}-PRO`);

    // Trigger celebratory confetti in sleek chrome and slate colors
    try {
      confetti({
        particleCount: 90,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#0F172A", "#334155", "#64748B", "#CBD5E1", "#10B981"]
      });
    } catch (err) {
      console.log(err);
    }

    if (typeof window !== "undefined") {
      const stored = sessionStorage.getItem("emperor_assessment_results");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          setSubmissionData(parsed);

          // Keep local backup for offline resilience
          try {
            const allRaw = localStorage.getItem("emperor_all_submissions");
            const allSubmissions = allRaw ? JSON.parse(allRaw) : [];
            const exists = allSubmissions.some(
              (s) =>
                s.id === parsed.id ||
                (s.candidateInfo?.email === parsed.candidateInfo?.email &&
                  s.startTime === parsed.startTime)
            );
            if (!exists) {
              allSubmissions.unshift(parsed);
              localStorage.setItem("emperor_all_submissions", JSON.stringify(allSubmissions));
            }
          } catch (e) {}
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, []);

  const candidate = submissionData?.candidateInfo || candidateInfo;

  return (
    <main className="min-h-screen bg-light-mesh flex items-center justify-center p-4 sm:p-6 lg:p-10 relative">
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#00000008_1px,transparent_1px),linear-gradient(to_bottom,#00000008_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="relative w-full max-w-2xl rounded-3xl bg-white border border-slate-200/90 shadow-[0_20px_70px_rgba(0,0,0,0.08)] p-6 sm:p-10 text-center overflow-hidden"
      >
        {/* Top subtle sheen */}
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-slate-900 via-slate-700 to-slate-900 pointer-events-none" />

        {/* Top Logo */}
        <div className="flex items-center justify-center mb-6">
          <Logo size="default" />
        </div>

        {/* Success Icon */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1, type: "spring", stiffness: 200 }}
          className="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-5 shadow-xs"
        >
          <CheckCircle2 className="w-9 h-9" />
        </motion.div>

        {/* Headings */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
            Assessment Submitted Successfully
          </h1>
          <p className="text-slate-600 text-xs sm:text-sm max-w-lg mx-auto mb-6 leading-relaxed">
            Thank you for completing the Emperor Smart Solutions assessment and typing test. Your responses have been securely recorded and submitted to our recruitment team for review.
          </p>
        </motion.div>

        {/* Confidential Evaluation Notice */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="p-5 rounded-2xl bg-slate-900 text-white text-left mb-6 flex items-start gap-3.5 shadow-sm"
        >
          <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400 font-mono mb-1">
              <Lock className="w-3.5 h-3.5" />
              <span>Results Confidential</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Your evaluation report has been forwarded to the HR &amp; Technical panel. Shortlisted candidates will be contacted directly via email or phone.
            </p>
          </div>
        </motion.div>

        {/* Candidate Profile Details */}
        {candidate?.fullName && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left mb-6 text-xs flex flex-wrap items-center justify-between gap-3 shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <User className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-slate-900 text-sm">{candidate.fullName}</div>
                <div className="text-slate-500 flex items-center gap-2 mt-0.5 flex-wrap">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {candidate.email}
                  </span>
                  {candidate.enrollmentNumber && (
                    <span className="font-mono font-bold text-slate-800">
                      • Enroll No: {candidate.enrollmentNumber}
                    </span>
                  )}
                  {candidate.phone && <span>• {candidate.phone}</span>}
                  {candidate.college && <span>• {candidate.college}</span>}
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="font-mono text-slate-900 text-xs font-bold">
                Enrollment: {candidate.enrollmentNumber || candidate.candidateId || submissionId}
              </div>
              <div className="text-slate-500 text-[11px] flex items-center justify-end gap-1 mt-0.5">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  {candidate.degree
                    ? `${candidate.degree} (${candidate.branch || "CS"})`
                    : candidate.role || "Candidate"}
                </span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Official Receipt Bar */}
        <div className="p-3.5 rounded-2xl bg-slate-100 border border-slate-200 mb-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono">
          <span className="text-slate-600 font-semibold">Official Receipt ID:</span>
          <span className="text-slate-900 font-bold tracking-wider">
            {submissionId || "ESS-DEV-8F92D1-PRO"}
          </span>
        </div>

        {/* Primary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
        >
          <Button
            variant="primary"
            size="lg"
            onClick={resetAssessment}
            className="w-full sm:w-auto min-w-[220px] bg-slate-900 hover:bg-black text-white"
            icon={Home}
          >
            Back to Home
          </Button>
        </motion.div>
      </motion.div>
    </main>
  );
}
