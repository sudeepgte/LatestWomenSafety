"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Award,
  GraduationCap,
  Stethoscope,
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
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

export const ONBOARDING_STEPS = [
  { id: "personal", title: "Personal & Contact", icon: User },
  { id: "registration", title: "Medical Registration", icon: Award },
  { id: "education", title: "Education & Degrees", icon: GraduationCap },
  { id: "specialization", title: "Specialization & Scope", icon: Stethoscope },
  { id: "experience", title: "Clinical Experience", icon: Briefcase },
  { id: "clinic", title: "Clinic & Practice", icon: Building2 },
  { id: "consultation", title: "Consultation Modes & Fees", icon: CalendarCheck },
  { id: "documents", title: "Credential Documents", icon: FileCheck2 },
  { id: "payout", title: "Settlement & Banking", icon: CreditCard },
  { id: "review", title: "Declarations & Submit", icon: ShieldCheck },
] as const;

export const SPECIALIZATION_OPTIONS = [
  "General Medicine",
  "Gynecology",
  "Obstetrics & Gynecology",
  "Dermatology",
  "Pediatrics",
  "Psychiatry",
  "Clinical Psychology",
  "Cardiology",
  "Endocrinology",
  "Dentistry",
  "Nutrition & Dietetics",
  "Physiotherapy",
  "Orthopedics",
  "Ophthalmology",
  "ENT",
  "Oncology",
] as const;

export const MEDICAL_COUNCILS = [
  "National Medical Commission (NMC)",
  "Maharashtra Medical Council",
  "Karnataka Medical Council",
  "Delhi Medical Council",
  "Tamil Nadu Medical Council",
  "Uttar Pradesh Medical Council",
  "West Bengal Medical Council",
  "Gujarat Medical Council",
  "Kerala State Medical Council",
  "Andhra Pradesh Medical Council",
  "Telangana State Medical Council",
  "Other State Medical Council",
] as const;

interface QualificationItem {
  id: string;
  degreeName: string;
  stream: string;
  university: string;
  college: string;
  country: string;
  completionYear: number;
  certificateFileName?: string;
}

interface ExperienceItem {
  id: string;
  organization: string;
  designation: string;
  department: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  currentlyWorking: boolean;
  city: string;
  responsibilities: string;
}

