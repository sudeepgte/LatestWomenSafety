"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  ImagePlus,
  Layers,
  Lock,
  MapPin,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
} from "lucide-react";
import { api } from "@/lib/api-client";
import { useToasts } from "@/components/ui/toast";
import { ClinicMapPicker } from "@/components/doctors/clinic-map-picker";
import { StatusBadge } from "@/components/common/status-badge";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  getAllCountries,
  getCountryPhoneMeta,
  getDistricts,
  getPincodeHintForCountry,
  getStates,
  validatePincodeForCountry,
  WEEKDAYS,
} from "@/lib/locations";
import {
  CAPACITY_OPTIONS,
  EVENT_CATEGORIES_MASTER,
  EVENT_HOST_ORG_TYPES,
  HOST_ID_DOC_TYPES,
  isValidHostPhone,
  PROFILE_SECTION_META,
  SESSION_MODALITIES,
  TARGET_AUDIENCE_GROUPS,
  VENUE_AMENITIES,
  type CompletionSummary,
  type EventHostProfessionalData,
} from "@/lib/event-host-profile";

const SECTION_ICONS = [
  User,
  MapPin,
  Layers,
  Users,
  ShieldCheck,
  Clock,
  FileText,
  Calendar,
  CreditCard,
  Upload,
  Globe,
];

const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;
const URL_RE = /^https?:\/\/.+/i;
const INSTAGRAM_RE = /^(https?:\/\/.+|@[a-zA-Z0-9._]{1,30})$/i;
const CREDENTIAL_RE = /^[A-Za-z0-9/\-.\s]{5,50}$/;

type DraftApiResponse = {
  profile?: {
    id: string;
    organization: string;
    city: string;
    bio: string;
    professionalData?: EventHostProfessionalData | null;
  } | null;
  verification?: {
    id: string;
    status: string;
    reviewNote?: string | null;
  } | null;
  user?: {
    name: string;
    email: string;
    phone?: string | null;
  } | null;
  completion: CompletionSummary;
};

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="mt-1 text-xs font-medium text-red-600">{msg}</p>;
}

function inputCls(hasError?: boolean) {
  return `mt-1 min-h-[42px] w-full rounded-xl border bg-white px-3 py-2 text-sm text-[var(--navy)] transition ${
    hasError ? "border-red-500 focus:border-red-500" : "border-line focus:border-[var(--primary-button)]"
  }`;
}

