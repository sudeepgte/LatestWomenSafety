"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Building,
  FileText,
  Calendar,
  Layers,
  Globe,
  MapPin,
  ShieldCheck,
  Upload,
  CreditCard,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Save,
  Send,
  Loader2,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";

const SECTIONS = [
  { id: "personal", label: "Personal Information", icon: User },
  { id: "organizer", label: "Organizer Information", icon: Building },
  { id: "business", label: "Business Credentials", icon: FileText },
  { id: "experience", label: "Event Experience", icon: Calendar },
  { id: "categories", label: "Event Categories & Services", icon: Layers },
  { id: "profile", label: "Public Profile", icon: Globe },
  { id: "location", label: "Office & Location", icon: MapPin },
  { id: "safety", label: "Event Safety Policies", icon: ShieldCheck },
  { id: "documents", label: "Verification Documents", icon: Upload },
  { id: "payout", label: "Payout Configuration", icon: CreditCard },
  { id: "review", label: "Review & Declaration", icon: CheckCircle2 },
];

export function EventHostOnboardingForm() {
  const router = useRouter();
  const push = useToasts((state) => state.push);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, startSaving] = useTransition();

  // Form State across 11 Sections
  const [personal, setPersonal] = useState({
    firstName: "",
    middleName: "",
    lastName: "",
    displayName: "",
    email: "",
    phone: "",
    alternatePhone: "",
    languages: "English, Hindi",
  });

  const [organizer, setOrganizer] = useState({
    organizerType: "Registered Company",
    organizationName: "",
    brandName: "",
    designation: "Lead Event Organizer",
    publicEmail: "",
    publicPhone: "",
    description: "",
  });

  const [business, setBusiness] = useState({
    legalName: "",
    registrationType: "Private Limited",
    registrationNumber: "",
    registrationDate: "",
    panNumber: "",
    gstStatus: "Registered",
    gstin: "",
  });

  const [experience, setExperience] = useState({
    totalYears: 5,
    primaryExpertise: "Women Leadership Summits & Conferences",
    bio: "",
    pastEvents: [
      {
        eventName: "Women in Tech Leadership Summit 2025",
        category: "Technology & Career",
        year: 2025,
        city: "Mumbai",
        attendeeCount: 350,
      },
    ],
  });

  const [categories, setCategories] = useState({
    primaryCategory: "Women Empowerment",
    additionalCategories: ["Professional Networking", "Career Development", "Health & Wellness"],
    preferredFormats: ["In-Person", "Online Webinar"],
    targetAudience: "Working Women, Entrepreneurs, Students",
  });

  const [publicProfile, setPublicProfile] = useState({
    aboutUs: "",
    mission: "Empowering women through inspiring gatherings and high-impact skill-building workshops.",
    website: "https://example.com/events",
    instagram: "",
    linkedin: "",
  });

  const [location, setLocation] = useState({
    officeName: "Headquarters",
    address: "",
    city: "Mumbai",
    state: "Maharashtra",
    pinCode: "400001",
    contactNumber: "",
  });

  const [safety, setSafety] = useState({
    codeOfConduct: "Zero tolerance for harassment or discrimination. Verified badge access strictly enforced.",
    harassmentContact: "safety@example.com",
    emergencyContact: "+91 98765 43210",
    accessibilityApproach: "Wheelchair accessible venues, sign-language interpreters upon request.",
  });

  const [payout, setPayout] = useState({
    accountHolder: "",
    bankName: "HDFC Bank",
    accountType: "Current",
    accountNumber: "98765432101234",
    ifsc: "HDFC0001234",
    upiId: "events@okhdfcbank",
  });

  const [declarations, setDeclarations] = useState({
    infoAccurate: true,
    safetyCommitment: true,
    policyCompliance: true,
    termsAccepted: true,
  });

  const [uploadedDocs, setUploadedDocs] = useState<{ id: string; fileName: string; kind: string }[]>([]);

  // Load existing draft
  useEffect(() => {
    async function loadDraft() {
      try {
        const data = await api<{
          profile?: {
            organization: string;
            city: string;
            bio: string;
            professionalData?: Record<string, unknown>;
          };
          user?: { name: string; email: string; phone?: string };
          verification?: { documents?: { file: { id: string; fileName: string }; kind: string }[] };
        }>("/api/women-events/host/draft");

        if (data.user) {
          const parts = data.user.name.split(" ");
          setPersonal((prev) => ({
            ...prev,
            firstName: parts[0] || "",
            lastName: parts.slice(1).join(" ") || "",
            displayName: data.user?.name || "",
            email: data.user?.email || "",
            phone: data.user?.phone || "",
          }));
        }

        if (data.profile) {
          setOrganizer((prev) => ({
            ...prev,
            organizationName: data.profile?.organization || prev.organizationName,
          }));
          setLocation((prev) => ({
            ...prev,
            city: data.profile?.city || prev.city,
          }));
          setExperience((prev) => ({
            ...prev,
            bio: data.profile?.bio || prev.bio,
          }));

          if (data.profile.professionalData) {
            const pd = data.profile.professionalData as Record<string, unknown>;
            if (pd.personal) setPersonal((prev) => ({ ...prev, ...(pd.personal as Record<string, unknown>) }));
            if (pd.organizer) setOrganizer((prev) => ({ ...prev, ...(pd.organizer as Record<string, unknown>) }));
            if (pd.business) setBusiness((prev) => ({ ...prev, ...(pd.business as Record<string, unknown>) }));
            if (pd.experience) setExperience((prev) => ({ ...prev, ...(pd.experience as Record<string, unknown>) }));
            if (pd.categories) setCategories((prev) => ({ ...prev, ...(pd.categories as Record<string, unknown>) }));
            if (pd.publicProfile) setPublicProfile((prev) => ({ ...prev, ...(pd.publicProfile as Record<string, unknown>) }));
            if (pd.location) setLocation((prev) => ({ ...prev, ...(pd.location as Record<string, unknown>) }));
            if (pd.safety) setSafety((prev) => ({ ...prev, ...(pd.safety as Record<string, unknown>) }));
            if (pd.payout) setPayout((prev) => ({ ...prev, ...(pd.payout as Record<string, unknown>) }));
            if (pd.declarations) setDeclarations((prev) => ({ ...prev, ...(pd.declarations as Record<string, unknown>) }));
          }
        }

        if (data.verification?.documents) {
          setUploadedDocs(
            data.verification.documents.map((d) => ({
              id: d.file.id,
              fileName: d.file.fileName,
              kind: d.kind,
            }))
          );
        }
      } catch {
        // Fallback to fresh defaults
      } finally {
        setLoading(false);
      }
    }
    loadDraft();
  }, []);

  const handleSaveDraft = async (notify = true) => {
    const payload = {
      organization: organizer.organizationName || personal.displayName || "Event Host Organization",
      city: location.city || "Mumbai",
      bio: experience.bio || organizer.description || "Certified Event Host and Community Organizer.",
      professionalData: {
        personal,
        organizer,
        business,
        experience,
        categories,
        publicProfile,
        location,
        safety,
        payout,
        declarations,
      },
    };

    try {
      await api("/api/women-events/host/profile", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (notify) push("Event Host application draft saved successfully.");
      return true;
    } catch (err) {
      if (notify) push(err instanceof Error ? err.message : "Failed to save draft.", "err");
      return false;
    }
  };

  const handleSubmitFinal = async () => {
    if (!declarations.infoAccurate || !declarations.safetyCommitment || !declarations.termsAccepted) {
      push("Please accept the mandatory declarations before submitting.", "err");
      return;
    }

    startSaving(async () => {
      const saved = await handleSaveDraft(false);
      if (!saved) return;

      try {
        await api("/api/women-events/host/submit", { method: "POST" });
        push("Your Event Host application has been submitted for administrative review.");
        router.push("/women-events/organizer/dashboard");
      } catch (err) {
        push(err instanceof Error ? err.message : "Submission failed.", "err");
      }
    });
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--primary-button)]" />
      </div>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[280px_1fr]">
      {/* Left Stepper Navigation */}
      <aside className="surface rounded-2xl border border-line p-4 h-fit lg:sticky lg:top-24 space-y-1">
        <div className="px-3 py-2 border-b border-line mb-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">Host Application</p>
          <p className="text-xs font-bold text-[var(--navy)]">11-Section Onboarding</p>
        </div>
        {SECTIONS.map((sec, idx) => {
          const Icon = sec.icon;
          const isActive = currentStep === idx;
          const isDone = currentStep > idx;

          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setCurrentStep(idx)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-semibold transition text-left ${
                isActive
                  ? "bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold shadow-2xs"
                  : isDone
                  ? "text-slate-700 hover:bg-slate-50"
                  : "text-muted hover:bg-slate-50"
              }`}
            >
              <span
                className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg text-[10px] font-bold ${
                  isActive
                    ? "bg-[var(--primary-button)] text-white"
                    : isDone
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {isDone ? "✓" : idx + 1}
              </span>
              <span className="truncate flex-1">{sec.label}</span>
              <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
            </button>
          );
        })}
      </aside>

      {/* Main Form Workspace */}
      <div className="surface rounded-2xl border border-line p-6 lg:p-8 space-y-6">
        {/* Step Header */}
        <div className="border-b border-line pb-4 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary-button)]">
              Step {currentStep + 1} of {SECTIONS.length}
            </span>
            <h2 className="text-xl font-black text-[var(--navy)]">{SECTIONS[currentStep].label}</h2>
          </div>
          <button
            type="button"
            onClick={() => handleSaveDraft(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <Save className="h-3.5 w-3.5 text-muted" /> Save Draft
          </button>
        </div>

        {/* Section 1: Personal Information */}
        {currentStep === 0 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">First Name *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={personal.firstName}
                  onChange={(e) => setPersonal({ ...personal, firstName: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Last Name *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={personal.lastName}
                  onChange={(e) => setPersonal({ ...personal, lastName: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Professional Display Name *</label>
              <input
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={personal.displayName}
                onChange={(e) => setPersonal({ ...personal, displayName: e.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Verified Email *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 bg-slate-50"
                  value={personal.email}
                  readOnly
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Mobile Contact *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={personal.phone}
                  onChange={(e) => setPersonal({ ...personal, phone: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Languages Spoken</label>
              <input
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={personal.languages}
                onChange={(e) => setPersonal({ ...personal, languages: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 2: Organizer Information */}
        {currentStep === 1 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Organizer Type *</label>
                <select
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 bg-white"
                  value={organizer.organizerType}
                  onChange={(e) => setOrganizer({ ...organizer, organizerType: e.target.value })}
                >
                  <option value="Registered Company">Registered Company</option>
                  <option value="Individual Event Organizer">Individual Event Organizer</option>
                  <option value="Event Management Agency">Event Management Agency</option>
                  <option value="NGO / Non-Profit">NGO / Non-Profit</option>
                  <option value="Community Organization">Community Organization</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Organization / Agency Name *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={organizer.organizationName}
                  placeholder="e.g. FemPower Events Pvt Ltd"
                  onChange={(e) => setOrganizer({ ...organizer, organizationName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Your Designation / Role *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={organizer.designation}
                  onChange={(e) => setOrganizer({ ...organizer, designation: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Public Brand Name</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={organizer.brandName}
                  placeholder="Brand or Initiative Name"
                  onChange={(e) => setOrganizer({ ...organizer, brandName: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Organizer Overview & Scope *</label>
              <textarea
                rows={4}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={organizer.description}
                placeholder="Describe your organization's event hosting background and target audience..."
                onChange={(e) => setOrganizer({ ...organizer, description: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 3: Business Credentials */}
        {currentStep === 2 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Legal Entity Name</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={business.legalName}
                  placeholder="As registered with Ministry of Corporate Affairs"
                  onChange={(e) => setBusiness({ ...business, legalName: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Business Registration / CIN</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 font-mono"
                  value={business.registrationNumber}
                  placeholder="U74999MH2021PTC123456"
                  onChange={(e) => setBusiness({ ...business, registrationNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">PAN Number</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 font-mono uppercase"
                  value={business.panNumber}
                  placeholder="ABCDE1234F"
                  onChange={(e) => setBusiness({ ...business, panNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">GSTIN</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 font-mono uppercase"
                  value={business.gstin}
                  placeholder="27ABCDE1234F1Z5"
                  onChange={(e) => setBusiness({ ...business, gstin: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Section 4: Event Experience */}
        {currentStep === 3 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Years of Event Management *</label>
                <input
                  type="number"
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={experience.totalYears}
                  onChange={(e) => setExperience({ ...experience, totalYears: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Primary Expertise *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={experience.primaryExpertise}
                  onChange={(e) => setExperience({ ...experience, primaryExpertise: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Professional Biography *</label>
              <textarea
                rows={4}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={experience.bio}
                placeholder="Comprehensive professional biography detailing track record in curating safe gatherings for women..."
                onChange={(e) => setExperience({ ...experience, bio: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 5: Categories & Services */}
        {currentStep === 4 && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Primary Event Category *</label>
              <select
                className="mt-1.5 w-full rounded-xl border border-line p-2.5 bg-white"
                value={categories.primaryCategory}
                onChange={(e) => setCategories({ ...categories, primaryCategory: e.target.value })}
              >
                <option value="Women Empowerment">Women Empowerment</option>
                <option value="Professional Networking">Professional Networking</option>
                <option value="Entrepreneurship">Entrepreneurship</option>
                <option value="Career Development">Career Development</option>
                <option value="Health & Wellness">Health & Wellness</option>
                <option value="Self-Defence">Self-Defence</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Target Audience</label>
              <input
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={categories.targetAudience}
                onChange={(e) => setCategories({ ...categories, targetAudience: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 6: Public Profile */}
        {currentStep === 5 && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Official Website</label>
              <input
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={publicProfile.website}
                placeholder="https://yourorganization.com"
                onChange={(e) => setPublicProfile({ ...publicProfile, website: e.target.value })}
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Mission Statement</label>
              <textarea
                rows={3}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={publicProfile.mission}
                onChange={(e) => setPublicProfile({ ...publicProfile, mission: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 7: Office & Location */}
        {currentStep === 6 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">City *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={location.city}
                  onChange={(e) => setLocation({ ...location, city: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">State *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={location.state}
                  onChange={(e) => setLocation({ ...location, state: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Office Address</label>
              <textarea
                rows={2}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={location.address}
                placeholder="Registered chamber or agency office..."
                onChange={(e) => setLocation({ ...location, address: e.target.value })}
              />
            </div>
          </div>
        )}

        {/* Section 8: Safety Policies */}
        {currentStep === 7 && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Attendee Code of Conduct & Anti-Harassment Policy *</label>
              <textarea
                rows={3}
                className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                value={safety.codeOfConduct}
                onChange={(e) => setSafety({ ...safety, codeOfConduct: e.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Emergency Response Contact *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={safety.emergencyContact}
                  onChange={(e) => setSafety({ ...safety, emergencyContact: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Harassment Reporting Email *</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={safety.harassmentContact}
                  onChange={(e) => setSafety({ ...safety, harassmentContact: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Section 9: Documents */}
        {currentStep === 8 && (
          <div className="space-y-4 text-xs">
            <p className="text-muted">
              Upload credentials such as government identity proof, company/NGO registration certificate, or authorization letters.
            </p>
            <div className="surface rounded-2xl border border-line p-4 space-y-2">
              <span className="text-xs font-bold text-[var(--navy)] block">Attach Credential Document</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const formData = new FormData();
                    formData.append("file", file);
                    formData.append("kind", "ORGANIZER_CREDENTIAL");
                    formData.append("purpose", "EVENT_HOST_CREDENTIAL");

                    const res = await fetch("/api/files/upload", {
                      method: "POST",
                      body: formData,
                    });
                    if (!res.ok) throw new Error("Upload failed.");
                    const data = await res.json();
                    setUploadedDocs((prev) => [
                      ...prev,
                      { id: data.file.id, fileName: data.file.fileName || file.name, kind: "ORGANIZER_CREDENTIAL" },
                    ]);
                    push("Credential document uploaded successfully.");
                  } catch (err) {
                    push(err instanceof Error ? err.message : "Upload failed.", "err");
                  }
                }}
                className="text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[var(--rose-soft)] file:px-3 file:py-1 file:text-xs file:font-bold file:text-[var(--primary-button)]"
              />
            </div>

            {uploadedDocs.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-line pt-3">
                <span className="font-bold text-[var(--navy)] block">Uploaded Documents ({uploadedDocs.length})</span>
                {uploadedDocs.map((doc) => (
                  <div key={doc.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 border border-line">
                    <span className="font-semibold text-slate-700 truncate">{doc.fileName}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">Attached</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Section 10: Payout Configuration */}
        {currentStep === 9 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Bank Name</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={payout.bankName}
                  onChange={(e) => setPayout({ ...payout, bankName: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">Account Number</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 font-mono"
                  value={payout.accountNumber}
                  onChange={(e) => setPayout({ ...payout, accountNumber: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">IFSC Code</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5 font-mono uppercase"
                  value={payout.ifsc}
                  onChange={(e) => setPayout({ ...payout, ifsc: e.target.value })}
                />
              </div>
              <div>
                <label className="block font-bold text-[var(--navy)] uppercase text-[10px]">UPI VPA / ID</label>
                <input
                  className="mt-1.5 w-full rounded-xl border border-line p-2.5"
                  value={payout.upiId}
                  onChange={(e) => setPayout({ ...payout, upiId: e.target.value })}
                />
              </div>
            </div>
          </div>
        )}

        {/* Section 11: Review & Declarations */}
        {currentStep === 10 && (
          <div className="space-y-6 text-xs">
            <div className="rounded-xl border border-line p-4 space-y-3 bg-slate-50">
              <span className="font-bold text-sm text-[var(--navy)] block">Application Summary</span>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><strong>Organizer:</strong> {organizer.organizationName || personal.displayName}</div>
                <div><strong>Type:</strong> {organizer.organizerType}</div>
                <div><strong>City:</strong> {location.city}</div>
                <div><strong>Experience:</strong> {experience.totalYears} Years</div>
                <div><strong>Category:</strong> {categories.primaryCategory}</div>
                <div><strong>Documents:</strong> {uploadedDocs.length} attached</div>
              </div>
            </div>

            <div className="space-y-3 border-t border-line pt-4">
              <span className="font-bold text-sm text-[var(--navy)] block">Declarations & Undertakings</span>
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarations.infoAccurate}
                  onChange={(e) => setDeclarations({ ...declarations, infoAccurate: e.target.checked })}
                  className="mt-0.5 rounded border-line text-[var(--primary-button)]"
                />
                <span>I certify that all organization details and credentials submitted are true and authentic.</span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarations.safetyCommitment}
                  onChange={(e) => setDeclarations({ ...declarations, safetyCommitment: e.target.checked })}
                  className="mt-0.5 rounded border-line text-[var(--primary-button)]"
                />
                <span>I affirm commitment to Fight D Fear event safety standards and zero-tolerance harassment policies.</span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={declarations.termsAccepted}
                  onChange={(e) => setDeclarations({ ...declarations, termsAccepted: e.target.checked })}
                  className="mt-0.5 rounded border-line text-[var(--primary-button)]"
                />
                <span>I understand all events require admin review prior to publication and ticket sales.</span>
              </label>
            </div>
          </div>
        )}

        {/* Stepper Navigation Buttons */}
        <div className="flex items-center justify-between border-t border-line pt-5">
          <button
            type="button"
            disabled={currentStep === 0}
            onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
            className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>

          {currentStep < SECTIONS.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                handleSaveDraft(false);
                setCurrentStep((prev) => Math.min(SECTIONS.length - 1, prev + 1));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[var(--primary-button-hover)] transition"
            >
              Save & Continue <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmitFinal}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-black text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 transition"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Submit Application for Review
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
