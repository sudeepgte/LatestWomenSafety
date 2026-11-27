"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Award,
  GraduationCap,
  Scale,
  Briefcase,
  Building2,
  CalendarCheck,
  FileCheck2,
  CreditCard,
  ShieldCheck,
  Plus,
  Trash2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Save,
  Send,
  Loader2,
  Gavel,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export const LAWYER_ONBOARDING_STEPS = [
  { id: "personal", title: "Personal & Contact", icon: User },
  { id: "enrollment", title: "Bar Council Enrollment", icon: Award },
  { id: "education", title: "Legal Qualifications", icon: GraduationCap },
  { id: "practice", title: "Practice Areas & Scope", icon: Scale },
  { id: "experience", title: "Legal Experience", icon: Briefcase },
  { id: "courts", title: "Courts & Jurisdictions", icon: Gavel },
  { id: "office", title: "Chambers & Office", icon: Building2 },
  { id: "consultation", title: "Consultation Modes & Fees", icon: CalendarCheck },
  { id: "documents", title: "Credential Documents", icon: FileCheck2 },
  { id: "payout", title: "Settlement & Banking", icon: CreditCard },
  { id: "review", title: "Declarations & Submit", icon: ShieldCheck },
] as const;

export const PRACTICE_AREA_OPTIONS = [
  "Family Law",
  "Matrimonial Law & Divorce",
  "Domestic Violence & Protection",
  "Women Rights & Gender Justice",
  "Criminal Law & Bail",
  "Workplace Harassment (POSH)",
  "Employment & Labor Law",
  "Civil Litigation & Injunctions",
  "Property & Succession Law",
  "Cyber Crime & Online Harassment",
  "Corporate & Commercial Contracts",
  "Consumer Protection",
  "Intellectual Property Law",
  "Immigration & Citizenship",
  "Mediation & Alternate Dispute Resolution",
  "Legal Aid & Pro Bono Services",
] as const;

export const STATE_BAR_COUNCILS = [
  "Bar Council of Maharashtra & Goa",
  "Bar Council of Delhi",
  "Bar Council of Karnataka",
  "Bar Council of Tamil Nadu & Puducherry",
  "Bar Council of Uttar Pradesh",
  "Bar Council of West Bengal",
  "Bar Council of Gujarat",
  "Bar Council of Kerala",
  "Bar Council of Andhra Pradesh",
  "Bar Council of Telangana",
  "Bar Council of Punjab & Haryana",
  "Bar Council of Rajasthan",
  "Bar Council of Madhya Pradesh",
  "Other State Bar Council",
] as const;

export const COURT_OPTIONS = [
  "Supreme Court of India",
  "High Court",
  "District & Sessions Court",
  "Family Court",
  "National Company Law Tribunal (NCLT)",
  "Consumer Disputes Redressal Commission",
  "Central Administrative Tribunal (CAT)",
  "Armed Forces Tribunal",
  "Debt Recovery Tribunal (DRT)",
  "Labour Court & Industrial Tribunal",
] as const;

export interface LegalQualificationItem {
  id: string;
  degreeName: string;
  stream: string;
  university: string;
  college: string;
  country: string;
  completionYear: number;
  certificateFileName?: string;
}

export interface LegalExperienceItem {
  id: string;
  organization: string;
  designation: string;
  practiceArea: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  currentlyWorking: boolean;
  city: string;
  responsibilities: string;
}