export function EventHostOnboardingForm() {
  const router = useRouter();
  const push = useToasts((s) => s.push);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [verificationStatus, setVerificationStatus] = useState<string>("INCOMPLETE");
  const [reviewNote, setReviewNote] = useState<string | null>(null);
  const [completion, setCompletion] = useState<CompletionSummary | null>(null);
  const [viewMode, setViewMode] = useState<"edit" | "summary">("edit");
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepBannerError, setStepBannerError] = useState<string | null>(null);

  // Section 1: Identity
  const [identity, setIdentity] = useState({
    fullName: "",
    organizationType: "",
    officialPhone: "",
    organizationName: "",
    whatsappNumber: "",
    credentialNumber: "",
    yearsOfExperience: "",
    previousEventsConducted: "",
  });

  // Section 2: Location
  const [location, setLocation] = useState({
    streetAddress: "",
    country: "India",
    state: "",
    city: "",
    customCity: "",
    pincode: "",
    googleMapsLink: "",
    latitude: null as number | null,
    longitude: null as number | null,
    mapAddress: "",
  });

  // Section 3: Categories
  const [categories, setCategories] = useState<string[]>([]);

  // Section 4: Audience & Modality
  const [audience, setAudience] = useState({
    targetGroups: [] as string[],
    sessionModalities: [] as string[],
  });

  // Section 5: Amenities
  const [amenities, setAmenities] = useState<string[]>([]);

  // Section 6: Schedule
  const [schedule, setSchedule] = useState({
    openDays: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"] as string[],
    openingTime: "09:00",
    closingTime: "18:00",
  });

  // Section 7: Mission Bio
  const [missionBio, setMissionBio] = useState("");

  // Section 8: Offering
  const [offering, setOffering] = useState({
    typicalDurationMinutes: "120",
    expectedParticipants: "50",
    typicalTicketPriceInr: "0",
  });

  // Section 9: Payout
  const [payout, setPayout] = useState({
    upiId: "",
    accountType: "Current",
    accountHolderName: "",
    bankName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    accountMasked: "",
    ifscCode: "",
    branchName: "",
  });

  // Section 10: Visuals & Docs
  const [visuals, setVisuals] = useState({
    profilePhotoFileId: "",
    brandLogoFileId: "",
    idProofFileId: "",
    idProofType: "NGO Certificate",
    galleryFileIds: [] as string[],
  });

  // Section 11: Social
  const [social, setSocial] = useState({
    website: "",
    instagram: "",
    facebook: "",
    linkedin: "",
  });

  useEffect(() => {
    async function load() {
      try {
        const res = await api<DraftApiResponse>("/api/women-events/host/profile");
        const pd = res.profile?.professionalData ?? {};
        const status = res.verification?.status || "INCOMPLETE";
        setVerificationStatus(status);
        setReviewNote(res.verification?.reviewNote || null);
        setCompletion(res.completion);

        if (status === "APPROVED" || status === "PENDING_REVIEW") {
          setViewMode("summary");
        } else {
          setCurrentStep(res.completion.nextIncompleteStepIndex ?? pd.lastSavedStep ?? 0);
        }

        setIdentity({
          fullName: pd.identity?.fullName || res.user?.name || "",
          organizationType: pd.identity?.organizationType || "",
          officialPhone: pd.identity?.officialPhone || res.user?.phone || "",
          organizationName: pd.identity?.organizationName || res.profile?.organization || "",
          whatsappNumber: pd.identity?.whatsappNumber || "",
          credentialNumber: pd.identity?.credentialNumber || "",
          yearsOfExperience: pd.identity?.yearsOfExperience !== undefined ? String(pd.identity.yearsOfExperience) : "",
          previousEventsConducted:
            pd.identity?.previousEventsConducted !== undefined ? String(pd.identity.previousEventsConducted) : "",
        });

        setLocation({
          streetAddress: pd.location?.streetAddress || "",
          country: pd.location?.country || "India",
          state: pd.location?.state || "",
          city: pd.location?.city || res.profile?.city || "",
          customCity: pd.location?.customCity || "",
          pincode: pd.location?.pincode || "",
          googleMapsLink: pd.location?.googleMapsLink || "",
          latitude: pd.location?.latitude ?? null,
          longitude: pd.location?.longitude ?? null,
          mapAddress: pd.location?.mapAddress || "",
        });

        setCategories(pd.categories?.selected ?? []);
        setAudience({
          targetGroups: pd.audience?.targetGroups ?? [],
          sessionModalities: pd.audience?.sessionModalities ?? [],
        });
        setAmenities(pd.amenities?.selected ?? []);
        setSchedule({
          openDays: pd.schedule?.openDays ?? ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"],
          openingTime: pd.schedule?.openingTime || "09:00",
          closingTime: pd.schedule?.closingTime || "18:00",
        });
        setMissionBio(pd.bio?.missionBio || res.profile?.bio || "");
        setOffering({
          typicalDurationMinutes:
            pd.offering?.typicalDurationMinutes !== undefined ? String(pd.offering.typicalDurationMinutes) : "120",
          expectedParticipants:
            pd.offering?.expectedParticipants !== undefined ? String(pd.offering.expectedParticipants) : "50",
          typicalTicketPriceInr:
            pd.offering?.typicalTicketPriceInr !== undefined ? String(pd.offering.typicalTicketPriceInr) : "0",
        });
        setPayout({
          upiId: pd.payout?.upiId || "",
          accountType: pd.payout?.accountType || "Current",
          accountHolderName: pd.payout?.accountHolderName || "",
          bankName: pd.payout?.bankName || "",
          accountNumber: "",
          confirmAccountNumber: "",
          accountMasked: pd.payout?.accountMasked || (pd.payout?.accountLast4 ? `XXXX${pd.payout.accountLast4}` : ""),
          ifscCode: pd.payout?.ifscCode || "",
          branchName: pd.payout?.branchName || "",
        });
        setVisuals({
          profilePhotoFileId: pd.visuals?.profilePhotoFileId || "",
          brandLogoFileId: pd.visuals?.brandLogoFileId || "",
          idProofFileId: pd.visuals?.idProofFileId || "",
          idProofType: pd.visuals?.idProofType || "NGO Certificate",
          galleryFileIds: pd.visuals?.galleryFileIds ?? [],
        });
        setSocial({
          website: pd.social?.website || "",
          instagram: pd.social?.instagram || "",
          facebook: pd.social?.facebook || "",
          linkedin: pd.social?.linkedin || "",
        });
      } catch (err) {
        push(err instanceof Error ? err.message : "Failed to load profile.", "err");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [push]);

  const isLocked = verificationStatus === "PENDING_REVIEW";
  const allCountries = useMemo(() => getAllCountries(), []);
  const phoneMeta = useMemo(() => getCountryPhoneMeta(location.country || "India"), [location.country]);
  const stateList = useMemo(() => getStates(location.country || "India"), [location.country]);
  const cityList = useMemo(
    () => (location.state ? getDistricts(location.country || "India", location.state) : []),
    [location.country, location.state],
  );

  const countryOptions = useMemo(
    () =>
      allCountries.map((c) => ({
        value: c.name,
        label: c.name,
        sublabel: c.phonecode,
      })),
    [allCountries],
  );

  const stateOptions = useMemo(() => stateList.map((st) => ({ value: st, label: st })), [stateList]);

  const cityOptions = useMemo(
    () => [...cityList.map((ct) => ({ value: ct, label: ct })), { value: "Other", label: "Other (Specify City / Town)" }],
    [cityList],
  );

  function clearError(key: string) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  }

  function setError(key: string, msg: string | null) {
    setFieldErrors((prev) => {
      const copy = { ...prev };
      if (msg) copy[key] = msg;
      else delete copy[key];
      return copy;
    });
  }

  function toggleArrayItem(arr: string[], item: string): string[] {
    return arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];
  }

  function getStepErrors(step: number): Record<string, string> {
    const errs: Record<string, string> = {};
    const cName = location.country || "India";

    if (step === 0) {
      if (!identity.fullName.trim() || identity.fullName.trim().length < 2) {
        errs.fullName = "Full Name is required (at least 2 characters).";
      }
      if (!identity.organizationType) {
        errs.organizationType = "Organization Type is required.";
      }
      if (!identity.officialPhone.trim()) {
        errs.officialPhone = "Official Phone Number is required.";
      } else if (!isValidHostPhone(identity.officialPhone, cName)) {
        errs.officialPhone = phoneMeta.isIndia
          ? "Enter a valid 10-digit Indian mobile number."
          : `Enter a valid ${phoneMeta.minDigits}-${phoneMeta.maxDigits} digit phone number for ${cName}.`;
      }
      if (!identity.organizationName.trim() || identity.organizationName.trim().length < 2) {
        errs.organizationName = "Organization / Entity Name is required.";
      }
      if (identity.whatsappNumber.trim() && !isValidHostPhone(identity.whatsappNumber, cName)) {
        errs.whatsappNumber = phoneMeta.isIndia
          ? "WhatsApp number must be 10 digits."
          : `WhatsApp number must be ${phoneMeta.minDigits}-${phoneMeta.maxDigits} digits.`;
      }
      if (!identity.credentialNumber.trim()) {
        errs.credentialNumber = "Registration / GST / NGO Credential Number is required.";
      } else if (!CREDENTIAL_RE.test(identity.credentialNumber.trim())) {
        errs.credentialNumber = "Enter a valid credential number (5-50 alphanumeric, /, -, . characters).";
      }
      if (identity.yearsOfExperience === "" || Number(identity.yearsOfExperience) < 0 || !Number.isFinite(Number(identity.yearsOfExperience))) {
        errs.yearsOfExperience = "Enter valid non-negative years of experience.";
      }
      if (identity.previousEventsConducted !== "" && (Number(identity.previousEventsConducted) < 0 || !Number.isFinite(Number(identity.previousEventsConducted)))) {
        errs.previousEventsConducted = "Previous events conducted must be a non-negative number.";
      }
    }

    if (step === 1) {
      if (!location.streetAddress.trim() || location.streetAddress.trim().length < 4) {
        errs.streetAddress = "Street Address / Venue Base is required.";
      }
      if (!location.country) errs.country = "Country is required.";
      if (!location.state && stateList.length > 0) errs.state = "State / UT / Province is required.";
      if (!location.city) errs.city = "City / District is required.";
      if (location.city === "Other" && !location.customCity.trim()) {
        errs.customCity = "Please enter your custom city / town name.";
      }
      if (!location.pincode.trim()) {
        errs.pincode = "Postal / PIN code is required.";
      } else if (!validatePincodeForCountry(cName, location.pincode)) {
        errs.pincode = `Enter a valid ${getPincodeHintForCountry(cName)}.`;
      }
      if (location.googleMapsLink.trim() && !URL_RE.test(location.googleMapsLink.trim())) {
        errs.googleMapsLink = "Google Maps Link must start with http:// or https://.";
      }
      if (location.latitude !== null && (location.latitude < -90 || location.latitude > 90)) {
        errs.coordinates = "Latitude must be between -90 and 90.";
      }
      if (location.longitude !== null && (location.longitude < -180 || location.longitude > 180)) {
        errs.coordinates = "Longitude must be between -180 and 180.";
      }
    }

    if (step === 2 && categories.length === 0) {
      errs.categories = "Select at least one Event Category.";
    }

    if (step === 3) {
      if (audience.targetGroups.length === 0) errs.targetGroups = "Select at least one Target Audience Group.";
      if (audience.sessionModalities.length === 0) errs.sessionModalities = "Select at least one Session Modality.";
    }

    if (step === 4 && amenities.length === 0) {
      errs.amenities = "Select at least one Venue Amenity or Facility.";
    }

    if (step === 5) {
      if (schedule.openDays.length === 0) errs.openDays = "Select at least one Open Day.";
      if (!schedule.openingTime) errs.openingTime = "Opening Time is required.";
      if (!schedule.closingTime) errs.closingTime = "Closing Time is required.";
      if (schedule.openingTime && schedule.closingTime && schedule.closingTime <= schedule.openingTime) {
        errs.closingTime = "Closing Time must be later than Opening Time.";
      }
    }

    if (step === 6) {
      const len = missionBio.trim().length;
      if (len < 50 || len > 1000) {
        errs.missionBio = "Mission & Event Background Bio must be between 50 and 1000 characters.";
      }
    }

    if (step === 7) {
      if (!offering.typicalDurationMinutes || Number(offering.typicalDurationMinutes) <= 0) {
        errs.typicalDurationMinutes = "Typical Duration must be greater than 0 minutes.";
      }
      if (!offering.expectedParticipants || Number(offering.expectedParticipants) <= 0) {
        errs.expectedParticipants = "Expected Participants per Event is required.";
      }
      if (offering.typicalTicketPriceInr === "" || Number(offering.typicalTicketPriceInr) < 0) {
        errs.typicalTicketPriceInr = "Typical Ticket Price cannot be negative (use 0 for free events).";
      }
    }

    if (step === 8) {
      const hasUpi = Boolean(payout.upiId.trim());
      if (hasUpi && !UPI_RE.test(payout.upiId.trim())) {
        errs.upiId = "Enter a valid UPI ID (e.g. name@okhdfcbank).";
      }
      const enteringBank = Boolean(
        payout.accountHolderName.trim() || payout.bankName.trim() || payout.accountNumber.trim() || payout.ifscCode.trim() || payout.branchName.trim(),
      );
      if (!hasUpi && !enteringBank && !payout.accountMasked) {
        errs.upiId = "Provide a valid UPI ID or complete Bank Account Details.";
      }
      if (enteringBank) {
        if (!payout.accountType) errs.accountType = "Account Type is required.";
        if (!payout.accountHolderName.trim()) errs.accountHolderName = "Account Holder Name is required.";
        if (!payout.bankName.trim()) errs.bankName = "Bank Name is required.";
        if (!payout.branchName.trim()) errs.branchName = "Branch Name is required.";
        if (payout.accountNumber.trim()) {
          if (!/^\d{6,20}$/.test(payout.accountNumber.trim())) {
            errs.accountNumber = "Account Number must be 6 to 20 digits.";
          }
          if (payout.accountNumber !== payout.confirmAccountNumber) {
            errs.confirmAccountNumber = "Account Number and Confirm Account Number do not match.";
          }
        } else if (!payout.accountMasked) {
          errs.accountNumber = "Account Number is required.";
        }
        if (!IFSC_RE.test(payout.ifscCode.trim().toUpperCase())) {
          errs.ifscCode = "Enter a valid 11-character IFSC Code (e.g. HDFC0001234).";
        }
      }
    }

    if (step === 9) {
      if (!visuals.profilePhotoFileId) errs.profilePhoto = "Organizer Profile Photo is required.";
      if (!visuals.brandLogoFileId) errs.brandLogo = "Brand / Organization Logo is required.";
      if (!visuals.idProofFileId) errs.idProof = "Important Document / ID Proof is required.";
    }

    if (step === 10) {
      if (social.website.trim() && !URL_RE.test(social.website.trim())) {
        errs.website = "Website URL must start with http:// or https://.";
      }
      if (social.instagram.trim() && !INSTAGRAM_RE.test(social.instagram.trim())) {
        errs.instagram = "Enter a valid Instagram URL (https://...) or @username.";
      }
      if (social.facebook.trim() && !URL_RE.test(social.facebook.trim())) {
        errs.facebook = "Facebook URL must start with http:// or https://.";
      }
      if (social.linkedin.trim() && !URL_RE.test(social.linkedin.trim())) {
        errs.linkedin = "LinkedIn URL must start with http:// or https://.";
      }
    }

    return errs;
  }

  function validateSingleField(step: number, key: string) {
    const errs = getStepErrors(step);
    setError(key, errs[key] ?? null);
  }

  async function uploadSingleFile(
    file: File,
    field: "profilePhoto" | "brandLogo" | "idProof" | "gallery",
    maxMb: number,
    allowedTypes: string[],
  ) {
    if (!allowedTypes.includes(file.type)) {
      const msg = `Invalid file format. Allowed: ${allowedTypes.map((t) => t.split("/")[1].toUpperCase()).join(", ")}.`;
      setError(field, msg);
      push(msg, "err");
      return null;
    }
    if (file.size > maxMb * 1024 * 1024) {
      const msg = `File exceeds maximum size of ${maxMb} MB.`;
      setError(field, msg);
      push(msg, "err");
      return null;
    }
    setUploadingField(field);
    clearError(field);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("purpose", field === "idProof" ? "verification" : "event-host-media");
      form.append("visibility", field === "idProof" ? "PRIVATE" : "PUBLIC");
      form.append("kind", field.toUpperCase());

      const res = await fetch("/api/uploads", { method: "POST", body: form });
      const json = (await res.json()) as { data?: { id: string; fileName: string }; error?: { message?: string } };
      if (!res.ok || !json.data) {
        throw new Error(json.error?.message || "Upload failed.");
      }
      push("File uploaded successfully.", "ok");
      return json.data.id;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setError(field, msg);
      push(msg, "err");
      return null;
    } finally {
      setUploadingField(null);
    }
  }

  async function saveProgress(options: { nextStep?: number; submitForVerification?: boolean; stayInSummary?: boolean }) {
    setSaving(true);
    setStepBannerError(null);
    try {
      const res = await api<{
        saved: boolean;
        completion: CompletionSummary;
        triggeredReverification?: boolean;
        submitted?: boolean;
      }>("/api/women-events/host/profile", {
        method: "POST",
        body: JSON.stringify({
          lastSavedStep: options.nextStep ?? currentStep,
          submitForVerification: Boolean(options.submitForVerification),
          identity,
          location,
          categories: { selected: categories },
          audience,
          amenities: { selected: amenities },
          schedule,
          bio: { missionBio },
          offering,
          payout: {
            upiId: payout.upiId,
            accountType: payout.accountType,
            accountHolderName: payout.accountHolderName,
            bankName: payout.bankName,
            ...(payout.accountNumber ? { accountNumber: payout.accountNumber, confirmAccountNumber: payout.confirmAccountNumber } : {}),
            ifscCode: payout.ifscCode,
            branchName: payout.branchName,
          },
          visuals,
          social,
        }),
      });

      setCompletion(res.completion);

      if (res.triggeredReverification) {
        setVerificationStatus("PENDING_REVIEW");
        setViewMode("summary");
        push("Changes saved. Sensitive updates triggered admin re-verification.", "ok");
        router.refresh();
        return;
      }

      if (res.submitted) {
        setVerificationStatus("PENDING_REVIEW");
        setViewMode("summary");
        push("Profile submitted for admin verification!", "ok");
        router.refresh();
        return;
      }

      if (options.stayInSummary) {
        setViewMode("summary");
        push("Profile changes saved successfully!", "ok");
        router.refresh();
        return;
      }

      if (options.nextStep !== undefined) {
        setCurrentStep(options.nextStep);
        push("Section saved.", "ok");
      } else {
        push("Profile saved.", "ok");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save profile.";
      setStepBannerError(msg);
      push(msg, "err");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveAndContinue() {
    const errs = getStepErrors(currentStep);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstMsg = Object.values(errs)[0];
      setStepBannerError(firstMsg);
      push(firstMsg, "err");
      return;
    }
    setFieldErrors({});
    setStepBannerError(null);
    await saveProgress({ nextStep: Math.min(10, currentStep + 1) });
  }

  async function handleFinalSubmit() {
    for (let i = 0; i <= 10; i++) {
      const errs = getStepErrors(i);
      if (Object.keys(errs).length > 0) {
        setCurrentStep(i);
        setFieldErrors(errs);
        const firstMsg = Object.values(errs)[0];
        setStepBannerError(`Section ${i + 1}: ${firstMsg}`);
        push(`Section ${i + 1}: ${firstMsg}`, "err");
        return;
      }
    }
    setFieldErrors({});
    setStepBannerError(null);
    await saveProgress({ submitForVerification: true });
  }

  function handleMapSelection(loc: {
    latitude: number;
    longitude: number;
    mapAddress: string;
    googleMapsUrl: string;
    components?: {
      country?: string;
      state?: string;
      city?: string;
      pincode?: string;
      streetAddress?: string;
    };
  }) {
    const comps = loc.components;
    setLocation((prev) => {
      let nextCountry = prev.country || "India";
      let nextState = prev.state;
      let nextCity = prev.city;
      let nextCustomCity = prev.customCity;

      if (comps?.country) {
        const matchedCountry = allCountries.find(
          (c) => c.name.toLowerCase() === comps.country!.trim().toLowerCase() || c.isoCode.toLowerCase() === comps.country!.trim().toLowerCase(),
        );
        if (matchedCountry) nextCountry = matchedCountry.name;
      }

      if (comps?.state) {
        const availableStates = getStates(nextCountry);
        const matchedState = availableStates.find(
          (s) => s.toLowerCase() === comps.state!.trim().toLowerCase(),
        );
        if (matchedState) {
          nextState = matchedState;
        }
      }

      if (comps?.city) {
        const availableCities = nextState ? getDistricts(nextCountry, nextState) : [];
        const rawCity = comps.city.trim();
        const matchedCity = availableCities.find(
          (c) =>
            c.toLowerCase() === rawCity.toLowerCase() ||
            c.toLowerCase().startsWith(rawCity.toLowerCase()) ||
            rawCity.toLowerCase().includes(c.toLowerCase()),
        );
        if (matchedCity) {
          nextCity = matchedCity;
          nextCustomCity = "";
        } else if (nextState) {
          nextCity = "Other";
          nextCustomCity = rawCity;
        }
      }

      return {
        ...prev,
        latitude: loc.latitude,
        longitude: loc.longitude,
        mapAddress: loc.mapAddress,
        googleMapsLink: loc.googleMapsUrl,
        streetAddress: comps?.streetAddress?.trim() || prev.streetAddress || loc.mapAddress,
        country: nextCountry,
        state: nextState,
        city: nextCity,
        customCity: nextCustomCity,
        pincode: comps?.pincode?.trim() || prev.pincode,
      };
    });
    clearError("streetAddress");
    clearError("country");
    clearError("state");
    clearError("city");
    clearError("pincode");
    clearError("coordinates");
  }

  if (loading) {
    return (
      <div className="surface rounded-2xl border border-line p-10 text-center text-sm text-muted">
        Loading your organizer profile...
      </div>
    );
  }

  const completedPct = completion?.percentage ?? 0;

  return (
    <div className="space-y-5">
      {/* Top Progress & Status Header */}
      <div className="surface rounded-2xl border border-line p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black text-[var(--navy)]">Organizer Profile Completion</h2>
              <StatusBadge status={verificationStatus} />
            </div>
            <p className="mt-1 text-xs text-muted">
              {verificationStatus === "APPROVED"
                ? "Verification is approved. You can continue completing the remaining profile sections."
                : "Complete all 11 sections to unlock event creation and publishing privileges."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDetailsModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
            >
              <Eye className="h-3.5 w-3.5" /> View Details
            </button>
            {!isLocked && viewMode === "summary" ? (
              <button
                type="button"
                onClick={() => setViewMode("edit")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-3.5 py-2 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)]"
              >
                <Edit3 className="h-3.5 w-3.5" /> Edit Profile
              </button>
            ) : null}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs font-bold mb-1.5">
            <span className="text-[var(--navy)]">Completion Progress</span>
            <span className="text-[var(--primary-button)]">{completedPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[var(--primary-button)] transition-all"
              style={{ width: `${completedPct}%` }}
            />
          </div>
        </div>

        {completion ? (
          <div className="grid gap-3 md:grid-cols-2 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
              <p className="font-bold text-emerald-800 mb-1">
                Completed Sections ({completion.completedSections.length}/11)
              </p>
              <p className="text-emerald-700 leading-relaxed">
                {completion.completedSections.length > 0
                  ? completion.completedSections.map((s) => `${s.number}. ${s.title}`).join(" · ")
                  : "None yet"}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <p className="font-bold text-amber-800 mb-1">
                Pending Sections ({completion.pendingSections.length}/11)
              </p>
              <p className="text-amber-700 leading-relaxed">
                {completion.pendingSections.length > 0
                  ? completion.pendingSections.map((s) => `${s.number}. ${s.title}`).join(" · ")
                  : "All sections completed!"}
              </p>
            </div>
          </div>
        ) : null}

        {isLocked ? (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            <Lock className="h-4 w-4 shrink-0 text-amber-600" />
            Your profile is currently submitted for Admin Verification and is locked against edits until reviewed.
          </div>
        ) : null}

        {(verificationStatus === "REJECTED" || verificationStatus === "CHANGES_REQUESTED") && reviewNote ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <strong>Admin Review Note:</strong> {reviewNote}
          </div>
        ) : null}
      </div>

      {/* Summary View */}
      {viewMode === "summary" ? (
        <div className="surface rounded-2xl border border-line p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <h3 className="text-base font-bold text-[var(--navy)]">All 11 Profile Sections</h3>
            <span className="text-xs text-muted">Saved in database</span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {PROFILE_SECTION_META.map((sec, idx) => {
              const isDone = completion?.completedSections.some((c) => c.id === sec.id);
              return (
                <div key={sec.id} className="flex items-center justify-between rounded-xl border border-line p-3.5 text-xs">
                  <div>
                    <p className="font-bold text-[var(--navy)]">
                      {sec.number}. {sec.title}
                    </p>
                    <p className={isDone ? "text-emerald-700 font-semibold mt-0.5" : "text-amber-700 font-semibold mt-0.5"}>
                      {isDone ? "Completed" : "Pending"}
                    </p>
                  </div>
                  {!isLocked ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentStep(idx);
                        setViewMode("edit");
                      }}
                      className="rounded-lg border border-line px-2.5 py-1 text-xs font-bold text-[var(--navy)] hover:bg-slate-50"
                    >
                      Edit
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[250px_1fr]">
          {/* Step Sidebar */}
          <aside className="surface rounded-2xl border border-line p-2.5 h-fit space-y-1">
            {PROFILE_SECTION_META.map((sec, idx) => {
              const Icon = SECTION_ICONS[idx];
              const active = currentStep === idx;
              const isDone = completion?.completedSections.some((c) => c.id === sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => {
                    setStepBannerError(null);
                    setFieldErrors({});
                    setCurrentStep(idx);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-[var(--rose-soft)] text-[var(--primary-button)] font-bold"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {sec.number}. {sec.title}
                    </span>
                  </span>
                  {isDone ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" /> : null}
                </button>
              );
            })}
          </aside>

          {/* Active Section Form */}
          <div className="surface rounded-2xl border border-line p-5 sm:p-6 space-y-5 min-w-0">
            {verificationStatus === "APPROVED" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Note:</strong> Modifying identity, organization credentials, venue location, or ID proof will trigger admin re-verification.
              </div>
            ) : null}

            {stepBannerError ? (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                {stepBannerError}
              </div>
            ) : null}

            {/* SECTION 1 */}
            {currentStep === 0 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">1. Host Identity &amp; Organization Details</h3>
                  <p className="text-xs text-muted">Provide your primary organizer credentials and official contact details.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.1 Full Name *</label>
                    <input
                      value={identity.fullName}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, fullName: e.target.value }));
                        clearError("fullName");
                      }}
                      onBlur={() => validateSingleField(0, "fullName")}
                      className={inputCls(Boolean(fieldErrors.fullName))}
                    />
                    <FieldError msg={fieldErrors.fullName} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.2 Organization Type *</label>
                    <select
                      value={identity.organizationType}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, organizationType: e.target.value }));
                        clearError("organizationType");
                      }}
                      onBlur={() => validateSingleField(0, "organizationType")}
                      className={inputCls(Boolean(fieldErrors.organizationType))}
                    >
                      <option value="">Select Organization Type</option>
                      {EVENT_HOST_ORG_TYPES.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    <FieldError msg={fieldErrors.organizationType} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.3 Official Phone Number *</label>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="inline-flex min-h-[42px] items-center rounded-xl border border-line bg-slate-50 px-3 text-xs font-bold text-[var(--navy)]">
                        {phoneMeta.phonecode}
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={phoneMeta.maxDigits}
                        value={identity.officialPhone}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, phoneMeta.maxDigits);
                          setIdentity((p) => ({ ...p, officialPhone: digits }));
                          clearError("officialPhone");
                        }}
                        onBlur={() => validateSingleField(0, "officialPhone")}
                        placeholder={phoneMeta.isIndia ? "10-digit mobile number" : `${phoneMeta.minDigits}-${phoneMeta.maxDigits} digits`}
                        className={`min-h-[42px] w-full rounded-xl border bg-white px-3 py-2 text-sm ${
                          fieldErrors.officialPhone ? "border-red-500" : "border-line"
                        }`}
                      />
                    </div>
                    <FieldError msg={fieldErrors.officialPhone} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.4 Organization / Entity Name *</label>
                    <input
                      value={identity.organizationName}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, organizationName: e.target.value }));
                        clearError("organizationName");
                      }}
                      onBlur={() => validateSingleField(0, "organizationName")}
                      placeholder="e.g. Shakti Safety Foundation"
                      className={inputCls(Boolean(fieldErrors.organizationName))}
                    />
                    <FieldError msg={fieldErrors.organizationName} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.5 WhatsApp Contact Number</label>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="inline-flex min-h-[42px] items-center rounded-xl border border-line bg-slate-50 px-3 text-xs font-bold text-[var(--navy)]">
                        {phoneMeta.phonecode}
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={phoneMeta.maxDigits}
                        value={identity.whatsappNumber}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, "").slice(0, phoneMeta.maxDigits);
                          setIdentity((p) => ({ ...p, whatsappNumber: digits }));
                          clearError("whatsappNumber");
                        }}
                        onBlur={() => validateSingleField(0, "whatsappNumber")}
                        placeholder={phoneMeta.isIndia ? "10-digit WhatsApp number" : "Optional WhatsApp number"}
                        className={`min-h-[42px] w-full rounded-xl border bg-white px-3 py-2 text-sm ${
                          fieldErrors.whatsappNumber ? "border-red-500" : "border-line"
                        }`}
                      />
                    </div>
                    <FieldError msg={fieldErrors.whatsappNumber} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.6 Registration / GST / NGO Credential Number *</label>
                    <input
                      value={identity.credentialNumber}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, credentialNumber: e.target.value }));
                        clearError("credentialNumber");
                      }}
                      onBlur={() => validateSingleField(0, "credentialNumber")}
                      placeholder="e.g. NGO/MH/2020/12345"
                      className={inputCls(Boolean(fieldErrors.credentialNumber))}
                    />
                    <FieldError msg={fieldErrors.credentialNumber} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.7 Years of Experience *</label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      value={identity.yearsOfExperience}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, yearsOfExperience: e.target.value }));
                        clearError("yearsOfExperience");
                      }}
                      onBlur={() => validateSingleField(0, "yearsOfExperience")}
                      className={inputCls(Boolean(fieldErrors.yearsOfExperience))}
                    />
                    <FieldError msg={fieldErrors.yearsOfExperience} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">1.8 Previous Events Conducted</label>
                    <input
                      type="number"
                      min={0}
                      value={identity.previousEventsConducted}
                      onChange={(e) => {
                        setIdentity((p) => ({ ...p, previousEventsConducted: e.target.value }));
                        clearError("previousEventsConducted");
                      }}
                      onBlur={() => validateSingleField(0, "previousEventsConducted")}
                      placeholder="e.g. 25"
                      className={inputCls(Boolean(fieldErrors.previousEventsConducted))}
                    />
                    <FieldError msg={fieldErrors.previousEventsConducted} />
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION 2 */}
            {currentStep === 1 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">2. Venue Base &amp; Operational Location</h3>
                  <p className="text-xs text-muted">Search via interactive map or select your Country, State / UT, and City / District.</p>
                </div>

                <ClinicMapPicker
                  title="Select Venue Base Location"
                  emptyLabel="No venue base location selected yet."
                  latitude={location.latitude}
                  longitude={location.longitude}
                  mapAddress={location.mapAddress}
                  googleMapsUrl={location.googleMapsLink}
                  onSelect={handleMapSelection}
                />

                {location.latitude !== null && location.longitude !== null ? (
                  <p className="text-xs font-mono text-slate-600">
                    Coordinates: {location.latitude}, {location.longitude}
                  </p>
                ) : null}
                <FieldError msg={fieldErrors.coordinates} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[var(--navy)]">2.1 Street Address / Venue Base *</label>
                    <input
                      value={location.streetAddress}
                      onChange={(e) => {
                        setLocation((p) => ({ ...p, streetAddress: e.target.value }));
                        clearError("streetAddress");
                      }}
                      onBlur={() => validateSingleField(1, "streetAddress")}
                      placeholder="Building, street, landmark"
                      className={inputCls(Boolean(fieldErrors.streetAddress))}
                    />
                    <FieldError msg={fieldErrors.streetAddress} />
                  </div>

                  <div>
                    <label htmlFor="loc-country" className="block text-xs font-bold text-[var(--navy)] mb-1">2.2 Country *</label>
                    <SearchableSelect
                      id="loc-country"
                      value={location.country}
                      options={countryOptions}
                      placeholder="Select Country"
                      searchPlaceholder="Search country..."
                      hasError={Boolean(fieldErrors.country)}
                      onChange={(val) => {
                        setLocation((p) => ({
                          ...p,
                          country: val,
                          state: "",
                          city: "",
                          customCity: "",
                          pincode: "",
                        }));
                        clearError("country");
                        clearError("state");
                        clearError("city");
                        clearError("pincode");
                      }}
                      onBlur={() => validateSingleField(1, "country")}
                    />
                    <FieldError msg={fieldErrors.country} />
                  </div>

                  <div>
                    <label htmlFor="loc-state" className="block text-xs font-bold text-[var(--navy)] mb-1">2.3 State / UT *</label>
                    <SearchableSelect
                      id="loc-state"
                      value={location.state}
                      options={stateOptions}
                      placeholder={stateList.length ? "Select State / UT" : "No states available"}
                      searchPlaceholder="Search state or UT..."
                      disabled={!location.country || stateList.length === 0}
                      hasError={Boolean(fieldErrors.state)}
                      onChange={(val) => {
                        setLocation((p) => ({
                          ...p,
                          state: val,
                          city: "",
                          customCity: "",
                        }));
                        clearError("state");
                        clearError("city");
                      }}
                      onBlur={() => validateSingleField(1, "state")}
                    />
                    <FieldError msg={fieldErrors.state} />
                  </div>

                  <div>
                    <label htmlFor="loc-city" className="block text-xs font-bold text-[var(--navy)] mb-1">2.4 City / District *</label>
                    <SearchableSelect
                      id="loc-city"
                      value={location.city}
                      options={cityOptions}
                      placeholder={location.state ? "Select City / District" : "Select State first"}
                      searchPlaceholder="Search city or district..."
                      disabled={!location.state && stateList.length > 0}
                      hasError={Boolean(fieldErrors.city)}
                      onChange={(val) => {
                        setLocation((p) => ({
                          ...p,
                          city: val,
                          customCity: val === "Other" ? p.customCity : "",
                        }));
                        clearError("city");
                        clearError("customCity");
                      }}
                      onBlur={() => validateSingleField(1, "city")}
                    />
                    <FieldError msg={fieldErrors.city} />
                  </div>

                  {location.city === "Other" ? (
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Custom City / Town Name *</label>
                      <input
                        value={location.customCity}
                        onChange={(e) => {
                          setLocation((p) => ({ ...p, customCity: e.target.value }));
                          clearError("customCity");
                        }}
                        onBlur={() => validateSingleField(1, "customCity")}
                        placeholder="Enter city or town name"
                        className={inputCls(Boolean(fieldErrors.customCity))}
                      />
                      <FieldError msg={fieldErrors.customCity} />
                    </div>
                  ) : null}

                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">2.5 Postal Pincode *</label>
                    <input
                      value={location.pincode}
                      onChange={(e) => {
                        setLocation((p) => ({ ...p, pincode: e.target.value }));
                        clearError("pincode");
                      }}
                      onBlur={() => validateSingleField(1, "pincode")}
                      placeholder={getPincodeHintForCountry(location.country || "India")}
                      className={inputCls(Boolean(fieldErrors.pincode))}
                    />
                    <FieldError msg={fieldErrors.pincode} />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[var(--navy)]">2.6 Google Maps Link</label>
                    <input
                      value={location.googleMapsLink}
                      onChange={(e) => {
                        setLocation((p) => ({ ...p, googleMapsLink: e.target.value }));
                        clearError("googleMapsLink");
                      }}
                      onBlur={() => validateSingleField(1, "googleMapsLink")}
                      placeholder="https://www.google.com/maps?q=..."
                      className={inputCls(Boolean(fieldErrors.googleMapsLink))}
                    />
                    <FieldError msg={fieldErrors.googleMapsLink} />
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION 3 */}
            {currentStep === 2 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">3. Event Categories Offered *</h3>
                  <p className="text-xs text-muted">Select at least one category of safety events or workshops you host.</p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {EVENT_CATEGORIES_MASTER.map((cat) => {
                    const checked = categories.includes(cat);
                    return (
                      <label
                        key={cat}
                        className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer transition ${
                          checked ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setCategories((p) => toggleArrayItem(p, cat));
                            clearError("categories");
                          }}
                          className="h-4 w-4"
                        />
                        {cat}
                      </label>
                    );
                  })}
                </div>
                <FieldError msg={fieldErrors.categories} />
              </div>
            ) : null}

            {/* SECTION 4 */}
            {currentStep === 3 ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">4. Target Audience &amp; Session Modality</h3>
                  <p className="text-xs text-muted">Choose who your events serve and how sessions are delivered.</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--navy)] mb-2">4.1 Target Audience Groups *</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {TARGET_AUDIENCE_GROUPS.map((grp) => {
                      const checked = audience.targetGroups.includes(grp);
                      return (
                        <label
                          key={grp}
                          className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                            checked ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line bg-white"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setAudience((p) => ({ ...p, targetGroups: toggleArrayItem(p.targetGroups, grp) }));
                              clearError("targetGroups");
                            }}
                            className="h-4 w-4"
                          />
                          {grp}
                        </label>
                      );
                    })}
                  </div>
                  <FieldError msg={fieldErrors.targetGroups} />
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--navy)] mb-2">4.2 Session Modality Options *</p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {SESSION_MODALITIES.map((mod) => {
                      const checked = audience.sessionModalities.includes(mod);
                      return (
                        <label
                          key={mod}
                          className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                            checked ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line bg-white"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => {
                              setAudience((p) => ({ ...p, sessionModalities: toggleArrayItem(p.sessionModalities, mod) }));
                              clearError("sessionModalities");
                            }}
                            className="h-4 w-4"
                          />
                          {mod}
                        </label>
                      );
                    })}
                  </div>
                  <FieldError msg={fieldErrors.sessionModalities} />
                </div>
              </div>
            ) : null}

            {/* SECTION 5 */}
            {currentStep === 4 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">5. Venue Amenities &amp; Facilities *</h3>
                  <p className="text-xs text-muted">Select all safety and comfort amenities available at your venue.</p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {VENUE_AMENITIES.map((am) => {
                    const checked = amenities.includes(am);
                    return (
                      <label
                        key={am}
                        className={`flex items-center gap-2.5 rounded-xl border p-3 text-xs font-semibold cursor-pointer ${
                          checked ? "border-[var(--primary-button)] bg-[var(--rose-soft)] text-[var(--primary-button)]" : "border-line bg-white"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setAmenities((p) => toggleArrayItem(p, am));
                            clearError("amenities");
                          }}
                          className="h-4 w-4"
                        />
                        {am}
                      </label>
                    );
                  })}
                </div>
                <FieldError msg={fieldErrors.amenities} />
              </div>
            ) : null}

            {/* SECTION 6 */}
            {currentStep === 5 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">6. Operating Days &amp; Schedule</h3>
                  <p className="text-xs text-muted">Specify your operational days and standard hours.</p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[var(--navy)] mb-2">6.1 Open Days *</p>
                  <div className="flex flex-wrap gap-2">
                    {WEEKDAYS.map((d) => {
                      const checked = schedule.openDays.includes(d.key);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => {
                            setSchedule((p) => ({ ...p, openDays: toggleArrayItem(p.openDays, d.key) }));
                            clearError("openDays");
                          }}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                            checked
                              ? "border-[var(--primary-button)] bg-[var(--primary-button)] text-white"
                              : "border-line bg-white text-slate-700"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                  <FieldError msg={fieldErrors.openDays} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">6.2 Opening Time *</label>
                    <input
                      type="time"
                      value={schedule.openingTime}
                      onChange={(e) => {
                        setSchedule((p) => ({ ...p, openingTime: e.target.value }));
                        clearError("openingTime");
                      }}
                      onBlur={() => validateSingleField(5, "openingTime")}
                      className={inputCls(Boolean(fieldErrors.openingTime))}
                    />
                    <FieldError msg={fieldErrors.openingTime} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">6.3 Closing Time *</label>
                    <input
                      type="time"
                      value={schedule.closingTime}
                      onChange={(e) => {
                        setSchedule((p) => ({ ...p, closingTime: e.target.value }));
                        clearError("closingTime");
                      }}
                      onBlur={() => validateSingleField(5, "closingTime")}
                      className={inputCls(Boolean(fieldErrors.closingTime))}
                    />
                    <FieldError msg={fieldErrors.closingTime} />
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION 7 */}
            {currentStep === 6 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">7. About Organization &amp; Mission Bio</h3>
                  <p className="text-xs text-muted">Describe your mission, safety standards, and event experience (50–1000 characters).</p>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[var(--navy)]">7.1 Mission &amp; Event Background Bio *</label>
                    <span className={`text-xs font-bold ${missionBio.trim().length < 50 || missionBio.trim().length > 1000 ? "text-amber-600" : "text-emerald-700"}`}>
                      {missionBio.trim().length} / 1000
                    </span>
                  </div>
                  <textarea
                    rows={5}
                    maxLength={1000}
                    value={missionBio}
                    onChange={(e) => {
                      setMissionBio(e.target.value);
                      clearError("missionBio");
                    }}
                    onBlur={() => validateSingleField(6, "missionBio")}
                    placeholder="Share your organization's mission, women safety protocols, and past community workshops..."
                    className={`mt-1.5 w-full rounded-xl border bg-white p-3 text-sm ${
                      fieldErrors.missionBio ? "border-red-500" : "border-line"
                    }`}
                  />
                  <FieldError msg={fieldErrors.missionBio} />
                </div>
              </div>
            ) : null}

            {/* SECTION 8 */}
            {currentStep === 7 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">8. Typical Event Offering &amp; Pricing</h3>
                  <p className="text-xs text-muted">Provide typical session duration, batch capacity, and pricing.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">8.1 Typical Duration (Minutes) *</label>
                    <input
                      type="number"
                      min={15}
                      value={offering.typicalDurationMinutes}
                      onChange={(e) => {
                        setOffering((p) => ({ ...p, typicalDurationMinutes: e.target.value }));
                        clearError("typicalDurationMinutes");
                      }}
                      onBlur={() => validateSingleField(7, "typicalDurationMinutes")}
                      className={inputCls(Boolean(fieldErrors.typicalDurationMinutes))}
                    />
                    <FieldError msg={fieldErrors.typicalDurationMinutes} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">8.2 Expected Participants per Event *</label>
                    <select
                      value={offering.expectedParticipants}
                      onChange={(e) => {
                        setOffering((p) => ({ ...p, expectedParticipants: e.target.value }));
                        clearError("expectedParticipants");
                      }}
                      className={inputCls(Boolean(fieldErrors.expectedParticipants))}
                    >
                      {CAPACITY_OPTIONS.map((c) => (
                        <option key={c.value} value={String(c.value)}>{c.label}</option>
                      ))}
                    </select>
                    <FieldError msg={fieldErrors.expectedParticipants} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">8.3 Typical Ticket Price (₹) *</label>
                    <input
                      type="number"
                      min={0}
                      value={offering.typicalTicketPriceInr}
                      onChange={(e) => {
                        setOffering((p) => ({ ...p, typicalTicketPriceInr: e.target.value }));
                        clearError("typicalTicketPriceInr");
                      }}
                      onBlur={() => validateSingleField(7, "typicalTicketPriceInr")}
                      className={inputCls(Boolean(fieldErrors.typicalTicketPriceInr))}
                    />
                    <p className="mt-1 text-[11px] text-muted">Enter 0 for free community events.</p>
                    <FieldError msg={fieldErrors.typicalTicketPriceInr} />
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION 9 */}
            {currentStep === 8 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">9. Payout &amp; Financial Settlement Details</h3>
                  <p className="text-xs text-muted">Bank account numbers are encrypted at rest and masked in displays.</p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[var(--navy)]">9.1 UPI ID</label>
                  <input
                    value={payout.upiId}
                    onChange={(e) => {
                      setPayout((p) => ({ ...p, upiId: e.target.value }));
                      clearError("upiId");
                    }}
                    onBlur={() => validateSingleField(8, "upiId")}
                    placeholder="e.g. organization@okhdfcbank"
                    className={inputCls(Boolean(fieldErrors.upiId))}
                  />
                  <FieldError msg={fieldErrors.upiId} />
                </div>
                <div className="border-t border-line pt-4">
                  <p className="text-xs font-bold text-[var(--navy)] mb-3">9.2 Bank Account Details</p>
                  {payout.accountMasked ? (
                    <p className="mb-3 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      Saved Account: <span className="font-mono font-bold">{payout.accountMasked}</span> (leave Account Number blank to keep existing)
                    </p>
                  ) : null}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Account Type</label>
                      <select
                        value={payout.accountType}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, accountType: e.target.value }));
                          clearError("accountType");
                        }}
                        className={inputCls(Boolean(fieldErrors.accountType))}
                      >
                        <option value="Current">Current</option>
                        <option value="Savings">Savings</option>
                      </select>
                      <FieldError msg={fieldErrors.accountType} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Account Holder Name</label>
                      <input
                        value={payout.accountHolderName}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, accountHolderName: e.target.value }));
                          clearError("accountHolderName");
                        }}
                        onBlur={() => validateSingleField(8, "accountHolderName")}
                        className={inputCls(Boolean(fieldErrors.accountHolderName))}
                      />
                      <FieldError msg={fieldErrors.accountHolderName} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Bank Name</label>
                      <input
                        value={payout.bankName}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, bankName: e.target.value }));
                          clearError("bankName");
                        }}
                        onBlur={() => validateSingleField(8, "bankName")}
                        className={inputCls(Boolean(fieldErrors.bankName))}
                      />
                      <FieldError msg={fieldErrors.bankName} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Branch Name</label>
                      <input
                        value={payout.branchName}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, branchName: e.target.value }));
                          clearError("branchName");
                        }}
                        onBlur={() => validateSingleField(8, "branchName")}
                        className={inputCls(Boolean(fieldErrors.branchName))}
                      />
                      <FieldError msg={fieldErrors.branchName} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Account Number</label>
                      <input
                        type="password"
                        value={payout.accountNumber}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, accountNumber: e.target.value.replace(/\D/g, "") }));
                          clearError("accountNumber");
                        }}
                        onBlur={() => validateSingleField(8, "accountNumber")}
                        placeholder="Enter account number"
                        className={inputCls(Boolean(fieldErrors.accountNumber))}
                      />
                      <FieldError msg={fieldErrors.accountNumber} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">Confirm Account Number</label>
                      <input
                        type="text"
                        value={payout.confirmAccountNumber}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, confirmAccountNumber: e.target.value.replace(/\D/g, "") }));
                          clearError("confirmAccountNumber");
                        }}
                        onBlur={() => validateSingleField(8, "confirmAccountNumber")}
                        placeholder="Re-enter account number"
                        className={inputCls(Boolean(fieldErrors.confirmAccountNumber))}
                      />
                      <FieldError msg={fieldErrors.confirmAccountNumber} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[var(--navy)]">IFSC Code</label>
                      <input
                        maxLength={11}
                        value={payout.ifscCode}
                        onChange={(e) => {
                          setPayout((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }));
                          clearError("ifscCode");
                        }}
                        onBlur={() => validateSingleField(8, "ifscCode")}
                        placeholder="HDFC0001234"
                        className={`${inputCls(Boolean(fieldErrors.ifscCode))} font-mono uppercase`}
                      />
                      <FieldError msg={fieldErrors.ifscCode} />
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION 10 */}
            {currentStep === 9 ? (
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">10. Visuals, Brand &amp; Verification Documents</h3>
                  <p className="text-xs text-muted">Upload your organizer photo, brand logo, ID/registration proof, and event gallery.</p>
                </div>

                {/* 10.1 Profile Photo */}
                <div className={`rounded-xl border p-4 space-y-3 ${fieldErrors.profilePhoto ? "border-red-500" : "border-line"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[var(--navy)]">10.1 Organizer Profile Photo *</p>
                      <p className="text-[11px] text-muted">JPG, PNG, or WEBP · Max 5 MB</p>
                    </div>
                    {visuals.profilePhotoFileId ? (
                      <button
                        type="button"
                        onClick={() => setVisuals((p) => ({ ...p, profilePhotoFileId: "" }))}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4">
                    {visuals.profilePhotoFileId ? (
                      <img src={`/api/files/${visuals.profilePhotoFileId}`} alt="Profile" className="h-16 w-16 rounded-xl border border-line object-cover" />
                    ) : null}
                    <label className="cursor-pointer rounded-xl border border-dashed border-line bg-slate-50 px-4 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-100">
                      {uploadingField === "profilePhoto" ? "Uploading..." : visuals.profilePhotoFileId ? "Replace Photo" : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const id = await uploadSingleFile(file, "profilePhoto", 5, ["image/jpeg", "image/png", "image/webp"]);
                          if (id) setVisuals((p) => ({ ...p, profilePhotoFileId: id }));
                        }}
                      />
                    </label>
                  </div>
                  <FieldError msg={fieldErrors.profilePhoto} />
                </div>

                {/* 10.2 Brand Logo */}
                <div className={`rounded-xl border p-4 space-y-3 ${fieldErrors.brandLogo ? "border-red-500" : "border-line"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[var(--navy)]">10.2 Brand / Organization Logo *</p>
                      <p className="text-[11px] text-muted">PNG, JPG, or WEBP · Max 5 MB</p>
                    </div>
                    {visuals.brandLogoFileId ? (
                      <button
                        type="button"
                        onClick={() => setVisuals((p) => ({ ...p, brandLogoFileId: "" }))}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-4">
                    {visuals.brandLogoFileId ? (
                      <img src={`/api/files/${visuals.brandLogoFileId}`} alt="Logo" className="h-16 w-16 rounded-xl border border-line object-contain bg-white" />
                    ) : null}
                    <label className="cursor-pointer rounded-xl border border-dashed border-line bg-slate-50 px-4 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-100">
                      {uploadingField === "brandLogo" ? "Uploading..." : visuals.brandLogoFileId ? "Replace Logo" : "Upload Logo"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const id = await uploadSingleFile(file, "brandLogo", 5, ["image/jpeg", "image/png", "image/webp"]);
                          if (id) setVisuals((p) => ({ ...p, brandLogoFileId: id }));
                        }}
                      />
                    </label>
                  </div>
                  <FieldError msg={fieldErrors.brandLogo} />
                </div>

                {/* 10.3 ID Proof */}
                <div className={`rounded-xl border p-4 space-y-3 ${fieldErrors.idProof ? "border-red-500" : "border-line"}`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[var(--navy)]">10.3 Important Document / ID Proof *</p>
                      <p className="text-[11px] text-muted">Government ID, NGO Certificate, GST Certificate, or CIN Proof · PDF, JPG, PNG · Max 10 MB</p>
                    </div>
                    {visuals.idProofFileId ? (
                      <button
                        type="button"
                        onClick={() => setVisuals((p) => ({ ...p, idProofFileId: "" }))}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                  <select
                    value={visuals.idProofType}
                    onChange={(e) => setVisuals((p) => ({ ...p, idProofType: e.target.value }))}
                    className="min-h-[40px] w-full sm:w-64 rounded-xl border border-line bg-white px-3 text-xs"
                  >
                    {HOST_ID_DOC_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <div className="flex flex-wrap items-center gap-3">
                    {visuals.idProofFileId ? (
                      <a
                        href={`/api/files/${visuals.idProofFileId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> View Existing Document ({visuals.idProofType})
                      </a>
                    ) : null}
                    <label className="cursor-pointer rounded-xl border border-dashed border-line bg-slate-50 px-4 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-100">
                      {uploadingField === "idProof" ? "Uploading..." : visuals.idProofFileId ? "Replace Document" : "Upload Document"}
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const id = await uploadSingleFile(file, "idProof", 10, ["application/pdf", "image/jpeg", "image/png"]);
                          if (id) setVisuals((p) => ({ ...p, idProofFileId: id }));
                        }}
                      />
                    </label>
                  </div>
                  <FieldError msg={fieldErrors.idProof} />
                </div>

                {/* 10.4 Event Photo Gallery */}
                <div className="rounded-xl border border-line p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[var(--navy)]">10.4 Event Photo Gallery</p>
                      <p className="text-[11px] text-muted">JPG, PNG, or WEBP · Max 5 MB per photo (optional)</p>
                    </div>
                    {visuals.galleryFileIds.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setVisuals((p) => ({ ...p, galleryFileIds: [] }))}
                        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete All Photos
                      </button>
                    ) : null}
                  </div>
                  {visuals.galleryFileIds.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {visuals.galleryFileIds.map((fid) => (
                        <div key={fid} className="relative">
                          <img src={`/api/files/${fid}`} alt="Gallery" className="h-16 w-24 rounded-xl border border-line object-cover" />
                          <button
                            type="button"
                            onClick={() => setVisuals((p) => ({ ...p, galleryFileIds: p.galleryFileIds.filter((x) => x !== fid) }))}
                            className="absolute -right-1.5 -top-1.5 rounded-full bg-rose-600 p-0.5 text-white"
                            aria-label="Remove photo"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <label className="inline-flex items-center gap-1.5 cursor-pointer rounded-xl border border-dashed border-line bg-slate-50 px-4 py-2 text-xs font-bold text-[var(--navy)] hover:bg-slate-100">
                    <ImagePlus className="h-4 w-4" />
                    {uploadingField === "gallery" ? "Uploading..." : "Add Photos"}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        for (const f of files) {
                          const id = await uploadSingleFile(f, "gallery", 5, ["image/jpeg", "image/png", "image/webp"]);
                          if (id) setVisuals((p) => ({ ...p, galleryFileIds: [...p.galleryFileIds, id] }));
                        }
                      }}
                    />
                  </label>
                  <FieldError msg={fieldErrors.gallery} />
                </div>
              </div>
            ) : null}

            {/* SECTION 11 */}
            {currentStep === 10 ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-[var(--navy)]">11. Social Media &amp; Web Presence</h3>
                  <p className="text-xs text-muted">Share your official website and social profiles (optional).</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">Official Website</label>
                    <input
                      value={social.website}
                      onChange={(e) => {
                        setSocial((p) => ({ ...p, website: e.target.value }));
                        clearError("website");
                      }}
                      onBlur={() => validateSingleField(10, "website")}
                      placeholder="https://organization.org"
                      className={inputCls(Boolean(fieldErrors.website))}
                    />
                    <FieldError msg={fieldErrors.website} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">Instagram Profile</label>
                    <input
                      value={social.instagram}
                      onChange={(e) => {
                        setSocial((p) => ({ ...p, instagram: e.target.value }));
                        clearError("instagram");
                      }}
                      onBlur={() => validateSingleField(10, "instagram")}
                      placeholder="https://instagram.com/... or @username"
                      className={inputCls(Boolean(fieldErrors.instagram))}
                    />
                    <FieldError msg={fieldErrors.instagram} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">Facebook Page</label>
                    <input
                      value={social.facebook}
                      onChange={(e) => {
                        setSocial((p) => ({ ...p, facebook: e.target.value }));
                        clearError("facebook");
                      }}
                      onBlur={() => validateSingleField(10, "facebook")}
                      placeholder="https://facebook.com/..."
                      className={inputCls(Boolean(fieldErrors.facebook))}
                    />
                    <FieldError msg={fieldErrors.facebook} />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--navy)]">LinkedIn Page</label>
                    <input
                      value={social.linkedin}
                      onChange={(e) => {
                        setSocial((p) => ({ ...p, linkedin: e.target.value }));
                        clearError("linkedin");
                      }}
                      onBlur={() => validateSingleField(10, "linkedin")}
                      placeholder="https://linkedin.com/company/..."
                      className={inputCls(Boolean(fieldErrors.linkedin))}
                    />
                    <FieldError msg={fieldErrors.linkedin} />
                  </div>
                </div>
              </div>
            ) : null}

            {/* Bottom Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <button
                type="button"
                disabled={currentStep === 0 || saving}
                onClick={() => {
                  setStepBannerError(null);
                  setFieldErrors({});
                  setCurrentStep((s) => Math.max(0, s - 1));
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>

              <div className="flex flex-wrap items-center gap-2.5">
                {currentStep < 10 ? (
                  <button
                    type="button"
                    disabled={saving || isLocked}
                    onClick={handleSaveAndContinue}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save & Continue"}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={saving || isLocked}
                      onClick={async () => {
                        const errs = getStepErrors(10);
                        if (Object.keys(errs).length > 0) {
                          setFieldErrors(errs);
                          const msg = Object.values(errs)[0];
                          setStepBannerError(msg);
                          push(msg, "err");
                          return;
                        }
                        await saveProgress({ stayInSummary: verificationStatus === "APPROVED" });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2.5 text-xs font-bold text-[var(--navy)] hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Save className="h-4 w-4" />
                      {verificationStatus === "APPROVED" ? "Save Changes" : "Save Profile"}
                    </button>
                    {verificationStatus !== "APPROVED" ? (
                      <button
                        type="button"
                        disabled={saving || isLocked}
                        onClick={handleFinalSubmit}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--primary-button)] px-5 py-2.5 text-xs font-bold text-white hover:bg-[var(--primary-button-hover)] disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        {saving ? "Submitting..." : "Submit for Admin Verification"}
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {showDetailsModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/50 p-4 backdrop-blur-xs">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h3 className="text-base font-black text-[var(--navy)]">Submitted Organizer Profile Details</h3>
              <button
                type="button"
                onClick={() => setShowDetailsModal(false)}
                className="rounded-lg border border-line px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><strong>Full Name:</strong> {identity.fullName || "—"}</div>
              <div><strong>Organization:</strong> {identity.organizationName || "—"} ({identity.organizationType || "—"})</div>
              <div><strong>Official Phone:</strong> {phoneMeta.phonecode} {identity.officialPhone || "—"}</div>
              <div><strong>Credential No:</strong> {identity.credentialNumber || "—"}</div>
              <div className="sm:col-span-2">
                <strong>Location:</strong> {[location.streetAddress, location.city === "Other" ? location.customCity : location.city, location.state, location.country, location.pincode].filter(Boolean).join(", ") || "—"}
              </div>
              <div className="sm:col-span-2"><strong>Categories:</strong> {categories.join(", ") || "—"}</div>
              <div className="sm:col-span-2"><strong>Target Audience:</strong> {audience.targetGroups.join(", ") || "—"}</div>
              <div className="sm:col-span-2"><strong>Session Modalities:</strong> {audience.sessionModalities.join(", ") || "—"}</div>
              <div className="sm:col-span-2"><strong>Amenities:</strong> {amenities.join(", ") || "—"}</div>
              <div><strong>Schedule:</strong> {schedule.openDays.join(", ")} ({schedule.openingTime}–{schedule.closingTime})</div>
              <div><strong>Offering:</strong> {offering.typicalDurationMinutes} mins · {offering.expectedParticipants} seats · ₹{offering.typicalTicketPriceInr}</div>
              <div className="sm:col-span-2"><strong>Mission Bio:</strong> {missionBio || "—"}</div>
              <div><strong>Payout:</strong> {payout.upiId || payout.accountMasked || "Not configured"}</div>
              <div><strong>Website:</strong> {social.website || "—"}</div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
