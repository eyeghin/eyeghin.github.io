/* Academy revision 2026-12-13. Append-only lesson keys preserve prior progress. */
(function(root){'use strict';
const sources={
  "program": [
    "FFIEC — BSA/AML Examination Manual and program requirements",
    "https://bsaaml.ffiec.gov/manual"
  ],
  "bank": [
    "31 CFR Part 1020 — bank requirements (2025 codification; check current rules)",
    "https://www.govinfo.gov/content/pkg/CFR-2025-title31-vol3/xhtml/CFR-2025-title31-vol3-part1020.html"
  ],
  "cip": [
    "Federal Reserve — 31 CFR 1020.220, customer identification",
    "https://www.federalreserve.gov/frrs/regulations/section-1020220-customer-identification-program-requirements-for-banks.htm"
  ],
  "cdd": [
    "FinCEN — CDD FAQs, updated May 6, 2026",
    "https://www.fincen.gov/resources/statutes-and-regulations/cdd-rule-faqs"
  ],
  "proposal": [
    "FinCEN — November 17, 2026 CDD proposal (not a final rule)",
    "https://www.fincen.gov/news/news-releases/fincen-issues-proposed-rule-strengthen-customer-due-diligence-requirements-covered-financial-institutions"
  ],
  "risk": [
    "FFIEC — Customer due diligence",
    "https://bsaaml.ffiec.gov/manual/AssessingComplianceWithBSARegulatoryRequirements/02"
  ],
  "ctr": [
    "FFIEC — Currency transaction reporting",
    "https://bsaaml.ffiec.gov/manual/AssessingComplianceWithBSARegulatoryRequirements/05"
  ],
  "sar": [
    "FFIEC — Suspicious activity reporting",
    "https://bsaaml.ffiec.gov/manual/AssessingComplianceWithBSARegulatoryRequirements/04"
  ],
  "faq": [
    "FinCEN — SAR FAQs, including October 2025 updates",
    "https://www.fincen.gov/resources/frequently-asked-questions-regarding-fincen-suspicious-activity-report-sar/"
  ],
  "narrative": [
    "FinCEN — SAR narrative guidance package",
    "https://www.fincen.gov/resources/statutes-regulations/guidance/sar-narrative-guidance-package"
  ],
  "sanctions": [
    "OFAC — evaluating a potential match",
    "https://ofac.treasury.gov/faqs/5"
  ],
  "ownership": [
    "OFAC — 50 Percent Rule examples",
    "https://ofac.treasury.gov/faqs/401"
  ],
  "blocking": [
    "OFAC — blocking and rejecting FAQs",
    "https://ofac.treasury.gov/faqs/topic/1606-27"
  ],
  "alerts": [
    "FinCEN — advisories, alerts and notices",
    "https://www.fincen.gov/resources/advisoriesbulletinsfact-sheets"
  ],
  "amlact": [
    "FinCEN — Anti-Money Laundering Act of 2020",
    "https://www.fincen.gov/resources/statutes-and-regulations/anti-money-laundering-act-2020"
  ]
};
const modules=[
  {
    "id": "foundations",
    "level": "Foundation",
    "refs": [
      "program",
      "bank",
      "sar"
    ],
    "extra": [
      [
        "The U.S. BSA/AML framework",
        "Distinguish law, implementing rules, examination guidance and bank procedures.",
        "FinCEN administers BSA rules; banking regulators examine institutions under their authority. A bank program includes controls, independent testing, designated responsibility, staff training and ongoing risk-based due diligence. Proposed rules are not automatically effective requirements.",
        "Identify the applicable institution, legal obligation, official source and internal owner before applying a rule. An alert is not itself a report.",
        "A procedure contradicts a regulatory requirement. Identify the conflict, document the source and raise it with the BSA function.",
        "program",
        "bank"
      ],
      [
        "Currency reports versus suspicious activity",
        "Separate routine cash reporting from suspicion-based reporting.",
        "Subject to applicable exemptions, a bank generally reports currency transactions above $10,000, including known qualifying same-business-day aggregation. Cash in and cash out are calculated separately. Electronic transfers are not currency simply because their value exceeds that figure.",
        "A CTR does not establish misconduct. A SAR is separately assessed using applicable suspicion criteria; either or both may be required.",
        "Classify a legitimate $12,000 cash deposit and a separate unexplained electronic transfer. Explain why the cash report and suspicious activity review have different purposes.",
        "ctr",
        "sar"
      ],
      [
        "Money laundering, terrorist financing and governance",
        "Distinguish investigative hypotheses from established facts.",
        "Placement, layering and integration are teaching concepts rather than a required sequence. Terrorist financing can involve legitimate or illicit funds. A customer's behavior must be evaluated in context, without relying on stereotypes.",
        "Use risk assessment, documented controls and independent review. Escalate urgent threats through approved channels rather than investigating outside authorized systems.",
        "Review AR-3004 and identify what the ledger establishes, what remains uncertain and which internal function would own the next action.",
        "program",
        "alerts"
      ]
    ]
  },
  {
    "id": "kyc",
    "level": "Foundation → applied",
    "refs": [
      "cip",
      "cdd",
      "risk"
    ],
    "extra": [
      [
        "CIP: identity collection and verification",
        "Explain identity verification separately from risk assessment.",
        "For banks, CIP requires risk-based procedures to form a reasonable belief about the customer's identity. Generally collect name, date of birth for individuals, address and identification number, subject to applicable exceptions. Documentary and non-documentary methods differ.",
        "Record failed verification and follow policy on restrictions, account opening and escalation; do not invent an identity or demand irrelevant personal information.",
        "An applicant's document is unfamiliar. Describe an authorized non-documentary verification route and document unresolved discrepancies.",
        "cip"
      ],
      [
        "Beneficial ownership in 2026",
        "Apply the current covered-institution rule and distinguish proposals.",
        "The CDD rule generally identifies natural persons owning 25% or more of a covered legal entity and one control person, subject to exclusions/exemptions. February 13, 2026 relief permits covered institutions to limit repeated identification and verification to first opening, reliability concerns and risk-based ongoing CDD needs.",
        "This relief is not abolition of the CDD rule. The November 17, 2026 proposal is not treated here as an effective final requirement. Check current rules and policies.",
        "A previously verified legal entity opens another account; a new ownership document conflicts with its profile. Explain why the discrepancy requires attention even under the relief.",
        "cdd",
        "proposal"
      ],
      [
        "Source of funds, wealth and refresh",
        "Prioritize evidence that addresses a specific gap.",
        "Source of funds concerns the origin of particular money; source of wealth concerns how overall wealth was accumulated. A mismatch between observed activity and expected purpose may justify proportionate review.",
        "Compare account history with credible commercial or income records; identify verification limitations; use risk-based updates rather than arbitrary conclusions.",
        "Open AR-3006. Identify established versus unverified trading relationships and write a targeted information request.",
        "risk",
        "cdd"
      ]
    ]
  },
  {
    "id": "monitoring",
    "level": "Applied",
    "refs": [
      "sar",
      "ctr",
      "risk"
    ],
    "extra": [
      [
        "Ledger reconciliation and scope",
        "Calculate flows without double-counting or inventing an account balance.",
        "Separate historical baseline from alert-period transactions. Sum credits and debits independently; their difference is net movement, not closing balance without the starting balance and adjustments.",
        "Reconcile evidence using IDs, dates, direction, amounts and source records. A matched inflow/outflow can represent the same funds; do not sum both as unique suspicious proceeds automatically.",
        "Open AR-3002. Calculate total alert credits and debits, compare the ticket register and venue expense, and explain the difference.",
        "sar",
        "risk"
      ],
      [
        "Cash monitoring and reporting decisions",
        "Interpret cash activity using both reporting and business context.",
        "Cash report aggregation applies to qualifying transactions by or on behalf of a person on a business day. Structuring concerns intent to evade an applicable requirement; a threshold pattern alone is insufficient.",
        "Reconcile cash deposits against register records, operating history and explanations. Record conflicting facts and seek authorized review rather than assigning motive.",
        "Open AR-3004. Compare the three alert cash deposits with the supplied reconciliation extract; assess the separate reporting questions.",
        "ctr",
        "sar"
      ],
      [
        "Monitoring quality and legitimate alternatives",
        "Assess evidence supporting closure and escalation.",
        "A useful review compares material transactions with customer context and considers plausible alternative explanations. A monitoring rule cannot decide guilt or replace investigation.",
        "Document evidence quality, decision rationale and unresolved risk. Report recurring false-positive observations to authorized monitoring owners without personally changing controls.",
        "Compare AR-3002 and AR-3006. Write one evidence-supported closure hypothesis and one reason for further review.",
        "sar",
        "risk"
      ]
    ]
  },
  {
    "id": "fraud",
    "level": "Applied → advanced",
    "refs": [
      "sar",
      "alerts",
      "sanctions"
    ],
    "name": "Fraud, sanctions & emerging typologies",
    "extra": [
      [
        "Sanctions screening and match review",
        "Distinguish a name hit, a confirmed match and a separate AML concern.",
        "An OFAC alert requires comparison of available identifiers and the applicable program. A similar name is not enough to confirm identity. A genuine sanctions issue may require action independent of a SAR decision.",
        "Follow approved procedures, preserve the screening record and escalate uncertain matches; do not independently release, block or reject when authority is unclear.",
        "Two subjects have similar names but different documented dates of birth. Identify the additional identifiers and route the unresolved match.",
        "sanctions",
        "blocking"
      ],
      [
        "OFAC ownership, blocking and rejecting",
        "Recognize ownership-based restrictions and different legal actions.",
        "Entities owned directly or indirectly 50% or more in aggregate by blocked persons can themselves be blocked under OFAC's ownership rule. Blocking and rejection depend on the applicable sanctions program; required reports generally have a 10-business-day deadline.",
        "Confirm ownership and legal program with sanctions specialists. Do not treat a sanctions block as a generic suspicious activity disposition.",
        "Two blocked owners hold 30% and 20% of an entity. Identify the ownership issue and the specialist review required before processing.",
        "ownership",
        "blocking"
      ],
      [
        "Fraud response and parallel reviews",
        "Coordinate suspected fraud, sanctions and AML without confusing their purposes.",
        "A new device plus an unusual new-beneficiary payment may raise security concerns; it does not establish who authorized it. Fraud response can require urgent protective action while AML review separately evaluates suspicion.",
        "Use authorized logs, contact procedures and escalation channels; distinguish observed facts from the customer's reported explanation and the institution's findings.",
        "Open AR-3003. Identify the access evidence and payment record, explain an urgent internal referral, and state what authorization evidence is missing.",
        "alerts",
        "sar"
      ]
    ]
  },
  {
    "id": "investigations",
    "level": "Advanced",
    "refs": [
      "sar",
      "bank",
      "narrative",
      "faq"
    ],
    "extra": [
      [
        "Bank SAR decision criteria and timing",
        "Know when a bank evaluates a filing and who owns the decision.",
        "For bank suspicious transactions, 31 CFR 1020.320 generally requires at least $5,000 in involved or aggregated funds plus the rule's suspicion criteria. Separate bank-regulator criminal-violation rules include insider abuse at any amount and other categories with different thresholds. Voluntary reporting may be possible. The authorized institution, not this trainee, files.",
        "The usual deadline is 30 calendar days from initial detection of facts that may constitute a basis for filing; a no-suspect extension can allow up to 60 days. Urgent situations may require immediate law-enforcement contact in addition to filing. An alert date is not automatically the legal clock start.",
        "For AR-3006 distinguish the alert opening, the hypothetical detection of reportable facts, and the filing decision. Record the designated reviewer, not a guaranteed filing outcome.",
        "bank",
        "sar"
      ],
      [
        "Prepare a structured fictional SAR draft",
        "Organize report facts without copying confidential data or alleging guilt.",
        "An actual FinCEN SAR includes subject, suspicious activity, institution/location, filing institution/contact and narrative information. Use authorized systems and current instructions; this exercise is an independent approximation, not the official form.",
        "Use who, what, when, where, why and how; state observed amounts, date ranges, channels, relevant records, alternative explanations and unresolved questions. Avoid counting the same funds twice.",
        "Complete the SAR practice lab using AR-3006. Reconcile incoming third-party receipts and outgoing settlements separately, select the material records and write a chronological draft.",
        "narrative",
        "faq"
      ],
      [
        "After filing: confidentiality and continuing review",
        "Separate regulatory filing from account management and law enforcement outcomes.",
        "The bank keeps a SAR and supporting records for five years from filing under 31 CFR 1020.320. SAR existence and information revealing it are confidential subject to authorized disclosure rules; do not tip off the subject.",
        "Authorized teams retain filing acknowledgement, respond to permitted requests and assess further activity under risk-based policy and current FinCEN guidance. Filing does not automatically require account closure, prove a crime or guarantee law-enforcement action.",
        "Describe an internal post-filing workflow for a fictional case with renewed activity, including confidentiality, records and reassessment.",
        "bank",
        "faq"
      ]
    ]
  },
  {
    "id": "quality",
    "level": "Advanced / capstone",
    "refs": [
      "program",
      "sar",
      "narrative"
    ],
    "extra": [
      [
        "Independent testing versus operational QA",
        "Distinguish sample review from program-level assurance.",
        "QA reviews operational work against criteria; independent testing assesses the effectiveness of the broader compliance program. They are not substitutes for one another.",
        "Record finding severity, evidence, cause, remediation owner and verification. Escalate systemic defects to the appropriate governance function.",
        "Identify a repeated error in simulated case reports and design a corrective check with an owner and evidence of completion.",
        "program"
      ],
      [
        "Evidence calibration and review disagreement",
        "Resolve disagreement through records, not scores alone.",
        "Two analysts may reach different defensible next steps depending on documented uncertainty. Review the material evidence, calculation accuracy, policy and alternative explanations rather than matching wording.",
        "A rubric tests structured accuracy and coverage but cannot reliably judge all free-text reasoning. Human review and escalation remain necessary.",
        "Complete AR-3002 with evidence-supported reasoning, then revise a returned finding without changing facts merely to improve a score.",
        "sar",
        "narrative"
      ],
      [
        "Capstone: a complete analyst workflow",
        "Integrate intake, KYC, transaction review, disposition and QA.",
        "Begin with a fictional trigger and customer baseline, compare historical and alert activity, verify records and quantify material flows. Document missing information and a proportionate action.",
        "Submit an evidence-linked workpaper and inspect the QA report. Use the SAR practice lab separately to understand the draft workflow; neither activity constitutes certification.",
        "Complete AR-3006 and AR-3002, compare your dispositions, finish the SAR practice and record one improvement for each review.",
        "program",
        "sar",
        "narrative"
      ]
    ]
  }
];
const questionRows=[
  [
    "foundations",
    "A bank's staff training is current, but independent testing has never occurred. What is the gap?",
    [
      "Independent assurance of program effectiveness",
      "More customer identification documents",
      "A mandatory SAR on every customer"
    ],
    0,
    "Training is distinct from independent testing.",
    "program"
  ],
  [
    "foundations",
    "A non-exempt legitimate cash transaction exceeds the CTR threshold. No facts indicate suspicion. What is the best response?",
    [
      "Ignore it because it is legitimate",
      "Assess the CTR requirement independently of SAR criteria",
      "File a SAR automatically"
    ],
    1,
    "Routine cash reporting and suspicion-based reporting serve different purposes.",
    "ctr"
  ],
  [
    "foundations",
    "A regulator publishes a proposed AML rule. What should an analyst do?",
    [
      "Apply it as effective law immediately",
      "Ignore the regulatory development",
      "Track its status and follow effective requirements"
    ],
    2,
    "A proposal is not an effective final rule.",
    "amlact"
  ],
  [
    "kyc",
    "A legal entity previously verified opens another account, and new records contradict its ownership profile. What matters under the 2026 relief?",
    [
      "The conflicting information warrants reassessment",
      "The relief eliminates all ownership checks",
      "The new account always requires a SAR"
    ],
    0,
    "Reliability concerns can trigger renewed identification and verification.",
    "cdd"
  ],
  [
    "kyc",
    "Which evidence best addresses source of funds for a particular incoming business payment?",
    [
      "Customer age alone",
      "A credible invoice and payment linkage",
      "An unrelated social media profile"
    ],
    1,
    "Connect the particular funds to a documented economic purpose.",
    "risk"
  ],
  [
    "kyc",
    "A bank cannot verify identity using its normal document process. What is appropriate?",
    [
      "Invent a verification result",
      "Assume wrongdoing",
      "Apply authorized non-documentary procedures and document gaps"
    ],
    2,
    "CIP requires risk-based verification procedures and a response to unsuccessful verification.",
    "cip"
  ],
  [
    "monitoring",
    "Alert credits total $2,160 and debits $1,380. What can be established?",
    [
      "Net movement is $780, not necessarily the account balance",
      "Closing balance is always $780",
      "Suspicious proceeds are automatically $3,540"
    ],
    0,
    "Net movement needs an opening balance to establish closing balance; avoid double-counting.",
    "sar"
  ],
  [
    "monitoring",
    "An alert suggests suspicious cash activity, but register records reconcile the deposits. What next?",
    [
      "Infer criminal intent from the alert",
      "Assess explanation and remaining evidence gaps",
      "Delete the underlying transactions"
    ],
    1,
    "A pattern alone is not evidence of intent; document the review.",
    "ctr"
  ],
  [
    "monitoring",
    "An account receives third-party business payments with missing contracts. What is strongest evidence to seek?",
    [
      "The customer’s unrelated purchases",
      "Only the alert title",
      "Commercial purpose and payment relationship records"
    ],
    2,
    "Target the unresolved relationship and purpose.",
    "risk"
  ],
  [
    "fraud",
    "A sanctions name hit has conflicting date-of-birth information. What should happen?",
    [
      "Compare identifiers and escalate uncertainty under sanctions procedures",
      "Confirm a match based on name alone",
      "File a SAR in place of sanctions review"
    ],
    0,
    "A screening alert needs identity and program assessment.",
    "sanctions"
  ],
  [
    "fraud",
    "Two blocked persons together own 50% of an entity. What is the relevant issue?",
    [
      "Only one owner can count",
      "OFAC aggregate ownership can cause the entity to be blocked",
      "Only listed entities can be blocked"
    ],
    1,
    "The 50 Percent Rule can apply to aggregate ownership.",
    "ownership"
  ],
  [
    "fraud",
    "An actual sanctions program requires rejecting rather than blocking a payment. What is appropriate?",
    [
      "Treat the two actions as identical",
      "Release it because no SAR has been filed",
      "Follow the applicable program and required OFAC reporting"
    ],
    2,
    "Blocking and rejection are distinct legal actions.",
    "blocking"
  ],
  [
    "investigations",
    "Who is responsible for filing a real bank SAR?",
    [
      "The authorized financial institution under its procedures",
      "The trainee using this website",
      "The customer"
    ],
    0,
    "This lab only produces fictional practice drafts.",
    "bank"
  ],
  [
    "investigations",
    "When does the usual 30-day bank SAR period begin?",
    [
      "Automatically at account opening",
      "Initial detection of facts that may constitute a filing basis",
      "Only after law enforcement replies"
    ],
    1,
    "The relevant detection of facts is not necessarily the first automated alert.",
    "sar"
  ],
  [
    "investigations",
    "After a SAR is filed, which statement is defensible?",
    [
      "The customer is proven guilty",
      "Account closure is always automatic",
      "Authorized staff retain records and reassess activity without tipping off the subject"
    ],
    2,
    "Filing is separate from guilt, account management and continuing review.",
    "faq"
  ],
  [
    "quality",
    "An investigator reaches the reference outcome but cites an incorrect amount. What should QA do?",
    [
      "Return the inaccurate claim for correction",
      "Pass solely because the disposition matches",
      "Erase the ledger record"
    ],
    0,
    "Evidence accuracy matters independently of outcome.",
    "sar"
  ],
  [
    "quality",
    "What distinguishes independent testing from operational QA?",
    [
      "They are always identical",
      "Independent testing evaluates broader program effectiveness",
      "QA replaces all testing"
    ],
    1,
    "Different assurance activities serve distinct purposes.",
    "program"
  ],
  [
    "quality",
    "A rubric accepts a report with correct numbers. What remains?",
    [
      "Regulator certification",
      "Automatic proof of guilt",
      "Human assessment of narrative reasoning and policy fit"
    ],
    2,
    "Structured validation cannot establish every judgment.",
    "narrative"
  ]
];
const meta={};
for(const m of modules){const c=root.AR_COURSES.find(x=>x.id===m.id);if(!c)throw Error('Missing course '+m.id);if(m.name)c.name=m.name;c.level=m.level;for(let i=0;i<c.lessons.length;i++)meta[c.id+'-'+i]={level:m.level,refs:m.refs};for(const l of m.extra){const i=c.lessons.length;c.lessons.push(l.slice(0,5));meta[c.id+'-'+i]={level:m.level,refs:l.slice(5)};}}
for(const [track,q,options,answer,explanation,ref] of questionRows)root.AR_QUESTIONS.push([q,options,answer,explanation,track,ref]);
root.AR_ACADEMY=Object.freeze({revision:'2026-12-13',sources,meta});
})(typeof window==='object'?window:globalThis);