export function LawyerOnboardingForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form States
  const [personal, setPersonal] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    displayName: "",
    email: "",
    phone: "",
    alternatePhone: "",
    gender: "FEMALE",
    dateOfBirth: "",
    country: "India",
    state: "Maharashtra",
    city: "Mumbai",
    pinCode: "400001",
    languages: ["English", "Hindi"],
  });

  const [enrollment, setEnrollment] = useState({
    stateBarCouncil: "Bar Council of Maharashtra & Goa",
    enrollmentNumber: "",
    enrollmentYear: new Date().getFullYear() - 6,
    placeOfEnrollment: "Mumbai",
    certificateOfPractice: "COP Issued",
    copNumber: "",
    aibeStatus: "CLEARED",
  });

  const [qualifications, setQualifications] = useState<LegalQualificationItem[]>([
    {
      id: "q-1",
      degreeName: "LLB",
      stream: "Civil & Family Law",
      university: "University of Mumbai",
      college: "Government Law College (GLC)",
      country: "India",
      completionYear: new Date().getFullYear() - 7,
    },
  ]);

  const [practice, setPractice] = useState({
    primary: "Family Law",
    additional: ["Domestic Violence & Protection", "Women Rights & Gender Justice"],
    professionalExpertise: ["Matrimonial mediation", "Domestic violence protection orders", "Maintenance petitions"],
    servicesOffered: "Comprehensive legal counsel, court representation, mediation, and safety injunctions for women.",
    bio: "",
    approach: "Empathetic, fearless, and strictly confidential legal advocacy dedicated to women’s rights.",
  });

  const [experience, setExperience] = useState<{
    totalYears: number;
    currentDesignation: string;
    currentChambers: string;
    history: LegalExperienceItem[];
  }>({
    totalYears: 7,
    currentDesignation: "Advocate & Managing Partner",
    currentChambers: "Nyaya Women Legal Chambers",
    history: [
      {
        id: "exp-1",
        organization: "Nyaya Women Legal Chambers",
        designation: "Principal Advocate",
        practiceArea: "Family & Civil Law",
        employmentType: "INDEPENDENT_PRACTICE",
        startDate: "2020-03",
        endDate: "",
        currentlyWorking: true,
        city: "Mumbai",
        responsibilities: "Leading civil litigation, counseling women facing domestic disputes, and filing urgent protection writs.",
      },
    ],
  });

  const [courts, setCourts] = useState<{
    primaryCourts: string[];
    jurisdictionStates: string[];
    barAssociationMemberships: string;
  }>({
    primaryCourts: [],
    jurisdictionStates: [],
    barAssociationMemberships: "",
  });

  const [office, setOffice] = useState({
    name: "Nyaya Women Legal Chambers",
    practiceType: "CHAMBERS",
    contactNumber: "",
    email: "",
    address: "",
    locality: "Fort",
    city: "Mumbai",
    state: "Maharashtra",
    pinCode: "400001",
    landmark: "Near High Court",
  });

  const [consultation, setConsultation] = useState({
    modes: "BOTH" as "ONLINE" | "IN_PERSON" | "BOTH",
    feeOnline: "1500",
    feeInPerson: "2000",
    durationMinutes: 45,
    bufferMinutes: 15,
    minAdvanceBookingHours: 4,
    maxAdvanceBookingDays: 30,
    cancellationPolicy: "Free rescheduling or cancellation up to 4 hours prior to consultation.",
  });

  const [documents, setDocuments] = useState<{
    enrollmentCertFile?: File | null;
    copCertFile?: File | null;
    degreeCertFile?: File | null;
    idProofFile?: File | null;
    uploadedFiles: { id: string; name: string; kind: string }[];
  }>({
    enrollmentCertFile: null,
    copCertFile: null,
    degreeCertFile: null,
    idProofFile: null,
    uploadedFiles: [],
  });

  const [payout, setPayout] = useState({
    accountHolderName: "",
    bankName: "HDFC Bank",
    accountType: "CURRENT",
    accountNumber: "",
    ifscCode: "HDFC0001234",
    upiId: "",
  });

  const [declarations, setDeclarations] = useState({
    accurateInfo: true,
    ownershipOfCredentials: true,
    agreeToPartnerTerms: true,
    advocateConductAgreement: true,
    clientConfidentialityAgreement: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch Existing Draft on Mount
  useEffect(() => {
    async function fetchDraft() {
      try {
        const data = await api<{
          profile?: {
            practiceAreas: string;
            barCouncilId: string;
            qualifications: string;
            experienceYears: number;
            officeAddress: string;
            city: string;
            bio: string;
            feeMinor: number;
            feeOnlineMinor: number;
            feeInPersonMinor: number;
            modes: string;
            professionalData?: {
              personal?: Partial<typeof personal>;
              enrollment?: Partial<typeof enrollment>;
              education?: { qualificationsList?: LegalQualificationItem[] };
              practice?: Partial<typeof practice>;
              experience?: Partial<typeof experience>;
              courts?: Partial<typeof courts>;
              office?: Partial<typeof office>;
              consultation?: Partial<typeof consultation>;
              payout?: Partial<typeof payout>;
              declarations?: Partial<typeof declarations>;
            };
          };
          verification?: {
            status: string;
            documents?: { file: { id: string; fileName: string }; kind: string }[];
          };
          user?: { name: string; email: string; phone?: string };
        }>("/api/lawyer/provider/draft");

        if (data.user) {
          const cleanName = data.user.name.replace(/^Adv\.?\s*/i, "");
          const parts = cleanName.split(" ");
          setPersonal((p) => ({
            ...p,
            firstName: parts[0] || "",
            lastName: parts.slice(1).join(" ") || "",
            displayName: data.user?.name || "",
            email: data.user?.email || "",
            phone: data.user?.phone || "",
          }));
        }

        if (data.profile) {
          const prof = data.profile;
          setPractice((pr) => ({
            ...pr,
            primary: prof.practiceAreas ? prof.practiceAreas.split(",")[0] || pr.primary : pr.primary,
            bio: prof.bio || pr.bio,
          }));
          setEnrollment((e) => ({
            ...e,
            enrollmentNumber: prof.barCouncilId || e.enrollmentNumber,
          }));
          setOffice((o) => ({
            ...o,
            address: prof.officeAddress || o.address,
            city: prof.city || o.city,
          }));
          setConsultation((c) => ({
            ...c,
            modes: (prof.modes as "ONLINE" | "IN_PERSON" | "BOTH") || "BOTH",
            feeOnline: prof.feeOnlineMinor ? String(prof.feeOnlineMinor / 100) : c.feeOnline,
            feeInPerson: prof.feeInPersonMinor ? String(prof.feeInPersonMinor / 100) : c.feeInPerson,
          }));
          setExperience((exp) => ({
            ...exp,
            totalYears: prof.experienceYears ?? exp.totalYears,
          }));

          if (prof.professionalData) {
            const pd = prof.professionalData;
            if (pd.personal) setPersonal((prev) => ({ ...prev, ...pd.personal }));
            if (pd.enrollment) setEnrollment((prev) => ({ ...prev, ...pd.enrollment }));
            if (pd.education?.qualificationsList) setQualifications(pd.education.qualificationsList);
            if (pd.practice) setPractice((prev) => ({ ...prev, ...pd.practice }));
            if (pd.experience) setExperience((prev) => ({ ...prev, ...pd.experience }));
            if (pd.courts) setCourts((prev) => ({ ...prev, ...pd.courts }));
            if (pd.office) setOffice((prev) => ({ ...prev, ...pd.office }));
            if (pd.consultation) setConsultation((prev) => ({ ...prev, ...pd.consultation }));
            if (pd.payout) setPayout((prev) => ({ ...prev, ...pd.payout }));
            if (pd.declarations) setDeclarations((prev) => ({ ...prev, ...pd.declarations }));
          }
        }

        if (data.verification?.documents) {
          setDocuments((d) => ({
            ...d,
            uploadedFiles: data.verification?.documents?.map((doc) => ({
              id: doc.file.id,
              name: doc.file.fileName,
              kind: doc.kind,
            })) || [],
          }));
        }
      } catch {
        // Fallback default draft state
      } finally {
        setLoading(false);
      }
    }
    void fetchDraft();
  }, []);

  function validateStep(stepIdx: number): boolean {
    const newErrors: Record<string, string> = {};

    if (stepIdx === 0) {
      if (!personal.firstName.trim() || personal.firstName.trim().length < 1) newErrors.firstName = "First name is required.";
      if (!personal.lastName.trim() || personal.lastName.trim().length < 1) newErrors.lastName = "Last name is required.";
      if (!personal.email.trim() || !personal.email.includes("@")) newErrors.email = "Valid professional email is required.";
      if (!personal.phone.trim() || personal.phone.replace(/\D/g, "").length < 10) newErrors.phone = "Valid 10-digit mobile number is required.";
      if (!personal.city.trim()) newErrors.city = "City is required.";
    }

    if (stepIdx === 1) {
      if (!enrollment.enrollmentNumber.trim()) newErrors.enrollmentNumber = "Advocate Bar Council enrollment number is required.";
      if (!enrollment.stateBarCouncil.trim()) newErrors.stateBarCouncil = "State Bar Council selection is required.";
    }

    if (stepIdx === 2) {
      if (qualifications.length === 0) newErrors.qualifications = "Please provide at least one legal degree (e.g. LLB).";
      qualifications.forEach((q, idx) => {
        if (!q.degreeName.trim()) newErrors[`q_degree_${idx}`] = "Degree name is required.";
        if (!q.university.trim()) newErrors[`q_univ_${idx}`] = "University / Institution is required.";
      });
    }

    if (stepIdx === 3) {
      if (!practice.primary.trim()) newErrors.primaryPractice = "Primary practice area is required.";
      if (!practice.bio.trim() || practice.bio.length < 20) newErrors.bio = "Please write a professional biography of at least 20 characters.";
    }

    if (stepIdx === 4) {
      if (experience.totalYears < 0) newErrors.experienceYears = "Experience years cannot be negative.";
    }

    if (stepIdx === 6) {
      if (consultation.modes === "IN_PERSON" || consultation.modes === "BOTH") {
        if (!office.address.trim()) newErrors.officeAddress = "Chamber / Office street address is required for in-person consultations.";
        if (!office.city.trim()) newErrors.officeCity = "City is required.";
        if (!office.pinCode.trim() || office.pinCode.length < 6) newErrors.officePinCode = "Valid 6-digit PIN code is required.";
      }
    }

    if (stepIdx === 7) {
      if (Number(consultation.feeOnline) < 0) newErrors.feeOnline = "Fee cannot be negative.";
      if (Number(consultation.feeInPerson) < 0) newErrors.feeInPerson = "Fee cannot be negative.";
    }

    if (stepIdx === 10) {
      if (
        !declarations.accurateInfo ||
        !declarations.ownershipOfCredentials ||
        !declarations.agreeToPartnerTerms ||
        !declarations.advocateConductAgreement ||
        !declarations.clientConfidentialityAgreement
      ) {
        newErrors.declarations = "All 5 mandatory legal declarations, code of conduct, and confidentiality terms must be confirmed.";
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSaveDraft(silent = false) {
    setSaving(true);
    try {
      const allPracticeAreas = [practice.primary, ...practice.additional].filter(Boolean).join(", ");
      const allQualifications = qualifications.map((q) => `${q.degreeName} (${q.university}, ${q.completionYear})`).join("; ");

      const professionalData = {
        personal,
        enrollment,
        education: { qualificationsList: qualifications },
        practice,
        experience,
        courts,
        office,
        consultation,
        payout,
        declarations,
      };

      await api("/api/lawyer/provider/profile", {
        method: "POST",
        body: JSON.stringify({
          practiceAreas: allPracticeAreas,
          barCouncilId: enrollment.enrollmentNumber || "PENDING-BAR",
          qualifications: allQualifications || "LLB",
          experienceYears: Number(experience.totalYears) || 0,
          officeAddress: office.address || "Chamber Address Pending",
          city: office.city || personal.city || "Mumbai",
          bio: practice.bio || "Advocate specializing in women legal rights and civil remedies.",
          feeOnline: consultation.feeOnline,
          feeInPerson: consultation.feeInPerson,
          fee: consultation.feeOnline,
          modes: consultation.modes,
          professionalData,
        }),
      });

      if (!silent) push("Your application draft has been securely updated.", "ok");
    } catch (err: unknown) {
      if (!silent) push(err instanceof Error ? err.message : "Could not save draft.", "err");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(file: File, kind: string) {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);
      formData.append("purpose", "LAWYER_CREDENTIAL");

      const res = await fetch("/api/files/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Upload failed");

      setDocuments((prev) => ({
        ...prev,
        uploadedFiles: [...prev.uploadedFiles, { id: data.file.id, name: file.name, kind }],
      }));
      push(`${file.name} attached successfully.`, "ok");
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : "File could not be uploaded.", "err");
    }
  }

  async function handleSubmitFinal() {
    // Validate all crucial sections
    for (let i = 0; i < LAWYER_ONBOARDING_STEPS.length; i++) {
      if (!validateStep(i)) {
        setCurrentStep(i);
        push(`Please complete all required fields in Step ${i + 1}: ${LAWYER_ONBOARDING_STEPS[i].title}`, "err");
        return;
      }
    }

    setSubmitting(true);
    try {
      await handleSaveDraft(true);
      await api("/api/lawyer/provider/submit", { method: "POST" });
      push("Your Bar Council credentials and application have been submitted for administrator review.", "ok");
      router.push("/lawyer/verification-status");
    } catch (err: unknown) {
      push(err instanceof Error ? err.message : "Could not submit application.", "err");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--primary-button)]" />
        <p className="text-sm font-semibold text-muted">Loading your professional application...</p>
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      {/* 1. LEFT STEP NAVIGATION PANEL */}
      <aside className="lg:col-span-4 xl:col-span-3">
        <div className="sticky top-24 surface rounded-2xl p-4 md:p-5">
          <p className="text-xs font-bold tracking-[0.16em] text-[var(--primary-button)] uppercase">Application Sections</p>
          <div className="mt-1 flex items-center justify-between text-xs text-muted">
            <span>Progress: {Math.round(((currentStep + 1) / LAWYER_ONBOARDING_STEPS.length) * 100)}%</span>
            <span>{currentStep + 1} of {LAWYER_ONBOARDING_STEPS.length}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--rose-soft)]">
            <div className="h-full bg-[var(--primary-button)] transition-all duration-300" style={{ width: `${((currentStep + 1) / LAWYER_ONBOARDING_STEPS.length) * 100}%` }} />
          </div>

          <nav className="mt-4 space-y-1">
            {LAWYER_ONBOARDING_STEPS.map((step, idx) => {
              const Icon = step.icon;
              const isActive = currentStep === idx;
              const isPast = currentStep > idx;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    if (validateStep(currentStep) || idx < currentStep) setCurrentStep(idx);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                    isActive
                      ? "bg-[var(--rose-soft)] text-[var(--primary-button)] border border-[var(--rose-border)]"
                      : isPast
                      ? "text-[var(--navy)] hover:bg-slate-100"
                      : "text-muted hover:bg-slate-50"
                  }`}
                >
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg ${isActive ? "bg-[var(--primary-button)] text-white" : isPast ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                    {isPast ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                  </span>
                  <span className="truncate">{step.title}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* 2. MAIN FORM WORKSPACE */}
      <main className="lg:col-span-8 xl:col-span-9">
        <div className="surface rounded-3xl p-6 md:p-8 space-y-6">
          <div className="border-b border-line pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--primary-button)]">
                Step {currentStep + 1} of {LAWYER_ONBOARDING_STEPS.length}
              </span>
              <h2 className="mt-1 text-2xl font-black text-[var(--navy)]">{LAWYER_ONBOARDING_STEPS[currentStep].title}</h2>
            </div>
            <button
              type="button"
              onClick={() => handleSaveDraft(false)}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-[var(--navy)] shadow-xs hover:bg-slate-50 transition"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-muted" />}
              Save Draft
            </button>
          </div>

          {/* STEP 1: PERSONAL & CONTACT */}
          {currentStep === 0 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">First Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.firstName}
                    onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })}
                  />
                  {errors.firstName && <p className="mt-1 text-xs text-rose-600">{errors.firstName}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Middle Name</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.middleName}
                    onChange={(e) => setPersonal({ ...personal, middleName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Last Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.lastName}
                    onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })}
                  />
                  {errors.lastName && <p className="mt-1 text-xs text-rose-600">{errors.lastName}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Professional Display Name</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Adv. Priya Sharma"
                    value={personal.displayName}
                    onChange={(e) => setPersonal({ ...personal, displayName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Mobile Phone *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.phone}
                    onChange={(e) => setPersonal({ ...personal, phone: e.target.value })}
                  />
                  {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">City *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.city}
                    onChange={(e) => setPersonal({ ...personal, city: e.target.value })}
                  />
                  {errors.city && <p className="mt-1 text-xs text-rose-600">{errors.city}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">State *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.state}
                    onChange={(e) => setPersonal({ ...personal, state: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">PIN Code *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.pinCode}
                    onChange={(e) => setPersonal({ ...personal, pinCode: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: BAR COUNCIL ENROLLMENT */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">State Bar Council Authority *</label>
                <select
                  className="mt-1.5 w-full text-sm"
                  value={enrollment.stateBarCouncil}
                  onChange={(e) => setEnrollment({ ...enrollment, stateBarCouncil: e.target.value })}
                >
                  {STATE_BAR_COUNCILS.map((council) => (
                    <option key={council} value={council}>{council}</option>
                  ))}
                </select>
                {errors.stateBarCouncil && <p className="mt-1 text-xs text-rose-600">{errors.stateBarCouncil}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Advocate Enrollment Number *</label>
                  <input
                    className="mt-1.5 w-full text-sm font-mono font-bold"
                    placeholder="e.g. MAH/1234/2018"
                    value={enrollment.enrollmentNumber}
                    onChange={(e) => setEnrollment({ ...enrollment, enrollmentNumber: e.target.value })}
                  />
                  {errors.enrollmentNumber && <p className="mt-1 text-xs text-rose-600">{errors.enrollmentNumber}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Year of Enrollment *</label>
                  <input
                    type="number"
                    className="mt-1.5 w-full text-sm"
                    value={enrollment.enrollmentYear}
                    onChange={(e) => setEnrollment({ ...enrollment, enrollmentYear: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">All India Bar Exam (AIBE) Status</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={enrollment.aibeStatus}
                    onChange={(e) => setEnrollment({ ...enrollment, aibeStatus: e.target.value })}
                  >
                    <option value="CLEARED">Cleared / COP Active</option>
                    <option value="PROVISIONAL">Provisional (Enrolled within 2 Years)</option>
                    <option value="EXEMPTED">Exempted (Pre-2010 Enrollment)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Certificate of Practice (COP) No.</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="COP-2019-XXXX (if applicable)"
                    value={enrollment.copNumber}
                    onChange={(e) => setEnrollment({ ...enrollment, copNumber: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: LEGAL QUALIFICATIONS */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-muted">Add your law degrees (LLB, BA LLB, LLM, PhD).</p>
                <button
                  type="button"
                  onClick={() =>
                    setQualifications([
                      ...qualifications,
                      {
                        id: `q-${Date.now()}`,
                        degreeName: "LLM",
                        stream: "Constitutional & Human Rights",
                        university: "",
                        college: "",
                        country: "India",
                        completionYear: new Date().getFullYear() - 3,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Degree
                </button>
              </div>

              {errors.qualifications && <p className="text-xs text-rose-600">{errors.qualifications}</p>}

              {qualifications.map((item, idx) => (
                <div key={item.id} className="surface rounded-2xl border border-line p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--navy)]">Qualification #{idx + 1}</span>
                    {qualifications.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQualifications(qualifications.filter((q) => q.id !== item.id))}
                        className="text-xs text-rose-600 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Degree Name *</label>
                      <input
                        className="mt-1 w-full text-sm"
                        placeholder="LLB / BA LLB / LLM"
                        value={item.degreeName}
                        onChange={(e) => {
                          const updated = [...qualifications];
                          updated[idx].degreeName = e.target.value;
                          setQualifications(updated);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">University / Law College *</label>
                      <input
                        className="mt-1 w-full text-sm"
                        placeholder="National Law School / Mumbai Univ"
                        value={item.university}
                        onChange={(e) => {
                          const updated = [...qualifications];
                          updated[idx].university = e.target.value;
                          setQualifications(updated);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Specialization / Stream</label>
                      <input
                        className="mt-1 w-full text-sm"
                        placeholder="Criminal Law, Family Law, etc."
                        value={item.stream}
                        onChange={(e) => {
                          const updated = [...qualifications];
                          updated[idx].stream = e.target.value;
                          setQualifications(updated);
                        }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Completion Year</label>
                      <input
                        type="number"
                        className="mt-1 w-full text-sm"
                        value={item.completionYear}
                        onChange={(e) => {
                          const updated = [...qualifications];
                          updated[idx].completionYear = Number(e.target.value);
                          setQualifications(updated);
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 4: PRACTICE AREAS & SCOPE */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Primary Practice Area *</label>
                <select
                  className="mt-1.5 w-full text-sm"
                  value={practice.primary}
                  onChange={(e) => setPractice({ ...practice, primary: e.target.value })}
                >
                  {PRACTICE_AREA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
                {errors.primaryPractice && <p className="mt-1 text-xs text-rose-600">{errors.primaryPractice}</p>}
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Additional Practice Disciplines</label>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PRACTICE_AREA_OPTIONS.filter((p) => p !== practice.primary).map((area) => {
                    const isSelected = practice.additional.includes(area);
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => {
                          setPractice({
                            ...practice,
                            additional: isSelected
                              ? practice.additional.filter((a) => a !== area)
                              : [...practice.additional, area],
                          });
                        }}
                        className={`rounded-xl border p-2.5 text-left text-xs font-medium transition ${
                          isSelected
                            ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold"
                            : "border-line bg-white text-muted hover:border-slate-300"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}{area}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Professional Biography * (min 20 characters)</label>
                <textarea
                  rows={4}
                  className="mt-1.5 w-full text-sm"
                  placeholder="Summarize your professional legal career, defense of women's rights, court practice, and clinical philosophy..."
                  value={practice.bio}
                  onChange={(e) => setPractice({ ...practice, bio: e.target.value })}
                />
                {errors.bio && <p className="mt-1 text-xs text-rose-600">{errors.bio}</p>}
              </div>
            </div>
          )}

          {/* STEP 5: EXPERIENCE */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Cumulative Experience (Years) *</label>
                  <input
                    type="number"
                    className="mt-1.5 w-full text-sm font-bold text-[var(--navy)]"
                    value={experience.totalYears}
                    onChange={(e) => setExperience({ ...experience, totalYears: Number(e.target.value) })}
                  />
                  {errors.experienceYears && <p className="mt-1 text-xs text-rose-600">{errors.experienceYears}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Current Designation</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Advocate, Senior Associate, Managing Partner"
                    value={experience.currentDesignation}
                    onChange={(e) => setExperience({ ...experience, currentDesignation: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Current Chambers / Law Firm</label>
                <input
                  className="mt-1.5 w-full text-sm"
                  placeholder="e.g. Nyaya Law Chambers"
                  value={experience.currentChambers}
                  onChange={(e) => setExperience({ ...experience, currentChambers: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* STEP 6: COURTS & JURISDICTIONS */}
          {currentStep === 5 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Courts & Forums of Regular Practice</label>
                <p className="mt-1 text-xs text-muted">Select all courts where you actively represent clients.</p>
                <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {COURT_OPTIONS.map((court) => {
                    const isSelected = courts.primaryCourts.includes(court);
                    return (
                      <button
                        key={court}
                        type="button"
                        onClick={() => {
                          setCourts({
                            ...courts,
                            primaryCourts: isSelected
                              ? courts.primaryCourts.filter((c) => c !== court)
                              : [...courts.primaryCourts, court],
                          });
                        }}
                        className={`rounded-xl border p-3 text-left text-xs font-medium transition ${
                          isSelected
                            ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold"
                            : "border-line bg-white text-muted hover:border-slate-300"
                        }`}
                      >
                        {isSelected ? "✓ " : "+ "}{court}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Bar Association Memberships</label>
                <input
                  className="mt-1.5 w-full text-sm"
                  placeholder="High Court Bar Association, District Advocates Bar"
                  value={courts.barAssociationMemberships}
                  onChange={(e) => setCourts({ ...courts, barAssociationMemberships: e.target.value })}
                />
              </div>
            </div>
          )}

          {/* STEP 7: CHAMBERS & OFFICE */}
          {currentStep === 6 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Chamber / Office Street Address *</label>
                <input
                  className="mt-1.5 w-full text-sm"
                  placeholder="Suite 401, Nariman Point / High Court Chambers"
                  value={office.address}
                  onChange={(e) => setOffice({ ...office, address: e.target.value })}
                />
                {errors.officeAddress && <p className="mt-1 text-xs text-rose-600">{errors.officeAddress}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">City *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={office.city}
                    onChange={(e) => setOffice({ ...office, city: e.target.value })}
                  />
                  {errors.officeCity && <p className="mt-1 text-xs text-rose-600">{errors.officeCity}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">State *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={office.state}
                    onChange={(e) => setOffice({ ...office, state: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">PIN Code *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={office.pinCode}
                    onChange={(e) => setOffice({ ...office, pinCode: e.target.value })}
                  />
                  {errors.officePinCode && <p className="mt-1 text-xs text-rose-600">{errors.officePinCode}</p>}
                </div>
              </div>
            </div>
          )}

          {/* STEP 8: CONSULTATION MODES & FEES */}
          {currentStep === 7 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Permitted Consultation Modes *</label>
                <select
                  className="mt-1.5 w-full text-sm"
                  value={consultation.modes}
                  onChange={(e) => setConsultation({ ...consultation, modes: e.target.value as "ONLINE" | "IN_PERSON" | "BOTH" })}
                >
                  <option value="BOTH">Both Encrypted Video & In-Person Chambers</option>
                  <option value="ONLINE">Online Encrypted Video Consultation Only</option>
                  <option value="IN_PERSON">In-Person Chambers Meeting Only</option>
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Online Consultation Tariff (₹) *</label>
                  <input
                    type="number"
                    className="mt-1.5 w-full text-sm font-bold"
                    value={consultation.feeOnline}
                    onChange={(e) => setConsultation({ ...consultation, feeOnline: e.target.value })}
                  />
                  {errors.feeOnline && <p className="mt-1 text-xs text-rose-600">{errors.feeOnline}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">In-Person Chamber Tariff (₹) *</label>
                  <input
                    type="number"
                    className="mt-1.5 w-full text-sm font-bold"
                    value={consultation.feeInPerson}
                    onChange={(e) => setConsultation({ ...consultation, feeInPerson: e.target.value })}
                  />
                  {errors.feeInPerson && <p className="mt-1 text-xs text-rose-600">{errors.feeInPerson}</p>}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Consultation Duration</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={consultation.durationMinutes}
                    onChange={(e) => setConsultation({ ...consultation, durationMinutes: Number(e.target.value) })}
                  >
                    <option value={30}>30 Minutes</option>
                    <option value={45}>45 Minutes (Recommended)</option>
                    <option value={60}>60 Minutes</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Minimum Advance Notice</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={consultation.minAdvanceBookingHours}
                    onChange={(e) => setConsultation({ ...consultation, minAdvanceBookingHours: Number(e.target.value) })}
                  >
                    <option value={2}>2 Hours</option>
                    <option value={4}>4 Hours</option>
                    <option value={12}>12 Hours</option>
                    <option value={24}>24 Hours</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 9: DOCUMENTS */}
          {currentStep === 8 && (
            <div className="space-y-4">
              <p className="text-xs text-muted leading-relaxed">
                Upload confidential credential documents for administrator verification. Documents are stored in an encrypted private vault and are never publicly accessible.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="surface rounded-2xl border border-line p-4 space-y-2">
                  <span className="text-xs font-bold text-[var(--navy)] block">Bar Council Enrollment Certificate *</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFileUpload(file, "BAR_COUNCIL_CERTIFICATE");
                    }}
                    className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--rose-soft)] file:px-3 file:py-1 file:text-xs file:font-bold file:text-[var(--primary-button)]"
                  />
                </div>

                <div className="surface rounded-2xl border border-line p-4 space-y-2">
                  <span className="text-xs font-bold text-[var(--navy)] block">Certificate of Practice / Law Degree *</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleFileUpload(file, "LAW_DEGREE_CERTIFICATE");
                    }}
                    className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--rose-soft)] file:px-3 file:py-1 file:text-xs file:font-bold file:text-[var(--primary-button)]"
                  />
                </div>
              </div>

              {documents.uploadedFiles.length > 0 && (
                <div className="surface rounded-2xl border border-line p-4">
                  <span className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider block mb-2">Attached Credentials ({documents.uploadedFiles.length})</span>
                  <ul className="space-y-1.5 text-xs text-muted">
                    {documents.uploadedFiles.map((doc, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        <span className="font-semibold text-[var(--navy)]">{doc.name}</span>
                        <span className="text-xs text-slate-400">({doc.kind})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* STEP 10: PAYOUT */}
          {currentStep === 9 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--rose-border)] bg-[var(--rose-soft)]/50 p-4 text-xs text-[var(--navy)]">
                <strong>Legal Settlement Account:</strong> Consultation honorariums and fees are credited directly to your verified bank account according to platform partner terms.
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Account Holder Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Advocate Priya Sharma"
                    value={payout.accountHolderName}
                    onChange={(e) => setPayout({ ...payout, accountHolderName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Bank Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={payout.bankName}
                    onChange={(e) => setPayout({ ...payout, bankName: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Account Number *</label>
                  <input
                    type="password"
                    className="mt-1.5 w-full text-sm font-mono"
                    value={payout.accountNumber}
                    onChange={(e) => setPayout({ ...payout, accountNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">IFSC Code *</label>
                  <input
                    className="mt-1.5 w-full text-sm font-mono font-bold uppercase"
                    value={payout.ifscCode}
                    onChange={(e) => setPayout({ ...payout, ifscCode: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 11: REVIEW & DECLARATIONS */}
          {currentStep === 10 && (
            <div className="space-y-6">
              <div className="surface rounded-2xl border border-line p-5 space-y-4 text-xs">
                <div className="border-b border-line pb-3">
                  <span className="font-bold text-sm text-[var(--navy)]">Review Summary</span>
                  <p className="text-muted">Verify your application before submitting for Bar Council credentials review.</p>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><strong>Advocate Name:</strong> {personal.displayName || `${personal.firstName} ${personal.lastName}`}</div>
                  <div><strong>Enrollment:</strong> {enrollment.enrollmentNumber} ({enrollment.stateBarCouncil})</div>
                  <div><strong>Primary Practice:</strong> {practice.primary}</div>
                  <div><strong>Experience:</strong> {experience.totalYears} Years</div>
                  <div><strong>Chamber Location:</strong> {office.address}, {office.city}</div>
                  <div><strong>Consultation Fee:</strong> Online ₹{consultation.feeOnline} · In-Person ₹{consultation.feeInPerson}</div>
                </div>
              </div>

              <div className="space-y-3">
                <span className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider block">Mandatory Advocate Declarations *</span>
                
                <label className="flex items-start gap-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.accurateInfo}
                    onChange={(e) => setDeclarations({ ...declarations, accurateInfo: e.target.checked })}
                  />
                  <span>I solemnly declare that all professional statements, enrollment numbers, and qualifications submitted herein are genuine and correct.</span>
                </label>

                <label className="flex items-start gap-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.ownershipOfCredentials}
                    onChange={(e) => setDeclarations({ ...declarations, ownershipOfCredentials: e.target.checked })}
                  />
                  <span>I certify that I hold an active license to practice law under the Advocates Act, 1961, and have not been suspended or disbarred by any Bar Council.</span>
                </label>

                <label className="flex items-start gap-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.agreeToPartnerTerms}
                    onChange={(e) => setDeclarations({ ...declarations, agreeToPartnerTerms: e.target.checked })}
                  />
                  <span>I agree to Fight D Fear platform partner terms, strict client confidentiality standards, and conflict-of-interest screening rules.</span>
                </label>

                <label className="flex items-start gap-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.advocateConductAgreement}
                    onChange={(e) => setDeclarations({ ...declarations, advocateConductAgreement: e.target.checked })}
                  />
                  <span>I affirm adherence to the Bar Council of India Standards of Professional Conduct and Etiquette under Chapter II of the BCI Rules.</span>
                </label>

                <label className="flex items-start gap-3 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded border-line text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.clientConfidentialityAgreement}
                    onChange={(e) => setDeclarations({ ...declarations, clientConfidentialityAgreement: e.target.checked })}
                  />
                  <span>I undertake that all client communications, case details, and exchanged documents remain strictly privileged under Section 126 of the Indian Evidence Act.</span>
                </label>

                {errors.declarations && <p className="text-xs text-rose-600 font-bold">{errors.declarations}</p>}
              </div>
            </div>
          )}

          {/* STEP CONTROLS FOOTER */}
          <div className="border-t border-line pt-6 flex items-center justify-between">
            <button
              type="button"
              disabled={currentStep === 0}
              onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
              className={`inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-bold transition ${
                currentStep === 0 ? "opacity-40 cursor-not-allowed text-muted" : "text-[var(--navy)] hover:bg-slate-50"
              }`}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>

            {currentStep < LAWYER_ONBOARDING_STEPS.length - 1 ? (
              <button
                type="button"
                onClick={async () => {
                  if (validateStep(currentStep)) {
                    await handleSaveDraft(true);
                    setCurrentStep((prev) => prev + 1);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-6 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-[var(--primary-button-hover)]"
              >
                Save & Continue <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmitFinal}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-md transition hover:bg-emerald-700"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Submit Application for Review
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
