# 3-minute demo script

**Prep (before recording):** Flagsmith project "ReleasePilot Demo" with Staging + Production. Both servers running. Dashboard open next to the Flagsmith UI.

**0:00 – 0:25 The problem.** "Releasing a feature safely means flag config, staged rollout, monitoring, and a go/no-go call. ReleasePilot does it from one sentence, and never changes anything without you."
Show the header chips: Flagsmith connected, Cohere connected.

**0:25 – 1:15 Natural language to a real operation.** Type:
> Create a flag called new_dashboard for the dashboard redesign, then roll it out to 20% of users in staging.

Point at the tool chips (list_projects, list_environments → *read from Flagsmith*, create_feature_flag → *proposed, not executed*).
Show the approval card: the preview, the warning that the flag is project-level. Click **Approve and execute**.
Switch to the Flagsmith UI: the flag exists. Then approve the rollout proposal (warning: 20% is not a standard stage); refresh Flagsmith and show the allocation.

**1:15 – 1:50 Pipeline and audit.** Show the release rail: staging marker at 20%, production empty. Open *Execution history*: previous value, new value, timestamp, "success", plus the read-back.

**1:50 – 2:30 Monitoring and recommendation.** Type: "How is new_dashboard doing in staging? Should I increase it?" Show the evaluation chart and the stated limitations,
then the violet **recommendation** chip. Say: "It's labelled a recommendation, and it admits there are no error metrics. With no data it says hold."

**2:30 – 3:00 Production guardrail.** Type: "Take new_dashboard to 50% in production." Show the production warning (staging only at 20%), the red card, and that **Approve** stays disabled until you type `Production`.
Reject it. Close: "Flagsmith does the work, Cohere does the reasoning, you hold the key."

**If something fails live:** show the failed row in history. The agent reports errors instead of hiding them, which is the point.
