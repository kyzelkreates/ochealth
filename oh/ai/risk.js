// OHP AI — Occupational Health Risk Scoring Engine
// Converts employee health pattern data into risk scores and RAG levels.
// Pure function — no side effects, no storage writes.

const WEIGHTS = {
  fatigueHigh:         30,   // +30 fatigue score > 7 (1-10 scale)
  fatigueEach:          5,   // +5 per point above 7 (capped at 15)
  stressHigh:          25,   // +25 stress score > 7
  stressEach:           5,   // +5 per point above 7 (capped at 15)
  sleepPoor:           20,   // +20 sleep quality < 5
  wellbeingDecline:    20,   // +20 if wellbeing trending down
  repeatedIncidents:   25,   // +25 if 3+ incidents in 30 days
  absencePattern:      20,   // +20 if 3+ absences in 60 days
  complianceFail:      15,   // +15 per failed compliance item (capped at 30)
  anomalyBase:         15,   // +15 if anomalies > 2
  anomalyEach:          5,   // +5 per anomaly beyond 2
  lowSamplePenalty:     5    // +5 if < 5 check-ins
};

export function calculateRiskScore(patterns) {
  let score = 0;
  const breakdown = {};

  // Fatigue
  const fatigue = patterns.fatigue?.avg ?? 0;
  if (fatigue > 7) {
    const pts = WEIGHTS.fatigueHigh + Math.min((fatigue - 7) * WEIGHTS.fatigueEach, 15);
    score += pts;
    breakdown.fatigue = pts;
  }

  // Stress
  const stress = patterns.stress?.avg ?? 0;
  if (stress > 7) {
    const pts = WEIGHTS.stressHigh + Math.min((stress - 7) * WEIGHTS.stressEach, 15);
    score += pts;
    breakdown.stress = pts;
  }

  // Sleep quality
  const sleep = patterns.sleep?.avg ?? 10;
  if (sleep < 5) {
    score += WEIGHTS.sleepPoor;
    breakdown.sleep = WEIGHTS.sleepPoor;
  }

  // Wellbeing decline
  if (patterns.wellbeing?.trending === "down") {
    score += WEIGHTS.wellbeingDecline;
    breakdown.wellbeingDecline = WEIGHTS.wellbeingDecline;
  }

  // Repeated incidents
  const incidents = patterns.incidents?.count30d ?? 0;
  if (incidents >= 3) {
    score += WEIGHTS.repeatedIncidents;
    breakdown.repeatedIncidents = WEIGHTS.repeatedIncidents;
  }

  // Absence pattern
  const absences = patterns.absences?.count60d ?? 0;
  if (absences >= 3) {
    score += WEIGHTS.absencePattern;
    breakdown.absencePattern = WEIGHTS.absencePattern;
  }

  // Compliance failures
  const compFails = patterns.compliance?.failed ?? 0;
  if (compFails > 0) {
    const pts = Math.min(compFails * WEIGHTS.complianceFail, 30);
    score += pts;
    breakdown.complianceFails = pts;
  }

  // Anomalies
  const anomalyCount = patterns.anomalies?.length ?? 0;
  if (anomalyCount > 2) {
    const pts = WEIGHTS.anomalyBase + Math.min((anomalyCount - 2) * WEIGHTS.anomalyEach, 20);
    score += pts;
    breakdown.anomalies = pts;
  }

  // Low sample
  const sampleSize = patterns.sampleSize ?? 0;
  if (sampleSize > 0 && sampleSize < 5) {
    score += WEIGHTS.lowSamplePenalty;
    breakdown.lowSamplePenalty = WEIGHTS.lowSamplePenalty;
  }

  score = Math.min(Math.round(score), 100);

  return {
    score,
    severity: _ragBand(score),
    color: _ragColor(score),
    breakdown
  };
}

function _ragBand(score) {
  if (score >= 70) return "red";
  if (score >= 40) return "amber";
  return "green";
}

function _ragColor(score) {
  if (score >= 70) return "#e53e3e";
  if (score >= 40) return "#dd6b20";
  return "#38a169";
}

export { _ragBand as ragBand, _ragColor as ragColor };
