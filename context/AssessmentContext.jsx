"use client";

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ASSESSMENT_QUESTIONS, SECTIONS, SECTION_METADATA } from "@/data/questions";
import { assessmentService } from "@/services/assessmentService";

const AssessmentContext = createContext(null);

const QUESTION_DURATION = 60; // 60 seconds per question

const SECTION_LABELS = {
  MATHEMATICS: SECTIONS.MATHEMATICS,
  LOGICAL_REASONING: SECTIONS.LOGICAL_REASONING,
  DEVELOPER_TECHNICAL: SECTIONS.DEVELOPER_TECHNICAL
};

function formatSectionLabel(section) {
  return SECTION_LABELS[section] || section;
}

export function AssessmentProvider({ children }) {
  const router = useRouter();

  const [candidateInfo, setCandidateInfoState] = useState({
    id: "",
    fullName: "",
    email: "",
    phone: "",
    enrollmentNumber: "",
    college: "",
    university: "",
    degree: "",
    branch: "",
    semester: "",
    graduationYear: "",
    cgpa: "",
    candidateId: ""
  });

  const [attemptId, setAttemptId] = useState(null);
  const [questions, setQuestions] = useState(ASSESSMENT_QUESTIONS);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({}); // { [questionId]: { optionId, isTimeout, durationSpent } }
  const [currentSelectedOption, setCurrentSelectedOption] = useState(null);
  const [timeRemaining, setTimeRemaining] = useState(QUESTION_DURATION);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [securityAlert, setSecurityAlert] = useState(false);

  // Hydrate candidateInfo & attemptId from sessionStorage on reload
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedCand = sessionStorage.getItem("emperor_candidate_info");
      if (savedCand) {
        setCandidateInfoState((prev) => ({ ...prev, ...JSON.parse(savedCand) }));
      }
      const savedAttemptId = sessionStorage.getItem("emperor_attempt_id");
      if (savedAttemptId) {
        setAttemptId(savedAttemptId);
      }
    } catch (e) {}
  }, []);

  const setCandidateInfo = useCallback((info) => {
    setCandidateInfoState((prev) => {
      const next = typeof info === "function" ? info(prev) : { ...prev, ...info };
      if (typeof window !== "undefined") {
        try {
          sessionStorage.setItem("emperor_candidate_info", JSON.stringify(next));
        } catch (e) {}
      }
      return next;
    });
  }, []);

  const timerRef = useRef(null);
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const isTransitioningRef = useRef(isTransitioning);
  isTransitioningRef.current = isTransitioning;

  const isCompletedRef = useRef(isCompleted);
  isCompletedRef.current = isCompleted;

  const isStartedRef = useRef(isStarted);
  isStartedRef.current = isStarted;

  const candidateInfoRef = useRef(candidateInfo);
  candidateInfoRef.current = candidateInfo;

  const attemptIdRef = useRef(attemptId);
  attemptIdRef.current = attemptId;

  const questionsRef = useRef(questions);
  questionsRef.current = questions;

  const tabSwitchCountRef = useRef(tabSwitchCount);
  tabSwitchCountRef.current = tabSwitchCount;

  const currentQuestion = questions[currentIndex] || questions[0];

  // Helper to determine timer state
  const timerState =
    timeRemaining > 20 ? "normal" : timeRemaining > 5 ? "warning" : "critical";

  // Calculate current active section
  const currentSection = currentQuestion
    ? formatSectionLabel(currentQuestion.section)
    : SECTIONS.MATHEMATICS;

  // Stop timer helper
  const clearCurrentTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Advance to next question or complete assessment
  const advanceQuestion = useCallback((nextIdx, newAnswers, serverFinishData = null) => {
    const activeQuestions = questionsRef.current;

    if (nextIdx < activeQuestions.length) {
      setCurrentIndex(nextIdx);
      setCurrentSelectedOption(null);
      setTimeRemaining(QUESTION_DURATION);
      setIsTransitioning(false);
    } else {
      // Assessment Completed
      setIsCompleted(true);
      setIsTransitioning(false);
      clearCurrentTimer();
      const finishTime = new Date().toISOString();
      setEndTime(finishTime);

      // Prefer authoritative server score & section breakdown if available
      let totalCorrect = serverFinishData?.score ?? 0;
      let totalQuestionsCount = serverFinishData?.totalQuestions ?? activeQuestions.length;
      let scorePercentage =
        serverFinishData?.percentage !== undefined
          ? Number(serverFinishData.percentage)
          : 0;
      let totalSecondsSpent = serverFinishData?.totalSecondsSpent ?? 0;
      let sectionBreakdown = serverFinishData?.sectionBreakdown || null;

      if (!serverFinishData) {
        // Offline / fallback calculation when using static questions
        let localCorrect = 0;
        let localSeconds = 0;
        const localBreakdown = {
          MATHEMATICS: { correct: 0, total: 5 },
          LOGICAL_REASONING: { correct: 0, total: 5 },
          DEVELOPER_TECHNICAL: { correct: 0, total: 5 }
        };

        activeQuestions.forEach((q) => {
          const userResp = newAnswers[q.id];
          const isAnswered = userResp && userResp.selectedOption !== null && !userResp.isTimeout;
          const isCorrect = isAnswered && userResp.selectedOption === q.correctAnswer;
          const timeSpent = userResp ? userResp.durationSpent : 60;
          localSeconds += timeSpent;

          if (isCorrect) {
            localCorrect += 1;
            const secKey = q.sectionKey || (
              q.section === SECTIONS.MATHEMATICS ? "MATHEMATICS" :
              q.section === SECTIONS.LOGICAL_REASONING ? "LOGICAL_REASONING" :
              q.section === SECTIONS.DEVELOPER_TECHNICAL ? "DEVELOPER_TECHNICAL" :
              q.section
            );
            if (localBreakdown[secKey]) {
              localBreakdown[secKey].correct += 1;
            }
          }
        });

        totalCorrect = localCorrect;
        totalSecondsSpent = localSeconds;
        scorePercentage = Number(((totalCorrect / totalQuestionsCount) * 100).toFixed(1));
        sectionBreakdown = localBreakdown;
      }

      let performanceTier = "Needs Review";
      let statusColor = "amber";
      if (Number(scorePercentage) >= 85) {
        performanceTier = "Exceptional / Platinum Tier";
        statusColor = "emerald";
      } else if (Number(scorePercentage) >= 70) {
        performanceTier = "Qualified / Advanced";
        statusColor = "blue";
      } else if (Number(scorePercentage) >= 50) {
        performanceTier = "Proficient / Standard";
        statusColor = "slate";
      }

      // Save MCQ summary in sessionStorage for the typing and completed screen
      if (typeof window !== "undefined") {
        const resultsPayload = {
          id: attemptIdRef.current || `att_${Date.now()}`,
          attemptId: attemptIdRef.current,
          completed: false,
          mcqCompleted: true,
          candidateInfo: candidateInfoRef.current,
          totalQuestions: totalQuestionsCount,
          score: totalCorrect,
          scorePercentage: Number(scorePercentage),
          totalCorrect,
          totalSecondsSpent,
          sectionBreakdown,
          performanceTier,
          statusColor,
          answers: newAnswers,
          startTime,
          mcqEndTime: finishTime,
          tabSwitchCount: tabSwitchCountRef.current
        };
        sessionStorage.setItem("emperor_assessment_results", JSON.stringify(resultsPayload));
      }

      router.push("/typing");
    }
  }, [clearCurrentTimer, startTime, router]);

  // Helper: sync single answer / timeout to backend PostgreSQL
  const persistAnswerToBackend = useCallback(async (questionId, optionId, timeSpent, isTimeout) => {
    const activeAttemptId = attemptIdRef.current;
    if (!activeAttemptId) return null;

    try {
      const res = await assessmentService.submitAnswer(
        activeAttemptId,
        questionId,
        optionId,
        timeSpent,
        isTimeout,
        tabSwitchCountRef.current
      );
      if (res?.success && res?.data) {
        return res.data;
      }
    } catch (err) {
      console.warn("Failed to sync answer to backend:", err?.message || err);
    }
    return null;
  }, []);

  // Handle Timeout when question timer hits 00:00
  const handleTimeout = useCallback(async () => {
    if (isTransitioningRef.current || isCompletedRef.current) return;

    setIsTransitioning(true);
    clearCurrentTimer();

    const activeQuestions = questionsRef.current;
    const idx = currentIndexRef.current;
    const currentQ = activeQuestions[idx];
    if (!currentQ) return;

    const newAnswers = {
      ...selectedAnswers,
      [currentQ.id]: {
        questionId: currentQ.id,
        selectedOption: null,
        isTimeout: true,
        durationSpent: QUESTION_DURATION,
        timestamp: new Date().toISOString()
      }
    };

    setSelectedAnswers(newAnswers);

    const [serverData] = await Promise.all([
      persistAnswerToBackend(currentQ.id, null, QUESTION_DURATION, true),
      new Promise((resolve) => setTimeout(resolve, 600))
    ]);

    advanceQuestion(idx + 1, newAnswers, serverData?.isFinished ? serverData : null);
  }, [clearCurrentTimer, selectedAnswers, persistAnswerToBackend, advanceQuestion]);

  // Start/Manage per-question timer
  useEffect(() => {
    if (!isStarted || isCompleted) {
      clearCurrentTimer();
      return;
    }

    clearCurrentTimer();

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          handleTimeout();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      clearCurrentTimer();
    };
  }, [currentIndex, isStarted, isCompleted, clearCurrentTimer, handleTimeout]);

  // Select an Answer
  const selectAnswer = useCallback(async (optionId) => {
    if (isTransitioning || isCompleted || !isStarted) return;

    // Lock question immediately
    setIsTransitioning(true);
    setCurrentSelectedOption(optionId);
    clearCurrentTimer();

    const spent = Math.max(1, QUESTION_DURATION - timeRemaining);
    const activeQuestions = questionsRef.current;
    const currentQ = activeQuestions[currentIndex];
    if (!currentQ) return;

    const newAnswers = {
      ...selectedAnswers,
      [currentQ.id]: {
        questionId: currentQ.id,
        selectedOption: optionId,
        isTimeout: false,
        durationSpent: spent,
        timestamp: new Date().toISOString()
      }
    };

    setSelectedAnswers(newAnswers);

    // Persist to PostgreSQL and provide brief visual feedback before advancing
    const [serverData] = await Promise.all([
      persistAnswerToBackend(currentQ.id, optionId, spent, false),
      new Promise((resolve) => setTimeout(resolve, 450))
    ]);

    advanceQuestion(currentIndex + 1, newAnswers, serverData?.isFinished ? serverData : null);
  }, [isTransitioning, isCompleted, isStarted, clearCurrentTimer, timeRemaining, currentIndex, selectedAnswers, persistAnswerToBackend, advanceQuestion]);

  // Start Assessment (fetches live DB questions & creates AssessmentAttempt in Postgres)
  const startAssessment = useCallback(async () => {
    const now = new Date().toISOString();

    // Try starting an official server-side attempt in PostgreSQL
    let candId = candidateInfoRef.current?.id;
    if (!candId && typeof window !== "undefined") {
      try {
        const savedCand = JSON.parse(sessionStorage.getItem("emperor_candidate_info") || "{}");
        candId = savedCand?.id;
      } catch (e) {}
    }

    let loadedQuestions = ASSESSMENT_QUESTIONS;
    let createdAttemptId = null;

    if (candId) {
      try {
        const res = await assessmentService.startAttempt(candId);
        if (res?.success && res?.data?.attemptId && Array.isArray(res.data.questions) && res.data.questions.length > 0) {
          createdAttemptId = res.data.attemptId;
          loadedQuestions = res.data.questions.map((q) => ({
            ...q,
            sectionKey: q.section,
            section: formatSectionLabel(q.section)
          }));
        }
      } catch (err) {
        console.warn("Could not start server attempt, falling back to local questions:", err);
      }
    }

    setAttemptId(createdAttemptId);
    attemptIdRef.current = createdAttemptId;
    setQuestions(loadedQuestions);
    questionsRef.current = loadedQuestions;

    setIsStarted(true);
    setIsCompleted(false);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setCurrentSelectedOption(null);
    setTimeRemaining(QUESTION_DURATION);
    setIsTransitioning(false);
    setStartTime(now);
    setTabSwitchCount(0);

    if (typeof window !== "undefined") {
      sessionStorage.removeItem("emperor_assessment_results");
      if (createdAttemptId) {
        sessionStorage.setItem("emperor_attempt_id", createdAttemptId);
      } else {
        sessionStorage.removeItem("emperor_attempt_id");
      }
    }

    router.push("/assessment");
  }, [router]);

  // Reset / Finish
  const resetAssessment = useCallback(() => {
    clearCurrentTimer();
    setAttemptId(null);
    attemptIdRef.current = null;
    setIsStarted(false);
    setIsCompleted(false);
    setCurrentIndex(0);
    setSelectedAnswers({});
    setCurrentSelectedOption(null);
    setTimeRemaining(QUESTION_DURATION);
    setIsTransitioning(false);
    setTabSwitchCount(0);
    setSecurityAlert(false);

    if (typeof window !== "undefined") {
      sessionStorage.removeItem("emperor_assessment_results");
      sessionStorage.removeItem("emperor_attempt_id");
      sessionStorage.removeItem("emperor_candidate_info");
    }

    router.push("/");
  }, [clearCurrentTimer, router]);

  // Security & Anti-Cheating Handlers: Tab Switch & Window Blur Detection
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isStartedRef.current && !isCompletedRef.current) {
        setTabSwitchCount((prev) => prev + 1);
        setSecurityAlert(true);
      }
    };

    const handleBeforeUnload = (e) => {
      if (isStartedRef.current && !isCompletedRef.current) {
        e.preventDefault();
        e.returnValue = "Assessment in progress. Leaving this page may invalidate your submission.";
        return e.returnValue;
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, []);

  const dismissSecurityAlert = () => {
    setSecurityAlert(false);
  };

  const value = {
    candidateInfo,
    setCandidateInfo,
    attemptId,
    questions,
    totalQuestions: questions.length,
    currentIndex,
    currentQuestion,
    selectedAnswers,
    currentSelectedOption,
    timeRemaining,
    timerState,
    isTransitioning,
    isStarted,
    isCompleted,
    currentSection,
    sectionMetadata: SECTION_METADATA,
    tabSwitchCount,
    securityAlert,
    dismissSecurityAlert,
    selectAnswer,
    handleTimeout,
    startAssessment,
    resetAssessment
  };

  return (
    <AssessmentContext.Provider value={value}>
      {children}
    </AssessmentContext.Provider>
  );
}

export function useAssessment() {
  const context = useContext(AssessmentContext);
  if (!context) {
    throw new Error("useAssessment must be used within an AssessmentProvider");
  }
  return context;
}