export function DoctorOnboardingForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form State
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

  const [registration, setRegistration] = useState({
    category: "ALLOPATHY",
    authority: "National Medical Commission (NMC)",
    councilState: "Maharashtra",
    registrationNumber: "",
    registrationYear: new Date().getFullYear() - 5,
    registrationType: "PERMANENT",
  });

  const [qualifications, setQualifications] = useState<QualificationItem[]>([
    {
      id: "q-1",
      degreeName: "MBBS",
      stream: "General Medicine",
      university: "Maharashtra University of Health Sciences",
      college: "Grant Medical College",
      country: "India",
      completionYear: new Date().getFullYear() - 6,
    },
  ]);

  const [specialization, setSpecialization] = useState({
    primary: "Gynecology",
    additional: [] as string[],
    clinicalExpertise: ["High-risk pregnancy", "PCOS/PCOD", "Laparoscopic surgery"],
    servicesOffered: "Comprehensive women healthcare, antenatal counseling, and preventive screenings.",
    conditionsTreated: "PCOS, menstrual irregularities, prenatal care, menopause management.",
    bio: "",
    approach: "Patient-centered, compassionate and evidence-based clinical practice.",
  });

  const [experience, setExperience] = useState<{
    totalYears: number;
    currentDesignation: string;
    currentHospital: string;
    history: ExperienceItem[];
  }>({
    totalYears: 8,
    currentDesignation: "Senior Consultant",
    currentHospital: "City Women Hospital",
    history: [
      {
        id: "exp-1",
        organization: "City Women Hospital",
        designation: "Consultant Obstetrician",
        department: "Obstetrics & Gynecology",
        employmentType: "FULL_TIME",
        startDate: "2020-01",
        endDate: "",
        currentlyWorking: true,
        city: "Mumbai",
        responsibilities: "Leading maternal care consultations and clinical diagnostics.",
      },
    ],
  });

  const [clinic, setClinic] = useState({
    name: "Aura Women Health Clinic",
    practiceType: "PRIVATE_CLINIC",
    contactNumber: "",
    address: "",
    locality: "Bandra West",
    city: "Mumbai",
    state: "Maharashtra",
    pinCode: "400050",
    landmark: "Near Metro Station",
  });

  const [consultation, setConsultation] = useState({
    modes: "BOTH" as "ONLINE" | "IN_PERSON" | "BOTH",
    feeOnline: "600",
    feeInPerson: "1000",
    durationMinutes: 30,
    bufferMinutes: 10,
    minAdvanceBookingHours: 2,
    maxAdvanceBookingDays: 30,
    cancellationPolicy: "Free cancellation up to 4 hours before the appointment.",
  });

  const [documents, setDocuments] = useState<{
    registrationCertFile?: File | null;
    degreeCertFile?: File | null;
    idProofFile?: File | null;
    uploadedFiles: { id: string; name: string; kind: string }[];
  }>({
    registrationCertFile: null,
    degreeCertFile: null,
    idProofFile: null,
    uploadedFiles: [],
  });

  const [payout, setPayout] = useState({
    accountHolderName: "",
    bankName: "State Bank of India",
    accountType: "SAVINGS",
    accountNumber: "",
    ifscCode: "SBIN0001234",
    upiId: "",
  });

  const [declarations, setDeclarations] = useState({
    accurateInfo: true,
    ownershipOfCredentials: true,
    agreeToPartnerTerms: true,
    understandVerificationPolicy: true,
    ethicalPracticeAgreement: true,
  });

  // Step validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Fetch Existing Draft on Mount
  useEffect(() => {
    async function fetchDraft() {
      try {
        const data = await api<{
          profile?: {
            specialization: string;
            qualifications: string;
            registrationNumber: string;
            experienceYears: number;
            clinicName: string;
            clinicAddress: string;
            city: string;
            bio: string;
            feeInPersonMinor: number;
            feeOnlineMinor: number;
            modes: string;
            professionalData?: {
              personal?: Partial<typeof personal>;
              registration?: Partial<typeof registration>;
              education?: { qualificationsList?: QualificationItem[] };
              specialization?: Partial<typeof specialization>;
              experience?: Partial<typeof experience>;
              clinic?: Partial<typeof clinic>;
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
        }>("/api/doctors/provider/draft");

        if (data.user) {
          const parts = data.user.name.split(" ");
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
          setSpecialization((s) => ({
            ...s,
            primary: prof.specialization || s.primary,
            bio: prof.bio || s.bio,
          }));
          setRegistration((r) => ({
            ...r,
            registrationNumber: prof.registrationNumber || r.registrationNumber,
          }));
          setClinic((c) => ({
            ...c,
            name: prof.clinicName || c.name,
            address: prof.clinicAddress || c.address,
            city: prof.city || c.city,
          }));
          setConsultation((cs) => ({
            ...cs,
            modes: (prof.modes as "ONLINE" | "IN_PERSON" | "BOTH") || "BOTH",
            feeInPerson: prof.feeInPersonMinor ? String(prof.feeInPersonMinor / 100) : cs.feeInPerson,
            feeOnline: prof.feeOnlineMinor ? String(prof.feeOnlineMinor / 100) : cs.feeOnline,
          }));
          setExperience((e) => ({
            ...e,
            totalYears: prof.experienceYears ?? e.totalYears,
          }));

          // If comprehensive professionalData was persisted
          if (prof.professionalData) {
            const pd = prof.professionalData;
            if (pd.personal) setPersonal((prev) => ({ ...prev, ...pd.personal }));
            if (pd.registration) setRegistration((prev) => ({ ...prev, ...pd.registration }));
            if (pd.education?.qualificationsList) setQualifications(pd.education.qualificationsList);
            if (pd.specialization) setSpecialization((prev) => ({ ...prev, ...pd.specialization }));
            if (pd.experience) setExperience((prev) => ({ ...prev, ...pd.experience }));
            if (pd.clinic) setClinic((prev) => ({ ...prev, ...pd.clinic }));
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
        // First time draft, default initialized
      } finally {
        setLoading(false);
      }
    }
    void fetchDraft();
  }, []);

  // Validation function per step
  function validateStep(stepIdx: number): boolean {
    const newErrors: Record<string, string> = {};

    if (stepIdx === 0) {
      if (!personal.firstName.trim()) newErrors.firstName = "First name is required.";
      if (!personal.lastName.trim()) newErrors.lastName = "Last name is required.";
      if (!personal.displayName.trim()) newErrors.displayName = "Display name is required.";
      if (!personal.city.trim()) newErrors.city = "City is required.";
      if (!personal.state.trim()) newErrors.state = "State is required.";
      if (!/^\d{6}$/.test(personal.pinCode)) newErrors.pinCode = "PIN code must be exactly 6 digits.";
    }

    if (stepIdx === 1) {
      if (!registration.registrationNumber.trim() || registration.registrationNumber.trim().length < 3) {
        newErrors.registrationNumber = "Valid medical registration number required (min 3 chars).";
      }
      if (!registration.authority.trim()) newErrors.authority = "Registration authority required.";
    }

    if (stepIdx === 2) {
      if (qualifications.length === 0) {
        newErrors.qualifications = "Please add at least one medical qualification.";
      } else {
        qualifications.forEach((q, i) => {
          if (!q.degreeName.trim()) newErrors[`degree_${i}`] = "Degree name required.";
          if (!q.university.trim()) newErrors[`univ_${i}`] = "University required.";
        });
      }
    }

    if (stepIdx === 3) {
      if (!specialization.primary.trim()) newErrors.primary = "Primary specialization is required.";
      if (!specialization.bio.trim() || specialization.bio.trim().length < 20) {
        newErrors.bio = "Professional biography must be at least 20 characters.";
      }
    }

    if (stepIdx === 4) {
      if (experience.totalYears < 0 || experience.totalYears > 60) {
        newErrors.totalYears = "Years of experience must be between 0 and 60.";
      }
      if (!experience.currentDesignation.trim()) newErrors.currentDesignation = "Current designation required.";
      if (!experience.currentHospital.trim()) newErrors.currentHospital = "Current hospital/clinic required.";
    }

    if (stepIdx === 5) {
      if (consultation.modes !== "ONLINE") {
        if (!clinic.name.trim()) newErrors.clinicName = "Clinic/hospital name required.";
        if (!clinic.address.trim() || clinic.address.trim().length < 5) {
          newErrors.clinicAddress = "Detailed clinic address required (min 5 chars).";
        }
        if (!clinic.city.trim()) newErrors.clinicCity = "Clinic city required.";
      }
    }

    if (stepIdx === 6) {
      if (!consultation.feeInPerson.trim() || isNaN(Number(consultation.feeInPerson)) || Number(consultation.feeInPerson) < 0) {
        newErrors.feeInPerson = "Valid non-negative in-person fee required.";
      }
      if (!consultation.feeOnline.trim() || isNaN(Number(consultation.feeOnline)) || Number(consultation.feeOnline) < 0) {
        newErrors.feeOnline = "Valid non-negative online fee required.";
      }
    }

    if (stepIdx === 7) {
      const hasUploaded = documents.uploadedFiles.length > 0;
      const hasNew = !!documents.registrationCertFile || !!documents.degreeCertFile;
      if (!hasUploaded && !hasNew) {
        newErrors.documents = "Please upload at least one verification credential document.";
      }
    }

    if (stepIdx === 9) {
      if (!declarations.accurateInfo) newErrors.accurateInfo = "You must confirm accuracy of provided information.";
      if (!declarations.agreeToPartnerTerms) newErrors.agreeToPartnerTerms = "You must agree to professional partner terms.";
      if (!declarations.understandVerificationPolicy) newErrors.understandVerificationPolicy = "You must acknowledge verification policies.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  // Save Draft (Silent / On Click)
  async function persistDraft(notify = true): Promise<boolean> {
    setSaving(true);
    try {
      const payload = {
        specialization: specialization.primary,
        qualifications: qualifications.map((q) => q.degreeName).join(", ") || "MBBS",
        registrationNumber: registration.registrationNumber || "REG-PENDING",
        experienceYears: Number(experience.totalYears) || 0,
        clinicName: clinic.name || "Consultation Clinic",
        clinicAddress: clinic.address || "Medical Suites, City Center",
        city: clinic.city || personal.city || "Mumbai",
        bio: specialization.bio || "Dedicated healthcare practitioner providing compassionate medical care.",
        feeInPerson: consultation.feeInPerson || "500",
        feeOnline: consultation.feeOnline || "400",
        modes: consultation.modes,
        professionalData: {
          personal,
          registration,
          education: {
            primaryDegree: qualifications[0]?.degreeName || "MBBS",
            qualificationsList: qualifications,
          },
          specialization,
          experience,
          clinic,
          consultation,
          payout,
          declarations,
        },
      };

      await api("/api/doctors/provider/profile", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      // Handle any pending document uploads
      if (documents.registrationCertFile) {
        const upload = new FormData();
        upload.set("file", documents.registrationCertFile);
        upload.set("purpose", "verification");
        upload.set("kind", "medical-registration");
        const res = await api<{ file?: { id: string; fileName: string }; data?: { id: string; fileName: string }; id?: string; fileName?: string }>("/api/uploads", {
          method: "POST",
          body: upload,
        });
        const fileId = res.file?.id || res.data?.id || res.id || `file-${Date.now()}`;
        const fileName = res.file?.fileName || res.data?.fileName || res.fileName || documents.registrationCertFile.name;
        setDocuments((prev) => ({
          ...prev,
          registrationCertFile: null,
          uploadedFiles: [...prev.uploadedFiles, { id: fileId, name: fileName, kind: "medical-registration" }],
        }));
      }

      if (documents.degreeCertFile) {
        const upload = new FormData();
        upload.set("file", documents.degreeCertFile);
        upload.set("purpose", "verification");
        upload.set("kind", "degree-certificate");
        const res = await api<{ file?: { id: string; fileName: string }; data?: { id: string; fileName: string }; id?: string; fileName?: string }>("/api/uploads", {
          method: "POST",
          body: upload,
        });
        const fileId = res.file?.id || res.data?.id || res.id || `file-${Date.now()}`;
        const fileName = res.file?.fileName || res.data?.fileName || res.fileName || documents.degreeCertFile.name;
        setDocuments((prev) => ({
          ...prev,
          degreeCertFile: null,
          uploadedFiles: [...prev.uploadedFiles, { id: fileId, name: fileName, kind: "degree-certificate" }],
        }));
      }

      if (notify) push("Professional onboarding draft saved.");
      return true;
    } catch (err) {
      if (notify) push(err instanceof Error ? err.message : "Failed to save draft.", "err");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Next Step Handler
  async function handleNext() {
    if (!validateStep(currentStep)) {
      push("Please resolve the highlighted fields to continue.", "err");
      return;
    }
    await persistDraft(false);
    setCurrentStep((prev) => Math.min(prev + 1, ONBOARDING_STEPS.length - 1));
  }

  // Final Submit Handler
  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!validateStep(9)) {
      push("Please accept all required professional declarations.", "err");
      return;
    }
    setSubmitting(true);
    try {
      const saved = await persistDraft(false);
      if (!saved) throw new Error("Could not save application data before submission.");
      await api("/api/doctors/provider/submit", { method: "POST" });
      push("Application submitted for administrative verification.");
      router.push("/doctors/verification-status");
      router.refresh();
    } catch (err) {
      push(err instanceof Error ? err.message : "Submission failed.", "err");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex h-72 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--primary-button)]" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      {/* ONBOARDING TOP BAR */}
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--primary-button)] uppercase tracking-wider">
            <ShieldCheck className="h-4 w-4" /> Professional Practitioner Credentialing
          </span>
          <h2 className="mt-1 text-2xl font-black text-[var(--navy)] sm:text-3xl">
            {ONBOARDING_STEPS[currentStep].title}
          </h2>
          <p className="mt-1 text-xs text-muted">
            Step {currentStep + 1} of {ONBOARDING_STEPS.length} · Medical Council Verification Protocol
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void persistDraft(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition-colors"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 text-muted" />}
            <span>Save Draft</span>
          </button>
        </div>
      </div>

      {/* WORKSPACE GRID: LEFT STEP NAVIGATION (DESKTOP) + RIGHT FORM CONTAINER */}
      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* LEFT STEP NAV (4 Cols) */}
        <aside className="lg:col-span-4">
          <nav className="surface p-4 space-y-1 rounded-2xl border border-line">
            {ONBOARDING_STEPS.map((stepItem, idx) => {
              const isCurrent = idx === currentStep;
              const isDone = idx < currentStep;
              return (
                <button
                  key={stepItem.id}
                  type="button"
                  onClick={() => {
                    if (idx < currentStep || validateStep(currentStep)) {
                      void persistDraft(false);
                      setCurrentStep(idx);
                    }
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left transition-all ${
                    isCurrent
                      ? "bg-rose-50 border border-[var(--rose-border)] text-[var(--primary-button)] font-bold shadow-xs"
                      : isDone
                      ? "text-[var(--navy)] hover:bg-slate-50 font-semibold"
                      : "text-muted hover:bg-slate-50 font-medium"
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-xs font-bold ${
                      isCurrent
                        ? "bg-[var(--primary-button)] text-white"
                        : isDone
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                  </span>
                  <span className="text-xs">{stepItem.title}</span>
                  {isCurrent && <ChevronRight className="ml-auto h-4 w-4 text-[var(--primary-button)]" />}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* RIGHT MAIN FORM WORKSPACE (8 Cols) */}
        <main className="surface p-6 sm:p-8 rounded-2xl border border-line lg:col-span-8 shadow-sm">
          {/* SECTION 1: PERSONAL & CONTACT */}
          {currentStep === 0 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Personal Identification & Contact</h3>
                <p className="mt-1 text-xs text-muted">Prefilled from your registered account. Update clinic correspondence address below.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">First Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.firstName}
                    onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })}
                  />
                  {errors.firstName && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.firstName}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Last Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.lastName}
                    onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })}
                  />
                  {errors.lastName && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.lastName}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Professional Display Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.displayName}
                    placeholder="Dr. Priya Sharma, MD"
                    onChange={(e) => setPersonal({ ...personal, displayName: e.target.value })}
                  />
                  {errors.displayName && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.displayName}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Email (Account)</label>
                  <input className="mt-1.5 w-full text-sm bg-slate-50 text-slate-500" disabled value={personal.email} />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Mobile Number</label>
                  <input className="mt-1.5 w-full text-sm bg-slate-50 text-slate-500" disabled value={personal.phone || "Verified"} />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">State *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.state}
                    onChange={(e) => setPersonal({ ...personal, state: e.target.value })}
                  />
                  {errors.state && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.state}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">City *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={personal.city}
                    onChange={(e) => setPersonal({ ...personal, city: e.target.value })}
                  />
                  {errors.city && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.city}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">PIN Code *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    maxLength={6}
                    value={personal.pinCode}
                    onChange={(e) => setPersonal({ ...personal, pinCode: e.target.value.replace(/\D/g, "") })}
                  />
                  {errors.pinCode && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.pinCode}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Gender Verification</label>
                  <input className="mt-1.5 w-full text-sm bg-slate-50 text-slate-500" disabled value="Female (Women Healthcare Network)" />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: MEDICAL REGISTRATION & LICENSURE */}
          {currentStep === 1 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Medical Council Licensure & Registration</h3>
                <p className="mt-1 text-xs text-muted">Authoritative credentials required by regulatory standards.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Registration Authority / Council *</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={registration.authority}
                    onChange={(e) => setRegistration({ ...registration, authority: e.target.value })}
                  >
                    {MEDICAL_COUNCILS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Medical Registration Number *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="MCI-2018-987654"
                    value={registration.registrationNumber}
                    onChange={(e) => setRegistration({ ...registration, registrationNumber: e.target.value })}
                  />
                  {errors.registrationNumber && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.registrationNumber}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Registration Year</label>
                  <input
                    type="number"
                    min={1960}
                    max={new Date().getFullYear()}
                    className="mt-1.5 w-full text-sm"
                    value={registration.registrationYear}
                    onChange={(e) => setRegistration({ ...registration, registrationYear: Number(e.target.value) })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Council State</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={registration.councilState}
                    onChange={(e) => setRegistration({ ...registration, councilState: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Registration Type</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={registration.registrationType}
                    onChange={(e) => setRegistration({ ...registration, registrationType: e.target.value })}
                  >
                    <option value="PERMANENT">Permanent Medical Registration</option>
                    <option value="RENEWED">Renewed State Council Registration</option>
                    <option value="PROVISIONAL">Provisional Council Registration</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: EDUCATION & QUALIFICATIONS */}
          {currentStep === 2 && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h3 className="text-base font-bold text-[var(--navy)]">Education & Degrees</h3>
                  <p className="mt-1 text-xs text-muted">Add your primary qualification and postgraduate degrees.</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setQualifications([
                      ...qualifications,
                      {
                        id: `q-${Date.now()}`,
                        degreeName: "MD",
                        stream: "Obstetrics & Gynecology",
                        university: "AIIMS New Delhi",
                        college: "All India Institute of Medical Sciences",
                        country: "India",
                        completionYear: new Date().getFullYear() - 2,
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-rose-50 px-3 py-1.5 text-xs font-bold text-[var(--primary-button)] hover:bg-rose-100 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Degree
                </button>
              </div>

              {errors.qualifications && <p className="text-xs font-semibold text-rose-600">{errors.qualifications}</p>}

              <div className="space-y-4">
                {qualifications.map((q, idx) => (
                  <div key={q.id} className="relative rounded-xl border border-line p-4 bg-slate-50/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--navy)] uppercase tracking-wider">
                        Qualification #{idx + 1}
                      </span>
                      {qualifications.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setQualifications(qualifications.filter((item) => item.id !== q.id))}
                          className="text-muted hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase">Degree Name *</label>
                        <input
                          className="mt-1 w-full text-sm bg-white"
                          placeholder="MBBS, MD, MS, DNB"
                          value={q.degreeName}
                          onChange={(e) => {
                            const updated = [...qualifications];
                            updated[idx].degreeName = e.target.value;
                            setQualifications(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase">Specialization Stream</label>
                        <input
                          className="mt-1 w-full text-sm bg-white"
                          placeholder="Obstetrics & Gynecology"
                          value={q.stream}
                          onChange={(e) => {
                            const updated = [...qualifications];
                            updated[idx].stream = e.target.value;
                            setQualifications(updated);
                          }}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-muted uppercase">University / Institution *</label>
                        <input
                          className="mt-1 w-full text-sm bg-white"
                          value={q.university}
                          onChange={(e) => {
                            const updated = [...qualifications];
                            updated[idx].university = e.target.value;
                            setQualifications(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase">Completion Year</label>
                        <input
                          type="number"
                          className="mt-1 w-full text-sm bg-white"
                          value={q.completionYear}
                          onChange={(e) => {
                            const updated = [...qualifications];
                            updated[idx].completionYear = Number(e.target.value);
                            setQualifications(updated);
                          }}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-muted uppercase">Country</label>
                        <input
                          className="mt-1 w-full text-sm bg-white"
                          value={q.country}
                          onChange={(e) => {
                            const updated = [...qualifications];
                            updated[idx].country = e.target.value;
                            setQualifications(updated);
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SECTION 4: SPECIALIZATION & SCOPE */}
          {currentStep === 3 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Clinical Specialization & Biography</h3>
                <p className="mt-1 text-xs text-muted">Defines how your clinical profile is presented to members seeking care.</p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Primary Clinical Specialization *</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={specialization.primary}
                    onChange={(e) => setSpecialization({ ...specialization, primary: e.target.value })}
                  >
                    {SPECIALIZATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Professional Biography *</label>
                  <textarea
                    rows={4}
                    className="mt-1.5 w-full text-sm"
                    placeholder="Provide a detailed clinical overview of your healthcare background (at least 20 characters)..."
                    value={specialization.bio}
                    onChange={(e) => setSpecialization({ ...specialization, bio: e.target.value })}
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-muted">
                    <span>{specialization.bio.length} characters</span>
                    <span>Min 20 characters required</span>
                  </div>
                  {errors.bio && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.bio}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Services & Clinical Focus</label>
                  <textarea
                    rows={2}
                    className="mt-1.5 w-full text-sm"
                    value={specialization.servicesOffered}
                    onChange={(e) => setSpecialization({ ...specialization, servicesOffered: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: CLINICAL EXPERIENCE */}
          {currentStep === 4 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Professional Clinical Experience</h3>
                <p className="mt-1 text-xs text-muted">Document cumulative practice duration and hospital associations.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Total Experience (Years) *</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    className="mt-1.5 w-full text-sm"
                    value={experience.totalYears}
                    onChange={(e) => setExperience({ ...experience, totalYears: Number(e.target.value) })}
                  />
                  {errors.totalYears && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.totalYears}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Current Designation *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Senior Consultant / Specialist"
                    value={experience.currentDesignation}
                    onChange={(e) => setExperience({ ...experience, currentDesignation: e.target.value })}
                  />
                  {errors.currentDesignation && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.currentDesignation}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Current Hospital / Clinic Organization *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={experience.currentHospital}
                    onChange={(e) => setExperience({ ...experience, currentHospital: e.target.value })}
                  />
                  {errors.currentHospital && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.currentHospital}</p>}
                </div>
              </div>
            </div>
          )}

          {/* SECTION 6: CLINIC & HOSPITAL DETAILS */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Practice Location & Clinic Details</h3>
                <p className="mt-1 text-xs text-muted">Configures the physical clinic address where patients receive in-person care.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Clinic / Hospital Name *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={clinic.name}
                    onChange={(e) => setClinic({ ...clinic, name: e.target.value })}
                  />
                  {errors.clinicName && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.clinicName}</p>}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Full Clinic Address *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Suite 401, Healthcare Towers, 14th Road"
                    value={clinic.address}
                    onChange={(e) => setClinic({ ...clinic, address: e.target.value })}
                  />
                  {errors.clinicAddress && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.clinicAddress}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">City *</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={clinic.city}
                    onChange={(e) => setClinic({ ...clinic, city: e.target.value })}
                  />
                  {errors.clinicCity && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.clinicCity}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Locality / Landmark</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={clinic.locality}
                    onChange={(e) => setClinic({ ...clinic, locality: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 7: CONSULTATION MODES & FEES */}
          {currentStep === 6 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Consultation Modes & Clinical Tariffs</h3>
                <p className="mt-1 text-xs text-muted">Configure fees in Indian Rupees (₹). No hidden currency conversion.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Supported Consultation Modes *</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={consultation.modes}
                    onChange={(e) => setConsultation({ ...consultation, modes: e.target.value as "ONLINE" | "IN_PERSON" | "BOTH" })}
                  >
                    <option value="BOTH">Both Online & In-Person Clinic Visits</option>
                    <option value="ONLINE">Online Video Consultation Only</option>
                    <option value="IN_PERSON">In-Person Clinic Visit Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">In-Person Consultation Fee (₹) *</label>
                  <div className="relative mt-1.5 flex items-center">
                    <span className="pointer-events-none absolute left-3 text-sm font-bold text-muted">₹</span>
                    <input
                      type="number"
                      className="pl-9 w-full text-sm"
                      placeholder="1000"
                      value={consultation.feeInPerson}
                      onChange={(e) => setConsultation({ ...consultation, feeInPerson: e.target.value })}
                    />
                  </div>
                  {errors.feeInPerson && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.feeInPerson}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Online Video Consultation Fee (₹) *</label>
                  <div className="relative mt-1.5 flex items-center">
                    <span className="pointer-events-none absolute left-3 text-sm font-bold text-muted">₹</span>
                    <input
                      type="number"
                      className="pl-9 w-full text-sm"
                      placeholder="600"
                      value={consultation.feeOnline}
                      onChange={(e) => setConsultation({ ...consultation, feeOnline: e.target.value })}
                    />
                  </div>
                  {errors.feeOnline && <p className="mt-1 text-xs font-semibold text-rose-600">{errors.feeOnline}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Slot Duration (Minutes)</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={consultation.durationMinutes}
                    onChange={(e) => setConsultation({ ...consultation, durationMinutes: Number(e.target.value) })}
                  >
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes (Recommended)</option>
                    <option value={45}>45 Minutes</option>
                    <option value={60}>60 Minutes</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Buffer Between Slots</label>
                  <select
                    className="mt-1.5 w-full text-sm"
                    value={consultation.bufferMinutes}
                    onChange={(e) => setConsultation({ ...consultation, bufferMinutes: Number(e.target.value) })}
                  >
                    <option value={0}>0 Minutes</option>
                    <option value={5}>5 Minutes</option>
                    <option value={10}>10 Minutes (Standard)</option>
                    <option value={15}>15 Minutes</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 8: CREDENTIAL DOCUMENTS */}
          {currentStep === 7 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Verification Document Uploads</h3>
                <p className="mt-1 text-xs text-muted">Documents are stored privately and inspected solely by authorized medical reviewers.</p>
              </div>

              {errors.documents && <p className="text-xs font-semibold text-rose-600">{errors.documents}</p>}

              <div className="grid gap-4 sm:grid-cols-2">
                {/* Registration Certificate */}
                <div className="rounded-xl border border-line p-4 space-y-3 bg-slate-50/50">
                  <div className="flex items-center gap-2 font-bold text-xs text-[var(--navy)] uppercase">
                    <Award className="h-4 w-4 text-[var(--primary-button)]" />
                    <span>Medical Registration Certificate *</span>
                  </div>
                  <p className="text-[11px] text-muted">State council or NMC registration certificate (PDF, PNG, JPG).</p>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="text-xs"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setDocuments({ ...documents, registrationCertFile: e.target.files[0] });
                      }
                    }}
                  />
                  {documents.registrationCertFile && (
                    <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Selected: {documents.registrationCertFile.name}
                    </p>
                  )}
                </div>

                {/* Degree Certificate */}
                <div className="rounded-xl border border-line p-4 space-y-3 bg-slate-50/50">
                  <div className="flex items-center gap-2 font-bold text-xs text-[var(--navy)] uppercase">
                    <GraduationCap className="h-4 w-4 text-[var(--primary-button)]" />
                    <span>Degree / Qualification Proof</span>
                  </div>
                  <p className="text-[11px] text-muted">MBBS, MD or applicable qualification parchment.</p>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="text-xs"
                    onChange={(e) => {
                      if (e.target.files?.[0]) {
                        setDocuments({ ...documents, degreeCertFile: e.target.files[0] });
                      }
                    }}
                  />
                  {documents.degreeCertFile && (
                    <p className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Selected: {documents.degreeCertFile.name}
                    </p>
                  )}
                </div>
              </div>

              {/* Already Uploaded Files List */}
              {documents.uploadedFiles.length > 0 && (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Verified Stored Documents ({documents.uploadedFiles.length})
                  </h4>
                  <ul className="mt-2 space-y-1.5">
                    {documents.uploadedFiles.map((doc) => (
                      <li key={doc.id} className="text-xs text-emerald-800 flex items-center justify-between">
                        <span>{doc.kind}: {doc.name}</span>
                        <span className="text-[11px] font-semibold text-emerald-700">Encrypted</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* SECTION 9: SETTLEMENT & BANKING */}
          {currentStep === 8 && (
            <div className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Settlement & Payout Configuration</h3>
                <p className="mt-1 text-xs text-muted">Optional during staging. Direct bank transfers for completed consultations.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Account Holder Name</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="Dr. Priya Sharma"
                    value={payout.accountHolderName}
                    onChange={(e) => setPayout({ ...payout, accountHolderName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Bank Name</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={payout.bankName}
                    onChange={(e) => setPayout({ ...payout, bankName: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">Account Number</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    placeholder="••••••••4589"
                    value={payout.accountNumber}
                    onChange={(e) => setPayout({ ...payout, accountNumber: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--navy)] uppercase tracking-wider">IFSC Code</label>
                  <input
                    className="mt-1.5 w-full text-sm"
                    value={payout.ifscCode}
                    onChange={(e) => setPayout({ ...payout, ifscCode: e.target.value.toUpperCase() })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* SECTION 10: DECLARATIONS & SUBMIT */}
          {currentStep === 9 && (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="border-b border-line pb-4">
                <h3 className="text-base font-bold text-[var(--navy)]">Professional Declarations & Final Submission</h3>
                <p className="mt-1 text-xs text-muted">Please review and acknowledge legal declarations before administrative review.</p>
              </div>

              {/* Application Summary Box */}
              <div className="rounded-xl border border-line bg-slate-50 p-4 text-xs space-y-2">
                <div className="font-bold text-[var(--navy)] text-sm">Application Summary:</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div><strong>Practitioner:</strong> {personal.displayName || personal.firstName + " " + personal.lastName}</div>
                  <div><strong>Specialization:</strong> {specialization.primary}</div>
                  <div><strong>Registration:</strong> {registration.registrationNumber} ({registration.authority})</div>
                  <div><strong>Experience:</strong> {experience.totalYears} Years</div>
                  <div><strong>Practice Clinic:</strong> {clinic.name}, {clinic.city}</div>
                  <div><strong>Tariffs:</strong> ₹{consultation.feeInPerson} (Clinic) / ₹{consultation.feeOnline} (Online)</div>
                </div>
              </div>

              {/* Declarations Checkboxes */}
              <div className="space-y-3 pt-2">
                <label className="flex items-start gap-3 text-xs text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.accurateInfo}
                    onChange={(e) => setDeclarations({ ...declarations, accurateInfo: e.target.checked })}
                  />
                  <span>I confirm that all professional registration, qualification, and clinical practice information provided is true, accurate, and up-to-date.</span>
                </label>
                {errors.accurateInfo && <p className="text-xs font-semibold text-rose-600 pl-6">{errors.accurateInfo}</p>}

                <label className="flex items-start gap-3 text-xs text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.ownershipOfCredentials}
                    onChange={(e) => setDeclarations({ ...declarations, ownershipOfCredentials: e.target.checked })}
                  />
                  <span>I confirm that all uploaded medical registration documents and degrees belong to me and are in good standing with the relevant regulatory council.</span>
                </label>

                <label className="flex items-start gap-3 text-xs text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.agreeToPartnerTerms}
                    onChange={(e) => setDeclarations({ ...declarations, agreeToPartnerTerms: e.target.checked })}
                  />
                  <span>I agree to the Fight D Fear Clinical Healthcare Partner Terms, Patient Confidentiality Charter, and Telehealth Ethics Guidelines.</span>
                </label>
                {errors.agreeToPartnerTerms && <p className="text-xs font-semibold text-rose-600 pl-6">{errors.agreeToPartnerTerms}</p>}

                <label className="flex items-start gap-3 text-xs text-[var(--navy)] cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 rounded text-[var(--primary-button)] focus:ring-[var(--primary-button)]"
                    checked={declarations.understandVerificationPolicy}
                    onChange={(e) => setDeclarations({ ...declarations, understandVerificationPolicy: e.target.checked })}
                  />
                  <span>I understand that submission does not guarantee public listing. My application must be reviewed and approved by an authorized platform administrator.</span>
                </label>
                {errors.understandVerificationPolicy && <p className="text-xs font-semibold text-rose-600 pl-6">{errors.understandVerificationPolicy}</p>}
              </div>

              {/* Submit Button */}
              <div className="pt-4 border-t border-line flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep((prev) => prev - 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[var(--primary-button-hover)] transition-all"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Submitting Application...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" /> Submit for Verification
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* PREVIOUS / NEXT BOTTOM CONTROLS FOR STEPS 0 - 8 */}
          {currentStep < 9 && (
            <div className="mt-8 flex items-center justify-between border-t border-line pt-6">
              <button
                type="button"
                disabled={currentStep === 0}
                onClick={() => setCurrentStep((prev) => Math.max(prev - 1, 0))}
                className={`inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-bold transition-colors ${
                  currentStep === 0 ? "opacity-40 cursor-not-allowed text-muted" : "text-[var(--navy)] hover:bg-slate-50"
                }`}
              >
                <ChevronLeft className="h-4 w-4" /> Previous Step
              </button>

              <button
                type="button"
                onClick={() => void handleNext()}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--primary-button)] px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[var(--primary-button-hover)] transition-all"
              >
                <span>Save & Continue</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
